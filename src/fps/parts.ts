import type { SaveData } from '../core/save';
import { RUNES, RUNE_IDS, picked, type RuneId } from '../weapons';
import type { GunId } from './guns';

/**
 * 射擊模式的配件。地圖上放符文的地方，在這個模式撿到的就是配件（id 仍是符文的 id，存檔格式不變）。
 * 魂系版的符文與銘刻在 weapons.ts，兩邊的效果互不相干。
 */
export type Slot = 'sight' | 'grip' | 'muzzle' | 'mag' | 'laser';
export const SLOTS: Record<Slot, string> = { sight: '瞄具', grip: '前握把', muzzle: '槍口', mag: '彈匣', laser: '戰術' };
export const SLOT_IDS = Object.keys(SLOTS) as Slot[];
export type PartId = 'reddot' | 'holo' | 'scope' | 'vertical' | 'triangle' | 'silencer' | 'hider' | 'comp' | 'mag45' | 'mag60' | 'red' | 'blue';
/** 倍率，沒寫就是 1；mag 是發數，noise 是槍聲會驚動小怪的距離（公尺） */
export interface Mods { ads: number; up: number; side: number; hip: number; move: number; reload: number; settle: number; aimPace: number; mag: number; noise: number; sight: number; flash: number; quiet: boolean; zoom: number }
const BASE: Mods = { ads: 1, up: 1, side: 1, hip: 1, move: 1, reload: 1, settle: 1, aimPace: 1, mag: 30, noise: 24, sight: 1.5, flash: 1, quiet: false, zoom: 1 };
type Part = { slot: Slot; name: string; text: string; rune: RuneId; m: Partial<Mods> };
export const PARTS: Record<PartId, Part> = {
  reddot: { slot: 'sight', name: '紅點鏡', text: '開鏡快很多', rune: 'r-keen', m: { ads: 1.75 } },
  holo: { slot: 'sight', name: '全息瞄準鏡', text: '開鏡較快，開鏡時走得更快', rune: 'r-iron', m: { ads: 1.45, aimPace: 0.45 } },
  scope: { slot: 'sight', name: '1–4 倍鏡', text: '開鏡時滾輪調整倍率，開鏡稍慢', rune: 'r-flow', m: { ads: 0.9, zoom: 4 } },
  vertical: { slot: 'grip', name: '垂直握把', text: '垂直後座 −28%', rune: 'r-tide', m: { up: 0.72 } },
  triangle: { slot: 'grip', name: '三角握把', text: '水平後座 −40%，開鏡略快', rune: 'r-wall', m: { side: 0.6, ads: 1.1 } },
  silencer: { slot: 'muzzle', name: '消音器', text: '槍聲只傳 7 公尺，小怪更晚發現你', rune: 'r-lung', m: { noise: 7, sight: 1, flash: 0.1, quiet: true, up: 0.95 } },
  hider: { slot: 'muzzle', name: '消焰器', text: '沒有槍口火光，準星恢復更快', rune: 'r-leap', m: { noise: 16, sight: 1.25, flash: 0.08, settle: 1.6 } },
  comp: { slot: 'muzzle', name: '補償器', text: '垂直後座 −20%、水平後座 −25%', rune: 'r-ash', m: { up: 0.8, side: 0.75, noise: 26 } },
  mag45: { slot: 'mag', name: '45 發彈匣', text: '開鏡慢 5%，換彈稍慢', rune: 'r-firm', m: { mag: 45, ads: 0.95, reload: 1.07 } },
  mag60: { slot: 'mag', name: '60 發彈匣', text: '開鏡慢 10%，換彈較慢', rune: 'r-life', m: { mag: 60, ads: 0.9, reload: 1.16 } },
  red: { slot: 'laser', name: '紅點雷射', text: '腰射擴散 −38%', rune: 'r-mend', m: { hip: 0.62 } },
  blue: { slot: 'laser', name: '藍點雷射', text: '腰射擴散 −20%，移動時再 −45%', rune: 'r-end', m: { hip: 0.8, move: 0.55 } },
};
export const PART_IDS = Object.keys(PARTS) as PartId[];
export const partOf = (r: string) => PART_IDS.find((p) => PARTS[p].rune === r);
export const ownsPart = (s: SaveData, p: PartId) => !!s.cheat || picked(s, PARTS[p].rune);
/** 隨機分配的條件：同一關的兩個配件不要是同一種槽 */
export const variedDrops = (d: Record<RuneId, RuneId>) => { const seen = new Set<string>(); for (const p of RUNE_IDS) { const k = `${RUNES[p].level}${PARTS[partOf(d[p])!].slot}`; if (seen.has(k)) return false; seen.add(k); } return true; };
/** 這把槍目前裝了什麼，壞掉或沒撿到的一律當成沒裝 */
export function loadout(s: SaveData, g: GunId): Partial<Record<Slot, PartId>> {
  const o: Partial<Record<Slot, PartId>> = {};
  for (const [k, p] of Object.entries(s.parts?.[g] ?? {})) if (p && Object.hasOwn(PARTS, p) && PARTS[p].slot === k && ownsPart(s, p)) o[k as Slot] = p;
  return o;
}
export function fit(s: SaveData, g: GunId, slot: Slot, p?: PartId) { const l = { ...loadout(s, g) }; if (p) l[slot] = p; else delete l[slot]; (s.parts ??= {})[g] = l; }
/** 撿到新配件：空著的槽直接裝上，兩把槍都裝 */
export function autoFit(s: SaveData, p: PartId) { for (const g of ['ak', 'm4'] as const) if (!loadout(s, g)[PARTS[p].slot]) fit(s, g, PARTS[p].slot, p); }
export function mods(s: SaveData, g: GunId): Mods {
  const o = { ...BASE };
  for (const p of Object.values(loadout(s, g))) for (const [k, v] of Object.entries(PARTS[p].m)) {
    if (k === 'mag' || k === 'noise' || k === 'sight' || k === 'zoom' || k === 'quiet') Object.assign(o, { [k]: v }); else (o as unknown as Record<string, number>)[k] *= v as number;
  }
  return o;
}
export const missing = (s: SaveData) => RUNE_IDS.length - PART_IDS.filter((p) => ownsPart(s, p)).length;
