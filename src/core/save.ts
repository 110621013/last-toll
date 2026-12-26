import type { Bindings } from '../config';

export interface SaveData {
  level: number; embers: number; lv: number; vig: number; end: number; str: number;
  shards: number; stones: number; opened: string[]; taken: string[]; bosses: string[];
}
export interface Settings { sens: number; volume: number; quality: 'high' | 'low'; hints: boolean; keys?: Partial<Bindings> }
const KEY = 'last-toll-save', SET = 'last-toll-settings';
export const newSave = (): SaveData => ({ level: 0, embers: 0, lv: 1, vig: 0, end: 0, str: 0, shards: 0, stones: 0, opened: [], taken: [], bosses: [] });
const read = <T>(k: string): Partial<T> | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式等情況：不存檔也能玩 */ } };
export const loadSave = (): SaveData | null => { const s = read<SaveData>(KEY); return s ? { ...newSave(), ...s } : null; };
export const writeSave = (s: SaveData) => write(KEY, s);
export const loadSettings = (): Settings => ({ sens: 1, volume: 0.7, hints: true, quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high', ...read<Settings>(SET) });
export const writeSettings = (s: Settings) => write(SET, s);
