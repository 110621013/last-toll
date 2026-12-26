import { CELL, Grid } from '../world/grid';

export type EnemyType = 'husk' | 'spear' | 'archer' | 'knight' | 'acolyte' | 'gravedigger' | 'severin' | 'elaine';
export type PropType = 'grave' | 'pillar' | 'stump' | 'tree' | 'rock' | 'crate' | 'banner' | 'candle' | 'statue' | 'arch' | 'pew';
export interface Spawn { type: EnemyType; x: number; z: number; yaw: number }
export interface Prop { type: PropType; x: number; z: number; y: number; rot: number; s: number }
export interface Gate { id: string; x: number; z: number; w: number; d: number; lx: number; lz: number }
export type ItemKind = 'shard' | 'stone' | 'embers';
export interface Item { id: string; kind: ItemKind; x: number; z: number; amount: number }
export interface Note { x: number; z: number; title: string; text: string }
export interface Rect { x: number; z: number; w: number; d: number }

export interface Theme {
  skyTop: number; skyLow: number; sun: number; sunPower: number; sunDir: [number, number, number];
  fog: number; fogDensity: number; hemiSky: number; hemiGround: number; hemiPower: number;
  mote: number; grass: number; exposure: number; backdrop: 'bell' | 'spires' | 'void';
}
export interface LevelDef {
  id: string; name: string; sub: string; intro: string[]; outro: string[];
  w: number; h: number; wallTop: number; wallMat: string; rough: number;
  theme: Theme;
  build(b: LevelBuilder): void;
}

/** 用「格」當座標蓋關卡（1 格 = 2 公尺，北方為 -z）。改關卡只要改 levels/ 裡的資料。 */
export class LevelBuilder {
  grid: Grid;
  enemies: Spawn[] = [];
  props: Prop[] = [];
  torches: { x: number; y: number; z: number }[] = [];
  gates: Gate[] = [];
  items: Item[] = [];
  notes: Note[] = [];
  spawn = { x: 0, z: 0, yaw: Math.PI };
  bonfire = { x: 0, z: 0 };
  bossDoor: Rect = { x: 0, z: 0, w: 0, d: 0 };
  arena: Rect = { x: 0, z: 0, w: 0, d: 0 };
  boss!: Spawn;
  exit = { x: 0, z: 0 };

  constructor(def: LevelDef) {
    this.grid = new Grid(def.w, def.h, def.wallTop, def.wallMat, def.rough);
    def.build(this);
  }
  private each(x: number, z: number, w: number, d: number, f: (c: Grid['cells'][number], x: number, z: number) => void) {
    for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) {
      const c = this.grid.cell(i, j);
      if (!c) throw new Error(`超出地圖範圍 (${i},${j})`);
      f(c, i, j);
    }
  }
  floor(x: number, z: number, w: number, d: number, y: number, mat: string) {
    this.each(x, z, w, d, (c) => { c.kind = 'floor'; c.y0 = c.y1 = y; c.mat = mat; });
  }
  /** 斜坡：a 是座標小的那端高度，b 是座標大的那端 */
  ramp(x: number, z: number, w: number, d: number, axis: 'x' | 'z', a: number, b: number, mat: string) {
    const n = axis === 'x' ? w : d;
    this.each(x, z, w, d, (c, i, j) => {
      const k = axis === 'x' ? i - x : j - z;
      c.kind = 'floor'; c.axis = axis; c.mat = mat;
      c.y0 = a + ((b - a) * k) / n; c.y1 = a + ((b - a) * (k + 1)) / n;
    });
  }
  pit(x: number, z: number, w: number, d: number) { this.each(x, z, w, d, (c) => { c.kind = 'pit'; }); }
  wall(x: number, z: number, w: number, d: number, top: number, mat: string, rough = 0) {
    this.each(x, z, w, d, (c) => { c.kind = 'wall'; c.top = top; c.mat = mat; c.rough = rough; });
  }
  /** 在既有地板外圍補一圈矮牆 */
  parapet(r: Rect, top: number, mat: string) {
    this.each(r.x - 1, r.z - 1, r.w + 2, r.d + 2, (c) => {
      if (c.kind !== 'floor') { c.kind = 'wall'; c.top = top; c.mat = mat; c.rough = 0; }
    });
  }
  enemy(type: EnemyType, x: number, z: number, yaw = 0) { this.enemies.push({ type, x: x * CELL, z: z * CELL, yaw }); }
  prop(type: PropType, x: number, z: number, rot = 0, s = 1) {
    const wx = x * CELL, wz = z * CELL, y = this.grid.visualAt(wx, wz);
    this.props.push({ type, x: wx, z: wz, y, rot, s });
    const r = ({ grave: 0.45, pillar: 0.65, stump: 0.65, tree: 0.4, rock: 0.8, crate: 0.6, statue: 0.8, pew: 0 } as Record<string, number>)[type];
    if (r) this.grid.solids.push({ x: wx, z: wz, r: r * s });
  }
  torch(x: number, z: number) {
    const wx = x * CELL, wz = z * CELL;
    this.torches.push({ x: wx, y: this.grid.visualAt(wx, wz), z: wz });
    this.grid.solids.push({ x: wx, z: wz, r: 0.2 });
  }
  /** 閘門佔 (x,z,w,d)，只能從 (lx,lz) 那側拉桿開啟 */
  gate(id: string, x: number, z: number, w: number, d: number, lx: number, lz: number) {
    this.gates.push({ id, x, z, w, d, lx: lx * CELL, lz: lz * CELL });
  }
  item(id: string, kind: ItemKind, x: number, z: number, amount = 1) { this.items.push({ id, kind, x: x * CELL, z: z * CELL, amount }); }
  note(x: number, z: number, title: string, text: string) { this.notes.push({ x: x * CELL, z: z * CELL, title, text }); }
}
