import { expect, it } from 'vitest';
import { DIFFICULTY, soft, statsOf } from '../src/config';
import { LEVELS } from '../src/levels';

it('中等難度等於原本的數值', () => {
  const { name, text, attackers, phase2, perfect, ...mul } = DIFFICULTY.normal;
  expect(new Set(Object.values(mul))).toEqual(new Set([1])); expect([attackers, phase2, perfect]).toEqual([2, 0.5, 0]);
});
it('前五關同一種畫風，褪色程度逐關增加，只有最後一關不同', () => {
  const T = LEVELS.map((l) => l.theme);
  expect(T.map((t) => t.style ?? 'stone')).toEqual(['stone', 'stone', 'stone', 'stone', 'stone', 'sketch']);
  for (let i = 1; i < 5; i++) expect(T[i].fade!).toBeGreaterThan(T[i - 1].fade!);
});

it('玩家成長：每點都有感但遞減，滿等也不會強過頭', () => {
  const at = (vig: number, end: number, str: number, stones = 0) => statsOf({ vig, end, str, stones });
  for (let n = 0; n < 60; n++) { expect(at(n + 1, 0, 0).hp).toBeGreaterThan(at(n, 0, 0).hp); expect(at(0, 0, n + 1).atk).toBeGreaterThan(at(0, 0, n).atk); expect(at(0, n + 1, 0).stamina).toBeGreaterThan(at(0, n, 0).stamina); }
  expect(at(7, 7, 7, 3).atk).toBeLessThan(1.5); expect(at(0, 0, 21, 3).atk).toBeLessThan(1.9); expect(at(7, 7, 7).hp).toBeLessThan(175); expect(soft(10)).toBe(10); expect(soft(20)).toBe(15); expect(soft(24)).toBe(16);
});
