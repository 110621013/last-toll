import { clamp } from '../core/math';

/** 每格邊長（公尺） */
export const CELL = 2;
export const BLOCKED = 999;
export const PIT_Y = -40;
export const STEP_UP = 0.45;
export const JUMP_UP = 1.1;

export type CellKind = 'wall' | 'floor' | 'pit';
export interface Cell {
  kind: CellKind;
  /** 沿 axis 方向的起點／終點高度；平地時兩者相同 */
  y0: number; y1: number; axis: 'x' | 'z';
  /** 牆的外觀高度 */
  top: number;
  mat: string;
  rough: number;
}
export interface Solid { x: number; z: number; r: number; /** 能擋子彈的高度 */ h?: number }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** 高度場地圖。碰撞、鏡頭、尋路、模型都用同一份資料。 */
export class Grid {
  cells: Cell[];
  blocked = new Set<number>();
  solids: Solid[] = [];
  /** 暫時消失的地板（第六關的機關） */
  gone = new Set<number>();
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number, wallTop: number, wallMat: string, rough: number) {
    this.w = w; this.h = h;
    this.cells = Array.from({ length: w * h }, () => ({ kind: 'wall', y0: 0, y1: 0, axis: 'x', top: wallTop, mat: wallMat, rough }));
  }
  idx(cx: number, cz: number) { return cz * this.w + cx; }
  cell(cx: number, cz: number): Cell | undefined {
    return cx < 0 || cz < 0 || cx >= this.w || cz >= this.h ? undefined : this.cells[this.idx(cx, cz)];
  }
  cellAt(x: number, z: number) { return this.cell(Math.floor(x / CELL), Math.floor(z / CELL)); }

  private inner(c: Cell, x: number, z: number, cx: number, cz: number) {
    if (c.y0 === c.y1) return c.y0;
    const t = c.axis === 'x' ? x / CELL - cx : z / CELL - cz;
    return c.y0 + (c.y1 - c.y0) * clamp(t, 0, 1);
  }
  /** 可站立高度；牆或關閉的門回傳 BLOCKED */
  heightAt(x: number, z: number): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const c = this.cell(cx, cz);
    if (!c || c.kind === 'wall') return BLOCKED;
    if (c.kind === 'pit') return PIT_Y;
    if (this.blocked.has(this.idx(cx, cz))) return BLOCKED;
    if (this.gone.has(this.idx(cx, cz))) return PIT_Y;
    return this.inner(c, x, z, cx, cz);
  }
  /** 視覺高度，給鏡頭和視線判定用 */
  visualAt(x: number, z: number): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const c = this.cell(cx, cz);
    if (!c) return 6;
    if (c.kind === 'pit' || this.gone.has(this.idx(cx, cz))) return PIT_Y;
    return c.kind === 'wall' ? c.top : this.inner(c, x, z, cx, cz);
  }

  /** 移動並沿牆滑動。noFall 讓敵人不會走下懸崖。回傳是否撞牆 */
  move(p: { x: number; y: number; z: number }, dx: number, dz: number, r: number, noFall: boolean): boolean {
    let hit = false;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    const sx = dx / steps, sz = dz / steps, k = r * 0.7;
    const ok = (x: number, z: number) => {
      const h = this.heightAt(x, z);
      return h <= p.y + STEP_UP && !(noFall && h < p.y - 0.8);
    };
    for (let i = 0; i < steps; i++) {
      if (sx) {
        const nx = p.x + sx, ex = nx + Math.sign(sx) * r;
        if (ok(ex, p.z) && ok(ex, p.z + k) && ok(ex, p.z - k)) p.x = nx; else hit = true;
      }
      if (sz) {
        const nz = p.z + sz, ez = nz + Math.sign(sz) * r;
        if (ok(p.x, ez) && ok(p.x + k, ez) && ok(p.x - k, ez)) p.z = nz; else hit = true;
      }
    }
    for (const s of this.solids) {
      const ox = p.x - s.x, oz = p.z - s.z, d = Math.hypot(ox, oz), m = s.r + r;
      if (d < m && d > 1e-4) {
        const nx = s.x + (ox / d) * m, nz = s.z + (oz / d) * m;
        if (ok(nx, nz)) { p.x = nx; p.z = nz; }
      }
    }
    return hit;
  }

  /** 投射物在這個位置會不會撞到東西：地形、關著的閘門、柱子箱子等擺設 */
  stops(x: number, y: number, z: number): boolean {
    if (this.visualAt(x, z) > y + 0.1 || this.blocked.has(this.idx(Math.floor(x / CELL), Math.floor(z / CELL)))) return true;
    for (const s of this.solids) if (s.h && Math.abs(x - s.x) < s.r && Math.abs(z - s.z) < s.r && Math.hypot(x - s.x, z - s.z) < s.r * 0.85 && y < this.visualAt(s.x, s.z) + s.h) return true;
    return false;
  }
  /** 一塊區域裡最常見的可站立高度，不會被中間的矮牆或石台影響 */
  groundOf(x: number, z: number, w: number, d: number): number {
    const n = new Map<number, number>();
    for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) { const h = this.heightAt((i + 0.5) * CELL, (j + 0.5) * CELL); if (h < 900 && h > PIT_Y) n.set(h, (n.get(h) ?? 0) + 1); }
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? this.visualAt((x + w / 2) * CELL, (z + d / 2) * CELL);
  }
  /** 兩點間是否沒有牆擋住視線 */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.6);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (this.visualAt(x, z) > ay + (by - ay) * t) return false;
      if (this.blocked.has(this.idx(Math.floor(x / CELL), Math.floor(z / CELL)))) return false;
    }
    return true;
  }
  /** 能否直線走過去 */
  walkable(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    let prev = this.heightAt(ax, az);
    for (let i = 1; i <= n; i++) {
      const h = this.heightAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
      if (Math.abs(h - prev) > 0.5) return false;
      prev = h;
    }
    return true;
  }

  private edge(cx: number, cz: number, dx: number, dz: number) {
    return this.heightAt((cx + 0.5 + dx * 0.49) * CELL, (cz + 0.5 + dz * 0.49) * CELL);
  }
  /** 從 (x,z) 出發的步數圖。mode=enemy 不跳不摔；mode=player 可跳上矮台、可往下跳 */
  flow(x: number, z: number, mode: 'enemy' | 'player', out?: Int16Array): Int16Array {
    const d = out ?? new Int16Array(this.w * this.h);
    d.fill(-1);
    const s = this.idx(Math.floor(x / CELL), Math.floor(z / CELL));
    if (s < 0 || s >= d.length) return d;
    const q = [s];
    d[s] = 0;
    for (let i = 0; i < q.length; i++) {
      const cx = q[i] % this.w, cz = (q[i] / this.w) | 0;
      for (const [dx, dz] of DIRS) {
        const n = this.cell(cx + dx, cz + dz);
        if (!n || n.kind !== 'floor') continue;
        const ni = this.idx(cx + dx, cz + dz);
        if (d[ni] >= 0) continue;
        const a = this.edge(cx, cz, dx, dz), b = this.edge(cx + dx, cz + dz, -dx, -dz);
        if (b >= BLOCKED) continue;
        const up = b - a;
        if (mode === 'enemy' ? Math.abs(up) > 0.5 : up > JUMP_UP) continue;
        d[ni] = d[q[i]] + 1;
        q.push(ni);
      }
    }
    return d;
  }
}
