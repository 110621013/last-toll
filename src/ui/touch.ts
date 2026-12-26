import type { Action } from '../config';
import { clamp } from '../core/math';
import { FPS } from '../core/save';
import type { Game } from '../game';

/** 動作、文字、直徑、距右、距下（px，會隨螢幕縮放） */
const BUTTONS: [Action, string, number, number, number][] = [
  ['light', '輕擊', 78, 22, 86], ['heavy', '重擊', 58, 22, 174], ['guard', '盾', 66, 112, 112], ['roll', '翻滾', 66, 104, 26],
  ['jump', '跳', 56, 32, 16], ['lock', '鎖定', 50, 94, 192], ['heal', '回復', 54, 186, 20], ['slide', '滑鏟', 54, 186, 20],
];
const R = 52;
/** 按著射擊或衝刺拖曳時，視角速度是平常滑動的幾倍 */
const DRAG = 0.8;

export const isTouch = () => matchMedia('(pointer: coarse)').matches;

/** 手機操作：左半邊浮動搖桿，右半邊拖曳視角，右下角動作鍵。碰到螢幕才會出現，改用滑鼠會自動收起 */
export class Touch {
  on = false;
  private layer = document.createElement('div');
  private stick = document.createElement('div');
  private heal!: HTMLElement; private aim!: HTMLElement;
  private move = { id: -1, x: 0, y: 0 };
  private look = { id: -1, x: 0, y: 0, acc: 0 };

  constructor(private g: Game) {
    const L = this.layer, i = g.input;
    L.className = 'touch hide';
    this.stick.className = 'stick hide'; this.stick.innerHTML = '<i></i>'; L.append(this.stick);
    const gun: Partial<Record<Action, string>> = { light: '射擊', heavy: '開鏡', guard: '換彈', roll: '衝刺' };
    for (const [a, t0, d, r0, b0] of BUTTONS) {
      if (a === (FPS ? 'lock' : 'slide')) continue;
      // 射擊模式沒有鎖定鍵，回復放到那個空位（開鏡和換彈之間），原本的位置讓給滑鏟
      const [r, b] = FPS && a === 'heal' ? [92, 190] : [r0, b0], t = (FPS && gun[a]) || t0;
      let at = [0, 0]; const e = document.createElement('div'); e.className = `tb ${a}`; e.textContent = t; e.style.cssText = `--d:${d};--r:${r};--b:${b}`;
      if (a === 'heal') this.heal = e; if (a === 'heavy') this.aim = e;
      e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); e.setPointerCapture(ev.pointerId); e.classList.add('dn'); i.press(a); at = [ev.clientX, ev.clientY]; });
      // 射擊模式：按著射擊或衝刺的手指可以直接拖曳視角，單指就能壓槍
      if (FPS && (a === 'light' || a === 'roll')) e.addEventListener('pointermove', (ev) => { if (!e.classList.contains('dn')) return; i.mx += (ev.clientX - at[0]) * 2.4 * DRAG; i.my += (ev.clientY - at[1]) * 1.8 * DRAG; at = [ev.clientX, ev.clientY]; });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => { e.classList.remove('dn'); i.release(a); });
      L.append(e);
    }
    const p = document.createElement('div'); p.className = 'tb menu'; p.textContent = '選單'; p.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (g.mode === 'play') g.pause(); }); L.append(p);
    const q = document.createElement('div'); q.className = 'tb menu status'; q.textContent = '角色'; q.addEventListener('pointerdown', (e) => { e.stopPropagation(); g.status(); }); L.append(q);
    // 擋掉瀏覽器補發的滑鼠事件，否則點畫面會變成揮劍
    L.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    L.addEventListener('pointerdown', (e) => {
      L.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * 0.45 && this.move.id < 0) { this.move = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.stick.classList.remove('hide'); this.stick.style.translate = `${e.clientX}px ${e.clientY}px`; this.knob(0, 0); }
      else if (this.look.id < 0) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, acc: 0 };
    });
    L.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.move.id) {
        const dx = e.clientX - this.move.x, dy = e.clientY - this.move.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
        this.knob(dx * k, dy * k); const m = clamp((d - 7) / (R - 14), 0, 1); i.stick.x = d ? (dx / d) * m : 0; i.stick.y = d ? (-dy / d) * m : 0;
      } else if (e.pointerId === this.look.id) {
        const l = this.look, dx = e.clientX - l.x, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY;
        i.mx += dx * 2.4; i.my += dy * 1.8;
        // 鎖定中左右滑動 = 換目標
        if (g.lock && Math.abs(l.acc += dx) > 55) { i.wheel = Math.sign(l.acc); l.acc = 0; }
      }
    });
    const end = (e: PointerEvent) => { if (e.pointerId === this.move.id) this.stop(); if (e.pointerId === this.look.id) this.look.id = -1; };
    L.addEventListener('pointerup', end); L.addEventListener('pointercancel', end);

    addEventListener('pointerdown', (e) => this.enable(e.pointerType !== 'mouse'), true);
    // 在標題或暫停時點任何地方就進全螢幕，收掉網址列和工具列（瀏覽器規定要有點擊才能進）
    addEventListener('click', () => { if (g.mode === 'title' || g.mode === 'pause') this.fullscreen(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.on && g.mode === 'play') g.pause(); });
    if (isTouch()) this.enable(true);
  }
  private knob(x: number, y: number) { (this.stick.firstElementChild as HTMLElement).style.translate = `${x}px ${y}px`; }
  private stop() { this.move.id = -1; this.g.input.stick.x = this.g.input.stick.y = 0; this.stick.classList.add('hide'); }
  private enable(on: boolean) { if (on === this.on) return; this.on = on; this.g.noLock = this.g.input.noMouse = on; document.body.classList.toggle('is-touch', on); if (!on) this.stop(); }
  mount(root: HTMLElement) { root.prepend(this.layer); }

  /** 標題畫面的全螢幕說明。iPhone 的瀏覽器都不支援，提了也沒用 */
  static get tip() { return document.fullscreenElement || /iPhone|iPod/.test(navigator.userAgent) ? '' : document.fullscreenEnabled ? '點一下畫面進入全螢幕。' : '這個 App 內建的瀏覽器不能全螢幕，改用 Chrome 開啟畫面會大很多。'; }
  /** 手機進入全螢幕並轉橫向。iPhone 不支援就維持原樣 */
  fullscreen() {
    if (!this.on || document.fullscreenElement) return;
    const o = screen.orientation as unknown as { lock?: (k: string) => Promise<void> };
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => o.lock?.('landscape')).catch(() => { /* 不支援 */ });
  }
  update() {
    const show = this.on && this.g.mode === 'play';
    if (!show && this.move.id >= 0) this.stop();
    if (!show) this.look.id = -1;
    this.layer.classList.toggle('hide', !show);
    if (show) { const t = `回復 ${this.g.player.flasks}`; if (this.heal.textContent !== t) this.heal.textContent = t; const F = this.g.fps; if (F && this.aim.textContent !== F.aimText) this.aim.textContent = F.aimText; }
  }
}
