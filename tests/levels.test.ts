import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { LevelBuilder, type LevelDef } from '../src/levels/builder';
import { BLOCKED, CELL } from '../src/world/grid';

const load = (def: LevelDef, open: boolean) => {
  const b = new LevelBuilder(def);
  if (!open) for (const g of b.gates) for (let z = g.z; z < g.z + g.d; z++) for (let x = g.x; x < g.x + g.w; x++) b.grid.blocked.add(b.grid.idx(x, z));
  const d = b.grid.flow(b.spawn.x, b.spawn.z, 'player');
  const dist = (x: number, z: number) => d[b.grid.idx(Math.floor(x / CELL), Math.floor(z / CELL))];
  return { b, dist };
};

describe.each(LEVELS)('$name', (def) => {
  it('閘門關閉時仍能走到拉桿、頭目、所有道具與敵人', () => {
    const { b, dist } = load(def, false);
    for (const g of b.gates) expect(dist(g.lx, g.lz), g.id).toBeGreaterThan(0);
    expect(dist(b.boss.x, b.boss.z)).toBeGreaterThan(0);
    expect(dist(b.exit.x, b.exit.z)).toBeGreaterThan(0);
    for (const i of b.items) expect(dist(i.x, i.z), i.id).toBeGreaterThan(0);
    for (const n of b.notes) expect(dist(n.x, n.z), n.title).toBeGreaterThanOrEqual(0);
    for (const e of b.enemies) expect(dist(e.x, e.z), `${e.type} ${e.x},${e.z}`).toBeGreaterThan(0);
  });
  it('打開閘門真的會縮短到頭目的路', () => {
    // 每段區域各有一道捷徑，都要明顯縮短到下一個鐘火（或頭目）的路
    const a = load(def, false), c = load(def, true), stops = [...a.b.camps, a.b.boss], leg = (l: ReturnType<typeof load>, i: number) => { const f = l.b.grid.flow(stops[i].x, stops[i].z, 'player'); return f[l.b.grid.idx(Math.floor(stops[i + 1].x / CELL), Math.floor(stops[i + 1].z / CELL))]; };
    expect(a.b.gates.length).toBe(3); for (let i = 0; i < 3; i++) { expect(leg(a, i), `第 ${i + 1} 段`).toBeGreaterThan(0); expect(leg(c, i), `第 ${i + 1} 段`).toBeLessThan(leg(a, i) * (i === 2 ? 0.75 : 0.85)); }
  });
  it('進頭目場一定要經過霧門', () => {
    const { b } = load(def, true);
    const r = b.bossDoor;
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) b.grid.blocked.add(b.grid.idx(x, z));
    const d = b.grid.flow(b.spawn.x, b.spawn.z, 'player');
    expect(d[b.grid.idx(Math.floor(b.boss.x / CELL), Math.floor(b.boss.z / CELL))]).toBe(-1);
  });
  it('敵人與物件不會卡在牆裡', () => {
    const { b } = load(def, true);
    for (const o of [...b.enemies, ...b.items, ...b.notes, ...b.props, b.spawn, b.boss, b.exit, b.bonfire])
      expect(b.grid.heightAt(o.x, o.z), JSON.stringify(o)).toBeLessThan(BLOCKED);
    for (const o of [...b.enemies, ...b.items, b.spawn, b.boss])
      for (const s of b.grid.solids) expect(Math.hypot(o.x - s.x, o.z - s.z), JSON.stringify(o)).toBeGreaterThan(s.r + 0.2);
  });
  it('從起點到頭目約為舊版的三倍長，中途有三個鐘火', () => {
    const { b, dist } = load(def, false), g = b.grid, last = b.camps[2], f = g.flow(last.x, last.z, 'player'), old = f[g.idx(Math.floor(b.boss.x / CELL), Math.floor(b.boss.z / CELL))], all = dist(b.boss.x, b.boss.z);
    expect(b.camps.length).toBe(3); expect(b.camps.map((c) => c.z)).toEqual([...b.camps.map((c) => c.z)].sort((x, y) => y - x)); for (const c of b.camps) expect(dist(c.x, c.z)).toBeGreaterThanOrEqual(0);
    expect(all / old, `${def.id} ${old}→${all} 小怪 ${b.enemies.length}`).toBeGreaterThan(2.7); expect(all / old).toBeLessThan(4.2);
  });
  it('機關都在平地上，鐘火和道具不在機關裡', () => {
    const { b } = load(def, true);
    for (const t of b.traps) { const ys = new Set<number>(); for (let z = Math.floor(t.z); z < t.z + t.d; z++) for (let x = Math.floor(t.x); x < t.x + t.w; x++) { const c = b.grid.cell(x, z)!; expect(c.kind === 'floor' || t.kind === 'volley' && c.kind === 'wall', `${t.kind} ${x},${z}`).toBe(true); if (c.kind === 'floor') ys.add(c.y0); } expect(ys.size, `${t.kind} ${t.x},${t.z}`).toBeLessThanOrEqual(t.kind === 'tide' ? 2 : 1);
      if (t.kind !== 'tide') for (const o of [...b.items, ...b.camps, ...b.chests]) expect(o.x > t.x * CELL && o.x < (t.x + t.w) * CELL && o.z > t.z * CELL && o.z < (t.z + t.d) * CELL).toBe(false); }
  });
});
