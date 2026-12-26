import { expect, it } from 'vitest';
import { DIFFICULTY } from '../src/config';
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
