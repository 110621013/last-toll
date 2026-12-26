import { PLAYER_ATTACKS, type PlayerAttack, type PlayerAttackName } from './config';
import type { Weapon as Model } from './actors/rig';
import type { SaveData } from './core/save';
import { clearedOf } from './cycle';

export type WeaponId = 'sword' | 'shovel' | 'longsword' | 'handbell' | 'oar' | 'hammer';
type Attacks = Record<PlayerAttackName, PlayerAttack>;
export interface WeaponDef {
  name: string; desc: string; trait: string; weak: string;
  /** 打倒哪個頭目後取得；沒有就是一開始就有 */
  boss?: string; bossName?: string;
  model: Model; shield?: boolean;
  /** 雙手武器左手握在柄上的位置（沿武器方向，公尺） */
  leftHand?: number;
  attacks: Attacks;
  /** 格擋：漏過來的傷害比例、耐力消耗倍率、完美格擋時間（秒） */
  guard: { chip: number; stamina: number; perfect: number };
  /** 鎖定時和敵人表面保持的距離 */
  standoff: number;
  /** 重攻擊可按住蓄力：秒數與滿蓄力的傷害倍率 */
  charge?: { time: number; mul: number };
  /** 重攻擊與跳躍攻擊落地時的震波半徑，傷害為該招的 k 倍 */
  quake?: { r: number; k: number };
  /** 重攻擊途中能扛住的架式傷害上限 */
  armor?: number;
  /** 貼身（離敵人表面小於 d）時的傷害倍率 */
  close?: { d: number; mul: number };
  special?: 'riposte' | 'mark' | 'heat';
}
/** 特殊機制的數值 */
export const SPECIAL = {
  riposte: { time: 4, dmg: 1.7, posture: 1.5 },
  mark: { max: 5, time: 9, dmg: 13, posture: 12, reach: 15, speed: 17, life: 0.5 },
  heat: { perHit: 13, dmg: 0.45, hold: 3.2, cool: 24, vent: 60, burst: 62, r: 3.4, self: 0.16 },
};

type Row = [swing: PlayerAttack['swing'], wind: number, active: number, recover: number, dmg: number, posture: number, cost: number, range: number, arc: number, lunge: number, knock: number];
const atk = (r: Record<PlayerAttackName, Row>) => Object.fromEntries(Object.entries(r).map(([k, [swing, wind, active, recover, dmg, posture, cost, range, arc, lunge, knock]]) => [k, { swing, wind, active, recover, dmg, posture, cost, range, arc, lunge, knock }])) as Attacks;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: {
    name: '守鐘劍盾', desc: '守鐘人代代相傳的劍與盾。', trait: '盾能完全擋下傷害，格擋後接重擊是反擊。', weak: '沒有明顯弱點，也沒有特別突出的地方。',
    model: 'sword', shield: true, attacks: PLAYER_ATTACKS, guard: { chip: 0, stamina: 1, perfect: 0.18 }, standoff: 0.9,
  },
  shovel: {
    name: '掘墓鏟', desc: '歐恩用它埋了一輩子的人。最後一個，是他女兒。', trait: '按住重擊可以蓄力，途中不易被打斷，落地會震開周圍的敵人。', weak: '出手慢，格擋會漏傷害。',
    boss: 'gravedigger', bossName: '歐恩', model: 'shovel', leftHand: 0.42, guard: { chip: 0.2, stamina: 1.25, perfect: 0.16 }, standoff: 1.1, charge: { time: 0.8, mul: 1.75 }, quake: { r: 3.6, k: 0.5 }, armor: 40,
    attacks: atk({
      light1: ['slashR', 0.29, 0.15, 0.44, 30, 25, 18, 2.9, 2.5, 0.7, 2.6], light2: ['slashL', 0.27, 0.15, 0.44, 31, 25, 18, 2.9, 2.5, 0.7, 2.6], light3: ['overhead', 0.38, 0.13, 0.58, 46, 38, 23, 3.0, 1.5, 0.9, 3.6],
      heavy: ['slam', 0.56, 0.13, 0.7, 46, 46, 33, 2.9, 1.6, 1.0, 4.4], counter: ['scoop', 0.26, 0.15, 0.56, 44, 60, 22, 2.9, 1.8, 0.9, 5], jump: ['slam', 0.18, 0.2, 0.52, 42, 40, 22, 2.8, 1.8, 0.6, 3.6], dash: ['thrust', 0.24, 0.14, 0.56, 36, 30, 20, 3.3, 0.9, 2.2, 3.4],
    }),
  },
  longsword: {
    name: '無旗長劍', desc: '賽維爾折斷了旗，只留下這把劍守門。', trait: '完美格擋的時間較長，成功後 4 秒內的下一擊大幅強化。', weak: '沒有盾，普通格擋會漏掉三成傷害。',
    boss: 'severin', bossName: '賽維爾', model: 'knight', leftHand: -0.13, guard: { chip: 0.3, stamina: 1.35, perfect: 0.27 }, standoff: 1.1, special: 'riposte',
    attacks: atk({
      light1: ['slashR', 0.15, 0.12, 0.33, 19, 13, 12, 2.7, 2.4, 0.8, 1.5], light2: ['slashL', 0.14, 0.12, 0.33, 19, 13, 12, 2.7, 2.4, 0.8, 1.5], light3: ['thrust', 0.2, 0.12, 0.44, 28, 20, 15, 3.2, 0.9, 1.3, 2.4],
      heavy: ['overhead', 0.42, 0.12, 0.56, 37, 34, 27, 2.9, 1.4, 1.5, 3], counter: ['slashR', 0.16, 0.13, 0.44, 38, 52, 16, 2.9, 2.5, 1.2, 3], jump: ['overhead', 0.14, 0.2, 0.4, 33, 30, 17, 2.8, 1.7, 0.6, 2.8], dash: ['thrust', 0.16, 0.14, 0.44, 29, 20, 15, 3.4, 0.9, 2.8, 2.4],
    }),
  },
  handbell: {
    name: '伊蓮的手鐘', desc: '她用這口小鐘教你數拍子。', trait: '輕擊放出鐘波，在敵人身上留下鐘印，最多五層。重擊敲響，同時引爆所有鐘印。', weak: '直接傷害低，格擋很弱，被貼身時不好脫身。',
    boss: 'elaine', bossName: '伊蓮', model: 'handbell', guard: { chip: 0.4, stamina: 1.5, perfect: 0.16 }, standoff: 3.2, special: 'mark',
    attacks: atk({
      light1: ['slashR', 0.2, 0.12, 0.4, 9, 6, 11, 1.6, 2.2, 0, 0.8], light2: ['slashL', 0.2, 0.12, 0.4, 9, 6, 11, 1.6, 2.2, 0, 0.8], light3: ['cast', 0.28, 0.12, 0.48, 11, 8, 14, 1.6, 2.2, 0, 1],
      heavy: ['cast', 0.46, 0.14, 0.56, 16, 18, 22, 2.6, 6.3, 0, 4.2], counter: ['cast', 0.24, 0.14, 0.5, 18, 36, 16, 2.8, 6.3, 0, 5], jump: ['overhead', 0.14, 0.2, 0.42, 24, 24, 16, 2.4, 1.8, 0.4, 2.8], dash: ['thrust', 0.18, 0.14, 0.46, 18, 16, 14, 2.4, 1, 2.2, 2.4],
    }),
  },
  oar: {
    name: '擺渡長槳', desc: '墨倫握了七年，一次也沒有划出去。', trait: '攻擊距離最長，一次掃到一整片。跳躍攻擊特別重，落地帶起水浪。', weak: '敵人貼得太近時，傷害只剩六成。',
    boss: 'moren', bossName: '墨倫', model: 'oar', leftHand: 0.45, guard: { chip: 0.25, stamina: 1.2, perfect: 0.16 }, standoff: 2.0, close: { d: 1.15, mul: 0.6 },
    attacks: atk({
      light1: ['slashR', 0.25, 0.15, 0.42, 27, 19, 16, 3.7, 2.9, 0.4, 2.8], light2: ['slashL', 0.24, 0.15, 0.42, 27, 19, 16, 3.7, 2.9, 0.4, 2.8], light3: ['thrust', 0.28, 0.13, 0.5, 35, 26, 18, 4.3, 0.8, 0.8, 3.6],
      heavy: ['sweep', 0.5, 0.16, 0.64, 41, 38, 30, 3.9, 3.6, 0.5, 5], counter: ['row', 0.24, 0.15, 0.52, 40, 56, 20, 3.8, 2.4, 0.5, 5], jump: ['slam', 0.16, 0.22, 0.5, 58, 48, 24, 3.6, 1.9, 0.8, 4], dash: ['thrust', 0.2, 0.14, 0.52, 32, 24, 18, 4.3, 0.8, 2.2, 3],
    }),
  },
  hammer: {
    name: '熔心鎚', desc: '赫爾嘉鑄鐘的鎚。每個名字，她都記得。', trait: '每次命中都會升溫，越燙傷害越高。熱度過六成時，重擊會把熱度炸開。', weak: '燒到滿還不放掉，會炸傷自己。',
    boss: 'helga', bossName: '赫爾嘉', model: 'hammer', leftHand: 0.4, guard: { chip: 0.2, stamina: 1.25, perfect: 0.16 }, standoff: 1.1, armor: 34, special: 'heat',
    attacks: atk({
      light1: ['slashR', 0.3, 0.15, 0.46, 26, 25, 18, 2.7, 2.4, 0.7, 3], light2: ['slashL', 0.28, 0.15, 0.46, 27, 25, 18, 2.7, 2.4, 0.7, 3], light3: ['overhead', 0.4, 0.13, 0.6, 38, 38, 23, 2.8, 1.5, 0.9, 4],
      heavy: ['slam', 0.58, 0.13, 0.72, 48, 50, 33, 2.8, 1.6, 1.1, 4.6], counter: ['bash', 0.24, 0.15, 0.54, 40, 62, 21, 2.7, 2, 1, 5], jump: ['slam', 0.18, 0.2, 0.52, 42, 42, 22, 2.7, 1.8, 0.6, 4], dash: ['overhead', 0.26, 0.14, 0.56, 36, 32, 20, 2.8, 1.4, 2.2, 3.6],
    }),
  },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

export interface Bonus { atk: number; heavy: number; jump: number; crit: number; posture: number; hp: number; stamina: number; regen: number; guard: number; roll: number; heal: number; embers: number }
/** level 是放在第幾關（0 起算）。id 也是地圖道具的 id */
export const RUNES = {
  'r-keen': { ch: '鋒', text: '攻擊力 +10%', level: 0, b: { atk: 0.1 } },
  'r-firm': { ch: '震', text: '架式傷害 +20%', level: 0, b: { posture: 0.2 } },
  'r-wall': { ch: '壁', text: '格擋消耗耐力 −25%', level: 1, b: { guard: 0.25 } },
  'r-lung': { ch: '息', text: '最大耐力 +20', level: 1, b: { stamina: 20 } },
  'r-flow': { ch: '湧', text: '耐力恢復速度 +20%', level: 2, b: { regen: 0.2 } },
  'r-mend': { ch: '癒', text: '鐘火瓶回復量 +25%', level: 2, b: { heal: 0.25 } },
  'r-tide': { ch: '潮', text: '翻滾消耗耐力 −25%', level: 3, b: { roll: 0.25 } },
  'r-leap': { ch: '躍', text: '跳躍攻擊傷害 +30%', level: 3, b: { jump: 0.3 } },
  'r-iron': { ch: '沉', text: '重攻擊傷害 +20%', level: 4, b: { heavy: 0.2 } },
  'r-ash': { ch: '燼', text: '擊倒敵人的餘燼 +25%', level: 4, b: { embers: 0.25 } },
  'r-life': { ch: '命', text: '最大生命 +35', level: 5, b: { hp: 35 } },
  'r-end': { ch: '終', text: '處決傷害 +35%', level: 5, b: { crit: 0.35 } },
} satisfies Record<string, { ch: string; text: string; level: number; b: Partial<Bonus> }>;
export type RuneId = keyof typeof RUNES;
export const RUNE_IDS = Object.keys(RUNES) as RuneId[];
export const RUNE_SLOTS = 2;

/** 到過最遠的關卡（0 起算）。舊存檔沒有 reached，就從目前關卡和打贏的頭目推算 */
export const reachedLevel = (s: SaveData): number => Math.min(5, Math.max(s.cheat ? 5 : 0, s.level, s.reached ?? 0, ...s.bosses.map((b) => (b === 'nameless' ? 5 : WEAPON_IDS.findIndex((w) => WEAPONS[w].boss === b)))));
/** 選關。refight 會讓那一關的頭目回來；已經拿到的武器、符文和到過的關卡都不受影響 */
export function travelTo(s: SaveData, i: number, boss: string, refight: boolean) { s.cleared = clearedOf(s); s.reached = reachedLevel(s); s.level = Math.min(i, s.reached); if (refight) s.bosses = s.bosses.filter((b) => b !== boss); }
/** 取得與否直接看存檔原有的頭目與道具紀錄，不另外存一份，舊存檔才不會對不上 */
export const ownsWeapon = (s: SaveData, id: WeaponId) => !!s.cheat || !WEAPONS[id].boss || s.bosses.includes(WEAPONS[id].boss!) || reachedLevel(s) >= WEAPON_IDS.indexOf(id);
/** taken 記的是「撿過哪個點」，再查這趟旅程那個點放了什麼 */
export const dropAt = (s: SaveData, spot: RuneId): RuneId => { const r = s.drops?.[spot]; return r && Object.hasOwn(RUNES, r) ? r : spot; };
export const picked = (s: SaveData, id: RuneId) => RUNE_IDS.some((p) => dropAt(s, p) === id && s.taken.includes(p));
/**
 * 替這趟旅程打散符文（射擊模式是配件）。已經撿過的點維持原樣，只有還沒撿的會互換，所以舊存檔不會掉東西。
 * good 可以拒絕不理想的結果，試太多次就直接採用。
 */
export function rollDrops(s: SaveData, rnd: () => number = Math.random, good: (d: Record<RuneId, RuneId>) => boolean = () => true): boolean {
  if (s.drops) return false;
  const free = RUNE_IDS.filter((p) => !s.taken.includes(p)), all = Object.fromEntries(RUNE_IDS.map((p) => [p, p])) as Record<RuneId, RuneId>;
  for (let k = 0; k < 300; k++) { const l = [...free]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } free.forEach((p, i) => (all[p] = l[i])); if (good(all)) break; }
  s.drops = all; s.seed = 1 + Math.floor(rnd() * 1e9); return true;
}
export const ownsRune = (s: SaveData, id: RuneId) => !!s.cheat || picked(s, id);
/** 可刻的數量，作弊模式不限 */
export const runeSlots = (s: SaveData) => (s.cheat ? RUNE_IDS.length : RUNE_SLOTS);
export const equipped = (s: SaveData): WeaponId => (s.weapon && Object.hasOwn(WEAPONS, s.weapon) && ownsWeapon(s, s.weapon) ? s.weapon : 'sword');
export const inscribed = (s: SaveData, id: WeaponId): RuneId[] => (s.runes?.[id] ?? []).filter((r) => Object.hasOwn(RUNES, r) && ownsRune(s, r)).slice(0, runeSlots(s));
export function bonus(s: SaveData): Bonus {
  const o: Bonus = { atk: 0, heavy: 0, jump: 0, crit: 0, posture: 0, hp: 0, stamina: 0, regen: 0, guard: 0, roll: 0, heal: 0, embers: 0 };
  for (const r of inscribed(s, equipped(s))) for (const [k, v] of Object.entries(RUNES[r].b)) o[k as keyof Bonus] += v;
  return o;
}
/** 刻上或抹去；刻滿時不動作並回傳 false */
export function toggleRune(s: SaveData, id: WeaponId, r: RuneId): boolean {
  const cur = inscribed(s, id);
  if (!cur.includes(r) && (cur.length >= runeSlots(s) || !ownsRune(s, r))) return false;
  (s.runes ??= {})[id] = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r];
  return true;
}
/** 沒有武器欄位的舊存檔：走過的關卡回不去，那裡的符文直接補給玩家。其餘進度原封不動 */
export function upgradeSave(s: SaveData): { save: SaveData; weapons: number; runes: number } | null {
  if (s.weapon) return null;
  const add = RUNE_IDS.filter((r) => RUNES[r].level < s.level && !s.taken.includes(r));
  const save: SaveData = { ...s, taken: [...s.taken, ...add], weapon: 'sword', runes: {} };
  return { save, weapons: WEAPON_IDS.filter((w) => w !== 'sword' && ownsWeapon(save, w)).length, runes: add.length };
}
