import type { Bindings, Difficulty } from '../config';
import type { ChestId, GunId } from '../fps/guns';
import type { PartId, Slot } from '../fps/parts';
import type { RuneId, WeaponId } from '../weapons';

export interface SaveData {
  level: number; embers: number; lv: number; vig: number; end: number; str: number;
  shards: number; stones: number; opened: string[]; taken: string[]; bosses: string[];
  /** 裝備中的武器與各武器的銘刻。舊存檔沒有這兩欄，見 weapons.ts 的 upgradeSave */
  weapon?: WeaponId; runes?: Partial<Record<WeaponId, RuneId[]>>;
  /** 射擊模式：每把槍裝的配件 */
  parts?: Partial<Record<GunId, Partial<Record<Slot, PartId>>>>;
  /** 這趟旅程的隨機分配：地圖上的符文點 → 實際撿到哪一枚；seed 決定道具在關內的位置。沒有就是照預設 */
  drops?: Partial<Record<RuneId, RuneId>>; seed?: number;
  /** 射擊模式：用餘燼買到的槍與配件。沒有這一欄是舊存檔，見 fps/shop.ts 的 openShop */
  shop?: { guns: GunId[]; parts: PartId[] };
  /** 舊版每個寶箱裡是哪把槍，只用來換算舊存檔有哪些槍 */
  chests?: Partial<Record<ChestId, GunId>>;
  /** 到過最遠的關卡。level 是目前所在，選關回頭時會比較小。讀取一律用 reachedLevel() */
  reached?: number;
  /** 第幾周目、破關過的最高周目、敵人倍率。讀取一律用 cycle.ts 的函式 */
  cycle?: number; cleared?: number; foe?: { hp: number; dmg: number };
  /** 各關最後歇息的鐘火（由南到北的序號），沒有就是第一個。舊名 camps 的紀錄曾把人誤放到頭目前那個鐘火，所以換名字不沿用 */
  fire?: Partial<Record<number, number>>;
  /** 各頭目累積打死玩家幾次 */
  deaths?: Record<string, number>;
  /** 作弊存檔：能力值任意調，武器與符文全開 */
  cheat?: boolean;
}
export interface Settings { /** 已經把舊預設的回復鍵換成 E */ healE?: boolean; /** 手機省電：每秒 30 幀 */ eco?: boolean; sens: number; volume: number; quality: 'high' | 'low'; /** 招式預警。舊版叫 hints 而且預設開啟，換名字讓所有人回到預設關閉 */ tells: boolean; difficulty: Difficulty; gun?: GunId; keys?: Partial<Bindings> }
/** 網址帶 ?cheat 就是作弊模式。用另一份存檔，第一次會從正常進度複製過去，之後互不影響 */
const flag = (k: string) => typeof location !== 'undefined' && [...new URLSearchParams(location.search).keys()].some((q) => q.toLowerCase() === k);
export const CHEAT = flag('cheat');
/** 目前所在的模式網址：/fps/、/Soulslike/，根目錄是空字串 */
export const modeOf = (path: string) => /\/(fps|soulslike)(?:\/(?:index\.html)?)?$/i.exec(path)?.[1].toLowerCase() ?? '';
const ROUTE = typeof location === 'undefined' ? '' : modeOf(location.pathname);
/** 網址是 /fps/ 或帶 ?fps（大小寫都可以）就是第一人稱射擊模式，進度也另外存 */
export const FPS = ROUTE === 'fps' || flag('fps');
/** 切到另一個模式的網址。本機開檔案或開發伺服器沒有子目錄，用參數切換 */
export const otherMode = () => {
  const web = typeof location !== 'undefined' && location.hostname.endsWith('github.io');
  if (!web && !ROUTE) return FPS ? '?' : '?fps';
  return (ROUTE ? '../' : './') + (FPS ? 'Soulslike/' : 'fps/') + (CHEAT ? '?cheat' : '');
};
const MAIN = 'last-toll-save' + (FPS ? '-fps' : ''), KEY = MAIN + (CHEAT ? '-cheat' : ''), BACKUP = 'last-toll-save-backup', SET = 'last-toll-settings';
export const newSave = (): SaveData => ({ level: 0, embers: 0, lv: 1, vig: 0, end: 0, str: 0, shards: 0, stones: 0, opened: [], taken: [], bosses: [], weapon: 'sword', runes: {}, ...(CHEAT ? { cheat: true } : {}) });
const read = <T>(k: string): Partial<T> | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式等情況：不存檔也能玩 */ } };
export const loadSave = (): SaveData | null => { const s = read<SaveData>(KEY) ?? (CHEAT ? read<SaveData>(MAIN) : null); return s ? { ...newSave(), weapon: undefined, runes: undefined, ...s, ...(CHEAT ? { cheat: true } : {}) } : null; };
/** 升級舊存檔前留一份原檔，已經有備份就不覆蓋 */
export const backupSave = (s: SaveData) => { if (!read(BACKUP)) write(BACKUP, s); };
export const writeSave = (s: SaveData) => write(KEY, s);
/** 回復改到 E、格擋改到 R（兩個模式一致）。只換還留著舊預設的人，而且只換一次，之後改回去也會照他的 */
export function swapHeal(s: Settings): Settings {
  const k = s.keys; if (s.healE) return s;
  if (k?.heal?.length === 1 && k.heal[0] === 'KeyR' && k.guard?.includes('KeyE')) s.keys = { ...k, heal: ['KeyE'], guard: k.guard.map((c) => (c === 'KeyE' ? 'KeyR' : c)) };
  s.healE = true; return s;
}
export const loadSettings = (): Settings => swapHeal({ sens: 1, volume: 0.7, tells: false, difficulty: 'normal', quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high', ...read<Settings>(SET) });
export const writeSettings = (s: Settings) => write(SET, s);
