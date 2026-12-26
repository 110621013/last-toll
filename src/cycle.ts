import type { SaveData } from './core/save';

/** 敵人的倍率。hp 是生命（架式依平方根增加），dmg 是傷害 */
export interface Foe { hp: number; dmg: number }
/** 可以選的倍率，由小到大 */
export const HP_STEPS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20], DMG_STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5];
/** 各周目的建議倍率，第七周目之後維持最後一組 */
const PRESET: Foe[] = [{ hp: 1, dmg: 1 }, { hp: 2, dmg: 1.25 }, { hp: 3, dmg: 1.5 }, { hp: 4, dmg: 2 }, { hp: 6, dmg: 2 }, { hp: 8, dmg: 2.5 }, { hp: 10, dmg: 3 }];
export const preset = (n: number): Foe => ({ ...PRESET[Math.min(PRESET.length, Math.max(1, n)) - 1] });

export const cycleOf = (s: SaveData) => Math.max(1, Math.floor(Number(s.cycle)) || 1);
/** 破關過的最高周目，0 是還沒破關。舊存檔沒有這一欄，從打贏最終頭目的紀錄推算 */
export const clearedOf = (s: SaveData) => Math.max(0, Math.floor(Number(s.cleared)) || 0, s.bosses.includes('nameless') ? cycleOf(s) : 0);
export const unlocked = (s: SaveData) => !!s.cheat || clearedOf(s) > 0;
/** 最多能選到第幾周目 */
export const maxCycle = (s: SaveData) => (s.cheat ? Math.max(10, clearedOf(s) + 1) : clearedOf(s) + 1);
const safe = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(1, n)) : 1; };
/** 目前敵人的倍率，壞掉的值一律當 1 */
export const foeOf = (s: SaveData): Foe => ({ hp: safe(s.foe?.hp, 20), dmg: safe(s.foe?.dmg, 5) });
/** 敵人越強，餘燼越多 */
export const reward = (f: Foe) => 1 + (f.hp - 1) * 0.35 + (f.dmg - 1) * 0.5;
/** 開始第 n 周目：回到第一關，頭目、閘門、餘燼道具與鐘火重置；等級、武器、符文（配件）、碎片都保留 */
export function startCycle(s: SaveData, n: number, foe: Foe, emberIds: ReadonlySet<string>) {
  s.cleared = clearedOf(s); s.cycle = Math.min(Math.max(1, n), maxCycle(s)); s.foe = { hp: safe(foe.hp, 20), dmg: safe(foe.dmg, 5) };
  s.reached = Math.max(s.reached ?? 0, s.cleared ? 5 : s.level); s.level = 0; s.bosses = []; s.opened = []; s.camps = {}; s.deaths = {}; s.taken = s.taken.filter((i) => !emberIds.has(i));
}
