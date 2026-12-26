import type { Bindings } from '../config';
import type { RuneId, WeaponId } from '../weapons';

export interface SaveData {
  level: number; embers: number; lv: number; vig: number; end: number; str: number;
  shards: number; stones: number; opened: string[]; taken: string[]; bosses: string[];
  /** 裝備中的武器與各武器的銘刻。舊存檔沒有這兩欄，見 weapons.ts 的 upgradeSave */
  weapon?: WeaponId; runes?: Partial<Record<WeaponId, RuneId[]>>;
}
export interface Settings { sens: number; volume: number; quality: 'high' | 'low'; hints: boolean; keys?: Partial<Bindings> }
const KEY = 'last-toll-save', BACKUP = 'last-toll-save-backup', SET = 'last-toll-settings';
export const newSave = (): SaveData => ({ level: 0, embers: 0, lv: 1, vig: 0, end: 0, str: 0, shards: 0, stones: 0, opened: [], taken: [], bosses: [], weapon: 'sword', runes: {} });
const read = <T>(k: string): Partial<T> | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式等情況：不存檔也能玩 */ } };
export const loadSave = (): SaveData | null => { const s = read<SaveData>(KEY); return s ? { ...newSave(), weapon: undefined, runes: undefined, ...s } : null; };
/** 升級舊存檔前留一份原檔，已經有備份就不覆蓋 */
export const backupSave = (s: SaveData) => { if (!read(BACKUP)) write(BACKUP, s); };
export const writeSave = (s: SaveData) => write(KEY, s);
export const loadSettings = (): Settings => ({ sens: 1, volume: 0.7, hints: true, quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high', ...read<Settings>(SET) });
export const writeSettings = (s: Settings) => write(SET, s);
