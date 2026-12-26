import { rand } from './math';

export type Sfx = 'swing' | 'heavy' | 'hit' | 'crit' | 'block' | 'perfect' | 'break' | 'roll' | 'step' | 'jump' | 'land' | 'hurt' | 'heal' | 'death' | 'bell' | 'slam' | 'shot' | 'pickup' | 'gate' | 'roar' | 'ui' | 'rest' | 'tellGuard' | 'tellJump' | 'tellDodge' | 'tellWait' | 'ak' | 'm4' | 'ak12' | 'spear' | 'mp7' | 'm249' | 'm110' | 'm700' | 'm870' | 'pump' | 'shellIn' | 'chest' | 'cork' | 'gulp' | 'hush' | 'magOut' | 'magIn' | 'bolt' | 'tick' | 'head' | 'ding' | 'case';

/** 全部音效都用 WebAudio 即時合成，沒有音檔 */
export class Audio {
  private ctx?: AudioContext;
  private out!: GainNode;
  private verb!: ConvolverNode;
  private noise!: AudioBuffer;
  private drone: { g: GainNode; stop(): void }[] = [];
  private beat = 0; private bossOn = false;
  volume = 0.7;

  private seen = -1; private seenAt = 0; private root = 0;
  /**
   * 玩家每次按鍵或點擊時檢查聲音還活著。切去別的程式、換耳機之後，瀏覽器可能把聲音暫停而且不會自己恢復；
   * 偶爾還會回報「播放中」但時間其實停住，那就整個重建。
   */
  revive() {
    const c = this.ctx, now = performance.now(); if (!c) return;
    if (c.state !== 'running') { this.seen = -1; void c.resume().catch(() => { /* 等下一次操作再試 */ }); return; }
    if (this.seen >= 0 && now - this.seenAt < 1500) return;
    const stuck = this.seen >= 0 && now - this.seenAt < 60000 && c.currentTime === this.seen; this.seen = c.currentTime; this.seenAt = now;
    if (stuck) { const boss = this.bossOn; this.drone = []; this.ctx = undefined; this.seen = -1; void c.close().catch(() => { /* 已經壞了 */ }); this.start(); if (this.root) this.ambience(this.root); this.bossOn = boss; }
  }
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg).connect(this.out);
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }

  private n(dur: number, f0: number, f1: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', wet = 0.3, at = 0) {
    const c = this.ctx!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); this.send(g, wet); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private o(dur: number, f0: number, f1: number, vol: number, type: OscillatorType = 'sine', wet = 0.3, at = 0) {
    const c = this.ctx!, t = c.currentTime + at, s = c.createOscillator(), g = c.createGain();
    s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g); this.send(g, wet); s.start(t); s.stop(t + dur + 0.02);
  }
  /** 槍聲用：沒有起音時間的爆裂聲，加一點失真 */
  private bang(dur: number, f0: number, f1: number, vol: number, wet: number, type: BiquadFilterType = 'lowpass') {
    const c = this.ctx!, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), w = c.createWaveShaper();
    if (!this.curve) { this.curve = new Float32Array(new ArrayBuffer(1024)); for (let i = 0; i < 256; i++) this.curve[i] = Math.tanh((i / 128 - 1) * 2.6); }
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = 0.6; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); w.curve = this.curve;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(w).connect(g); this.send(g, wet); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private curve?: Float32Array<ArrayBuffer>;
  private send(g: GainNode, wet: number) { g.connect(this.out); if (wet) { const w = this.ctx!.createGain(); w.gain.value = wet; g.connect(w).connect(this.verb); } }
  private toll(f: number, vol: number, dur = 5) { [[0.5, 0.5], [1, 1], [1.19, 0.6], [1.5, 0.35], [2, 0.5], [2.74, 0.25], [3.76, 0.15]].forEach(([m, v]) => this.o(dur / (0.6 + m * 0.5), f * m, f * m * 0.998, vol * v * 0.3, 'sine', 0.9)); }

  play(s: Sfx, vol = 1) {
    if (!this.ctx) return;
    const r = rand(0.92, 1.08);
    switch (s) {
      case 'swing': this.n(0.2, 900 * r, 2600 * r, 1.4, 0.22 * vol); break;
      case 'heavy': this.n(0.34, 350 * r, 1500 * r, 1.1, 0.42 * vol); break;
      case 'hit': this.n(0.13, 1400 * r, 280, 0.8, 0.7 * vol); this.o(0.13, 170 * r, 60, 0.5 * vol, 'triangle'); break;
      case 'crit': this.n(0.4, 2600, 180, 0.7, 0.9 * vol, 'bandpass', 0.8); this.o(0.55, 120, 38, 0.9 * vol, 'triangle', 0.6); this.o(0.7, 1240, 1200, 0.12, 'sine', 0.9); break;
      case 'block': this.n(0.09, 2600 * r, 900, 2, 0.5 * vol); this.o(0.18, 520 * r, 400, 0.22 * vol, 'square', 0.4); this.o(0.12, 130, 70, 0.4 * vol, 'triangle'); break;
      case 'perfect': this.o(0.9, 1760, 1740, 0.28, 'sine', 1); this.o(0.6, 2637, 2620, 0.18, 'sine', 1); this.n(0.12, 5000, 2600, 2, 0.6, 'bandpass', 0.8); break;
      case 'break': this.n(0.5, 3200, 200, 0.6, 0.8, 'bandpass', 0.8); this.o(0.6, 220, 45, 0.8, 'sawtooth', 0.6); break;
      case 'roll': this.n(0.3, 300 * r, 700, 0.8, 0.3); this.n(0.12, 180, 90, 0.8, 0.5, 'lowpass', 0.1, 0.18); break;
      case 'step': this.n(0.07, 260 * r, 120, 0.9, 0.16 * vol, 'lowpass', 0.15); break;
      case 'jump': this.n(0.16, 400, 900, 0.8, 0.2); break;
      case 'land': this.n(0.14, 240, 80, 0.8, 0.55 * vol, 'lowpass'); break;
      case 'hurt': this.n(0.2, 900, 160, 0.8, 0.85); this.o(0.25, 190, 70, 0.6, 'sawtooth', 0.3); break;
      case 'heal': [523, 659, 784, 1046].forEach((f, i) => this.o(0.7, f, f, 0.12, 'sine', 0.8, i * 0.08)); break;
      case 'death': this.toll(98, 1, 7); this.n(2.4, 400, 60, 0.6, 0.35, 'lowpass', 0.8); break;
      case 'bell': this.toll(146 * r, vol * 0.9); break;
      case 'slam': this.o(0.6, 95, 28, 1 * vol, 'sine', 0.5); this.n(0.5, 700, 70, 0.5, 0.8 * vol, 'lowpass', 0.6); break;
      case 'shot': this.n(0.22, 2200, 700, 1.6, 0.32 * vol); this.o(0.12, 300, 110, 0.25 * vol, 'triangle'); break;
      case 'pickup': this.o(0.5, 880, 880, 0.14, 'sine', 0.9); this.o(0.7, 1318, 1318, 0.12, 'sine', 0.9, 0.09); break;
      case 'gate': this.n(1.6, 180, 320, 3, 0.7, 'bandpass', 0.6); this.o(1.5, 60, 48, 0.4, 'sawtooth', 0.4); this.n(0.3, 500, 80, 0.7, 0.9, 'lowpass', 0.7, 1.5); break;
      case 'roar': this.o(1.3, 130, 62, 0.5, 'sawtooth', 0.9); this.o(1.3, 97, 48, 0.5, 'square', 0.8); this.n(1.3, 700, 200, 0.7, 0.6, 'bandpass', 0.9); break;
      // 三種預警音：清脆＝可擋、往上滑＝跳、低沉兩聲＝快躲
      case 'tellGuard': this.o(0.28, 2350, 2300, 0.16 * vol, 'triangle', 0.5); this.n(0.06, 6000, 4000, 2, 0.18 * vol); break;
      case 'tellJump': this.o(0.26, 520, 1250, 0.24 * vol, 'sine', 0.5); this.o(0.26, 780, 1875, 0.1 * vol, 'sine', 0.5); break;
      case 'tellDodge': this.o(0.13, 210, 190, 0.3 * vol, 'sawtooth', 0.3); this.o(0.18, 160, 140, 0.34 * vol, 'sawtooth', 0.3, 0.13); break;
      case 'tellWait': this.o(0.5, 990, 980, 0.12 * vol, 'sine', 0.9); this.o(0.5, 1480, 1475, 0.08 * vol, 'sine', 0.9, 0.08); break;
      case 'ak': this.bang(0.2, 5200 * r, 260, 0.75, 0.32); this.bang(0.035, 7000, 3000, 0.5, 0.1, 'highpass'); this.o(0.17, 165 * r, 40, 0.95, 'triangle', 0.25); this.n(0.05, 1900 * r, 1200, 3, 0.16, 'bandpass', 0.1, 0.035); break;
      case 'm4': this.bang(0.14, 7600 * r, 480, 0.6, 0.28); this.bang(0.03, 9000, 4500, 0.42, 0.1, 'highpass'); this.o(0.12, 210 * r, 58, 0.65, 'triangle', 0.2); this.n(0.04, 2700 * r, 1800, 4, 0.13, 'bandpass', 0.1, 0.03); break;
      case 'ak12': this.bang(0.16, 6200 * r, 340, 0.68, 0.3); this.bang(0.03, 8000, 3600, 0.5, 0.1, 'highpass'); this.o(0.14, 185 * r, 48, 0.8, 'triangle', 0.22); this.n(0.045, 2300 * r, 1500, 4, 0.13, 'bandpass', 0.1, 0.032); break;
      case 'spear': this.bang(0.27, 5600 * r, 200, 0.85, 0.45); this.bang(0.04, 9000, 3200, 0.6, 0.15, 'highpass'); this.o(0.22, 140 * r, 34, 1, 'triangle', 0.35); this.n(0.05, 2000 * r, 1300, 4, 0.15, 'bandpass', 0.1, 0.04); break;
      case 'mp7': this.bang(0.085, 8200 * r, 900, 0.46, 0.2); this.bang(0.02, 10000, 5600, 0.36, 0.08, 'highpass'); this.o(0.06, 310 * r, 110, 0.4, 'triangle', 0.12); break;
      case 'm249': this.bang(0.15, 6000 * r, 380, 0.62, 0.34); this.o(0.13, 175 * r, 50, 0.75, 'triangle', 0.24); this.n(0.05, 3600 * r, 2400, 5, 0.24, 'bandpass', 0.12, 0.03); this.n(0.04, 5200 * r, 4200, 6, 0.1, 'bandpass', 0.1, 0.05); break;
      case 'm110': this.bang(0.34, 5000 * r, 170, 0.9, 0.6); this.bang(0.04, 8500, 2800, 0.6, 0.2, 'highpass'); this.o(0.26, 130 * r, 32, 1, 'triangle', 0.45); this.n(0.06, 2200 * r, 1400, 4, 0.16, 'bandpass', 0.15, 0.05); break;
      case 'm700': this.bang(0.55, 4600 * r, 110, 1, 0.9); this.bang(0.05, 9000, 2400, 0.7, 0.3, 'highpass'); this.o(0.4, 115 * r, 26, 1, 'triangle', 0.6); break;
      case 'm870': this.bang(0.42, 3800 * r, 120, 1, 0.65); this.bang(0.05, 7000, 2000, 0.55, 0.2, 'highpass'); this.o(0.34, 105 * r, 26, 1, 'triangle', 0.45); break;
      case 'pump': this.n(0.09, 1300, 2300, 2.5, 0.55, 'bandpass', 0.15); this.o(0.05, 230, 150, 0.3, 'square', 0.1, 0.06); this.n(0.08, 2500, 1200, 2.5, 0.6, 'bandpass', 0.15, 0.17); this.o(0.06, 290, 150, 0.34, 'square', 0.1, 0.21); break;
      case 'shellIn': this.n(0.06, 1500 * r, 800, 3, 0.42, 'bandpass', 0.1); this.o(0.05, 330 * r, 210, 0.26, 'triangle', 0.1, 0.035); break;
      case 'cork': this.o(0.06, 420 * r, 950, 0.32, 'sine', 0.15); this.n(0.03, 1800, 900, 2, 0.2, 'bandpass', 0.1); break;
      case 'gulp': this.o(0.11, 170 * r, 330 * r, 0.3, 'sine', 0.08); this.o(0.07, 300 * r, 150, 0.16, 'sine', 0.08, 0.09); break;
      case 'chest': this.n(0.5, 260, 520, 5, 0.5, 'bandpass', 0.4); this.o(0.12, 170, 90, 0.5, 'triangle', 0.3, 0.42); this.o(0.6, 660, 660, 0.12, 'sine', 0.9, 0.45); this.o(0.7, 990, 990, 0.12, 'sine', 0.9, 0.55); this.o(0.9, 1318, 1318, 0.1, 'sine', 0.9, 0.65); break;
      case 'hush': this.bang(0.09, 2600 * r, 420, 0.26, 0.06); this.o(0.07, 170 * r, 70, 0.3, 'triangle', 0.04); this.n(0.05, 2500 * r, 1600, 4, 0.24, 'bandpass', 0.05, 0.025); break;
      case 'magOut': this.n(0.05, 2400, 1300, 3, 0.4, 'bandpass', 0.1); this.n(0.12, 700, 1500, 2, 0.2, 'bandpass', 0.1, 0.05); break;
      case 'magIn': this.n(0.06, 900, 500, 2, 0.6, 'bandpass', 0.15); this.o(0.07, 190, 110, 0.4, 'triangle', 0.1); this.n(0.03, 3200, 2400, 4, 0.42, 'bandpass', 0.1, 0.06); break;
      case 'bolt': this.n(0.07, 1700, 2600, 3, 0.42 * vol, 'bandpass', 0.15); this.n(0.05, 2900, 1500, 3, 0.55 * vol, 'bandpass', 0.15, 0.13); this.o(0.06, 260, 160, 0.26 * vol, 'square', 0.1, 0.13); break;
      case 'tick': this.n(0.045, 1300 * r, 600, 1.4, 0.38); this.o(0.05, 240, 120, 0.2, 'triangle', 0); break;
      case 'head': this.n(0.05, 4200, 2600, 3, 0.42); this.o(0.22, 2100 * r, 2050, 0.2, 'triangle', 0.35); break;
      case 'ding': this.n(0.06, 1500, 500, 1, 0.5); this.o(0.32, 1568, 1560, 0.18, 'sine', 0.5); this.o(0.36, 2349, 2340, 0.13, 'sine', 0.5, 0.05); break;
      case 'case': this.o(0.07, 4300 * r, 4100, 0.035 * vol, 'sine', 0.2); break;
      case 'ui': this.o(0.09, 660, 620, 0.08, 'sine', 0.3); break;
      case 'rest': this.toll(293, 0.5, 4); this.n(1.2, 500, 1400, 0.6, 0.14, 'bandpass', 0.7); break;
    }
  }

  /** 環境低鳴。root 是根音頻率 */
  ambience(root: number) {
    this.stopDrones(); this.bossOn = false; this.root = root;
    if (!this.ctx) return;
    const c = this.ctx;
    [1, 1.498, 2, 2.378].forEach((m, i) => {
      const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = root * m; o2.frequency.value = root * m * 1.004;
      f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; g.gain.linearRampToValueAtTime(0.028 / (1 + i * 0.4), c.currentTime + 4);
      l.frequency.value = 0.05 + i * 0.023; lg.gain.value = 0.012 / (1 + i * 0.5); l.connect(lg).connect(g.gain);
      o.connect(f); o2.connect(f); f.connect(g); this.send(g, 0.9); o.start(); o2.start(); l.start();
      this.drone.push({ g, stop: () => { o.stop(); o2.stop(); l.stop(); } });
    });
  }
  private stopDrones() { this.drone.forEach((d) => { try { d.stop(); } catch { /* 已停止 */ } }); this.drone = []; }
  boss(on: boolean) { this.bossOn = on; this.beat = 0; }
  /** 頭目戰的鼓點與低音，phase 2 更急 */
  update(dt: number, phase: number) {
    if (!this.ctx || !this.bossOn) return;
    const step = phase > 1 ? 0.24 : 0.3, prev = Math.floor(this.beat / step);
    this.beat += dt;
    const now = Math.floor(this.beat / step);
    if (now === prev) return;
    const i = now % 16;
    if ([0, 3, 6, 8, 11, 14].includes(i)) { this.o(0.35, 86, 38, 0.42, 'sine', 0.3); this.n(0.08, 300, 100, 0.7, 0.18, 'lowpass'); }
    if (phase > 1 && i % 2) this.n(0.05, 5200, 4200, 1.5, 0.05);
    if (i % 4 === 0) { const f = [73.4, 73.4, 87.3, 65.4][Math.floor(now / 16) % 4]; [1, 1.5, 2].forEach((m) => this.o(step * 4.4, f * m, f * m, 0.055, 'sawtooth', 0.7)); }
    if (i === 4 || i === 12) { const m = [293.7, 349.2, 311.1, 277.2][Math.floor(now / 8) % 4]; this.o(step * 6, m, m * 0.995, 0.06, 'triangle', 1); }
  }
}
