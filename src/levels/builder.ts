import type { ArtStyle } from '../style';
import { CELL, Grid } from '../world/grid';
import type { ChestId } from '../fps/guns';
import type { RuneId } from '../weapons';

export type EnemyType = 'husk' | 'spear' | 'archer' | 'knight' | 'acolyte' | 'gravedigger' | 'severin' | 'elaine' | 'drowned' | 'crab' | 'jelly' | 'smith' | 'slag' | 'slaglet' | 'pourer' | 'echo' | 'faceless' | 'chime' | 'moren' | 'helga' | 'nameless';
export type PropType = 'grave' | 'pillar' | 'stump' | 'tree' | 'rock' | 'crate' | 'banner' | 'candle' | 'statue' | 'arch' | 'pew' | 'boat' | 'post' | 'anvil' | 'crucible' | 'bellshard' | 'lantern' | 'willow' | 'gear' | 'pipe' | 'door' | 'stair' | 'chair';
export interface Spawn { type: EnemyType; x: number; z: number; yaw: number; /** 埋在地下，靠近才爬出來 */ buried?: boolean }
/** 機關的範圍（格）。phase 0～1 錯開同一類機關的節奏，見 world/traps.ts */
export interface Trap { kind: 'volley' | 'vent' | 'bell' | 'tide' | 'fade'; x: number; z: number; w: number; d: number; phase: number }
export interface Prop { type: PropType; x: number; z: number; y: number; rot: number; s: number }
export interface Gate { id: string; x: number; z: number; w: number; d: number; lx: number; lz: number }
export type ItemKind = 'shard' | 'stone' | 'embers' | 'rune';
export interface Item { id: string; kind: ItemKind; x: number; z: number; amount: number }
/** 射擊模式的寶箱。yaw 是箱口的朝向 */
export interface Chest { id: ChestId; x: number; z: number; yaw: number }
export interface Note { x: number; z: number; title: string; text: string }
export interface Rect { x: number; z: number; w: number; d: number }

export interface Theme {
  /** 畫風，預設寫實石材 */
  style?: ArtStyle;
  /** 遠處褪成鉛筆線的程度 0～1，逐關增加 */
  fade?: number;
  /** 牆頂與牆面的建築樣式，預設扶壁與垛口 */
  trim?: 'roof' | 'forge' | 'none';
  skyTop: number; skyLow: number; sun: number; sunPower: number; sunDir: [number, number, number];
  fog: number; fogDensity: number; hemiSky: number; hemiGround: number; hemiPower: number;
  mote: number; grass: number; exposure: number; backdrop: 'bell' | 'spires' | 'void' | 'lake' | 'forge' | 'origin';
}
export interface LevelDef {
  id: string; name: string; sub: string; intro: string[]; outro: string[];
  /** 舊區域（最後一段，含頭目場）的高度。新區域接在它南邊，遠景以它為準 */
  core: number;
  w: number; h: number; wallTop: number; wallMat: string; rough: number;
  theme: Theme;
  /** 深淵裡的液面高度與顏色，掉進去就死 */
  liquid?: { y: number; color: number; glow: number };
  /** 環境音根音（Hz） */
  root: number;
  /** 關底互動的文字 */
  exitText?: string;
  build(b: LevelBuilder): void;
}

/** 符文與餘燼在同一關內互換位置。用的都是原本就驗證過走得到的點，瓶子碎片和磨刃石不動 */
export function shuffleItems(items: Item[], seed: number) {
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const l = items.filter((i) => i.kind === 'rune' || i.kind === 'embers'), at = l.map(({ x, z }) => ({ x, z })); for (let i = at.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [at[i], at[j]] = [at[j], at[i]]; } l.forEach((i, k) => Object.assign(i, at[k]));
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
  /** 只有射擊模式會擺出來，一般模式完全看不到也碰不到 */
  chests: Chest[] = [];
  traps: Trap[] = [];
  /** 目前正在蓋的區段往南移多少格。設定後，下面所有方法的 z 都是區段內的座標 */
  oz = 0;
  /** 所有鐘火，由南到北。第一個就是 bonfire */
  camps: { x: number; z: number }[] = [];
  spawn = { x: 0, z: 0, yaw: Math.PI };
  bonfire = { x: 0, z: 0 };
  bossDoor: Rect = { x: 0, z: 0, w: 0, d: 0 };
  arena: Rect = { x: 0, z: 0, w: 0, d: 0 };
  boss!: Spawn;
  exit = { x: 0, z: 0 };

  constructor(def: LevelDef) {
    this.grid = new Grid(def.w, def.h, def.wallTop, def.wallMat, def.rough);
    def.build(this); this.oz = 0; this.camps.unshift(this.bonfire);
  }
  private each(x: number, z: number, w: number, d: number, f: (c: Grid['cells'][number], x: number, z: number) => void) {
    z += this.oz; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) {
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
      const k = axis === 'x' ? i - x : j - z - this.oz;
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
  enemy(type: EnemyType, x: number, z: number, yaw = 0) { this.enemies.push({ type, x: x * CELL, z: (z + this.oz) * CELL, yaw }); }
  /** 埋在地下的伏兵 */
  buried(type: EnemyType, x: number, z: number, yaw = 0) { this.enemies.push({ type, x: x * CELL, z: (z + this.oz) * CELL, yaw, buried: true }); }
  trap(kind: Trap['kind'], x: number, z: number, w: number, d: number, phase = 0) { if (kind === 'fade') this.each(x, z, w, d, (c) => { c.mat = 'ghost'; }); this.traps.push({ kind, x, z: z + this.oz, w, d, phase }); }
  /** 起點：人與第一個鐘火 */
  start(x: number, z: number) { this.spawn = { x: x * CELL, z: (z + this.oz) * CELL, yaw: Math.PI }; this.bonfire = { x: x * CELL, z: (z - 2.2 + this.oz) * CELL }; }
  /** 中途的鐘火，由南到北依序加 */
  camp(x: number, z: number) { this.camps.push({ x: x * CELL, z: (z + this.oz) * CELL }); }
  prop(type: PropType, x: number, z: number, rot = 0, s = 1) {
    const wx = x * CELL, wz = (z + this.oz) * CELL, y = this.grid.visualAt(wx, wz);
    this.props.push({ type, x: wx, z: wz, y, rot, s });
    const r = ({ grave: 0.45, pillar: 0.65, stump: 0.65, tree: 0.4, rock: 0.8, crate: 0.6, statue: 0.8, pew: 0, boat: 0.9, post: 0.25, anvil: 0.6, crucible: 0.9, bellshard: 1.3, lantern: 0.3, willow: 0.4, gear: 0.5, pipe: 0.5, door: 0.25, stair: 1.1, chair: 0.35 } as Record<string, number>)[type];
    const h = ({ grave: 1.1, pillar: 5.4, stump: 1.6, tree: 3, rock: 1, crate: 1.2, statue: 3.8, boat: 0.6, anvil: 1, crucible: 1.2, bellshard: 2.2, willow: 3.2, gear: 2.4, pipe: 2.4, stair: 1 } as Record<string, number>)[type];
    if (r) this.grid.solids.push({ x: wx, z: wz, r: r * s, h: h && h * s });
    // 拱門擋的是兩隻腳，中間要能走
    if (type === 'arch') for (const k of [-4.4, 4.4]) this.grid.solids.push({ x: wx + Math.cos(rot) * k * s, z: wz - Math.sin(rot) * k * s, r: 0.6 * s, h: 5.2 * s });
  }
  torch(x: number, z: number) {
    const wx = x * CELL, wz = (z + this.oz) * CELL;
    this.torches.push({ x: wx, y: this.grid.visualAt(wx, wz), z: wz });
    this.grid.solids.push({ x: wx, z: wz, r: 0.2 });
  }
  /** 閘門佔 (x,z,w,d)，只能從 (lx,lz) 那側拉桿開啟 */
  gate(id: string, x: number, z: number, w: number, d: number, lx: number, lz: number) {
    this.gates.push({ id, x, z: z + this.oz, w, d, lx: lx * CELL, lz: (lz + this.oz) * CELL });
  }
  item(id: string, kind: ItemKind, x: number, z: number, amount = 1) { this.items.push({ id, kind, x: x * CELL, z: (z + this.oz) * CELL, amount }); }
  rune(id: RuneId, x: number, z: number) { this.item(id, 'rune', x, z); }
  /** 寶箱放在一格的角落，自動靠牆、背對牆 */
  chest(id: ChestId, x: number, z: number) {
    z += this.oz;
    const wall = ([i, j]: number[]) => this.grid.cell(x + i, z + j)?.kind !== 'floor', side = [[0, -1], [1, 0], [-1, 0], [0, 1]], back = side.find(wall) ?? side[0], other = side.find((s) => s[0] * back[0] + s[1] * back[1] === 0 && wall(s)) ?? [0, 0];
    // 岩壁腳邊會堆石頭，箱子要往外放才不會被埋住
    const k = this.grid.cell(x + back[0], z + back[1])?.mat === 'rock' ? -0.9 : 1; this.chests.push({ id, x: (x + 0.5) * CELL + (back[0] * 0.5 + other[0] * 0.35) * k, z: (z + 0.5) * CELL + (back[1] * 0.5 + other[1] * 0.35) * k, yaw: Math.atan2(-back[0], -back[1]) });
  }
  note(x: number, z: number, title: string, text: string) { this.notes.push({ x: x * CELL, z: (z + this.oz) * CELL, title, text }); }
}
