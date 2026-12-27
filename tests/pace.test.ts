import { describe, expect, it } from 'vitest';
import { Pace } from '../src/pace';

/** 用固定更新率的螢幕跑 s 秒，回傳平均每秒畫幾次 */
const shown = (hz: number, fps: number, s = 10) => { const p = new Pace(); let n = 0; for (let i = 0; i < hz * s; i++) if (p.ready((i * 1000) / hz, fps)) n++; return n / s; };

describe('手機幀率與解析度', () => {
  it.each([[60, 60, 60], [120, 60, 60], [144, 60, 60], [90, 60, 60], [120, 30, 30], [60, 30, 30]])('%i Hz 螢幕限制 %i 幀', (hz, fps, want) => { expect(Math.abs(shown(hz, fps) - want)).toBeLessThan(2.5); });
  it('跟得上就維持原解析度', () => { const p = new Pace(); for (let t = 0; t < 60000; t += 16.7) p.report(16.7, 60, t); expect(p.scale).toBe(1); });
  it('持續跟不上會降，偶爾頓一下不會', () => {
    const p = new Pace(); for (let t = 0, i = 0; t < 20000; i++) { const ms = i % 90 === 0 ? 60 : 16.7; p.report(ms, 60, t); t += ms; } expect(p.scale).toBe(1);
    for (let t = 20000; t < 24000; t += 30) p.report(30, 60, t); expect(p.scale).toBeLessThan(1);
    for (let t = 24000; t < 60000; t += 30) p.report(30, 60, t); expect(p.scale).toBe(0.58);
  });
  it('降溫後會慢慢升回來，升了又撐不住就停在低一階', () => {
    const p = new Pace(); let t = 0, flips = 0; const lim = () => (p.scale > 0.85 ? 26 : 16.7);
    for (; t < 300000;) { const ms = lim(); if (p.report(ms, 60, t)) flips++; t += ms; } expect(p.scale).toBe(0.85); expect(flips).toBeLessThanOrEqual(3);
  });
});
