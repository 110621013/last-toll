import { describe, expect, it } from 'vitest';
import { CUE, ENEMIES, tellOf } from '../src/actors/defs';
import { BASE, JOINTS, SWINGS, type Pose } from '../src/actors/poses';

const far = (a: Pose, b: Pose) => {
  let d = ((a.y ?? BASE.y ?? 0) - (b.y ?? BASE.y ?? 0)) ** 2 * 16;
  for (const j of JOINTS) { const p = a[j] ?? BASE[j] ?? [0, 0, 0], q = b[j] ?? BASE[j] ?? [0, 0, 0]; for (let i = 0; i < 3; i++) d += (p[i] - q[i]) ** 2; }
  return Math.sqrt(d);
};

describe.each(Object.entries(ENEMIES).filter(([, d]) => d.boss))('%s 的招式看得懂', (_, d) => {
  const all = Object.entries(d.attacks), starters = all.filter(([, a]) => a.weight > 0);
  it('起手招的預備姿勢兩兩不同', () => {
    for (const [n, a] of starters) for (const [m, b] of starters) if (n < m && !(a.blink || b.blink)) expect(far(SWINGS[a.swing].wind, SWINGS[b.swing].wind), `${n} / ${m}`).toBeGreaterThan(1.2);
  });
  it('起手招至少 0.7 秒前搖，連段至少 0.55 秒，閃光前都有時間看', () => {
    for (const [n, a] of all) { expect(a.wind, n).toBeGreaterThanOrEqual(a.weight > 0 ? 0.7 : 0.55); expect(a.wind * 0.95 - CUE, n).toBeGreaterThan(0.15); }
  });
  it('三種應對方式都用得到', () => { expect(new Set(starters.map(([, a]) => tellOf(a))).size).toBeGreaterThanOrEqual(3); });
});
