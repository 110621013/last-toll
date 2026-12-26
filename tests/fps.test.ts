import { describe, expect, it } from 'vitest';
import { loadSettings, newSave } from '../src/core/save';
import { ENEMIES } from '../src/actors/defs';
import { Input } from '../src/core/input';
import { FPS_MOVES } from '../src/fps/bosses';
import { GUNS } from '../src/fps/guns';
import { PARTS, PART_IDS, SLOT_IDS, autoFit, fit, loadout, mods, partOf, variedDrops } from '../src/fps/parts';
import { RUNES, RUNE_IDS, rollDrops } from '../src/weapons';
import type { EnemyType } from '../src/levels/builder';

it('每把槍的後座循環點在清單內，前段一定往上', () => {
  for (const g of Object.values(GUNS)) { expect(g.loop).toBeLessThan(g.recoil.length); for (const [up] of g.recoil.slice(0, 6)) expect(up).toBeGreaterThan(0.3); }
});
it('兩把槍有取捨：AK 單發痛、後座大；M4 射速快', () => {
  const { ak, m4 } = GUNS, sum = (r: [number, number][]) => r.slice(0, 10).reduce((a, [u]) => a + u, 0);
  expect(ak.dmg).toBeGreaterThan(m4.dmg); expect(m4.rpm).toBeGreaterThan(ak.rpm); expect(sum(ak.recoil)).toBeGreaterThan(sum(m4.recoil) * 1.4);
});
it('招式預警預設關閉，舊版的 hints 不沿用', () => {
  const mem: Record<string, string> = { 'last-toll-settings': JSON.stringify({ hints: true }) };
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem[k] ?? null }, matchMedia: () => ({ matches: false }) });
  expect(loadSettings().tells).toBe(false);
});
describe.each(Object.entries(FPS_MOVES))('射擊版 %s', (type, moves) => {
  const all = Object.entries(moves), starters = all.filter(([, a]) => a.weight > 0);
  it('自成一套：連段和反擊都接得到自己的招', () => {
    for (const [n, a] of all) if (a.next) expect(moves[a.next[0]], n).toBeDefined();
    if (all.some(([, a]) => a.stance)) expect(moves.riposte).toBeDefined();
  });
  it('遠近都有招，遠距離第一階段至少三種', () => {
    expect(starters.some(([, a]) => a.min === 0 && !a.phase)).toBe(true); expect(starters.filter(([, a]) => a.max > 20 && !a.phase).length).toBeGreaterThanOrEqual(3);
  });
  it('起手姿勢都不同，前搖夠長，連發在硬直內打完', () => {
    const plain = starters.filter(([, a]) => !a.blink).map(([, a]) => a.swing); expect(new Set(plain).size).toBe(plain.length);
    for (const [n, a] of all) { expect(a.wind, n).toBeGreaterThanOrEqual(a.weight > 0 ? 0.7 : 0.55); if (a.volley) expect(a.recover, n).toBeGreaterThan(a.volley.count * a.volley.gap); }
  });
  it('和魂系版不共用任何一筆招式資料', () => { const souls = new Set(Object.values(ENEMIES[type as EnemyType].attacks)); for (const [n, a] of all) expect(souls.has(a), n).toBe(false); });
});
it('射擊版獨有的機制不會跑進魂系版', () => {
  for (const [t, d] of Object.entries(ENEMIES)) for (const [n, a] of Object.entries(d.attacks)) { expect(a.volley ?? a.summon, `${t} ${n}`).toBeUndefined(); if (a.shot) expect(['arrow', 'orb', 'blade', 'tide']).toContain(a.shot.kind); }
});
it('每個頭目都有射擊版', () => { expect(Object.keys(FPS_MOVES).sort()).toEqual(Object.entries(ENEMIES).filter(([, d]) => d.boss).map(([t]) => t).sort()); });
it('滑鼠假訊號會被濾掉，真的快速甩動不會', () => {
  const i = Object.assign(Object.create(Input.prototype), { mx: 0, my: 0, quiet: 0, pace: 0, odd: false }) as Input;
  for (const x of [6, 8, 7, 620, 8, 6]) i.move(x, 0); expect(i.mx).toBe(35);
  i.mx = 0; for (const x of [10, 60, 140, 190, 210, 160]) i.move(x, 0); expect(i.mx).toBeGreaterThanOrEqual(630);
});
describe('槍械配件', () => {
  it('十二種配件一對一對應地圖上的符文，每個槽至少兩種', () => {
    expect(PART_IDS.map((p) => PARTS[p].rune).sort()).toEqual([...RUNE_IDS].sort()); for (const k of SLOT_IDS) expect(PART_IDS.filter((p) => PARTS[p].slot === k).length).toBeGreaterThanOrEqual(2);
  });
  it('沒撿到不能裝，撿到時空槽自動裝上、不蓋掉原本的', () => {
    const s = newSave(); fit(s, 'ak', 'sight', 'reddot'); expect(loadout(s, 'ak')).toEqual({});
    s.taken.push(PARTS.holo.rune); autoFit(s, 'holo'); s.taken.push(PARTS.reddot.rune); autoFit(s, 'reddot'); expect(loadout(s, 'ak').sight).toBe('holo'); expect(loadout(s, 'm4').sight).toBe('holo');
    fit(s, 'ak', 'sight', 'reddot'); expect(loadout(s, 'ak').sight).toBe('reddot'); expect(loadout(s, 'm4').sight).toBe('holo'); fit(s, 'ak', 'sight'); expect(loadout(s, 'ak')).toEqual({});
  });
  it('效果照說明走，可以疊加', () => {
    const s = { ...newSave(), cheat: true }, one = (p: keyof typeof PARTS) => { s.parts = {}; fit(s, 'ak', PARTS[p].slot, p); return mods(s, 'ak'); }, bare = mods({ ...s, parts: {} }, 'ak');
    expect(one('reddot').ads).toBeGreaterThan(one('holo').ads); expect(one('holo').ads).toBeGreaterThan(1.2); expect(one('scope').zoom).toBe(4);
    expect(one('vertical').up).toBeLessThan(0.8); expect(one('vertical').side).toBe(1); expect(one('triangle').side).toBeLessThan(0.8); expect(one('triangle').up).toBe(1);
    expect(one('silencer').noise).toBeLessThan(bare.noise / 3); expect(one('hider').flash).toBeLessThan(0.2); expect(one('comp').up).toBeLessThan(1);
    expect([bare.mag, one('mag45').mag, one('mag60').mag]).toEqual([30, 45, 60]); expect(one('mag60').ads).toBeLessThan(one('mag45').ads); expect(one('red').hip).toBeLessThan(one('blue').hip); expect(one('blue').move).toBeLessThan(1);
    s.parts = {}; fit(s, 'ak', 'grip', 'vertical'); fit(s, 'ak', 'muzzle', 'comp'); expect(mods(s, 'ak').up).toBeCloseTo(0.576);
  });
});
it('配件隨機分配時，同一關不會拿到同一種槽', () => {
  for (let k = 0; k < 50; k++) { const s = newSave(); rollDrops(s, Math.random, variedDrops); for (let l = 0; l < 6; l++) expect(new Set(RUNE_IDS.filter((r) => RUNES[r].level === l).map((r) => PARTS[partOf(s.drops![r]!)!].slot)).size).toBe(2); }
});
