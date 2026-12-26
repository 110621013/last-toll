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
    const a = load(def, false), c = load(def, true);
    const { x, z } = a.b.boss;
    expect(c.dist(x, z)).toBeLessThan(a.dist(x, z) * 0.75);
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
});
