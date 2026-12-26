import { defaultKeys, type Action, type Bindings } from '../config';

/** 鍵盤滑鼠輸入。press() 有緩衝：動作硬直中提早按，結束後會自動接上 */
export class Input {
  private down = new Set<string>();
  private buf = new Map<Action, number>();
  private virt = new Set<Action>();
  /** 虛擬搖桿，長度 0～1。x 向右、y 向前 */
  stick = { x: 0, y: 0 };
  mx = 0; my = 0; wheel = 0;
  enabled = false;
  /** 觸控時忽略瀏覽器補發的滑鼠事件 */
  noMouse = false;
  keys = defaultKeys();
  /** 設定鍵位時，下一個按鍵交給它，不進遊戲 */
  capture?: (code: string) => void;
  private swallow = 0;
  private map = new Map<string, Action[]>();
  constructor(readonly el: HTMLElement) {
    this.bind();
    // 擷取階段先攔下，選單和遊戲都不會收到
    addEventListener('keydown', (e) => { if (!this.capture) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.capture(e.code); }, true);
    addEventListener('mousedown', (e) => { if (!this.capture) return; e.preventDefault(); e.stopImmediatePropagation(); this.swallow = performance.now() + 600; this.capture('Mouse' + e.button); }, true);
    // 剛被當成設定值的那一下點擊，不要再觸發底下的按鈕
    addEventListener('click', (e) => { if (performance.now() < this.swallow) { this.swallow = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    // 側鍵預設是瀏覽器的上一頁／下一頁，整頁都擋掉
    for (const n of ['mousedown', 'mouseup', 'auxclick'] as const) addEventListener(n, (e) => { if (e.button >= 3) e.preventDefault(); }, true);
    addEventListener('keydown', (e) => {
      if (this.enabled && this.map.has(e.code)) e.preventDefault();
      if (!e.repeat) this.on(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('mousedown', (e) => { if (this.enabled && !this.noMouse) { this.on('Mouse' + e.button); if (e.button === 1) e.preventDefault(); } });
    addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button));
    addEventListener('mousemove', (e) => { if (this.enabled && !this.noMouse) this.move(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => { this.quiet = performance.now() + 90; this.pace = 0; this.odd = false; });
    addEventListener('wheel', (e) => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => this.clear());
  }
  private quiet = 0; private pace = 0; private odd = false;
  /**
   * 累積滑鼠位移，並濾掉假訊號。瀏覽器鎖定滑鼠時偶爾會送出一筆很大的位移（剛鎖定時也會），視角會突然甩開。
   * 單獨一筆遠大於前後的就丟掉；真的快速甩動會連續好幾筆都大，第二筆起照常採用。
   */
  move(x: number, y: number) {
    if (performance.now() < this.quiet) return;
    const m = Math.hypot(x, y); if (m > 110 && m > this.pace * 5 + 60 && !this.odd) { this.odd = true; return; }
    this.odd = m > 110 && this.odd; this.pace += (m - this.pace) * 0.35; this.mx += x; this.my += y;
  }
  /** 套用鍵位，沒設定的動作用預設值 */
  bind(custom?: Partial<Bindings>) {
    this.keys = { ...defaultKeys(), ...custom };
    // 滑鏟是後來才加的：如果玩家早就把預設的 C 給了別的動作，就讓給那個動作
    if (!custom?.slide) this.keys.slide = this.keys.slide.filter((k) => !Object.entries(this.keys).some(([a, ks]) => a !== 'slide' && ks.includes(k)));
    this.map.clear(); this.clear();
    for (const [a, ks] of Object.entries(this.keys)) for (const k of ks) this.map.set(k, [...(this.map.get(k) ?? []), a as Action]);
  }
  private on(code: string) {
    if (!this.enabled) return;
    this.down.add(code);
    for (const a of this.map.get(code) ?? []) this.buf.set(a, 0.28);
  }
  held(a: Action) { return this.virt.has(a) || this.keys[a].some((k) => this.down.has(k)); }
  peek(a: Action) { return (this.buf.get(a) ?? 0) > 0; }
  /** 有按下就消耗掉並回傳 true */
  take(a: Action) { if (!this.peek(a)) return false; this.buf.delete(a); return true; }
  /** 觸控按鈕按下，放開時呼叫 release */
  press(a: Action) { if (this.enabled) { this.virt.add(a); this.buf.set(a, 0.28); } }
  /** 測試用：模擬按鍵 */
  sim(a: Action, hold = false) { this.buf.set(a, 0.28); if (hold) this.down.add(this.keys[a][0]); }
  release(a: Action) { this.virt.delete(a); for (const k of this.keys[a]) this.down.delete(k); }
  tick(dt: number) { for (const [a, t] of this.buf) t - dt <= 0 ? this.buf.delete(a) : this.buf.set(a, t - dt); }
  clear() { this.down.clear(); this.virt.clear(); this.stick.x = this.stick.y = 0; this.buf.clear(); this.mx = this.my = this.wheel = 0; }
}
