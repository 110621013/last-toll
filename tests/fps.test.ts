import { describe, expect, it } from 'vitest';
import { loadSettings } from '../src/core/save';
import { ENEMIES } from '../src/actors/defs';
import { Input } from '../src/core/input';
import { FPS_MOVES } from '../src/fps/bosses';
import { GUNS } from '../src/fps/guns';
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
