import { expect, it } from 'vitest';
import { loadSettings } from '../src/core/save';
import { GUNS } from '../src/fps/guns';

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
