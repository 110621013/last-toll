import { expect, it } from 'vitest';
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
it('頭目的遠距離招式：前搖夠長、起手姿勢和原本的招都不同', () => {
  for (const [type, moves] of Object.entries(FPS_MOVES)) {
    const base = Object.values(ENEMIES[type as EnemyType].attacks).filter((a) => a.weight > 0 && !a.blink).map((a) => a.swing), add = Object.entries(moves);
    for (const [n, a] of add) { expect(a.wind, n).toBeGreaterThanOrEqual(0.8); expect(a.max, n).toBeGreaterThan(20); if (!a.blink) expect(base, `${type} ${n}`).not.toContain(a.swing); if (a.volley) expect(a.recover, n).toBeGreaterThan(a.volley.count * a.volley.gap); }
    expect(new Set(add.map(([, a]) => a.swing)).size).toBe(add.length);
  }
});
it('滑鼠假訊號會被濾掉，真的快速甩動不會', () => {
  const i = Object.assign(Object.create(Input.prototype), { mx: 0, my: 0, quiet: 0, pace: 0, odd: false }) as Input;
  for (const x of [6, 8, 7, 620, 8, 6]) i.move(x, 0); expect(i.mx).toBe(35);
  i.mx = 0; for (const x of [10, 60, 140, 190, 210, 160]) i.move(x, 0); expect(i.mx).toBeGreaterThanOrEqual(630);
});
