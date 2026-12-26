import * as THREE from 'three';
import type { ShotKind } from './actors/defs';
import type { Enemy } from './actors/enemy';
import { Rig, type Look } from './actors/rig';
import { angDiff } from './core/math';
import type { Game } from './game';
import { painted, signal } from './signal';

type Shot = { o: THREE.Object3D; v: THREE.Vector3; homing: number; dmg: number; post: number; stam: number; life: number; age: number; kind: string; r: number; from: Enemy; back: boolean };
type Wave = { m: THREE.Mesh; x: number; y: number; z: number; r: number; max: number; speed: number; dmg: number; hit: boolean; wait: number };
type Zone = { m: THREE.Group; x: number; z: number; r: number; t: number; delay: number; dmg: number; done: boolean; c: number; linger: number; tick: number };
type Ghost = { rig: Rig; tell: GroundTell; x: number; y: number; z: number; yaw: number; t: number; delay: number; dmg: number; post: number; stam: number; hit: boolean };

/** 拋射物的重力 */
const LOB_G = 13;
/** 重擊落地後，震波先在原地亮這麼久才擴散，站再近也來得及跳 */
const WAVE_DELAY = 0.45;

/** 地面招式範圍。half ≥ π 是整圈；lane > 0 是直線，寬度為 lane */
export class GroundTell {
  readonly m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(scene: THREE.Scene, r: number, half: number, lane: number, color: number) {
    const s = r * 2 + 0.4;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), signal(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { r: { value: r }, h: { value: half }, l: { value: lane }, k: { value: 0 }, f: { value: 0 }, pt: { value: painted() ? 1 : 0 }, c: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p; uniform float r,h,l,k,f,pt; uniform vec3 c;
        void main(){ float d=length(p),e,g;
          if(l>0.){ if(p.y<0.||p.y>r||abs(p.x)>l*.5) discard; e=min(min(l*.5-abs(p.x),r-p.y),p.y+.1); g=p.y/r; }
          else { float a=abs(atan(p.x,p.y)); if(d>r||a>h) discard; e=r-d; if(h<3.1) e=min(e,(h-a)*d); g=d/r; }
          float edge=smoothstep(.09,.02,e), fill=step(g,k)*.2+.05;
          float a0=(edge*.75+fill)*(.55+.45*smoothstep(0.,.25,k))*(1.+f*1.4); gl_FragColor=vec4(c,mix(a0,min(.82,a0*1.75),pt)); }`,
    })));
    this.m.renderOrder = 2; scene.add(this.m);
  }
  /** k 由 0 填滿到 1；flash 為出手前的閃爍強度 */
  set(x: number, y: number, z: number, yaw: number, k: number, flash: number) { this.m.position.set(x, y + 0.05, z); this.m.rotation.y = yaw; this.m.material.uniforms.k.value = k; this.m.material.uniforms.f.value = flash; }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

/** 會傷害玩家的場上物件：投射物、震波（要跳）、地面法陣（要離開） */
export class Hazards {
  private shots: Shot[] = []; private waves: Wave[] = []; private zones: Zone[] = []; /** 火圈疊在一起時只燒一份 */ private burnT = 0; private ghosts: Ghost[] = [];
  private chimes: { o: THREE.Mesh<THREE.TorusGeometry, THREE.Material>; v: THREE.Vector3; life: number; hit: (e: Enemy) => boolean }[] = [];
  constructor(private g: Game) {}
  /** 玩家的鐘波：飛到第一個敵人為止。hit 回傳 false 代表穿過去 */
  chime(at: THREE.Vector3, dir: THREE.Vector3, speed: number, life: number, hit: (e: Enemy) => boolean) {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 22), this.mat(0xffd890, 0.95)); o.position.copy(at); o.rotation.y = Math.atan2(dir.x, dir.z); this.g.scene.add(o);
    this.chimes.push({ o, v: dir.clone().multiplyScalar(speed), life, hit });
  }
  /** 箭雨的一支箭，只有畫面，傷害由機關計算 */
  rain(x: number, y: number, z: number) {
    const o = this.arrows.find((a) => a.t <= 0) ?? (this.arrows.length < 90 ? (() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 4), new THREE.MeshStandardMaterial({ color: 0x5a4632 })), a = { m, t: 0, y: 0 }; this.g.scene.add(m); this.arrows.push(a); return a; })() : undefined); if (!o) return;
    o.t = 1.4; o.y = y; o.m.visible = true; o.m.position.set(x, y + 5 + Math.random() * 3, z); o.m.rotation.set(0.25, Math.random() * 6, 0.1);
  }
  private arrows: { m: THREE.Mesh; t: number; y: number }[] = [];
  private mat = (c: number, o = 0.8) => signal(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }));

  shoot(kind: ShotKind, at: THREE.Vector3, yaw: number, vy: number, speed: number, homing: number, dmg: number, post: number, stam: number, from: Enemy) {
    const o = new THREE.Group(); o.position.copy(at); o.rotation.y = yaw;
    if (kind === 'arrow') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0x5a4632 })); m.rotation.x = Math.PI / 2; o.add(m); const t = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), this.mat(0xffd9a0)); t.position.z = 0.45; o.add(t); }
    else if (kind === 'orb') { o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xcfe6ff })), new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), this.mat(0x5a94ff, 0.4))); }
    else if (kind === 'stone') { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34), new THREE.MeshStandardMaterial({ color: 0x8a8272, flatShading: true, emissive: 0x3a2a14 })); m.castShadow = true; o.add(m, new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), this.mat(0xffb050, 0.22))); }
    else if (kind === 'glob') o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), new THREE.MeshBasicMaterial({ color: 0xc8f4f4 })), new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), this.mat(0x4cc8e0, 0.45)));
    else if (kind === 'ember' || kind === 'bolt') { const c = kind === 'ember' ? 0xff7a28 : 0xffe49a, m = new THREE.Mesh(new THREE.IcosahedronGeometry(kind === 'ember' ? 0.17 : 0.09, 1), new THREE.MeshBasicMaterial({ color: 0xfff0d0 })), t = new THREE.Mesh(new THREE.IcosahedronGeometry(kind === 'ember' ? 0.32 : 0.16, 1), this.mat(c, 0.55)); if (kind === 'bolt') { m.scale.z = 5; t.scale.z = 6; } o.add(m, t); }
    else if (kind === 'tide') {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.75, 18, 1, true, -0.85, 1.7), this.mat(0x4cc8ff, 0.55)), f = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.07, 5, 20, 1.7), this.mat(0xd8f4ff, 0.95));
      w.position.set(0, 0.3, -1.5); f.position.set(0, 0.66, -1.5); f.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.85); o.add(w, f); o.position.y = this.g.world.grid.visualAt(at.x, at.z) + 0.15; vy = 0;
    }
    else { const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.13, 5, 20, 2.2), this.mat(0xff8a3c, 0.95)); m.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.1 - Math.PI / 2 + Math.PI / 2); o.add(m); o.position.y = at.y - 0.5; vy = 0; }
    this.g.scene.add(o); const lob = kind === 'stone' || kind === 'glob', v = new THREE.Vector3(Math.sin(yaw), vy, Math.cos(yaw)).multiplyScalar(speed);
    // 拋物線：算出剛好落在玩家腳邊的初速
    if (lob) { const p = this.g.player.pos, T = Math.max(0.5, Math.hypot(p.x - at.x, p.z - at.z) / speed); v.y = (p.y + 0.4 - at.y + 0.5 * LOB_G * T * T) / T; }
    this.shots.push({ o, v, homing, dmg, post, stam, life: kind === 'orb' ? 2.8 : 5, age: 0, kind, r: kind === 'tide' ? 1.5 : kind === 'blade' ? 1.05 : kind === 'orb' || lob ? 0.5 : kind === 'bolt' ? 0.25 : 0.4, from, back: false });
  }
  wave(x: number, y: number, z: number, max: number, speed: number, dmg: number, c: number) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 5, 56), this.mat(c, 0.95)); m.rotation.x = Math.PI / 2;
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 56, 1, true), this.mat(c, 0.25)); w.rotation.x = -Math.PI / 2; m.add(w);
    m.position.set(x, y + 0.2, z); this.g.scene.add(m); this.waves.push({ m, x, y, z, r: 0.4, max, speed, dmg, hit: false, wait: WAVE_DELAY });
    this.g.fx.burst(new THREE.Vector3(x, y + 0.2, z), 34, c, 6, 0.12, 0.6);
  }
  /** 分身：在指定位置現形，瞄準玩家後直線突刺 */
  ghost(look: Look, x: number, y: number, z: number, delay: number, dmg: number, post: number, stam: number) {
    const g = this.g, h = g.world.grid.heightAt(x, z); if (Math.abs(h - y) > 1.2) return;
    const rig = new Rig({ ...look, cape: undefined }); rig.fade(0.45); g.scene.add(rig.root); rig.root.position.set(x, h, z);
    this.ghosts.push({ rig, tell: new GroundTell(g.scene, 9.5, 0, 1.4, 0xffc860), x, y: h, z, yaw: 0, t: 0, delay, dmg, post, stam, hit: false });
    g.fx.burst(new THREE.Vector3(x, h + 1, z), 24, 0xe8e0ff, 2, 0.12, 0.6);
  }
  /** 射擊模式：子彈能打掉飛行中的東西（鐘波與水浪除外）。回傳命中距離 */
  shootDown(o: THREE.Vector3, d: THREE.Vector3, max: number): number | null {
    let best: Shot | undefined, bt = max; const q = new THREE.Vector3();
    for (const s of this.shots) { if (!['orb', 'stone', 'glob', 'ember'].includes(s.kind) || s.back) continue; q.copy(s.o.position).sub(o); const t = q.dot(d); if (t > 0 && t < bt && q.lengthSq() - t * t < (s.r + 0.12) ** 2) { bt = t; best = s; } }
    if (!best) return null; const c = best.kind === 'glob' ? 0x8fe4f0 : best.kind === 'orb' ? 0x8fbcff : 0xffa050; this.g.fx.burst(best.o.position, 22, c, 5, 0.12, 0.4); this.g.audio.play('break', 0.4); this.shots = this.shots.filter((s) => s !== best); this.kill(best.o); return bt;
  }
  /** 直接留在地上的熔池，沒有爆發 */
  pool(x: number, z: number, r: number, sec: number) { this.zone(x, z, r, 0.25, 0, 0xff6a20, sec); }
  private endGhost(q: Ghost) { this.g.fx.burst(new THREE.Vector3(q.rig.root.position.x, q.y + 1, q.rig.root.position.z), 20, 0xe8e0ff, 2, 0.1, 0.5); q.rig.dispose(); q.tell.dispose(); }

  zone(x: number, z: number, r: number, delay: number, dmg: number, c: number, linger = 0) {
    const y = this.g.world.grid.heightAt(x, z); if (Math.abs(y - this.g.player.pos.y) > 3) return;
    const m = new THREE.Group(); m.position.set(x, y + 0.06, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.93, r, 40), this.mat(c, 0.9)), fill = new THREE.Mesh(new THREE.CircleGeometry(r, 36), this.mat(c, 0.28)); ring.rotation.x = fill.rotation.x = -Math.PI / 2; m.add(ring, fill); this.g.scene.add(m);
    this.zones.push({ m, x, z, r, t: 0, delay, dmg, done: false, c, linger, tick: 0 });
  }
  /** 此刻該對場上物件做什麼：震波快到腳邊要跳，站在法陣裡要離開 */
  get warning(): 'jump' | 'dodge' | null {
    const p = this.g.player.pos;
    for (const w of this.waves) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (!w.hit && d < w.max && d > w.r - 0.3 && w.wait + (d - w.r) / w.speed < 0.45) return 'jump'; }
    for (const s of this.shots) if (s.kind === 'tide') { const dx = p.x - s.o.position.x, dz = p.z - s.o.position.z, v = Math.hypot(s.v.x, s.v.z), f = (dx * s.v.x + dz * s.v.z) / v; if (f > -0.5 && (f - s.r) / v < 0.42 && Math.abs(dx * s.v.z - dz * s.v.x) / v < 2.2) return 'jump'; }
    for (const z of this.zones) if ((!z.done || z.linger > 0) && z.r > 1 && Math.hypot(p.x - z.x, p.z - z.z) < z.r + 0.3) return 'dodge';
    return null;
  }
  private kill(o: THREE.Object3D) { o.removeFromParent(); o.traverse((k) => { if (k instanceof THREE.Mesh) { k.geometry.dispose(); (k.material as THREE.Material).dispose(); } }); }

  update(dt: number) {
    for (const a of this.arrows) if (a.t > 0) { a.t -= dt; a.m.position.y = Math.max(a.y + 0.35, a.m.position.y - 34 * dt); if (a.t <= 0) a.m.visible = false; }
    const g = this.g, p = g.player, c = new THREE.Vector3();
    this.shots = this.shots.filter((s) => {
      s.life -= dt; c.set(p.pos.x, p.pos.y + 1.05, p.pos.z);
      // 飛過玩家身邊、或追了 1.5 秒之後，就不再轉彎，只會直直飛走
      if (s.homing && !s.back) { const q = c.clone().sub(s.o.position); if (q.x * s.v.x + q.z * s.v.z < Math.hypot(q.x, q.z) * Math.hypot(s.v.x, s.v.z) * 0.35 || (s.age += dt) > 1.5) s.homing = 0; }
      if (s.homing && !s.back) {
        const d = c.clone().sub(s.o.position), a = Math.atan2(s.v.x, s.v.z), sp = Math.hypot(s.v.x, s.v.z), na = a + Math.max(-s.homing * dt, Math.min(s.homing * dt, angDiff(a, Math.atan2(d.x, d.z))));
        s.v.x = Math.sin(na) * sp; s.v.z = Math.cos(na) * sp; s.v.y += (d.y / Math.max(1, Math.hypot(d.x, d.z)) * sp - s.v.y) * dt * 2;
      }
      const lob = s.kind === 'stone' || s.kind === 'glob'; if (lob) { s.v.y -= LOB_G * dt; s.o.children[0].rotation.x += dt * 7; }
      s.o.position.addScaledVector(s.v, dt); s.o.rotation.y = Math.atan2(s.v.x, s.v.z);
      const o = s.o.position; if (s.kind !== 'arrow' && s.kind !== 'bolt' && Math.random() < dt * 40) g.fx.burst(o, 1, s.kind === 'orb' || s.kind === 'tide' || s.kind === 'glob' ? 0x7fb0ff : 0xff8a3c, 0.5, 0.12, 0.4);
      let dead = s.life <= 0 || g.world.grid.stops(o.x, o.y, o.z);
      if (s.back) { for (const e of g.enemies) if (e.alive && Math.hypot(e.pos.x - o.x, e.pos.z - o.z) < e.radius + 0.5) { e.receive(s.dmg * 1.6, 30, o.x, o.z, 2); g.audio.play('hit'); dead = true; } }
      else if (!dead && Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < s.r + 0.3 && (s.kind === 'tide' ? p.pos.y - o.y < 0.4 : Math.abs(o.y - c.y) < (s.kind === 'blade' ? 0.7 : 1))) {
        const r = p.receive({ dmg: s.dmg, posture: s.post, stamina: s.stam, x: o.x - s.v.x, z: o.z - s.v.z, knock: 3 });
        if (r === 'perfect' && s.kind !== 'tide') { s.back = true; s.v.multiplyScalar(-1.5); s.homing = 0; s.life = 3; const e = s.from; if (e.alive) { const d = e.center(new THREE.Vector3()).sub(o).normalize(); s.v.copy(d.multiplyScalar(s.v.length())); } }
        else if (r !== 'miss') dead = true;
      }
      // 落地濺開：站在旁邊也會受傷
      if (dead && lob && s.life > 0) { g.fx.ring(o.x, g.world.grid.visualAt(o.x, o.z), o.z, 1.7, s.kind === 'glob' ? 0x7fd8e8 : 0xffb060, 0.25); g.fx.burst(o, 22, s.kind === 'glob' ? 0xa8e8f0 : 0xb0a080, 4, 0.15, 0.5); g.audio.play('slam', 0.4); if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 1.7 && Math.abs(o.y - p.pos.y) < 1.6 && p.pos.y - g.world.grid.visualAt(p.pos.x, p.pos.z) < 0.6) p.receive({ dmg: s.dmg * 0.6, posture: s.post, stamina: s.stam, x: o.x, z: o.z, knock: 3 }); }
      if (dead) { g.fx.burst(o, 14, s.kind === 'orb' || s.kind === 'tide' ? 0x8fbcff : s.kind === 'blade' ? 0xff8a3c : 0xcbb890, 3, 0.09, 0.35); this.kill(s.o); }
      return !dead;
    });
    this.chimes = this.chimes.filter((s) => {
      s.life -= dt; const o = s.o.position; o.addScaledVector(s.v, dt); s.o.scale.addScalar(dt * 1.2); if (Math.random() < dt * 30) g.fx.burst(o, 1, 0xffd890, 0.4, 0.09, 0.3);
      let dead = s.life <= 0 || g.world.grid.stops(o.x, o.y, o.z);
      if (!dead) for (const e of g.enemies) if (e.alive && !e.hidden && Math.hypot(e.pos.x - o.x, e.pos.z - o.z) < e.radius + 0.45 && o.y > e.pos.y - 0.4 && o.y < e.pos.y + e.rig.height + 0.5 && s.hit(e)) { dead = true; break; }
      if (dead) { g.fx.burst(o, 10, 0xffd890, 2.5, 0.08, 0.3); this.kill(s.o); }
      return !dead;
    });
    this.waves = this.waves.filter((w) => {
      if (w.wait > 0) { w.wait -= dt; w.r = 0.4 + Math.sin(w.wait * 30) * 0.08; } else w.r += w.speed * dt; w.m.scale.set(w.r, w.r, 1); const k = 1 - w.r / w.max; (w.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 2); ((w.m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.min(0.3, k);
      const d = Math.hypot(p.pos.x - w.x, p.pos.z - w.z);
      if (!w.hit && w.wait <= 0 && Math.abs(d - w.r) < 0.45 && Math.abs(p.pos.y - w.y) < 0.45) { const r = p.receive({ dmg: w.dmg, posture: 26, stamina: 26, x: w.x, z: w.z, knock: 5 }); w.hit = true; void r; }
      if (w.r < w.max) return true; this.kill(w.m); return false;
    });
    this.burnT -= dt;
    this.zones = this.zones.filter((z) => {
      z.t += dt; const u = Math.min(1, z.t / z.delay); z.m.children[1].scale.setScalar(Math.max(0.01, u));
      if (!z.done && u >= 1) {
        z.done = true; const o = z.m.position; if (z.dmg) { g.fx.burst(o, 50, z.c, 4, 0.16, 0.7, 5); g.audio.play('slam', 0.6); g.cam.shake(0.12); }
        if (z.dmg && Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r + 0.2 && Math.abs(p.pos.y - o.y) < 2) p.receive({ dmg: z.dmg, posture: 30, stamina: 30, x: z.x, z: z.z, knock: 4, unblockable: true });
      }
      if (z.done && z.linger > 0) {
        z.linger -= dt; z.tick -= dt; const [ring, fill] = z.m.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; fill.material.opacity = Math.min(0.6, z.linger) * (0.8 + Math.sin(z.t * 9) * 0.2); ring.material.opacity = Math.min(0.5, z.linger);
        if (Math.random() < dt * 14) g.fx.burst(new THREE.Vector3(z.x + (Math.random() - 0.5) * z.r * 1.6, z.m.position.y, z.z + (Math.random() - 0.5) * z.r * 1.6), 1, z.c, 0.4, 0.16, 0.8, 1.2);
        if (z.tick <= 0 && this.burnT <= 0 && p.grounded && Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r && !p.dead && p.state !== 'roll') { z.tick = this.burnT = 0.5; p.hurt(7 * g.diff.dmg * g.foe.dmg); g.audio.play('hurt', 0.5); p.rig.flash(0xff6030, 0.1); }
        return true;
      }
      if (z.t < z.delay + 0.15) return true; this.kill(z.m); return false;
    });
    this.ghosts = this.ghosts.filter((q) => {
      q.t += dt; const lock = q.t > q.delay - 0.34, go = q.t - q.delay;
      if (!lock) q.yaw = Math.atan2(p.pos.x - q.x, p.pos.z - q.z);
      const u = Math.max(0, Math.min(1, go / 0.22)), d = u * 8;
      q.rig.root.position.set(q.x + Math.sin(q.yaw) * d, q.y, q.z + Math.cos(q.yaw) * d); q.rig.root.rotation.y = q.yaw;
      q.rig.tellColor.set(0xffc860); q.rig.tell = lock ? 1.5 : 0.5; q.rig.swing('thrust', q.t, q.delay, 0.22, 0.4, dt);
      q.tell.set(q.x, q.y, q.z, q.yaw, Math.min(1, q.t / q.delay), lock ? 1 : 0); q.tell.m.visible = go < 0.1 && g.settings.tells;
      if (go > 0 && u < 1 && !q.hit && Math.hypot(p.pos.x - q.rig.root.position.x, p.pos.z - q.rig.root.position.z) < 1.25) { q.hit = p.receive({ dmg: q.dmg, posture: q.post, stamina: q.stam, x: q.x, z: q.z, knock: 4 }) !== 'miss'; if (q.hit) { this.endGhost(q); return false; } }
      if (go < 0.45) return true; this.endGhost(q); return false;
    });
  }
  clear() { [...this.chimes.map((s) => s.o), ...this.shots.map((s) => s.o), ...this.waves.map((w) => w.m), ...this.zones.map((z) => z.m)].forEach((o) => this.kill(o)); this.chimes = []; this.shots = []; this.waves = []; this.zones = []; this.ghosts.forEach((q) => { q.rig.dispose(); q.tell.dispose(); }); this.ghosts = []; }
}
