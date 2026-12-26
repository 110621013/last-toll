import * as THREE from 'three';
import './style.css';
import { levelCost } from '../config';
import { clamp } from '../core/math';
import type { Game } from '../game';

const KEYHELP: [string, string][] = [['WASD', '移動'], ['滑鼠 / U I', '視角'], ['左鍵 / J', '輕攻擊'], ['右鍵 / K', '重攻擊'], ['L Shift', '翻滾，按住衝刺'], ['Space', '跳躍'], ['E', '舉盾，抓準瞬間為完美格擋'], ['中鍵 / Q', '鎖定，滾輪或 U I 換目標'], ['R', '回復'], ['F', '互動'], ['Esc', '選單']];
const el = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const bar = (c: string, l = '') => `<div class="bar ${c}">${c === 'po' ? '' : '<b></b>'}<i></i>${l ? `<span class="lbl">${l}</span>` : ''}</div>`;

export class UI {
  root = document.getElementById('ui')!;
  private bars = el('bars', bar('hp', '生命') + bar('st', '耐力') + bar('po', '架式'));
  private flask = el('flask', `<svg class="ico" viewBox="0 0 46 58"><path d="M17 3h12v14c9 4 14 11 14 20 0 11-9 18-20 18S3 48 3 37c0-9 5-16 14-20z" fill="rgba(8,8,10,.7)" stroke="#d8b468" stroke-width="1.6"/><path id="fl" d="M6 36c5-3 10 3 17 0s12 1 17 0c0 9-7 16-17 16S6 45 6 36z" fill="#e8a83c"/></svg><span class="n"></span><kbd>R</kbd>`);
  private embers = el('embers'); private shown = 0;
  private boss = el('boss hide', '<h3></h3>' + bar('hp') + bar('po'));
  private sub = el('sub hide'); private prompt = el('prompt hide'); private toasts = el('toast'); private banner = el('banner'); private fadeEl = el('fade'); private vig = el('vig');
  private lockEl = el('lock hide'); private crit = el('crit hide'); private peril = el('peril hide'); private foes: HTMLElement[] = [];
  private hud = el('hud'); private over?: HTMLElement; private subQ: [string, number][] = []; private subT = 0; private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private hurt = 0; private lastHp = 0;

  constructor(private g: Game) {
    this.hud.append(this.vig, this.bars, this.flask, this.embers, this.lockEl, this.crit, this.peril, this.boss, this.sub, this.prompt, this.toasts);
    for (let i = 0; i < 8; i++) { const f = el('foe hide', bar('hp') + bar('po')); this.foes.push(f); this.hud.append(f); }
    this.root.append(this.hud, this.banner, this.fadeEl);
    this.prompt.addEventListener('pointerdown', (e) => { e.stopPropagation(); g.input.press('interact'); g.input.release('interact'); });
    // 選單可用方向鍵或 W／S 移動，Enter 確認
    addEventListener('keydown', (e) => {
      const d = ['ArrowDown', 'KeyS'].includes(e.code) ? 1 : ['ArrowUp', 'KeyW'].includes(e.code) ? -1 : 0;
      if (!this.over || !d) return;
      const l = [...this.over.querySelectorAll<HTMLElement>('button:not(:disabled), input')]; if (!l.length) return;
      e.preventDefault(); const i = l.indexOf(document.activeElement as HTMLElement); l[i < 0 ? 0 : (i + d + l.length) % l.length].focus();
    });
  }
  get panelOpen() { return !!this.over; }
  showHud(on: boolean) { this.hud.classList.toggle('hide', !on); }

  private set(p: HTMLElement, sel: string, k: number) { const s = `scaleX(${clamp(k, 0, 1)})`; p.querySelectorAll<HTMLElement>(`${sel} i, ${sel} b`).forEach((e) => { if (e.style.transform !== s) e.style.transform = s; }); }
  private project(o: THREE.Vector3): [number, number] | null { this.v.copy(o).project(this.g.cam.cam); return this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1 ? null : [(this.v.x * 0.5 + 0.5) * innerWidth, (-this.v.y * 0.5 + 0.5) * innerHeight]; }

  update(dt: number) {
    const g = this.g, p = g.player;
    const w = this.bars.children as HTMLCollectionOf<HTMLElement>;
    w[0].style.width = `${p.maxHp * 2.1}px`; w[1].style.width = `${p.maxStamina * 2.1}px`; w[2].style.width = '210px';
    this.set(this.bars, '.hp', p.hp / p.maxHp); this.set(this.bars, '.st', p.stamina / p.maxStamina); this.set(this.bars, '.po', p.posture / 100); w[2].classList.toggle('hot', p.posture > 70);
    this.flask.querySelector('.n')!.textContent = String(p.flasks); (this.flask.querySelector('#fl') as SVGElement).style.opacity = p.flasks ? '1' : '.12';
    this.shown += (g.save.embers - this.shown) * Math.min(1, dt * 8); if (Math.abs(this.shown - g.save.embers) < 1) this.shown = g.save.embers; this.embers.textContent = String(Math.round(this.shown));
    if (p.hp < this.lastHp - 1) this.hurt = 1; this.lastHp = p.hp; this.hurt = Math.max(0, this.hurt - dt * 1.8); this.vig.style.opacity = String(Math.max(this.hurt * 0.6, p.hp < p.maxHp * 0.25 && !p.dead ? 0.35 : 0));
    const b = g.boss, bo = !!b && b.awake; this.boss.classList.toggle('hide', !bo);
    if (bo) { this.boss.querySelector('h3')!.textContent = b!.def.boss!.title; this.set(this.boss, '.hp', b!.hp / b!.def.hp); this.set(this.boss, '.po', b!.posture / b!.def.posture); }
    const L = g.lock, lp = L && this.project(L.center(new THREE.Vector3())); this.lockEl.classList.toggle('hide', !lp || L!.state === 'broken'); if (lp) this.lockEl.style.translate = `${lp[0]}px ${lp[1]}px`;
    const br = g.nearestBroken(p.pos, 6), bp = br && this.project(br.center(new THREE.Vector3(), 0.55)); this.crit.classList.toggle('hide', !bp); if (bp) this.crit.style.translate = `${bp[0]}px ${bp[1]}px`;
    const wk = g.settings.hints && b?.alive ? g.hazards.warning ?? b.warning : null, wp = wk && wk !== 'guard' ? this.project(this.v2.set(p.pos.x, p.pos.y + 2.25, p.pos.z)) : null;
    this.peril.classList.toggle('hide', !wp); if (wp) { this.peril.textContent = wk === 'jump' ? '跳' : '避'; this.peril.dataset.k = wk!; this.peril.style.translate = `${wp[0]}px ${wp[1]}px`; }
    let n = 0;
    for (const e of g.enemies) { if (n >= this.foes.length || e.isBoss || !e.alive || (e.showBar <= 0 && e !== L)) continue; const q = this.project(e.center(new THREE.Vector3(), 1.16)); if (!q) continue; const f = this.foes[n++]; f.classList.remove('hide'); f.style.translate = `${q[0]}px ${q[1]}px`; this.set(f, '.hp', e.hp / e.def.hp); this.set(f, '.po', e.posture / e.def.posture); }
    for (; n < this.foes.length; n++) this.foes[n].classList.add('hide');
    if ((this.subT -= dt) <= 0) { const s = this.subQ.shift(); if (s) { this.sub.textContent = s[0]; this.subT = s[1]; this.sub.classList.remove('hide'); } else this.sub.classList.add('hide'); }
  }
  subtitle(t: string, sec = 3.5) { this.subQ = [[t, sec]]; this.subT = 0; }
  lines(l: string[], sec = 4) { this.subQ = l.map((t) => [t, sec]); }
  setPrompt(t: string | null) { this.prompt.classList.toggle('hide', !t); if (t && this.prompt.dataset.t !== t) { this.prompt.dataset.t = t; this.prompt.innerHTML = `<kbd>F</kbd><span>${t}</span>`; } }
  toast(t: string) { const e = el('', t); this.toasts.append(e); setTimeout(() => e.remove(), 4000); }
  showBanner(kind: string, h: string, p: string, sec: number) { this.banner.className = `banner ${kind} on`; this.banner.innerHTML = `<h2>${h}</h2><p>${p}</p>`; setTimeout(() => this.banner.classList.remove('on'), sec * 1000); }
  fade(on: boolean) { this.fadeEl.classList.toggle('on', on); }

  private open(node: HTMLElement) { this.close(); this.over = node; this.root.append(node); node.querySelector<HTMLElement>('button:not(:disabled), input')?.focus({ preventScroll: true }); }
  close() { this.over?.remove(); this.over = undefined; }
  private on(n: HTMLElement, id: string, f: () => void) { n.querySelector(`[data-a="${id}"]`)?.addEventListener('click', () => { this.g.audio.play('ui'); f(); }); }

  title(hasSave: boolean) {
    const n = el('title', `<div style="align-self:center"><h1>殘鐘</h1><div class="en">Last Toll</div><div class="menu">${hasSave ? '<button data-a="cont">繼續</button>' : ''}<button data-a="new">新的旅程</button><button data-a="set">設定</button></div></div><div class="tip">左半邊拖曳移動，右半邊拖曳視角。按住翻滾可衝刺，鎖定後左右滑動換目標。</div><div class="keys">${KEYHELP.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div>`);
    this.on(n, 'cont', () => this.g.begin(false)); this.on(n, 'new', () => { if (!hasSave || n.querySelector('[data-a=new]')!.textContent === '確定覆蓋存檔？') this.g.begin(true); else n.querySelector('[data-a=new]')!.textContent = '確定覆蓋存檔？'; }); this.on(n, 'set', () => this.settings(() => this.title(hasSave)));
    this.open(n);
  }
  private settings(back: () => void) {
    const s = this.g.settings;
    const n = el('panel', `<div class="card"><h2>設定</h2><label class="row">滑鼠靈敏度<input type="range" min=".2" max="3" step=".05" value="${s.sens}" data-k="sens"></label><label class="row">音量<input type="range" min="0" max="1" step=".05" value="${s.volume}" data-k="volume"></label><div class="row"><span>畫質<small>切換後於下次載入關卡生效</small></span><button data-a="q">${s.quality === 'high' ? '高' : '低'}</button></div><div class="row"><span>招式預警<small>頭目招式的地面範圍與「跳／避」提示。武器光色不受影響</small></span><button data-a="h">${s.hints ? '開' : '關'}</button></div><div class="acts"><button data-a="back">返回</button></div></div>`);
    n.querySelectorAll<HTMLInputElement>('input').forEach((i) => i.addEventListener('input', () => { s[i.dataset.k as 'sens' | 'volume'] = +i.value; this.g.applySettings(); }));
    this.on(n, 'q', () => { s.quality = s.quality === 'high' ? 'low' : 'high'; n.querySelector('[data-a=q]')!.textContent = s.quality === 'high' ? '高' : '低'; this.g.applySettings(); }); this.on(n, 'h', () => { s.hints = !s.hints; n.querySelector('[data-a=h]')!.textContent = s.hints ? '開' : '關'; this.g.applySettings(); }); this.on(n, 'back', back); this.open(n);
  }
  pause() {
    const n = el('panel', `<div class="card"><h2>暫停</h2><div class="keys">${KEYHELP.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div><div class="acts"><button data-a="res">繼續</button><button data-a="set">設定</button><button data-a="quit">回到標題</button></div></div>`);
    this.on(n, 'res', () => this.g.resume()); this.on(n, 'set', () => this.settings(() => this.pause())); this.on(n, 'quit', () => this.g.toTitle()); this.open(n);
  }
  note(title: string, text: string) { const n = el('panel', `<div class="card"><h2>${title}</h2><p>${text}</p><div class="acts"><button data-a="ok">闔上<span class="kb"> (F)</span></button></div></div>`); this.on(n, 'ok', () => this.g.resume()); this.open(n); }
  rest() {
    const g = this.g, s = g.save, cost = levelCost(s.lv), can = s.embers >= cost;
    const r = (k: 'vig' | 'end' | 'str', t: string, d: string) => `<div class="row"><span>${t} ${s[k]}<small>${d}</small></span><button data-a="${k}" ${can ? '' : 'disabled'}>提升</button></div>`;
    const n = el('panel', `<div class="card"><h2>鐘火</h2><div class="row"><span>等級 ${s.lv}</span><span>餘燼 ${s.embers}，下一級需要 ${cost}</span></div>${r('vig', '體魄', `最大生命 ${g.player.maxHp}，提升 +14`)}${r('end', '氣息', `最大耐力 ${g.player.maxStamina}，提升 +8`)}${r('str', '劍勢', `攻擊倍率 ${g.player.atkMul.toFixed(2)}，提升 +0.08`)}<div class="acts"><button data-a="ok">起身<span class="kb"> (F)</span></button></div></div>`);
    for (const k of ['vig', 'end', 'str'] as const) this.on(n, k, () => { g.levelUp(k); this.rest(); this.over?.querySelector<HTMLElement>(`[data-a="${k}"]:not(:disabled)`)?.focus(); }); this.on(n, 'ok', () => g.resume()); this.open(n);
  }
  crawl(title: string, lines: string[], btn: string, done: () => void) { const n = el('panel', `<div class="crawl">${title ? `<h2 style="font-weight:500;color:var(--gold)">${title}</h2>` : ''}${lines.map((l) => `<div>${l}</div>`).join('')}<div class="acts" style="justify-content:center"><button data-a="ok">${btn}</button></div></div>`); n.style.background = 'rgba(5,5,7,.9)'; this.on(n, 'ok', done); this.open(n); }
}
