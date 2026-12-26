import type { Spawn } from '../levels/builder';
import type { Grid } from '../world/grid';

/** 不會移動的砲台、會護住同伴的守聲鐘要離遠一點，才不會疊在一起 */
const FAR: Partial<Record<Spawn['type'], number>> = { pourer: 4.5, chime: 4, crab: 3, slag: 3 };

/** 射擊模式的小怪數量加倍：每隻旁邊多放一隻同類。位置固定，不會每次重生都不一樣 */
export function crowd(grid: Grid, list: Spawn[]): Spawn[] {
  const out = [...list];
  list.forEach((s, n) => {
    const y = grid.heightAt(s.x, s.z), d0 = FAR[s.type] ?? 2.2;
    for (const d of [d0, d0 * 0.75, d0 * 1.5, d0 * 0.5]) for (let i = 0; i < 12; i++) {
      const a = (n * 2.4) + i * Math.PI / 6, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
      const free = grid.walkable(s.x, s.z, x, z) && [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([p, q]) => Math.abs(grid.heightAt(x + p, z + q) - y) < 0.6) && grid.solids.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.7) && out.every((e) => Math.hypot(e.x - x, e.z - z) > 1);
      if (free) { out.push({ ...s, x, z }); return; }
    }
    // 站在窄處的，退回原地附近半格
    out.push({ ...s, x: s.x + 0.4, z: s.z });
  });
  return out;
}
