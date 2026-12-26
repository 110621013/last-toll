import { KEYS, type Action } from '../config';

/** 鍵盤滑鼠輸入。press() 有緩衝：動作硬直中提早按，結束後會自動接上 */
export class Input {
  private down = new Set<string>();
  private buf = new Map<Action, number>();
  mx = 0; my = 0; wheel = 0;
  enabled = false;
  private map = new Map<string, Action[]>();
  constructor(readonly el: HTMLElement) {
    for (const [a, ks] of Object.entries(KEYS)) for (const k of ks) this.map.set(k, [...(this.map.get(k) ?? []), a as Action]);
    addEventListener('keydown', (e) => {
      if (this.enabled && this.map.has(e.code)) e.preventDefault();
      if (!e.repeat) this.on(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('mousedown', (e) => { if (this.enabled) { this.on('Mouse' + e.button); if (e.button === 1) e.preventDefault(); } });
    addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button));
    addEventListener('mousemove', (e) => { if (this.enabled) { this.mx += e.movementX; this.my += e.movementY; } });
    addEventListener('wheel', (e) => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => this.clear());
  }
  private on(code: string) {
    if (!this.enabled) return;
    this.down.add(code);
    for (const a of this.map.get(code) ?? []) this.buf.set(a, 0.28);
  }
  held(a: Action) { return KEYS[a].some((k) => this.down.has(k)); }
  peek(a: Action) { return (this.buf.get(a) ?? 0) > 0; }
  /** 有按下就消耗掉並回傳 true */
  take(a: Action) { if (!this.peek(a)) return false; this.buf.delete(a); return true; }
  /** 測試用：模擬按鍵 */
  sim(a: Action, hold = false) { this.buf.set(a, 0.28); if (hold) this.down.add(KEYS[a][0]); }
  release(a: Action) { for (const k of KEYS[a]) this.down.delete(k); }
  tick(dt: number) { for (const [a, t] of this.buf) t - dt <= 0 ? this.buf.delete(a) : this.buf.set(a, t - dt); }
  clear() { this.down.clear(); this.buf.clear(); this.mx = this.my = this.wheel = 0; }
}
