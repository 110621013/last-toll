import type { LevelBuilder, Spawn } from '../levels/builder';
import { ENEMIES } from '../actors/defs';
import { CELL } from '../world/grid';

const done = new WeakMap<LevelBuilder, Spawn[]>();

/**
 * 射擊模式的小怪數量加倍。多出來的每一隻都放在原本那隻的前後 28 公尺內、離所有小怪最遠的地方，所以會散開而不是成對。
 * 只用走得到的平地；避開鐘火（至少 26 公尺，而且比偵測距離多 8 公尺）、頭目門口、會消失的路。位置固定，不會每次重生都不一樣
 */
export function crowd(b: LevelBuilder): Spawn[] {
  const hit = done.get(b); if (hit) return hit;
  const G = b.grid, out = [...b.enemies], D = b.bossDoor, A = b.arena, reach = G.flow(b.spawn.x, b.spawn.z, 'player'), spots: { x: number; z: number; j: number }[] = [];
  const dx = (D.x + D.w / 2) * CELL, dz = (D.z + D.d) * CELL;
  for (let cz = 0; cz < G.h; cz++) for (let cx = 0; cx < G.w; cx++) {
    if (reach[G.idx(cx, cz)] < 0 || (cx >= A.x - 1 && cx <= A.x + A.w && cz >= A.z - 1 && cz <= A.z + A.d)) continue;
    const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL, y = G.heightAt(x, z);
    if (y > 900 || Math.hypot(x - dx, z - dz) < 14 || b.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 26) || Math.hypot(b.spawn.x - x, b.spawn.z - z) < 14) continue;
    if (b.traps.some((t) => (t.kind === 'fade' || t.kind === 'bell') && cx >= t.x - 1 && cx <= t.x + t.w && cz >= t.z - 1 && cz <= t.z + t.d)) continue;
    // 四周要是平的，才不會站在崖邊或斜坡上
    if (![[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].every(([p, q]) => Math.abs(G.heightAt(x + p, z + q) - y) < 0.1) || G.solids.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1)) continue;
    const r = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5; spots.push({ x, z, j: (r - Math.floor(r)) * 3 });
  }
  b.enemies.forEach((s, n) => {
    let best: { x: number; z: number } | undefined, top = -1;
    for (const p of spots) { if (Math.abs(p.z - s.z) > 28 || b.camps.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < ENEMIES[s.type].aggro + 8)) continue; let d = 99; for (const e of out) d = Math.min(d, Math.hypot(e.x - p.x, e.z - p.z)); if (d + p.j > top && d > 3) { top = d + p.j; best = p; } }
    out.push({ ...s, ...(best ? { x: best.x, z: best.z } : { x: s.x + 1.2 }), yaw: n * 2.4 });
  });
  done.set(b, out); return out;
}
