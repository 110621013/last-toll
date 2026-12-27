/** 手機的省電與降溫：限制幀率，跟不上時自動降解析度。純計算，不碰畫面 */
export class Pace {
  /** 解析度倍率，由清楚到省 */
  static readonly STEPS = [1, 0.85, 0.7, 0.58];
  private due = 0; private avg = 0; private slow = 0; private good = 0; private raised = -1e9; private best = 0; private level = 0;
  get scale() { return Pace.STEPS[this.level]; }

  /** 這次螢幕更新要不要畫。高更新率螢幕會跳過多的，避免白白發熱 */
  ready(t: number, fps: number): boolean {
    if (t < this.due - 1.5) return false;
    this.due = Math.max(this.due + 1000 / fps, t); return true;
  }
  /** 回報兩幀實際間隔（毫秒）。回傳 true 表示解析度要換。降得快、升得慢；升了又撐不住就不再試，免得來回跳 */
  report(ms: number, fps: number, t: number): boolean {
    if (ms > 250) return false;
    const gap = 1000 / fps; this.avg = this.avg ? this.avg * 0.95 + ms * 0.05 : gap;
    this.slow = this.avg > gap * 1.3 ? this.slow + ms : 0; this.good = this.avg < gap * 1.1 ? this.good + ms : 0;
    if (this.slow > 1500 && this.level < Pace.STEPS.length - 1) { if (t - this.raised < 30000) this.best = this.level + 1; this.level++; this.avg = this.slow = this.good = 0; return true; }
    if (this.good > 25000 && this.level > this.best) { this.level--; this.raised = t; this.avg = this.slow = this.good = 0; return true; }
    return false;
  }
}
