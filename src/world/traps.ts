import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOUL_HP } from '../config';
import { CUE, TELL_COLOR } from '../actors/defs';
import { paint } from '../actors/rig';
import { clamp } from '../core/math';
import type { Game } from '../game';
import { GroundTell } from '../hazards';
import type { Trap } from '../levels/builder';
import { signal } from '../signal';
import { CELL } from './grid';
import { surface } from './textures';

/**
 * 各關新區域的機關，全部照固定週期運作，玩家看幾次就能抓到節奏：
 * volley 箭雨（第二關）、bell 擺盪的鐘（第三關）、tide 週期變成毒水的淺水（第四關）、vent 噴火口（第五關）、fade 會消失的路（第六關）。
 * 小怪也會中招。出手前都有至少 CUE 秒的閃光。
 */
export const CYCLE = {
  volley: { period: 6.5, tell: 1.5, on: 0.45 }, vent: { period: 4.6, tell: 1.1, on: 1.3 },
  bell: { period: 3.6, tell: 0, on: 0 }, tide: { period: 19, tell: 3, on: 7 }, fade: { period: 6, tell: 1.2, on: 1.5 },
} as const;
/** 第四關的水：乾淨與有毒 */
const CLEAN = new THREE.Color(0x3c6a74), TOXIC = new THREE.Color(0x43b01c);
type Live = { t: Trap; x: number; z: number; y: number; phase: number; tick: number; last: number; tell?: GroundTell; o?: THREE.Object3D; mats?: THREE.Material[]; cells?: number[]; gone?: boolean };

export class Traps {
  private list: Live[] = []; private group = new THREE.Group(); private time = 0;
  constructor(private g: Game) {
    const grid = g.world.grid; g.world.group.add(this.group);
    for (const t of g.world.b.traps) {
      const x = (t.x + t.w / 2) * CELL, z = (t.z + t.d / 2) * CELL, L: Live = { t, x, z, y: grid.groundOf(t.x, t.z, t.w, t.d), phase: t.phase, tick: 0, last: 0 };
      if (t.kind === 'volley' || t.kind === 'vent') { L.tell = new GroundTell(g.scene, t.d * CELL, 1, t.w * CELL, TELL_COLOR.dodge); L.tell.m.visible = false; }
      if (t.kind === 'vent') { const n: THREE.BufferGeometry[] = []; for (let i = 0; i < t.w; i++) for (let j = 0; j < t.d; j++) n.push(paint(new THREE.CylinderGeometry(0.55, 0.62, 0.05, 10), 0x2a2422, (t.x + i + 0.5) * CELL, L.y + 0.03, (t.z + j + 0.5) * CELL), paint(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10), 0xff6a20, (t.x + i + 0.5) * CELL, L.y + 0.035, (t.z + j + 0.5) * CELL)); this.group.add(new THREE.Mesh(mergeGeometries(n), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))); }
      if (t.kind === 'bell') {
        const P = new THREE.Group(), R = 7.5, bell = new THREE.LatheGeometry([[0.05, 1.5], [0.45, 1.4], [0.62, 1.0], [0.75, 0.3], [1.1, -0.05], [1.15, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 16).translate(0, -R + 0.9, 0);
        P.add(new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(0.05, 0.05, R - 2.2, 6), 0x3a3634, 0, -(R - 2.2) / 2, 0), paint(bell, 0xa8823e), paint(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8).rotateX(Math.PI / 2), 0x3a3634, 0, 0, 0)]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide }))); (P.children[0] as THREE.Mesh).castShadow = true;
        P.position.set(x, L.y + R + 0.35, z); P.rotation.y = t.w > t.d ? Math.PI / 2 : 0; L.o = P; this.group.add(P);
      }
      if (t.kind === 'tide') { const m = new THREE.Mesh(new THREE.PlaneGeometry(t.w * CELL, t.d * CELL).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3c6a74, transparent: true, opacity: 0.6, roughness: 0.12, metalness: 0.2 })); m.position.set(x, L.y + 0.12, z); L.o = m; L.mats = [m.material]; this.group.add(m); }
      if (t.kind === 'fade') {
        L.cells = []; L.mats = []; const m = surface('graph').clone(); m.transparent = true; L.mats.push(m); const n: THREE.BufferGeometry[] = [];
        for (let i = 0; i < t.w; i++) for (let j = 0; j < t.d; j++) { L.cells.push(grid.idx(t.x + i, t.z + j)); const q = new THREE.BoxGeometry(CELL - 0.06, 0.35, CELL - 0.06).translate((t.x + i + 0.5) * CELL, L.y - 0.175, (t.z + j + 0.5) * CELL); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0.95), 3)); n.push(q); }
        const o = new THREE.Mesh(mergeGeometries(n), m); o.receiveShadow = true; L.o = o; this.group.add(o);
        const e = new THREE.Mesh(new THREE.PlaneGeometry(t.w * CELL - 0.1, t.d * CELL - 0.1).rotateX(-Math.PI / 2), signal(new THREE.MeshBasicMaterial({ color: TELL_COLOR.dodge, transparent: true, opacity: 0, depthWrite: false }))); e.position.set(x, L.y + 0.04, z); L.mats.push(e.material); this.group.add(e);
      }
      this.list.push(L);
    }
  }
  private inside(L: Live, x: number, z: number, m = 0) { const t = L.t; return x > t.x * CELL - m && x < (t.x + t.w) * CELL + m && z > t.z * CELL - m && z < (t.z + t.d) * CELL + m; }
  /** 打到範圍內的玩家與小怪 */
  private strike(L: Live, dmg: number, knock: number, mob: number) {
    const g = this.g, p = g.player; if (this.inside(L, p.pos.x, p.pos.z, 0.1) && Math.abs(p.pos.y - L.y) < 2.2) p.receive({ dmg, posture: dmg, stamina: dmg, x: p.pos.x + Math.sin(p.yaw), z: p.pos.z + Math.cos(p.yaw), knock, unblockable: true });
    // 只打醒著的：沒發現玩家的小怪不能被機關打醒，否則會從遠處一路追到鐘火
    for (const e of g.enemies) if (e.awake && !e.isBoss && !e.hidden && this.inside(L, e.pos.x, e.pos.z)) e.receive(mob * (g.fps ? 1 : SOUL_HP.mob) * g.diff.hp * g.foe.hp, mob, L.x, L.z, 1);
  }
  update(dt: number) {
    const g = this.g, p = g.player; this.time += dt;
    for (const L of this.list) {
      const C = CYCLE[L.t.kind], u = (this.time + L.phase * C.period) % C.period, d = Math.hypot(Math.max(0, Math.abs(p.pos.x - L.x) - L.t.w * CELL / 2), Math.max(0, Math.abs(p.pos.z - L.z) - L.t.d * CELL / 2)), close = d < 55, vol = clamp(1 - d / 16, 0, 1), was = L.last; L.last = u;
      const at = (s: number) => was < s && u >= s;
      // 週期的後段才是出手：安靜 → 提示 → 作用
      const on = C.period - C.on, tell = on - C.tell;
      if (L.t.kind === 'volley' || L.t.kind === 'vent') {
        const k = (u - tell) / C.tell, show = close && k > 0 && u < on; L.tell!.m.visible = show; if (show) L.tell!.set(L.x, L.y, L.t.z * CELL, 0, k, u > on - CUE ? 1 : 0);
        if (!close) continue; if (at(on - CUE) && vol) g.audio.play('tellDodge', vol * 0.7);
        if (u >= on) {
          const n = Math.max(1, L.t.w * L.t.d / 6), px = () => (L.t.x + Math.random() * L.t.w) * CELL, pz = () => (L.t.z + Math.random() * L.t.d) * CELL;
          if (L.t.kind === 'volley') { for (let i = 0; i < n; i++) { const x = px(), z = pz(); g.hazards.rain(x, g.world.grid.visualAt(x, z), z); } if (at(on)) { this.strike(L, 24, 2, 45); if (vol) g.audio.play('shot', vol * 2); } }
          else { for (let i = 0; i < L.t.w; i++) for (let j = 0; j < L.t.d; j++) if (Math.random() < 0.8) g.fx.burst(new THREE.Vector3((L.t.x + i + 0.5) * CELL, L.y + 0.2 + Math.random() * 1.6, (L.t.z + j + 0.5) * CELL), 2, Math.random() < 0.5 ? 0xff7a20 : 0xffc050, 1, 0.42, 0.4, 5); if (at(on) && vol) g.audio.play('heavy', vol * 1.6); if ((L.tick -= dt) <= 0) { L.tick = 0.42; this.strike(L, 17, 3, 30); } }
        } else L.tick = 0;
      } else if (L.t.kind === 'bell') {
        const a = Math.sin((u / C.period) * Math.PI * 2) * 1.02; L.o!.rotation.z = a; if (!close) continue;
        // 盪過最低點時有風聲，左右各一次
        if ((at(C.period - 0.12) || at(C.period / 2 - 0.12)) && vol) g.audio.play('heavy', vol);
        const across = L.t.w > L.t.d, R = 6.9, s = Math.sin(a) * R, by = L.y + 7.85 - Math.cos(a) * R, bx = L.x + (across ? 0 : s), bz = L.z + (across ? -s : 0), dx = p.pos.x - bx, dz = p.pos.z - bz;
        if (Math.hypot(dx, dz) < 1.35 && by - p.pos.y < 2.4 && by - p.pos.y > -1) { const v = Math.sign(Math.cos((u / C.period) * Math.PI * 2)); if (p.receive({ dmg: 26, posture: 30, stamina: 30, x: p.pos.x - (across ? 0 : v), z: p.pos.z - (across ? -v : 0), knock: 9, unblockable: true }) === 'hit') g.audio.play('bell', 0.8); }
        for (const e of g.enemies) if (e.awake && !e.isBoss && Math.hypot(e.pos.x - bx, e.pos.z - bz) < 1.2 && by - e.pos.y < 2 && L.tick <= 0) { L.tick = 1; e.receive(50 * (g.fps ? 1 : SOUL_HP.mob) * g.diff.hp * g.foe.hp, 60, bx, bz, 3); } L.tick -= dt;
      } else if (L.t.kind === 'tide') {
        // 水一直都在：平常清澈無害，冒泡轉綠是預告，全綠就有毒。站上高一階的地方就沒事
        const bad = u >= on, k = Math.max(bad ? 1 : clamp((u - tell) / C.tell, 0, 1) * 0.4, clamp(1 - u / 1.2, 0, 1) * (this.time > C.period ? 1 : 0)), m = L.mats![0] as THREE.MeshStandardMaterial;
        m.color.copy(CLEAN).lerp(TOXIC, k); m.emissive.copy(TOXIC).multiplyScalar(k * (bad ? 0.3 + Math.sin(this.time * 5) * 0.06 : 0.08)); m.opacity = 0.6 + k * 0.28;
        if (!close) continue; if (at(tell) && d < 8) { g.audio.play('gulp'); g.ui.hint('水在變綠，有毒。站到高處'); }
        if (k > 0.05 && d < 22) for (let n = Math.random() < dt * (bad ? 60 : 24) ? 1 : 0; n > 0; n--) { const bx = p.pos.x + (Math.random() - 0.5) * 22, bz = p.pos.z + (Math.random() - 0.5) * 22; if (this.inside(L, bx, bz) && g.world.grid.visualAt(bx, bz) < L.y + 0.12) g.fx.burst(new THREE.Vector3(bx, L.y + 0.18, bz), 3, 0x8dff4a, 0.7, 0.13, 0.7); }
        if (bad && !p.dead && this.inside(L, p.pos.x, p.pos.z) && p.pos.y < L.y + 0.2) { p.poison = 0.35; if ((L.tick -= dt) <= 0) { L.tick = 0.5; p.hurt(6 * g.diff.dmg * g.foe.dmg); g.audio.play('hurt', 0.4); g.fx.burst(new THREE.Vector3(p.pos.x, p.pos.y + 0.5, p.pos.z), 8, 0x8dff4a, 1.6, 0.11, 0.6); } } else if (!bad) L.tick = 0;
      } else {
        const gone = u >= on, k = clamp((u - tell) / C.tell, 0, 1); if (gone !== !!L.gone) { L.gone = gone; for (const c of L.cells!) if (gone) g.world.grid.gone.add(c); else g.world.grid.gone.delete(c); if (vol && gone) g.audio.play('tellWait', vol); }
        const blink = gone ? 0 : k > 0 ? 0.55 + Math.sin(u * 24) * 0.25 : 1; (L.mats![0] as THREE.MeshStandardMaterial).opacity = u < 0.35 ? u / 0.35 : blink; L.o!.visible = !gone; L.mats![1].opacity = gone || !k ? 0 : 0.2 + k * 0.4;
        if (gone && close) for (const e of g.enemies) if (e.alive && !e.isBoss && L.cells!.includes(g.world.grid.idx(Math.floor(e.pos.x / CELL), Math.floor(e.pos.z / CELL)))) e.receive(1e6, 0, e.pos.x, e.pos.z, 0, true);
      }
    }
  }
  dispose() { for (const L of this.list) { L.cells?.forEach((c) => this.g.world.grid.gone.delete(c)); L.tell?.dispose(); L.mats?.forEach((m) => m.dispose()); } this.list = []; }
}
