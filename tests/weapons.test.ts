import { DMG_STEPS, HP_STEPS, clearedOf, cycleOf, foeOf, maxCycle, preset, startCycle, unlocked } from '../src/cycle';
import { describe, expect, it } from 'vitest';
import { newSave, type SaveData } from '../src/core/save';
import { LEVELS } from '../src/levels';
import { LevelBuilder, shuffleItems } from '../src/levels/builder';
import { RUNES, RUNE_IDS, WEAPONS, WEAPON_IDS, bonus, equipped, inscribed, ownsRune, ownsWeapon, picked, reachedLevel, travelTo, rollDrops, toggleRune, upgradeSave } from '../src/weapons';

/** 加入武器之前的存檔長這樣 */
const old = { level: 3, embers: 812, lv: 14, vig: 5, end: 4, str: 4, shards: 2, stones: 2, opened: ['g1', 'b1', 'c1'], taken: ['g-shard', 'b-stone', 'c-stone', 'c-shard'], bosses: ['gravedigger', 'severin', 'elaine'] } as SaveData;

describe('舊存檔', () => {
  const up = upgradeSave(structuredClone(old))!;
  it('原本的進度一個都沒變', () => {
    const { weapon, runes, taken, ...rest } = up.save, { taken: before, ...want } = old;
    expect(rest).toEqual(want); expect(taken.slice(0, before.length)).toEqual(before); expect(weapon).toBe('sword'); expect(runes).toEqual({});
  });
  it('補上打贏過的頭目武器和走過關卡的符文，目前這關的留在地圖上', () => {
    expect(WEAPON_IDS.filter((w) => ownsWeapon(up.save, w))).toEqual(['sword', 'shovel', 'longsword', 'handbell']);
    expect(RUNE_IDS.filter((r) => ownsRune(up.save, r))).toEqual(RUNE_IDS.filter((r) => RUNES[r].level < 3));
  });
  it('只升級一次；新存檔不用升級', () => { expect(upgradeSave(up.save)).toBeNull(); expect(upgradeSave(newSave())).toBeNull(); });
  it('裝備或銘刻的紀錄壞掉時退回預設', () => {
    const s = { ...newSave(), weapon: 'hammer', runes: { sword: ['r-keen', 'nope'] } } as unknown as SaveData;
    expect(equipped(s)).toBe('sword'); expect(inscribed(s, 'sword')).toEqual([]);
  });
});
describe('銘刻', () => {
  it('最多兩枚，可以抹去，只作用在裝備中的武器', () => {
    const s: SaveData = { ...newSave(), taken: ['r-keen', 'r-firm', 'r-wall'], bosses: ['gravedigger'] };
    expect(toggleRune(s, 'sword', 'r-keen')).toBe(true); expect(toggleRune(s, 'sword', 'r-firm')).toBe(true); expect(toggleRune(s, 'sword', 'r-wall')).toBe(false); expect(toggleRune(s, 'sword', 'r-end')).toBe(false);
    expect(bonus(s).atk).toBeCloseTo(0.1); s.weapon = 'shovel'; expect(bonus(s).atk).toBe(0); s.weapon = 'sword'; toggleRune(s, 'sword', 'r-keen'); expect(inscribed(s, 'sword')).toEqual(['r-firm']);
  });
  it('每枚符文都放在標示的那一關', () => {
    LEVELS.forEach((d, i) => expect(new LevelBuilder(d).items.filter((x) => x.kind === 'rune').map((x) => x.id).sort()).toEqual(RUNE_IDS.filter((r) => RUNES[r].level === i).sort()));
  });
});
it('每把頭目武器都對得到關卡順序', () => { WEAPON_IDS.forEach((w, i) => { if (i) expect(new LevelBuilder(LEVELS[i - 1]).boss.type).toBe(WEAPONS[w].boss); }); });
describe('隨機分配', () => {
  const rng = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
  it('每趟不同，十二枚都拿得到、不重複，只擲一次', () => {
    const a = newSave(), b = newSave(); rollDrops(a, rng(5)); rollDrops(b, rng(99)); expect(a.drops).not.toEqual(b.drops); expect(Object.values(a.drops!).sort()).toEqual([...RUNE_IDS].sort());
    const d = structuredClone(a.drops); expect(rollDrops(a, rng(7))).toBe(false); expect(a.drops).toEqual(d); a.taken = [...RUNE_IDS]; expect(RUNE_IDS.every((r) => ownsRune(a, r))).toBe(true);
  });
  it('舊存檔撿過的符文和銘刻不變，只打散還沒撿的', () => {
    for (let k = 1; k < 40; k++) { const s: SaveData = { ...newSave(), taken: ['g-shard', 'r-keen', 'r-wall', 'r-flow'], runes: { sword: ['r-keen', 'r-wall'] } }; rollDrops(s, rng(k * 31)); expect(RUNE_IDS.filter((r) => picked(s, r))).toEqual(['r-keen', 'r-wall', 'r-flow']); expect(inscribed(s, 'sword')).toEqual(['r-keen', 'r-wall']); }
  });
  it('關內換位只用原本的點，碎片和磨刃石不動', () => {
    for (const d of LEVELS) { const o = new LevelBuilder(d).items, key = (l: typeof o) => l.map((i) => `${i.x},${i.z}`).sort(); let moved = 0; for (let k = 1; k < 20; k++) { const n = new LevelBuilder(d).items; shuffleItems(n, k * 7919); expect(key(n)).toEqual(key(o)); n.forEach((i, j) => { if (i.x !== o[j].x || i.z !== o[j].z) { moved++; expect(['rune', 'embers']).toContain(i.kind); } }); } expect(moved).toBeGreaterThan(10); }
  });
});
describe('選關', () => {
  const done: SaveData = { ...newSave(), level: 5, lv: 20, taken: ['r-keen'], bosses: ['gravedigger', 'severin', 'elaine', 'moren', 'helga', 'nameless'] };
  it('破關的舊存檔可以回到任何一關，武器和進度都還在', () => {
    const s = structuredClone(done); expect(reachedLevel(s)).toBe(5); travelTo(s, 0, 'gravedigger', false); expect([s.level, reachedLevel(s), s.lv]).toEqual([0, 5, 20]); expect(s.bosses).toEqual(done.bosses); expect(WEAPON_IDS.every((w) => ownsWeapon(s, w))).toBe(true);
  });
  it('再戰只讓那一關的頭目回來，不會收回武器', () => {
    const s = structuredClone(done); travelTo(s, 1, 'severin', true); expect(s.bosses).not.toContain('severin'); expect(s.bosses.length).toBe(5); expect(ownsWeapon(s, 'longsword')).toBe(true); expect(reachedLevel(s)).toBe(5);
  });
  it('不能跳到還沒到過的關卡', () => { const s: SaveData = { ...newSave(), level: 2, bosses: ['gravedigger', 'severin'] }; travelTo(s, 5, 'nameless', false); expect(s.level).toBe(2); });
});

describe('多周目', () => {
  const won = (): SaveData => ({ ...newSave(), level: 5, lv: 40, vig: 14, shards: 2, reached: 5, opened: ['g1'], taken: ['r-keen', 'g-shard', 'g-emb', 'gun-1'], bosses: ['gravedigger', 'nameless'], camps: { 0: 2 } });
  it('舊存檔打贏最終頭目就解鎖，沒破關的不解鎖', () => { expect(unlocked(newSave())).toBe(false); const s = won(); expect([clearedOf(s), cycleOf(s), maxCycle(s)]).toEqual([1, 1, 2]); expect(foeOf(s)).toEqual({ hp: 1, dmg: 1 }); travelTo(s, 5, 'nameless', true); expect(unlocked(s)).toBe(true); });
  it('開始新周目：頭目、閘門、餘燼重來，其餘保留', () => {
    const s = won(); startCycle(s, 2, preset(2), new Set(['g-emb'])); expect([s.level, s.cycle, s.cleared, s.reached, s.lv, s.vig, s.shards]).toEqual([0, 2, 1, 5, 40, 14, 2]); expect(s.bosses).toEqual([]); expect(s.opened).toEqual([]); expect(s.camps).toEqual({}); expect(s.taken).toEqual(['r-keen', 'g-shard', 'gun-1']); expect(foeOf(s)).toEqual({ hp: 2, dmg: 1.25 }); expect(WEAPON_IDS.every((w) => ownsWeapon(s, w))).toBe(true);
    startCycle(s, 9, preset(9), new Set()); expect(s.cycle).toBe(2); s.bosses.push('nameless'); expect(maxCycle(s)).toBe(3);
  });
  it('壞掉的倍率當成 1，超過上限會被壓回', () => { expect(foeOf({ ...newSave(), foe: { hp: NaN, dmg: -3 } })).toEqual({ hp: 1, dmg: 1 }); expect(foeOf({ ...newSave(), foe: { hp: 999, dmg: 999 } })).toEqual({ hp: 20, dmg: 5 }); for (let n = 1; n < 12; n++) { expect(HP_STEPS).toContain(preset(n).hp); expect(DMG_STEPS).toContain(preset(n).dmg); } });
});
