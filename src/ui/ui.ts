import * as THREE from 'three';
import './style.css';
import { DIFFICULTY, levelCost, statsOf, type Action, type Difficulty } from '../config';
import { CHEAT, otherMode } from '../core/save';
import { GUNS, GUN_IDS, ownsGun, type GunId } from '../fps/guns';
import { GUN_PRICE, PART_PRICE } from '../fps/shop';
import { PARTS, PART_IDS, SLOTS, SLOT_IDS, fits, loadout, missing, ownsPart, partName, type PartId, type Slot } from '../fps/parts';
import { clamp } from '../core/math';
import { DMG_STEPS, HP_STEPS, clearedOf, cycleOf, foeOf, maxCycle, preset, reward, unlocked, type Foe } from '../cycle';
import { ENEMIES } from '../actors/defs';
import { LEVELS } from '../levels';
import type { EnemyType } from '../levels/builder';
import { BOSSES, type Game } from '../game';
import { Touch } from './touch';
import { RUNES, RUNE_IDS, SPECIAL, WEAPONS, WEAPON_IDS, equipped, inscribed, ownsRune, ownsWeapon, reachedLevel, runeSlots } from '../weapons';

const NAMES: Record<string, string> = { Mouse0: '左鍵', Mouse1: '中鍵', Mouse2: '右鍵', Mouse3: '側鍵（後）', Mouse4: '側鍵（前）', Space: '空白鍵', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', AltRight: '右 Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
export const keyName = (c: string) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '數字鍵盤 ');
const ACTIONS: [Action, string][] = [['light', '輕攻擊'], ['heavy', '重攻擊'], ['guard', '舉盾，抓準瞬間為完美格擋'], ['roll', '翻滾，按住衝刺'], ['slide', '滑鏟（射擊模式）'], ['jump', '跳躍'], ['lock', '鎖定'], ['heal', '回復'], ['interact', '互動'], ['menu', '角色與武器'], ['forward', '前進'], ['back', '後退'], ['left', '向左'], ['right', '向右'], ['camLeft', '視角左轉／換目標'], ['camRight', '視角右轉／換目標']];
const CH = [['vig', '體魄'], ['end', '氣息'], ['str', '劍勢']] as const;
const el = (cls: string, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const bar = (c: string, l = '') => `<div class="bar ${c}">${c === 'po' ? '' : '<b></b>'}<i></i>${l ? `<span class="lbl">${l}</span>` : ''}</div>`;

export class UI {
  root = document.getElementById('ui')!;
  private bars = el('bars', bar('hp', '生命') + bar('st', '耐力') + bar('po', '架式') + bar('heat hide', '熱度'));
  private flask = el('flask', `<svg class="ico" viewBox="0 0 46 58"><path d="M17 3h12v14c9 4 14 11 14 20 0 11-9 18-20 18S3 48 3 37c0-9 5-16 14-20z" fill="rgba(8,8,10,.7)" stroke="#d8b468" stroke-width="1.6"/><path id="fl" d="M6 36c5-3 10 3 17 0s12 1 17 0c0 9-7 16-17 16S6 45 6 36z" fill="#e8a83c"/></svg><span class="n"></span><kbd>R</kbd>`);
  private embers = el('embers'); private shown = 0;
  private boss = el('boss hide', '<h3></h3>' + bar('hp') + bar('po') + '<div class="mk"></div>');
  private sub = el('sub hide'); private prompt = el('prompt hide'); private toasts = el('toast'); private banner = el('banner'); private fadeEl = el('fade'); private vig = el('vig');
  private lockEl = el('lock hide'); private crit = el('crit hide'); private peril = el('peril hide'); private look = el('look hide', '點一下畫面，用滑鼠控制視角'); private foes: HTMLElement[] = [];
  private hud = el('hud'); private over?: HTMLElement; private subQ: [string, number][] = []; private subT = 0; private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private hurt = 0; private lastHp = 0;

  constructor(private g: Game) {
    this.hud.append(this.vig, this.bars, this.flask, this.embers, this.lockEl, this.crit, this.peril, this.look, this.boss, this.sub, this.prompt, this.toasts);
    for (let i = 0; i < 8; i++) { const f = el('foe hide', bar('hp') + bar('po') + '<div class="mk"></div>'); this.foes.push(f); this.hud.append(f); }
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
  showHud(on: boolean) { if (!on) this.scope.classList.add('hide'); this.hud.classList.toggle('hide', !on); }

  private set(p: HTMLElement, sel: string, k: number) { const s = `scaleX(${clamp(k, 0, 1)})`; p.querySelectorAll<HTMLElement>(`${sel} i, ${sel} b`).forEach((e) => { if (e.style.transform !== s) e.style.transform = s; }); }
  private project(o: THREE.Vector3): [number, number] | null { this.v.copy(o).project(this.g.cam.cam); return this.v.z > 1 || Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1 ? null : [(this.v.x * 0.5 + 0.5) * innerWidth, (-this.v.y * 0.5 + 0.5) * innerHeight]; }

  // ── 射擊模式：準星、彈藥、擊殺訊息
  private cross = el('cross', '<i></i><i></i><i></i><i></i>'); private hitm = el('hitm', '<i></i><i></i><i></i><i></i>'); private ammo = el('ammo', '<b></b><span>／∞</span><small></small>'); private feed = el('feed'); private armed = false; private scope = el('scope hide', '<i></i><b></b>');
  private fpsHud() {
    const F = this.g.fps!, p = this.g.player; if (!this.armed) { this.armed = true; this.root.prepend(this.scope); this.hud.append(this.cross, this.hitm, this.ammo, this.feed); }
    const sc = F.scoped && F.ads > 0.86 && !p.dead && p.state !== 'rest'; this.scope.classList.toggle('hide', !sc); if (sc) { const z = `${F.zoom.toFixed(1)}×`, b = this.scope.lastElementChild!; if (b.textContent !== z) b.textContent = z; }
    const px = (Math.tan((F.spread * Math.PI) / 180) / Math.tan((this.g.cam.cam.fov * Math.PI) / 360)) * innerHeight * 0.5; this.cross.style.setProperty('--gap', `${(px + 3).toFixed(1)}px`); this.cross.style.opacity = String(p.dead ? 0 : clamp(1 - F.ads * 1.6, 0, 1));
    this.hitm.style.opacity = String(clamp(F.mark.t / 0.15, 0, 1)); this.hitm.className = `hitm${F.mark.kill ? ' kill' : F.mark.head ? ' head' : ''}`;
    const n = F.ammo[F.id], t = F.reloadT > 0 && !F.def.shell ? '…' : String(n), b = this.ammo.firstElementChild as HTMLElement; if (b.textContent !== t) b.textContent = t; b.classList.toggle('low', n <= Math.max(1, F.mod.mag * 0.27)); const l = this.ammo.lastElementChild!, name = F.reloadT > 0 ? '換彈中' : F.def.name; if (l.textContent !== name) l.textContent = name;
  }
  kill(gun: string, name: string, head: boolean) { const e = el('', `你 <em>${gun}${head ? ' ⌖' : ''}</em> ${name}`); this.feed.append(e); while (this.feed.children.length > 5) this.feed.firstElementChild!.remove(); setTimeout(() => e.remove(), 4500); }
  /** 鐘印層數 */
  private marks(p: HTMLElement, n: number) { const e = p.querySelector('.mk')!, t = '◆'.repeat(n); if (e.textContent !== t) e.textContent = t; }
  update(dt: number) {
    const g = this.g, p = g.player; if (g.fps) this.fpsHud();
    const w = this.bars.children as HTMLCollectionOf<HTMLElement>;
    const lim = innerWidth * 0.55; w[0].style.width = `${Math.min(lim, p.maxHp * 2.1)}px`; w[1].style.width = `${Math.min(lim, p.maxStamina * 2.1)}px`; w[2].style.width = '210px';
    this.set(this.bars, '.hp', p.hp / p.maxHp); this.set(this.bars, '.st', p.stamina / p.maxStamina); this.set(this.bars, '.po', p.posture / 100); w[2].classList.toggle('hot', p.posture > 70);
    const forge = p.weapon.special === 'heat'; w[3].classList.toggle('hide', !forge); if (forge) { w[3].style.width = '210px'; this.set(this.bars, '.heat', p.heat / 100); w[3].classList.toggle('hot', p.heat >= SPECIAL.heat.vent); }
    this.flask.querySelector('.n')!.textContent = String(p.flasks); (this.flask.querySelector('#fl') as SVGElement).style.opacity = p.flasks ? '1' : '.12';
    const hk = keyName(p && g.input.keys.heal[0] ? g.input.keys.heal[0] : '?'), kb = this.flask.querySelector('kbd')!; if (kb.textContent !== hk) kb.textContent = hk;
    this.look.classList.toggle('hide', g.mode !== 'play' || g.noLock || !!document.pointerLockElement);
    this.shown += (g.save.embers - this.shown) * Math.min(1, dt * 8); if (Math.abs(this.shown - g.save.embers) < 1) this.shown = g.save.embers; this.embers.textContent = String(Math.round(this.shown));
    if (p.hp < this.lastHp - 1) this.hurt = 1; this.lastHp = p.hp; this.hurt = Math.max(0, this.hurt - dt * 1.8); this.vig.classList.toggle('poison', p.poison > 0); this.vig.style.opacity = String(p.poison > 0 ? 0.55 + this.hurt * 0.3 : Math.max(this.hurt * 0.6, p.hp < p.maxHp * 0.25 && !p.dead ? 0.35 : 0));
    const b = g.boss, bo = !!b && b.awake; this.boss.classList.toggle('hide', !bo);
    if (bo) { this.boss.querySelector('h3')!.textContent = b!.def.boss!.title; this.set(this.boss, '.hp', b!.hp / b!.def.hp); this.set(this.boss, '.po', b!.posture / b!.def.posture); this.marks(this.boss, b!.marks); }
    const L = g.lock, lp = L && this.project(L.center(new THREE.Vector3())); this.lockEl.classList.toggle('hide', !lp || L!.state === 'broken'); if (lp) this.lockEl.style.translate = `${lp[0]}px ${lp[1]}px`;
    const br = g.fps ? undefined : g.nearestBroken(p.pos, 6), bp = br && this.project(br.center(new THREE.Vector3(), 0.55)); this.crit.classList.toggle('hide', !bp); if (bp) this.crit.style.translate = `${bp[0]}px ${bp[1]}px`;
    const wk = g.settings.tells && b?.alive ? g.hazards.warning ?? b.warning : null, wp: [number, number] | null = wk && wk !== 'guard' ? g.fps ? [innerWidth / 2, innerHeight * 0.66] : this.project(this.v2.set(p.pos.x, p.pos.y + 2.25, p.pos.z)) : null;
    this.peril.classList.toggle('hide', !wp); if (wp) { this.peril.textContent = wk === 'jump' ? '跳' : wk === 'wait' ? '停' : '避'; this.peril.dataset.k = wk!; this.peril.style.translate = `${wp[0]}px ${wp[1]}px`; }
    let n = 0;
    for (const e of g.enemies) { if (n >= this.foes.length || e.isBoss || !e.alive || (e.showBar <= 0 && e !== L)) continue; const q = this.project(e.center(new THREE.Vector3(), 1.16)); if (!q) continue; const f = this.foes[n++]; f.classList.remove('hide'); f.style.translate = `${q[0]}px ${q[1]}px`; this.set(f, '.hp', e.hp / e.def.hp); this.set(f, '.po', e.posture / e.def.posture); this.marks(f, e.marks); }
    for (; n < this.foes.length; n++) this.foes[n].classList.add('hide');
    if ((this.subT -= dt) <= 0) { const s = this.subQ.shift(); if (s) { this.sub.textContent = s[0]; this.subT = s[1]; this.sub.classList.remove('hide'); } else this.sub.classList.add('hide'); }
  }
  subtitle(t: string, sec = 3.5) { this.subQ = [[t, sec]]; this.subT = 0; }
  lines(l: string[], sec = 4) { this.subQ = l.map((t) => [t, sec]); }
  setPrompt(t: string | null) { this.prompt.classList.toggle('hide', !t); const id = t + String(this.g.input.keys.interact[0]); if (t && this.prompt.dataset.t !== id) { this.prompt.dataset.t = id; this.prompt.innerHTML = `<kbd>${keyName(this.g.input.keys.interact[0] ?? '?')}</kbd><span>${t}</span>`; } }
  private hintAt: Record<string, number> = {};
  /** 機制提示，同一句 12 秒內只出現一次 */
  hint(t: string) { const n = performance.now(); if (n - (this.hintAt[t] ?? -1e9) < 12000) return; this.hintAt[t] = n; this.toast(t); }
  toast(t: string) { const e = el('', t); this.toasts.append(e); while (this.g.touch.on && this.toasts.children.length > 2) this.toasts.firstElementChild!.remove(); setTimeout(() => e.remove(), 4000); }
  showBanner(kind: string, h: string, p: string, sec: number) { this.banner.className = `banner ${kind} on`; this.banner.innerHTML = `<h2>${h}</h2><p>${p}</p>`; setTimeout(() => this.banner.classList.remove('on'), sec * 1000); }
  fade(on: boolean) { this.fadeEl.classList.toggle('on', on); }

  /** 依目前鍵位產生操作說明 */
  private keyHelp() {
    const k = this.g.input.keys, j = (a: Action) => k[a].map(keyName).join(' / ') || '未設定';
    if (this.g.fps) return ([[(['forward', 'left', 'back', 'right'] as Action[]).map((a) => keyName(k[a][0] ?? '?')).join(' '), '移動'], ['滑鼠', '瞄準'], [j('light'), '射擊'], [j('heavy'), '按住開鏡'], [j('guard'), '換彈'], ['開鏡時滾輪 / V / 側鍵', '倍鏡調倍率'], [j('roll'), '衝刺'], [`衝刺中 ${j('slide')}`, '滑鏟，可同時射擊'], [j('jump'), '跳躍'], [j('heal'), '回復'], [j('interact'), '互動'], [j('menu'), '角色與配件'], ['Esc', '選單']] as [string, string][]).map(([a, t]) => `<span><kbd>${a}</kbd>${t}</span>`).join('');
    const rows: [string, string][] = [[(['forward', 'left', 'back', 'right'] as Action[]).map((a) => keyName(k[a][0] ?? '?')).join(' '), '移動'], [`滑鼠 / ${keyName(k.camLeft[0] ?? '?')} ${keyName(k.camRight[0] ?? '?')}`, '視角，鎖定時換目標'], ...ACTIONS.slice(0, 9).map(([a, t]): [string, string] => [j(a), t]), ['Esc', '選單／離開']];
    return rows.map(([a, t]) => `<span><kbd>${a}</kbd>${t}</span>`).join('');
  }
  /** 目前面板按 Esc 要做的事；沒有就不能用 Esc 離開 */
  escape?: () => void;
  private open(node: HTMLElement, esc?: () => void) { this.close(); this.escape = esc; this.over = node; this.root.append(node); node.querySelector<HTMLElement>('button:not(:disabled), input')?.focus({ preventScroll: true }); }
  close() { this.g.input.capture = undefined; this.escape = undefined; this.over?.remove(); this.over = undefined; }
  private on(n: HTMLElement, id: string, f: () => void) { n.querySelector(`[data-a="${id}"]`)?.addEventListener('click', () => { this.g.audio.play('ui'); f(); }); }

  title(hasSave: boolean) {
    const n = el('title', `<div style="align-self:center"><h1>殘鐘</h1><div class="en">Last Toll${this.g.fps ? '　射擊模式（使用獨立存檔）' : ''}${CHEAT ? '　作弊模式（使用獨立存檔）' : ''}</div><div class="menu">${hasSave ? '<button data-a="cont">繼續</button>' : ''}${hasSave && reachedLevel(this.g.save) ? '<button data-a="map">選擇關卡</button>' : ''}${hasSave && unlocked(this.g.save) ? '<button data-a="cyc">多周目與強度</button>' : ''}<button data-a="new">新的旅程</button>${this.g.fps ? `<button data-a="gun">槍：${this.g.fps.def.name}</button>` : ''}<button data-a="mode">切換到${this.g.fps ? '魂系' : '射擊'}模式</button><button data-a="set">設定</button></div></div><div class="tip">${Touch.tip}左半邊拖曳移動，右半邊拖曳視角。${this.g.fps ? '按一下開鏡、再按換倍率，按完一輪收鏡。按著射擊拖曳可壓槍，移動中按滑鏟' : '按住翻滾可衝刺，鎖定後左右滑動換目標'}。</div><div class="keys">${this.keyHelp()}</div>`);
    this.on(n, 'cont', () => this.g.begin(false)); this.on(n, 'map', () => this.map(() => this.title(hasSave))); this.on(n, 'cyc', () => this.cycles(() => this.title(hasSave))); this.on(n, 'new', () => { if (!hasSave || n.querySelector('[data-a=new]')!.textContent === '確定覆蓋存檔？') this.g.begin(true); else n.querySelector('[data-a=new]')!.textContent = '確定覆蓋存檔？'; }); this.on(n, 'mode', () => location.assign(otherMode())); this.on(n, 'set', () => this.settings(() => this.title(hasSave))); this.on(n, 'gun', () => { this.g.fps!.next(); n.querySelector('[data-a=gun]')!.textContent = `槍：${this.g.fps!.def.name}`; });
    this.open(n);
  }
  private settings(back: () => void) {
    const s = this.g.settings;
    const n = el('panel', `<div class="card"><h2>設定</h2><label class="row">滑鼠靈敏度<input type="range" min=".2" max="3" step=".05" value="${s.sens}" data-k="sens"></label><label class="row">音量<input type="range" min="0" max="1" step=".05" value="${s.volume}" data-k="volume"></label><div class="row"><span>難度<small data-dt>${DIFFICULTY[s.difficulty].text}</small></span><button data-a="d">${DIFFICULTY[s.difficulty].name}</button></div><div class="row"><span>畫質<small>切換後於下次載入關卡生效</small></span><button data-a="q">${s.quality === 'high' ? '高' : '低'}</button></div><div class="row"><span>招式預警<small>頭目招式的地面範圍與「跳／避」提示。武器光色不受影響</small></span><button data-a="h">${s.tells ? '開' : '關'}</button></div>${this.g.touch.on ? `<div class="row"><span>省電模式<small>每秒 30 幀。手機發熱或耗電快時開啟</small></span><button data-a="eco">${s.eco ? '開' : '關'}</button></div>` : ''}<div class="acts">${this.g.fps ? '' : '<button data-a="keys" class="kb">按鍵設定</button>'}<button data-a="back">返回</button></div></div>`);
    n.querySelectorAll<HTMLInputElement>('input').forEach((i) => i.addEventListener('input', () => { s[i.dataset.k as 'sens' | 'volume'] = +i.value; this.g.applySettings(); }));
    this.on(n, 'd', () => { const l = Object.keys(DIFFICULTY) as Difficulty[]; s.difficulty = l[(l.indexOf(s.difficulty) + 1) % l.length]; const d = DIFFICULTY[s.difficulty]; n.querySelector('[data-a=d]')!.textContent = d.name; n.querySelector('[data-dt]')!.textContent = d.text; this.g.applySettings(); });
    this.on(n, 'q', () => { s.quality = s.quality === 'high' ? 'low' : 'high'; n.querySelector('[data-a=q]')!.textContent = s.quality === 'high' ? '高' : '低'; this.g.applySettings(); }); this.on(n, 'h', () => { s.tells = !s.tells; n.querySelector('[data-a=h]')!.textContent = s.tells ? '開' : '關'; this.g.applySettings(); }); this.on(n, 'eco', () => { s.eco = !s.eco; n.querySelector('[data-a=eco]')!.textContent = s.eco ? '開' : '關'; this.g.saveSettings(); }); this.on(n, 'keys', () => this.bindings(() => this.settings(back))); this.on(n, 'back', back); this.open(n, back);
  }
  pause() {
    const n = el('panel', `<div class="card"><h2>暫停</h2><div class="keys">${this.keyHelp()}</div><div class="acts"><button data-a="res">繼續</button><button data-a="arms">角色與武器</button><button data-a="set">設定</button><button data-a="quit">回到標題</button></div></div>`);
    this.on(n, 'res', () => this.g.resume()); this.on(n, 'arms', () => this.arms(() => this.pause())); this.on(n, 'set', () => this.settings(() => this.pause())); this.on(n, 'quit', () => this.g.toTitle()); this.open(n, () => this.g.resume());
  }
  /** 同一個頭目死三次後的提醒 */
  tellsTip(name: string, done: () => void) {
    const n = el('panel', `<div class="card"><h2>${name}有點難？</h2><p>可以打開「招式預警」。頭目出招時，地上會畫出攻擊範圍，並提示該跳還是該避。\n\n之後也能在「設定」裡開關，難度也在那裡調整。</p><div class="acts"><button data-a="yes">打開預警</button><button data-a="no">不用，我可以</button></div></div>`);
    this.on(n, 'yes', () => { this.g.settings.tells = true; this.g.applySettings(); this.toast('招式預警已開啟'); done(); }); this.on(n, 'no', done); this.open(n, done);
  }
  note(title: string, text: string) { const n = el('panel', `<div class="card"><h2>${title}</h2><p>${text}</p><div class="acts"><button data-a="ok">闔上<span class="kb"> (Esc)</span></button></div></div>`); this.on(n, 'ok', () => this.g.resume()); this.open(n, () => this.g.resume()); }
  /** 鐘火：升級、歇息、離開各自獨立，坐下本身不會重置任何東西 */
  bonfire(rested = false) {
    const g = this.g, s = g.save, cost = levelCost(s.lv), can = s.embers >= cost;
    const up = (k: 'vig' | 'end' | 'str') => { const a = statsOf(s), b = statsOf({ ...s, [k]: s[k] + 1 }); return k === 'vig' ? `+${b.hp - a.hp}` : k === 'end' ? `+${b.stamina - a.stamina}` : `+${((b.atk - a.atk) * (1 + g.player.bonus.atk)).toFixed(3)}`; };
    const r = (k: 'vig' | 'end' | 'str', t: string, d: string) => `<div class="row"><span>${t} ${s[k]}<small>${d}</small></span><button data-a="${k}" ${can ? '' : 'disabled'}>提升</button></div>`;
    const n = el('panel', `<div class="card"><h2>鐘火</h2><div class="row"><span>等級 ${s.lv}</span><span>餘燼 ${s.embers}，下一級需要 ${cost}</span></div>${r('vig', '體魄', `最大生命 ${g.player.maxHp}，提升 ${up('vig')}`)}${r('end', '氣息', `最大耐力 ${g.player.maxStamina}，提升 ${up('end')}`)}${r('str', '劍勢', `攻擊倍率 ${g.player.atkMul.toFixed(2)}，提升 ${up('str')}`)}<div class="row"><span>${g.fps?.def.name ?? g.player.weapon.name}<small>${this.engraved()}</small></span><button data-a="arms">${g.fps ? '買槍、換槍與配件' : '武器與銘刻'}</button></div><div class="row"><span>歇息<small>${rested ? '已補滿生命與回復次數，敵人也回來了' : '補滿生命與回復次數，但小怪會全部重生'}</small></span><button data-a="rest" ${rested ? 'disabled' : ''}>歇息</button></div><div class="acts"><button data-a="ok">離開<span class="kb"> (Esc)</span></button>${reachedLevel(s) ? '<button data-a="map">前往其他關卡</button>' : ''}${unlocked(s) ? '<button data-a="cyc">多周目與強度</button>' : ''}</div></div>`);
    this.on(n, 'cyc', () => this.cycles(() => { this.bonfire(rested); this.over?.querySelector<HTMLElement>('[data-a=cyc]')?.focus(); }));
    this.on(n, 'map', () => this.map(() => { this.bonfire(rested); this.over?.querySelector<HTMLElement>('[data-a=map]')?.focus(); }));
    for (const k of ['vig', 'end', 'str'] as const) this.on(n, k, () => { g.levelUp(k); this.bonfire(rested); this.over?.querySelector<HTMLElement>(`[data-a="${k}"]:not(:disabled)`)?.focus(); });
    this.on(n, 'arms', () => this.arms(() => { this.bonfire(rested); this.over?.querySelector<HTMLElement>('[data-a=arms]')?.focus(); }, true)); this.on(n, 'rest', () => g.restAtBonfire()); this.on(n, 'ok', () => g.resume()); this.open(n, () => g.resume());
    if (rested) n.querySelector<HTMLElement>('[data-a=ok]')?.focus();
  }
  private engraved() { const s = this.g.save; if (this.g.fps) { const n = Object.values(this.g.fps.kit).map((p) => partName(this.g.fps!.id, p)); return n.length ? `配件：${n.join('、')}` : '沒有配件'; } const l = inscribed(s, equipped(s)); return l.length ? `銘刻：${l.map((r) => RUNES[r].ch).join('、')}` : '尚未銘刻'; }
  /** 角色頁：數值、武器、銘刻。選武器就是裝備，點符文刻上或抹去，每把武器各記各的 */
  /** fire 為真表示在鐘火旁，射擊模式只有這時能換槍 */
  arms(back: () => void, fire = false, look: { gun?: GunId; part?: PartId } = {}) {
    const g = this.g, s = g.save, p = g.player, id = equipped(s), W = WEAPONS[id], on = inscribed(s, id), max = runeSlots(s), have = RUNE_IDS.filter((r) => ownsRune(s, r));
    const hit = (n: 'light1' | 'heavy') => Math.round(W.attacks[n].dmg * p.atkMul * (n === 'heavy' ? 1 + p.bonus.heavy : 1));
    const stats: [string, string | number][] = [['等級', s.lv], ['體魄', s.vig], ['氣息', s.end], ['劍勢', s.str], ['生命', `${Math.ceil(p.hp)}／${p.maxHp}`], ['耐力', p.maxStamina], ['攻擊倍率', p.atkMul.toFixed(2)], ['輕擊傷害', hit('light1')], ['重擊傷害', hit('heavy')], ['格擋漏傷', W.guard.chip ? `${Math.round(W.guard.chip * 100)}%` : '無'], ['完美格擋', `${(W.guard.perfect + g.diff.perfect).toFixed(2)} 秒`], ['鐘火瓶', `${p.flasks}／${p.maxFlasks}`], ['餘燼', s.embers], ['下一級', levelCost(s.lv)]]; if (unlocked(s)) { const f = foeOf(s); stats.splice(1, 0, ['周目', cycleOf(s)], ['敵人生命', `×${f.hp}`], ['敵人傷害', `×${f.dmg}`]); }
    const F = g.fps, G = F?.def; if (G) { const at = stats.findIndex(([k]) => k === '輕擊傷害'); const pc = (v: number) => `${Math.round(v * 100)}%`, o = F!.mod; stats.splice(at, 4, ['每發／爆頭', `${G.pellets ? G.pellets + '×' : ''}${(G.dmg * p.atkMul).toFixed(1)}／${(G.dmg * G.head * p.atkMul).toFixed(1)}`], ['擊發', G.bolt ? '栓動' : G.pump ? '泵動' : G.semi ? '單發' : `連發 ${G.rpm}`], ['彈匣', o.mag], ['換彈', G.shell ? `每顆 ${F!.shellTime.toFixed(2)} 秒` : `${F!.quickTime.toFixed(1)}／空倉 ${F!.reloadTime.toFixed(1)} 秒`], ['開鏡', `${F!.adsTime.toFixed(2)} 秒`], ['垂直後座', pc(o.up)], ['水平後座', pc(o.side)], ['腰射擴散', pc(o.hip)], ['槍聲範圍', `${o.noise} 公尺`]); for (const k of ['體魄', '氣息', '劍勢', '攻擊倍率', '餘燼', '下一級']) { const j = stats.findIndex(([q]) => q === k); if (j >= 0) stats.splice(j, 1); } }
    const list = F ? GUN_IDS.map((w) => ownsGun(s, w) ? `<button data-g="${w}" ${w === F.id ? 'class="sel"' : fire ? '' : 'disabled'}>${GUNS[w].name}<small>${GUNS[w].kind}</small></button>` : `<button data-lg="${w}" class="shop${look.gun === w ? ' eyed' : ''}">${GUNS[w].name}<small>${GUN_PRICE[w]}</small></button>`).join('') : WEAPON_IDS.map((w) => ownsWeapon(s, w) ? `<button data-w="${w}" ${w === id ? 'class="sel"' : ''}>${WEAPONS[w].name}<small>${w === id ? '裝備中' : inscribed(s, w).map((r) => RUNES[r].ch).join('、') || '　'}</small></button>` : `<button disabled>未取得<small>擊敗${WEAPONS[w].bossName}</small></button>`).join('');
    const runes = have.map((r) => `<button data-r="${r}" class="${on.includes(r) ? 'sel' : ''}" ${!on.includes(r) && on.length >= max ? 'disabled' : ''}><b>${RUNES[r].ch}</b>${RUNES[r].text}</button>`).join('');
    // 還沒有的先點一下看說明和價錢，再按購買，手機才不會誤觸
    const pay = (n: number, no = '') => no ? `<em class="no">${no}</em>` : s.embers >= n ? `<button data-a="buy" class="buy">購買　${n} 餘燼</button>` : `<em class="no">${n} 餘燼，還差 ${n - s.embers}</em>`;
    // 射擊模式：每個槽一排，點一下就裝上
    const kit = F ? loadout(s, F.id) : {}, slots = F ? SLOT_IDS.map((k) => GUNS[F.id].no?.[k] ? `<div class="slot"><span>${SLOTS[k]}</span><small class="lock1">${GUNS[F.id].no![k]}</small></div>` : `<div class="slot"><span>${SLOTS[k]}</span><div><button data-p="${k}" class="${kit[k] ? '' : 'sel'}">${k === 'sight' && GUNS[F.id].scope ? GUNS[F.id].scope!.join('–') + ' 倍鏡' : k === 'mag' ? GUNS[F.id].mags[0] + ' 發' : '原廠'}</button>${PART_IDS.filter((q) => PARTS[q].slot === k && fits(F.id, q)).map((q) => ownsPart(s, q) ? `<button data-p="${k}" data-id="${q}" class="${kit[k] === q ? 'sel' : ''}">${partName(F.id, q)}</button>` : `<button data-lp="${q}" class="shop${look.part === q ? ' eyed' : ''}">${partName(F.id, q)}<i>${PART_PRICE[q]}</i></button>`).join('')}</div><small>${look.part && PARTS[look.part].slot === k && fits(F.id, look.part) ? `${PARTS[look.part].text}${pay(PART_PRICE[look.part])}` : kit[k] ? PARTS[kit[k]!].text : '　'}</small></div>`).join('') : '', left = missing(s);
    const V = look.gun ? GUNS[look.gun] : G ?? W;
    const n = el('panel', `<div class="card full"><div class="arms"><div><h2>角色</h2>${s.cheat ? `<div class="cheat">${CH.map(([k, t]) => `<span>${t} ${s[k]}</span><span><button data-c="${k}" data-n="-1">−</button><button data-c="${k}" data-n="1">＋</button><button data-c="${k}" data-n="10">＋10</button></span>`).join('')}</div>` : ''}<dl class="stats">${stats.filter(([k]) => !s.cheat || !['體魄', '氣息', '劍勢', '下一級'].includes(k)).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div><div><h2>${F ? '槍' : '武器'}</h2>${F ? `<p class="purse">餘燼 ${s.embers}</p>` : ''}<div class="list${F ? ' guns' : ''}">${list}</div>${F ? `<p style="margin-top:10px;font-size:13px">${fire ? '身上只能帶一把，出發前選好。' : '只能在鐘火換槍。配件隨時能換。'}</p>` : ''}</div><div class="info"><h3>${V.name}</h3><p>${V.desc}</p><dl><dt>特長</dt><dd>${V.trait}</dd><dt>弱點</dt><dd>${V.weak}</dd></dl>${look.gun ? `<p>${GUNS[look.gun].kind}，每發 ${(GUNS[look.gun].pellets ? GUNS[look.gun].pellets + '×' : '') + (GUNS[look.gun].dmg * p.atkMul).toFixed(1)}，彈匣 ${GUNS[look.gun].mags.filter(Boolean).join('／')} 發。</p><div class="paybar">${pay(GUN_PRICE[look.gun], fire ? '' : '在鐘火才能買槍')}</div>` : F ? `<div class="slots2">${slots}</div>${left ? `<p>標價的可以用餘燼買。寶箱和各關的大顆水晶有大筆餘燼。</p>` : ''}` : `<h3>銘刻 ${on.length}／${max}</h3>${have.length ? `<div class="runes">${runes}</div>` : '<p>還沒有符文。在各關找發青光的火焰。</p>'}`}</div></div><div class="acts"><button data-a="back">返回<span class="kb"> (Esc)</span></button></div></div>`);
    const again = (sel: string) => { this.arms(back, fire); this.over?.querySelector<HTMLElement>(sel)?.focus(); };
    const show = (l: typeof look, sel: string) => { this.arms(back, fire, l); const e = this.over?.querySelector<HTMLElement>('[data-a=buy]') ?? this.over?.querySelector<HTMLElement>(sel); e?.focus({ preventScroll: true }); e?.scrollIntoView?.({ block: 'nearest' }); };
    n.querySelectorAll<HTMLElement>('[data-lg]').forEach((b) => b.addEventListener('click', () => show({ gun: b.dataset.lg as GunId }, `[data-lg=${b.dataset.lg}]`)));
    n.querySelectorAll<HTMLElement>('[data-lp]').forEach((b) => b.addEventListener('click', () => show({ part: b.dataset.lp as PartId }, `[data-lp=${b.dataset.lp}]`)));
    this.on(n, 'buy', () => { if (g.buy(look)) { this.toast(look.gun ? `買下${GUNS[look.gun].kind}「${GUNS[look.gun].name}」` : `買下「${partName(F!.id, look.part!)}」，已裝上`); again(look.gun ? `[data-g=${look.gun}]` : `[data-id=${look.part}]`); } });
    n.querySelectorAll<HTMLElement>('[data-g]').forEach((b) => b.addEventListener('click', () => { F!.swap(b.dataset.g as GunId); again(`[data-g=${b.dataset.g}]`); }));
    n.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => b.addEventListener('click', () => { g.attach(F!.id, b.dataset.p as Slot, b.dataset.id as PartId | undefined); again(`[data-p=${b.dataset.p}]${b.dataset.id ? `[data-id=${b.dataset.id}]` : ':not([data-id])'}`); }));
    n.querySelectorAll<HTMLElement>('[data-w]').forEach((b) => b.addEventListener('click', () => { const w = b.dataset.w as typeof id; if (w !== id) g.equip(w); again(`[data-w=${w}]`); }));
    n.querySelectorAll<HTMLElement>('[data-r]').forEach((b) => b.addEventListener('click', () => { const r = b.dataset.r as (typeof have)[number]; g.inscribe(id, r); again(`[data-r=${r}]`); }));
    n.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.addEventListener('click', () => { g.cheatStat(b.dataset.c as 'vig', +b.dataset.n!); again(`[data-c=${b.dataset.c}][data-n="${b.dataset.n}"]`); }));
    this.on(n, 'back', back); this.open(n, back); n.querySelector<HTMLElement>('.list .sel')?.focus({ preventScroll: true });
  }
  /** 多周目：選第幾輪、敵人的生命與傷害倍率。倍率可以只套用到目前這一輪，隨時改 */
  private cycles(back: () => void, pick?: number, foe?: Foe, focus = '') {
    const g = this.g, s = g.save, cur = cycleOf(s), max = maxCycle(s), n = pick ?? (clearedOf(s) >= cur ? Math.min(max, cur + 1) : cur), f = foe ?? (n === cur ? foeOf(s) : preset(n)), now = foeOf(s);
    const step = (l: number[], v: number, d: number) => (d > 0 ? l.find((x) => x > v) : [...l].reverse().find((x) => x < v));
    const row = (t: string, d: string, k: string, v: string, lo: boolean, hi: boolean) => `<div class="row"><span>${t}<small>${d}</small></span><span class="step"><button data-s="${k}-" ${lo ? 'disabled' : ''}>−</button><b>${v}</b><button data-s="${k}+" ${hi ? 'disabled' : ''}>＋</button></span></div>`;
    const el0 = el('panel', `<div class="card"><h2>多周目與強度</h2><p class="hint">目前是 ${cur} 周目，敵人生命 ×${now.hp}、傷害 ×${now.dmg}</p>${row('周目', `最多可選到 ${max}。換周目會帶入建議倍率`, 'n', String(n), n <= 1, n >= max)}${row('敵人生命', '架式也會變高', 'hp', `×${f.hp}`, step(HP_STEPS, f.hp, -1) === undefined, step(HP_STEPS, f.hp, 1) === undefined)}${row('敵人傷害', '包含頭目與機關', 'dmg', `×${f.dmg}`, step(DMG_STEPS, f.dmg, -1) === undefined, step(DMG_STEPS, f.dmg, 1) === undefined)}<div class="row"><span>擊倒敵人的餘燼</span><span>×${reward(f).toFixed(2)}</span></div><p class="hint" style="margin-top:12px">開始新的一輪會回到第一關，頭目、小怪、閘門和地上的餘燼都會重來。等級、武器、符文與配件都保留。</p><div class="acts"><button data-a="go">從頭開始 ${n} 周目</button><button data-a="set">只改目前的強度</button><button data-a="back">返回</button></div></div>`);
    const again = (m: number, q: Foe | undefined, k: string) => { g.audio.play('ui'); this.cycles(back, m, q, k); };
    el0.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.s!, d = k.endsWith('+') ? 1 : -1; if (k[0] === 'n') again(n + d, n + d === cur ? now : preset(n + d), k); else if (k[0] === 'h') again(n, { ...f, hp: step(HP_STEPS, f.hp, d)! }, k); else again(n, { ...f, dmg: step(DMG_STEPS, f.dmg, d)! }, k); }));
    this.on(el0, 'go', () => g.newCycle(n, f)); this.on(el0, 'set', () => { g.tune(f); this.toast(`敵人生命 ×${f.hp}、傷害 ×${f.dmg}`); back(); }); this.on(el0, 'back', back); this.open(el0, back);
    if (focus) (el0.querySelector<HTMLElement>(`[data-s="${focus}"]:not(:disabled)`) ?? el0.querySelector<HTMLElement>('[data-a=go]'))?.focus();
  }
  /** 選關：去過的都能前往，打贏的頭目可以再戰 */
  private map(back: () => void) {
    const g = this.g, s = g.save, far = reachedLevel(s), title = g.mode === 'title', again = clearedOf(s) > 0;
    const n = el('panel', `<div class="card"><h2>選擇關卡</h2>${LEVELS.map((d, i) => { if (i > far) return `<div class="row"><span>？？？<small>還沒到過</small></span></div>`; const won = s.bosses.includes(BOSSES[i]), here = !title && i === s.level, boss = ENEMIES[BOSSES[i] as EnemyType].name; return `<div class="row"><span>${d.name}<small>${here ? '目前所在，' : ''}${boss}${won ? (again && !here ? '已擊敗，前往時會重生' : '已擊敗') : '還在等你'}</small></span><span class="slots">${won || again ? `<button data-go="${i}" data-re="1">直達頭目</button>` : ''}<button data-go="${i}">${here ? '從頭走' : '前往'}</button></span></div>`; }).join('')}<p class="hint" style="margin-top:12px">「前往」從那一關的起點走起，「直達頭目」從頭目前的鐘火開始。等級、武器和撿到的東西都會保留。掉在地上還沒撿回的餘燼會消失。</p><div class="acts"><button data-a="back">返回</button></div></div>`);
    n.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => { g.audio.play('ui'); g.travel(+b.dataset.go!, !!b.dataset.re); })); this.on(n, 'back', back); this.open(n, back);
  }
  /** 按鍵設定：點一格再按想要的鍵。同一個鍵只會屬於一個動作 */
  private bindings(back: () => void) {
    const g = this.g, k = g.input.keys;
    const n = el('panel', `<div class="card wide"><h2>按鍵設定</h2><p class="hint">點選一格，再按鍵盤或滑鼠鍵（含側鍵）。按 Delete 清除，Esc 取消。</p><div class="binds">${ACTIONS.map(([a, t]) => `<div class="row"><span>${t.split('，')[0]}</span><span class="slots">${[0, 1].map((i) => `<button data-b="${a}" data-i="${i}">${k[a][i] ? keyName(k[a][i]) : '＋'}</button>`).join('')}</span></div>`).join('')}</div><div class="acts"><button data-a="back">返回</button><button data-a="reset">恢復預設</button></div></div>`);
    const save = (a?: Action, i = 0) => { g.applySettings(); this.bindings(back); if (a) this.over?.querySelector<HTMLElement>(`[data-b=${a}][data-i="${i}"]`)?.focus(); };
    n.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.b as Action, i = +b.dataset.i!; b.textContent = '請按鍵…'; b.classList.add('wait');
      // 等這次點擊結束再開始接收，否則會把點選用的左鍵當成答案
      setTimeout(() => { if (!b.isConnected) return; g.input.capture = (code) => {
        g.input.capture = undefined; if (code === 'Escape') { save(a, i); return; }
        const next = structuredClone(k), del = code === 'Delete' || code === 'Backspace';
        if (!del) for (const [o, t] of ACTIONS) if (next[o].includes(code) && !(o === a)) { next[o] = next[o].filter((c) => c !== code); this.toast(`${keyName(code)} 原本是「${t.split('，')[0]}」，已改掉${next[o].length ? '' : '，該動作目前沒有按鍵'}`); }
        const slot = [next[a][0], next[a][1]].map((c) => (c === code ? undefined : c)); slot[i] = del ? undefined : code;
        next[a] = slot.filter((c): c is string => !!c); g.settings.keys = next;
        // 等按鍵放開後再重畫，免得 Enter／空白鍵又觸發按鈕
        setTimeout(() => save(a, i), 60);
      }; }, 0);
    }));
    this.on(n, 'reset', () => { delete g.settings.keys; save(); }); this.on(n, 'back', back); this.open(n, back);
  }
  crawl(title: string, lines: string[], btn: string, done: () => void) { const n = el('panel', `<div class="crawl">${title ? `<h2 style="font-weight:500;color:var(--gold)">${title}</h2>` : ''}${lines.map((l) => `<div>${l}</div>`).join('')}<div class="acts" style="justify-content:center"><button data-a="ok">${btn}</button></div></div>`); n.style.background = 'rgba(5,5,7,.9)'; this.on(n, 'ok', done); this.open(n); }
}
