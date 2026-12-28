import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from '../actors/rig';
import { hash, lerp, rand, vnoise } from '../core/math';
import { LevelBuilder, shuffleItems, type Gate, type LevelDef, type PropType } from '../levels/builder';
import { CELL, Grid, PIT_Y, type Cell } from './grid';
import { signal } from '../signal';
import { glowTex, surface, texScale } from './textures';

const SIDE: Record<string, string> = { tile: 'marble', shallow: 'slate', plank: 'slate', basalt: 'soot', ash: 'blank', graph: 'blank' };
/** 各種牆材對應的裝飾石材顏色 */
const STONE: Record<string, number> = { rock: 0x85806e, brick: 0x8e867a, marble: 0x9a9eac, slate: 0x7a8684, soot: 0x6e6560, basalt: 0x7a716c, blank: 0xb4b2ae };
const D = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export interface GateObj { def: Gate; mesh: THREE.Object3D; y: number; open: boolean; t: number }

/** 把關卡資料變成畫面。地形是一整張高度場，其餘裝飾用 InstancedMesh */
export class World {
  group = new THREE.Group();
  b: LevelBuilder; grid: Grid;
  gates: GateObj[] = [];
  fog!: THREE.Mesh; bonfire!: THREE.Group; exit!: THREE.Group;
  items = new Map<string, THREE.Object3D>();
  /** 射擊模式的寶箱：箱蓋與箱子上的光 */
  chests = new Map<string, { lid: THREE.Group; glow: THREE.Object3D; open: boolean; t: number }>();
  private flames: THREE.Sprite[] = [];
  private lights: THREE.PointLight[] = [];
  private motes!: THREE.Points;
  private wind = { value: 0 };
  sun: THREE.DirectionalLight;
  private sky!: THREE.Mesh;

  constructor(readonly def: LevelDef, scene: THREE.Scene, private high: boolean, seed = 0, private guns = false) {
    this.b = new LevelBuilder(def); if (seed) shuffleItems(this.b.items, seed); this.grid = this.b.grid; scene.add(this.group);
    const T = def.theme;
    scene.fog = new THREE.FogExp2(T.fog, T.fogDensity); scene.background = new THREE.Color(T.fog);
    this.group.add(new THREE.HemisphereLight(T.hemiSky, T.hemiGround, T.hemiPower));
    this.sun = new THREE.DirectionalLight(T.sun, T.sunPower); this.sun.castShadow = true;
    const m = high ? 2048 : 1024; this.sun.shadow.mapSize.set(m, m); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
    this.group.add(this.sun, this.sun.target);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff9a4a, 0, 13, 1.6); this.lights.push(l); this.group.add(l); }
    this.terrain(); this.trim(); this.props(); if (high) this.grass(); this.skybox(); this.backdrop(); this.liquid(); this.interactives(); this.makeMotes();
  }

  private terrain() {
    const g = this.grid, bufs = new Map<string, { p: number[]; n: number[]; u: number[]; c: number[] }>();
    let band = 0; const buf = (n: string) => { const m = `${n}|${band}`; let b = bufs.get(m); if (!b) bufs.set(m, (b = { p: [], n: [], u: [], c: [] })); return b; };
    const quad = (m: string, v: number[][], n: number[], shade: number[]) => {
      const b = buf(m), s = texScale(m);
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z] = v[i]; b.p.push(x, y, z); b.n.push(...n);
        if (Math.abs(n[1]) > 0.5) b.u.push(x / s, z / s); else if (Math.abs(n[0]) > 0.5) b.u.push(z / s, y / s); else b.u.push(x / s, y / s);
        b.c.push(shade[i], shade[i], shade[i]);
      }
    };
    // 牆頂角點高度：岩石用雜訊讓稜線自然起伏
    const corner = (c: Cell, x: number, z: number) => (c.rough ? c.top + (vnoise(x * 0.31, z * 0.31) * 1.5 + vnoise(x * 0.9, z * 0.9) * 0.5 - 0.6) * c.rough : c.top);
    const hAt = (c: Cell | undefined, cx: number, cz: number, x: number, z: number): number => {
      if (!c) return 0; if (c.kind === 'pit' || c.mat === 'ghost') return PIT_Y * 0.6;
      if (c.kind === 'wall') return corner(c, x, z);
      if (c.y0 === c.y1) return c.y0;
      return c.axis === 'x' ? (x === cx ? c.y0 : c.y1) : (z === cz ? c.y0 : c.y1);
    };
    const ao = (x: number, z: number, y: number) => { let k = 0; for (const [i, j] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = g.cell(x + i, z + j); if (!c || hAt(c, x + i, z + j, x, z) > y + 0.8) k++; } return 1 - k * 0.17; };
    // 每 24 格一段，看不到的段落就不畫
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      band = Math.floor(z / 24); const c = g.cell(x, z)!; if (c.kind === 'pit' || c.mat === 'ghost') continue;
      const cs = [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]], hs = cs.map(([a, b]) => hAt(c, x, z, a, b));
      const v = cs.map(([a, b], i) => [a * CELL, hs[i], b * CELL]);
      const top = c.kind === 'wall' && c.mat === 'rock' ? 'dirt' : c.mat;
      const nx = (hs[0] - hs[3]) / CELL, nz = (hs[0] - hs[1]) / CELL, nl = Math.hypot(nx, 1, nz);
      quad(top, v, [nx / nl, 1 / nl, nz / nl], cs.map(([a, b], i) => (c.kind === 'wall' ? 0.72 : ao(a, b, hs[i])) * (0.9 + vnoise(a * 0.5, b * 0.5) * 0.2)));
      for (const [i, j] of D) {
        const n = g.cell(x + i, z + j), e = i === 1 ? [[x + 1, z + 1], [x + 1, z]] : i === -1 ? [[x, z], [x, z + 1]] : j === 1 ? [[x, z + 1], [x + 1, z + 1]] : [[x + 1, z], [x, z]];
        const hi = e.map(([a, b]) => hAt(c, x, z, a, b)), lo = e.map(([a, b]) => hAt(n, x + i, z + j, a, b));
        if (hi[0] - lo[0] < 0.02 && hi[1] - lo[1] < 0.02) continue;
        const l0 = Math.min(lo[0], hi[0]), l1 = Math.min(lo[1], hi[1]);
        const side = c.kind === 'wall' ? c.mat : c.mat === 'dirt' || c.mat === 'mud' ? 'rock' : SIDE[c.mat] ?? 'brick';
        quad(side, [[e[0][0] * CELL, l0, e[0][1] * CELL], [e[1][0] * CELL, l1, e[1][1] * CELL], [e[1][0] * CELL, hi[1], e[1][1] * CELL], [e[0][0] * CELL, hi[0], e[0][1] * CELL]], [i, 0, j], [0.5, 0.5, 1.05, 1.05]);
      }
    }
    for (const [m, b] of bufs) {
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      const mesh = new THREE.Mesh(q, surface(m.split('|')[0])); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh);
    }
  }

  private inst(geo: THREE.BufferGeometry, ms: THREE.Matrix4[], mat: THREE.Material, shadow = true) {
    if (!ms.length) return;
    // 依南北位置分段，各自算包圍球，視野外的整段略過
    const by = new Map<number, THREE.Matrix4[]>(); for (const m of ms) { const k = Math.floor(m.elements[14] / 48), l = by.get(k); if (l) l.push(m); else by.set(k, [m]); }
    for (const l of by.values()) { const i = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, k) => i.setMatrixAt(k, m)); i.castShadow = shadow; i.receiveShadow = true; i.computeBoundingSphere(); i.boundingSphere!.radius += 1; this.group.add(i); }
  }
  private mx = (x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

  /** 岩壁腳邊堆石頭、磚牆加扶壁和垛口，打散方格感 */
  private trim() {
    const g = this.grid, rocks: THREE.Matrix4[] = [], but: THREE.Matrix4[] = [], cren: THREE.Matrix4[] = [], ivy: THREE.Matrix4[] = [];
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const c = g.cell(x, z)!; if (c.kind !== 'floor') continue;
      for (const [i, j] of D) {
        const n = g.cell(x + i, z + j); if (!n || n.kind !== 'wall') continue;
        const ex = (x + 0.5 + i * 0.5) * CELL, ez = (z + 0.5 + j * 0.5) * CELL, y = Math.min(c.y0, c.y1), r = hash(x * 3 + i, z * 5 + j);
        if (n.mat === 'rock') {
          for (let k = 0; k < 2; k++) { const q = hash(x + k * 9, z + i * 4 + j); rocks.push(this.mx(ex + i * 0.45 + (j ? (q - 0.5) * 1.8 : 0), y + q * 0.5 + k * 1.7 * r, ez + j * 0.45 + (i ? (q - 0.5) * 1.8 : 0), q * 9, [0.7 + r * 0.8, 0.6 + q * 1.1, 0.7 + q * 0.7], q, r)); }
          if (r > 0.55) ivy.push(this.mx(ex + i * 0.2, n.top + 0.3, ez + j * 0.2, r * 7, 0.35 + r * 0.5));
        } else {
          const h = n.top - y; if (h < 2) continue;
          if ((x + z) % 3 === 0) { const w = 0.55; but.push(this.mx(ex + i * 0.12, y + h / 2, ez + j * 0.12, 0, [i ? 0.7 : w, h + 0.5, j ? 0.7 : w])); }
          if (r < 0.75) cren.push(this.mx(ex + i * 0.4, n.top + 0.4, ez + j * 0.4, 0, [i ? 0.7 : 1.1, 0.8 + r * 0.4, j ? 0.7 : 1.1]));
        }
      }
    }
    const rock = (s: number) => { const q = new THREE.IcosahedronGeometry(1, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + vnoise(p.getX(i) * 2 + s + 9, p.getY(i) * 2 + p.getZ(i) * 3 + 9) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return paint(q, 0x7d786a); };
    const std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    if (this.styledTrim(std)) return;
    this.inst(rock(3), rocks, std); this.inst(paint(new THREE.BoxGeometry(1, 1, 1), new THREE.Color(STONE[this.def.wallMat]).multiplyScalar(0.92).getHex()), but, std); this.inst(paint(new THREE.BoxGeometry(1, 1, 1), new THREE.Color(STONE[this.def.wallMat]).multiplyScalar(0.82).getHex()), cren, std);
    this.inst(this.bush(), ivy, std);
  }
  /** 建築樣式。roof 是木構民房的石板屋簷與亮著燈的窗；forge 是扶壁加垂鍊；none 什麼都沒畫完。回傳 true 表示不再加預設的扶壁垛口 */
  private styledTrim(std: THREE.Material): boolean {
    const S = this.def.theme.trim, g = this.grid; if (!S) return false;
    if (S === 'none') return true;
    const a: THREE.Matrix4[] = [], b: THREE.Matrix4[] = [], c: THREE.Matrix4[] = [], bx = (w: number, h: number, d: number, col: number, x = 0, y = 0, z = 0, rx = 0) => paint(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx);
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const f = g.cell(x, z)!; if (f.kind === 'wall') continue;
      for (const [i, j] of D) {
        const n = g.cell(x + i, z + j); if (!n || n.kind !== 'wall') continue;
        const y = f.kind === 'pit' ? n.top - 3 : Math.min(f.y0, f.y1), h = n.top - y; if (h < 2) continue;
        const ex = (x + 0.5 + i * 0.5) * CELL, ez = (z + 0.5 + j * 0.5) * CELL, ry = Math.atan2(-i, -j), r = hash(x * 3 + i, z * 5 + j);
        a.push(this.mx(ex, n.top, ez, ry));
        if (f.kind === 'pit') continue;
        if ((x + z) % 2 === 0) b.push(this.mx(ex, y, ez, ry, [1, h, 1]));
        if (r > 0.62 && h > (S === 'roof' ? 3.5 : 4.6)) c.push(this.mx(ex, y + (S === 'roof' ? 1.9 : Math.min(h - 1.9, 3.2 + r)), ez, ry));
      }
    }
    if (S === 'roof') {
      const tile: THREE.BufferGeometry[] = [bx(2.06, 0.1, 1.5, 0x4a5052, 0, 0.5, 0.2, 0.62), bx(2.06, 0.1, 1.4, 0x42484a, 0, 0.5, -0.9, -0.62), bx(2.06, 0.16, 0.2, 0x34393b, 0, 0.93, -0.38), bx(2.06, 0.2, 0.16, 0x3a2c22, 0, 0.02, 0.62)];
      for (let k = 0; k < 4; k++) tile.push(bx(2.0, 0.05, 0.05, 0x363c3e, 0, 0.16 + k * 0.21, 0.78 - k * 0.3, 0.62));
      this.inst(mergeGeometries(tile), a, std);
      // 半木構：立柱與斜撐
      this.inst(mergeGeometries([bx(0.2, 1, 0.18, 0x3a2c22, 0, 0.5, 0.05), bx(0.13, 0.42, 0.12, 0x3a2c22, 0.42, 0.72, 0.04, 0), bx(0.13, 0.42, 0.12, 0x3a2c22, -0.42, 0.72, 0.04, 0)]), b, std);
      const win = [bx(0.92, 1.5, 0.1, 0x3a2c22, 0, 0, 0.03), bx(0.74, 1.3, 0.06, 0xd8a850, 0, 0, 0.08)]; for (const k of [-0.18, 0.18]) win.push(bx(0.04, 1.3, 0.05, 0x2a201a, k, 0, 0.12)); for (const k of [-0.4, 0, 0.4]) win.push(bx(0.74, 0.04, 0.05, 0x2a201a, 0, k, 0.12));
      this.inst(mergeGeometries(win), c, std);
      return true;
    }
    // 鑄坑：石牆上垂著鐵鍊與沒鑄完的小鐘
    const ch: THREE.BufferGeometry[] = [bx(0.16, 0.16, 0.7, 0x3a3430, 0, 1.5, 0.3)]; for (let k = 0; k < 7; k++) ch.push(paint(new THREE.TorusGeometry(0.09, 0.028, 5, 8), 0x48403a, 0, 1.36 - k * 0.17, 0.56, 0, k % 2 ? 1.57 : 0));
    ch.push(paint(new THREE.CylinderGeometry(0.1, 0.32, 0.5, 10), 0x9a7440, 0, -0.05, 0.56), paint(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 10), 0x6e5028, 0, -0.31, 0.56));
    this.inst(mergeGeometries(ch), c, std);
    return false;
  }
  private bush() { return mergeGeometries([0, 1, 2].map((i) => paint(new THREE.IcosahedronGeometry(0.6 - i * 0.1, 0), [0x4c5030, 0x5a5a34, 0x434628][i], Math.sin(i * 2.4) * 0.5, 0.1 + i * 0.12, Math.cos(i * 2.4) * 0.5).scale(1, 0.75, 1))); }

  private geo(t: PropType): THREE.BufferGeometry {
    const bx = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
    const cy = (a: number, b: number, h: number, s: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => paint(new THREE.CylinderGeometry(a, b, h, s), c, x, y, z, rx, ry, rz);
    const st = this.def.theme.backdrop === 'origin' ? 0xaaa59c : STONE[this.def.wallMat], sd = new THREE.Color(st).multiplyScalar(0.72).getHex();
    const S = this.def.theme.style ?? 'stone', tor = (r: number, w: number, c: number, x: number, y: number, z: number, arc = Math.PI * 2, rz = 0) => paint(new THREE.TorusGeometry(r, w, 7, 30, arc), c, x, y, z, 0, 0, rz);
    // 最後一關的道具只畫了一半
    const alt: Partial<Record<string, () => THREE.BufferGeometry[]>> = {
      // 素描：只剩輪廓的門與框
      'sketch/arch': () => [bx(0.28, 6, 0.28, 0x9a9894, -4.2, 3), bx(0.28, 4.4, 0.28, 0x9a9894, 4.2, 2.2), bx(6.6, 0.28, 0.28, 0x9a9894, -1, 6), bx(0.28, 0.9, 0.28, 0x9a9894, 4.4, 5.4, 0.3, 0.3, 0, 0.5)],
      'sketch/pillar': () => [0, 1, 2, 3, 4].map((k) => bx(0.8 - k * 0.05, 0.55, 0.8 - k * 0.05, 0xa8a6a2, Math.sin(k * 2) * 0.1 * k, 0.3 + k * (0.75 + k * 0.12), Math.cos(k * 3) * 0.08 * k, k * 0.05, k * 0.4)),
      'sketch/stump': () => [bx(0.8, 0.55, 0.8, 0xa8a6a2, 0, 0.3), bx(0.7, 0.5, 0.7, 0xa8a6a2, 0.9, 0.7, 0.3, 0.4, 0.5), bx(0.4, 0.4, 0.4, 0xa8a6a2, -0.6, 1.5, 0.2, 0.7, 0.2)],
    };
    const special = alt[`${S}/${t}`]; if (special) return mergeGeometries(special());
    const L: Record<PropType, () => THREE.BufferGeometry[]> = {
      grave: () => [bx(0.75, 0.9, 0.2, st, 0, 0.45, 0, 0.06), cy(0.375, 0.375, 0.2, 10, st, 0, 0.9, 0.05, Math.PI / 2 + 0.06), bx(1, 0.16, 0.5, sd, 0, 0.06), bx(0.4, 0.05, 0.03, sd, 0, 0.75, 0.13), bx(0.3, 0.05, 0.03, sd, 0, 0.6, 0.12)],
      pillar: () => [bx(1.25, 0.35, 1.25, sd, 0, 0.17), cy(0.42, 0.48, 4.6, 10, st, 0, 2.6), cy(0.62, 0.44, 0.4, 10, st, 0, 5.0), bx(1.3, 0.3, 1.3, sd, 0, 5.3), cy(0.52, 0.52, 0.12, 10, sd, 0, 0.5)],
      stump: () => [bx(1.25, 0.35, 1.25, sd, 0, 0.17), cy(0.4, 0.48, 1.5, 10, st, 0, 1.0, 0, 0.05), cy(0.42, 0.42, 1.7, 10, st, 1.3, 0.42, 0.5, 1.4, 0.6, 0.6), bx(0.5, 0.4, 0.4, sd, -0.9, 0.2, 0.7, 0.3, 0.8)],
      tree: () => { const o = [cy(0.13, 0.3, 2.6, 6, 0x3c3328, 0, 1.3, 0, 0.08, 0, 0.1), cy(0.07, 0.14, 1.8, 5, 0x3c3328, -0.35, 3.2, 0.25, 0.2, 0, 0.35)]; for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 1.9 + i * 0.27, l = 1.5 - i * 0.09; o.push(cy(0.015, 0.06, l, 4, 0x352d24, Math.sin(a) * l * 0.42 - 0.2, h + 0.3, Math.cos(a) * l * 0.42, Math.cos(a) * 0.95, 0, -Math.sin(a) * 0.95)); } return o; },
      rock: () => [paint(new THREE.IcosahedronGeometry(0.95, 1), 0x77725f, 0, 0.35, 0).scale(1, 0.8, 1), paint(new THREE.IcosahedronGeometry(0.5, 0), 0x6a6556, 0.8, 0.15, 0.4)],
      boat: () => [bx(1.1, 0.1, 2.8, 0x4a3a2a, 0, 0.18), bx(0.1, 0.5, 2.8, 0x5a4632, -0.6, 0.38, 0, 0, 0, 0.25), bx(0.1, 0.5, 2.8, 0x5a4632, 0.6, 0.38, 0, 0, 0, -0.25), bx(1.0, 0.5, 0.1, 0x5a4632, 0, 0.38, 1.4, 0.3), bx(1.0, 0.5, 0.1, 0x5a4632, 0, 0.38, -1.4, -0.3), bx(1.2, 0.07, 0.3, 0x3c2d1e, 0, 0.5, 0.4), cy(0.03, 0.03, 2.4, 5, 0x3c2d1e, 0.5, 0.65, 0, 1.45, 0.3)],
      post: () => [cy(0.13, 0.17, 1.9, 7, 0x3e3226, 0, 0.75), cy(0.16, 0.16, 0.12, 7, 0x8a7a50, 0, 1.35), cy(0.17, 0.12, 0.12, 7, 0x2c241c, 0, 1.74)],
      anvil: () => [bx(0.7, 0.55, 0.6, 0x3a2c24, 0, 0.27), bx(0.4, 0.28, 0.34, 0x4c4a4c, 0, 0.68), bx(1.15, 0.26, 0.42, 0x5c5a5c, 0, 0.92), cy(0.02, 0.18, 0.5, 6, 0x5c5a5c, 0.8, 0.95, 0, 0, 0, -1.57), bx(0.5, 0.06, 0.1, 0xff7a2a, -0.1, 1.08)],
      crucible: () => [cy(0.75, 0.5, 1.1, 10, 0x4a3e3c, 0, 0.6), cy(0.82, 0.82, 0.14, 10, 0x6a5648, 0, 1.12), cy(0.66, 0.66, 0.05, 10, 0xff6a1c, 0, 1.18), bx(1.9, 0.1, 0.1, 0x2c2624, 0, 0.9), bx(0.14, 1.0, 0.5, 0x2c2624, 0.95, 0.5), bx(0.14, 1.0, 0.5, 0x2c2624, -0.95, 0.5)],
      bellshard: () => { const o = new THREE.LatheGeometry([[0.1, 2.5], [0.7, 2.4], [1.0, 1.7], [1.25, 0.7], [1.75, 0.1], [1.8, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 9, 0, 3.9), i = o.clone(), ix = i.index!; for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a); } return [paint(o, 0xa88a54, 0, 0.35, 0, 0.35, 0, 0.2), paint(i, 0x6a5430, 0, 0.35, 0, 0.35, 0, 0.2), bx(0.7, 0.3, 0.5, 0x8a7044, 1.7, 0.12, 0.9, 0, 0.5, 0.3)]; },
      lantern: () => [cy(0.05, 0.07, 3.1, 6, 0x2e2a28, 0, 1.55), bx(0.9, 0.07, 0.07, 0x2e2a28, 0.4, 3.0), cy(0.15, 0.17, 0.42, 6, 0xffc070, 0.75, 2.45), cy(0.02, 0.28, 0.2, 6, 0x2e2a28, 0.75, 2.78), cy(0.22, 0.18, 0.07, 6, 0x2e2a28, 0.75, 2.21), ...[0, 1, 2, 3, 4, 5].map((k) => cy(0.016, 0.016, 0.46, 4, 0x2e2a28, 0.75 + Math.sin(k * 1.047) * 0.2, 2.45, Math.cos(k * 1.047) * 0.2))],
      willow: () => { const o = [cy(0.16, 0.34, 3.4, 7, 0x2e2822, 0, 1.7, 0, 0.1, 0, 0.12)]; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.5 + (i % 5) * 0.38, l = 1.4 + (i % 4) * 0.5; o.push(cy(0.012, 0.03, r * 1.3, 4, 0x2e2822, Math.sin(a) * r * 0.5 - 0.3, 3.55, Math.cos(a) * r * 0.5 + 0.2, Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3), bx(0.09, l, 0.03, i % 3 ? 0x55665a : 0x435248, Math.sin(a) * r - 0.3, 3.6 - l / 2, Math.cos(a) * r + 0.2, 0, a)); } return o; },
      // 鐘輪：鐘樓上用來拉繩敲鐘的木輪
      gear: () => { const o = [tor(1.5, 0.1, 0x5a4430, 0, 1.6, 0.1), tor(1.5, 0.1, 0x5a4430, 0, 1.6, -0.1), cy(0.2, 0.2, 0.5, 10, 0x6e5028, 0, 1.6, 0, 1.57), bx(0.2, 1.7, 0.2, 0x3e3024, 0, 0.8, 0.34), bx(0.2, 1.7, 0.2, 0x3e3024, 0, 0.8, -0.34), bx(1.4, 0.16, 1.0, 0x3e3024, 0, 0.08)]; for (let k = 0; k < 4; k++) o.push(bx(2.9, 0.11, 0.1, 0x6a5038, 0, 1.6, 0, 0, 0, (k / 4) * Math.PI)); return o; },
      // 鐘模：泥做的外模，用鐵箍箍住
      pipe: () => [paint(new THREE.LatheGeometry([[0, 2.3], [0.4, 2.2], [0.62, 1.7], [0.72, 1.0], [0.98, 0.3], [1.05, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 12), 0x8a6a50, 0, 0.2, 0), tor(0.7, 0.04, 0x3a3430, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 1.4, 0), tor(0.92, 0.04, 0x3a3430, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.72, 0), bx(2.3, 0.2, 2.3, 0x4a4038, 0, 0.1), cy(0.1, 0.16, 0.3, 8, 0x3a3430, 0, 2.6)],
      door: () => [bx(0.16, 2.7, 0.2, 0x8a8884, -0.75, 1.35), bx(0.16, 2.7, 0.2, 0x8a8884, 0.75, 1.35), bx(1.66, 0.16, 0.2, 0x8a8884, 0, 2.72), bx(1.3, 2.5, 0.07, 0xb8b6b0, 0.5, 1.28, 0.45, 0, -0.9), paint(new THREE.IcosahedronGeometry(0.07, 0), 0xe0a838, 0.2, 1.25, 0.95)],
      stair: () => Array.from({ length: 9 }, (_, k) => bx(1.6, 0.14, 0.5, 0xa8a6a2, 0, 0.3 + k * 0.42, 0.9 - k * 0.48)),
      chair: () => [bx(0.6, 0.07, 0.6, 0x9a9894, 0, 0.55), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bx(0.06, 0.55, 0.06, 0x9a9894, x * 0.26, 0.27, z * 0.26))), bx(0.6, 0.8, 0.06, 0x9a9894, 0, 1.0, -0.28, -0.1)],
      crate: () => [bx(0.95, 0.95, 0.95, 0x5a432c, 0, 0.475), bx(1.0, 0.1, 1.0, 0x3c2d1e, 0, 0.1), bx(1.0, 0.1, 1.0, 0x3c2d1e, 0, 0.86), bx(0.6, 0.6, 0.6, 0x64492f, 0.1, 1.25, 0.05, 0, 0.4)],
      banner: () => [cy(0.04, 0.05, 4.4, 6, 0x2e241c, 0, 2.2), bx(1.3, 0.06, 0.06, 0x2e241c, 0, 4.2), bx(1.1, 1.7, 0.03, 0x74281e, 0, 3.3), bx(0.5, 0.7, 0.03, 0x74281e, -0.3, 2.15, 0, 0, 0, 0.12), bx(0.3, 0.45, 0.03, 0x6a231a, 0.35, 2.3, 0, 0, 0, -0.1), bx(0.16, 1.1, 0.045, 0xa8863e, 0, 3.35)],
      candle: () => [0, 1, 2, 3, 4, 5].flatMap((i) => { const a = i * 1.9, r = 0.12 + i * 0.07, h = 0.2 + ((i * 7) % 5) * 0.09; return [cy(0.045, 0.055, h, 6, 0xd8ccaa, Math.sin(a) * r, h / 2, Math.cos(a) * r)]; }),
      statue: () => [bx(1.5, 0.7, 1.5, sd, 0, 0.35), bx(1.2, 0.2, 1.2, st, 0, 0.8), cy(0.28, 0.62, 2.0, 8, st, 0, 1.9), cy(0.42, 0.3, 0.7, 8, st, 0, 3.1), paint(new THREE.IcosahedronGeometry(0.24, 1), st, 0, 3.65, 0.08), cy(0.08, 0.33, 0.6, 8, sd, 0, 3.72, -0.04, -0.15), bx(0.16, 0.9, 0.16, st, -0.28, 2.7, 0.35, -0.9), bx(0.16, 0.9, 0.16, st, 0.28, 2.7, 0.35, -0.9), cy(0.12, 0.26, 0.4, 8, 0x9a7a40, 0, 2.35, 0.72)],
      pew: () => [bx(2.6, 0.08, 0.5, 0x46342a, 0, 0.45), bx(2.6, 0.7, 0.07, 0x46342a, 0, 0.75, 0.25, 0.1), bx(0.08, 0.9, 0.55, 0x382a22, -1.3, 0.45), bx(0.08, 0.9, 0.55, 0x382a22, 1.3, 0.45)],
      arch: () => { const o = [bx(0.9, 5, 1.1, st, -4.4, 2.5), bx(0.9, 5, 1.1, st, 4.4, 2.5), bx(1.15, 0.35, 1.35, sd, -4.4, 5), bx(1.15, 0.35, 1.35, sd, 4.4, 5)]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; o.push(bx(1.45, 0.75, 0.95, i % 2 ? st : sd, -Math.cos(a) * 4.3, 5.2 + Math.sin(a) * 2.5, 0, 0, 0, a - Math.PI / 2 + (a < 1.5 ? 0.25 : a > 1.65 ? -0.25 : 0))); } return o; },
    };
    return mergeGeometries(L[t]());
  }
  private props() {
    const by = new Map<PropType, THREE.Matrix4[]>(), std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    for (const p of this.b.props) { const l = by.get(p.type) ?? []; if (!l.length) by.set(p.type, l); l.push(this.mx(p.x, p.y, p.z, p.rot, p.s, p.type === 'grave' ? Math.sin(p.x * 3) * 0.1 : 0, p.type === 'grave' ? Math.sin(p.z * 5) * 0.12 : 0)); if (p.type === 'candle') this.flame(p.x, p.y + 0.62, p.z, 0.55); if (p.type === 'lantern') { const c = Math.cos(p.rot), q = Math.sin(p.rot); this.flame(p.x + c * 0.75 * p.s, p.y + 2.5 * p.s, p.z - q * 0.75 * p.s, 1.3, 0xffb050); } if (p.type === 'crucible') { this.flame(p.x, p.y + 1.25, p.z, 2.1, 0xff6a20); this.b.torches.push({ x: p.x, y: p.y - 0.6, z: p.z }); } }
    for (const [t, l] of by) this.inst(this.geo(t), l, std);
    const poles = this.b.torches.filter((t) => !by.get('crucible')?.some((m) => Math.abs(m.elements[12] - t.x) < 0.01 && Math.abs(m.elements[14] - t.z) < 0.01));
    const pole = mergeGeometries([paint(new THREE.CylinderGeometry(0.04, 0.06, 1.7, 6), 0x2c2620, 0, 0.85, 0), paint(new THREE.CylinderGeometry(0.2, 0.08, 0.28, 8, 1, true), 0x4a4038, 0, 1.75, 0), paint(new THREE.CylinderGeometry(0.02, 0.22, 0.1, 5), 0x2c2620, 0, 0.05, 0)]);
    this.inst(pole, poles.map((t) => this.mx(t.x, t.y, t.z)), std);
    for (const t of poles) this.flame(t.x, t.y + 2.0, t.z, 1.1);
  }
  private flame(x: number, y: number, z: number, s: number, c = 0xffa050) {
    const m = new THREE.Sprite(signal(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, depthWrite: false, fog: false })));
    m.position.set(x, y, z); m.scale.setScalar(s); m.userData.s = s; this.group.add(m); this.flames.push(m); return m;
  }

  /** 鐘火旁邊是安全的：還沒發現玩家的小怪不會在這裡發現他。已經在追的、被打到的不受影響 */
  haven(x: number, z: number) { return this.b.camps.some((c) => Math.hypot(c.x - x, c.z - z) < 9); }
  private gems: THREE.Mesh[] = [];
  /** 道具：不透明的實體水晶。只靠加色光點，走近時會掉到畫面下緣，在亮地板或部分手機上也看不清楚 */
  gem(at: THREE.Vector3, c: number, k = 1) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.17 * k).scale(1, 1.6, 1), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.35, flatShading: true, fog: false }));
    m.position.copy(at); m.userData.y = at.y; this.gems.push(m); return m;
  }

  private grass() {
    const T = this.def.theme, ms: THREE.Matrix4[] = [], g = this.grid;
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const c = g.cell(x, z)!; if (c.mat !== 'dirt' && !(c.kind === 'wall' && c.mat === 'rock')) continue;
      const n = c.kind === 'wall' ? 0 : Math.floor(26 * Math.max(0, vnoise(x * 0.45, z * 0.45) * 1.6 - 0.3));
      for (let i = 0; i < n; i++) { const px = (x + Math.random()) * CELL, pz = (z + Math.random()) * CELL; ms.push(this.mx(px, g.visualAt(px, pz) - 0.02, pz, rand(6.3), [rand(0.7, 1.2), rand(0.45, 1.15), 1])); }
    }
    if (!ms.length) return;
    const geo = new THREE.BufferGeometry(), p: number[] = [], col: number[] = [], a = new THREE.Color(T.grass).multiplyScalar(0.42), b = new THREE.Color(T.grass).multiplyScalar(1.15);
    for (let i = 0; i < 5; i++) { const t = i * 1.3, ox = Math.sin(t * 5) * 0.12, oz = Math.cos(t * 3) * 0.12, dx = Math.cos(t) * 0.022, dz = Math.sin(t) * 0.022, h = 0.34 + (i % 3) * 0.1; p.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + Math.sin(t) * 0.12, h, oz + Math.cos(t) * 0.12); col.push(...a.toArray(), ...a.toArray(), ...b.toArray()); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = this.wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 wp=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float sw=sin(uT*1.7+wp.x*.45+wp.z*.3)*.12+sin(uT*3.9+wp.x*1.7)*.035; transformed.x+=sw*position.y*2.;');
    };
    this.inst(geo, ms, m, false);
  }

  private skybox() {
    const T = this.def.theme, sd = new THREE.Vector3(...T.sunDir).normalize();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(T.skyTop) }, b: { value: new THREE.Color(T.skyLow) }, f: { value: new THREE.Color(T.fog) }, s: { value: new THREE.Color(T.sun) }, d: { value: sd }, t: this.wind, n: { value: T.backdrop === 'void' ? 1 : 0 } },
      vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 a,b,f,s,d; uniform float t,n;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} 
        float ns(vec2 p){vec2 i=floor(p),k=fract(p);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),k.x),k.y);} 
        float fb(vec2 p){float r=0.,w=.5;for(int i=0;i<5;i++){r+=ns(p)*w;p=p*2.03+7.;w*=.5;}return r;}
        void main(){ vec3 q=normalize(v); float y=max(q.y,0.); vec3 c=mix(b,a,pow(clamp(y*1.5,0.,1.),.6)); c=mix(f,c,smoothstep(-.02,.22,q.y));
          float g=max(dot(q,d),0.); c+=s*(pow(g,9.)*.22+pow(g,90.)*.5+smoothstep(.9985,.9992,g)*2.2);
          vec2 u=q.xz/(y+.16); float cl=smoothstep(.45,.85,fb(u*1.1+t*.008)); c=mix(c,mix(a*.8,b+s*pow(g,5.)*.5,.55),cl*.6*smoothstep(.02,.3,q.y));
          vec2 st=floor(q.xz/(y+.4)*190.); c+=n*step(.9965,h(st))*(1.-cl)*smoothstep(.1,.5,q.y)*.9;
          gl_FragColor=vec4(c,1.); }`,
    }));
    this.sky.renderOrder = -10; this.group.add(this.sky);
    this.sun.userData.d = sd;
  }

  /** 遠景：碎裂的大鐘樓。每過一關就更近，讓玩家一直知道目的地在哪 */
  /** 深淵底下的水面或熔岩 */
  private liquid() {
    const L = this.def.liquid; if (!L) return;
    const T = this.def.theme, cx = this.def.w * CELL / 2, cz = this.def.h * CELL / 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { t: this.wind, c: { value: new THREE.Color(L.color) }, f: { value: new THREE.Color(T.fog) }, s: { value: new THREE.Color(T.skyLow) }, d: { value: T.fogDensity }, g: { value: L.glow } },
      vertexShader: 'varying vec3 w; void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec3 w; uniform float t,d,g; uniform vec3 c,f,s;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),k=fract(p);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),k.x),k.y);}
        void main(){ vec2 p=w.xz*.32; vec2 q=p+vec2(n(p*.7+t*.12),n(p*.7-t*.1+5.))*1.6; float a=n(q+t*.05)*.6+n(q*2.3-t*.08)*.4; vec3 v=normalize(cameraPosition-w); float fr=pow(1.-max(v.y,0.),3.);
          vec3 water=mix(c*(.55+a*.6),s,fr*.75)+smoothstep(.68,.74,a)*.10*s; float cr=smoothstep(.42,.6,a); vec3 lava=mix(vec3(.10,.03,.02),c*1.9,cr)+smoothstep(.62,.8,a)*vec3(1.2,.75,.2);
          vec3 o=mix(water,lava,g); float z=length(cameraPosition-w)*d; gl_FragColor=vec4(mix(f,o,exp(-z*z*mix(1.,.35,g))),1.); }`,
    }));
    m.position.set(cx, L.y, cz); this.group.add(m);
  }

  private far!: THREE.Group; private farZ = 0;
  private backdrop() {
    const T = this.def.theme, g = new THREE.Group(), mix = (k: number) => new THREE.Color(T.skyLow).lerp(new THREE.Color(T.skyTop), k);
    const flat = (k: number) => new THREE.MeshBasicMaterial({ color: mix(k), fog: false });
    for (let k = 0; k < 3; k++) {
      const n = 60, R = 330 - k * 45;
      const pos: number[] = [];
      for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.2832, a1 = ((i + 1) / n) * 6.2832, h = (i: number) => (T.backdrop === 'void' ? -30 : T.backdrop === 'origin' ? -52 : 6) + vnoise((i % n) * 0.42 + k * 20, k) * (62 - k * 13) + hash(i % n, k) * 9; const p = (a: number, y: number) => [Math.sin(a) * R, y, Math.cos(a) * R]; pos.push(...p(a0, -80), ...p(a1, -80), ...p(a1, h(i + 1)), ...p(a0, -80), ...p(a1, h(i + 1)), ...p(a0, h(i))); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = flat(0.16 + k * 0.16); m.side = THREE.DoubleSide; const o = new THREE.Mesh(q, m); o.renderOrder = -7 + k * 0.3; g.add(o);
    }
    if (T.backdrop === 'origin') {
      const t = new THREE.Group(), add = (o: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ord = -4) => { const q = new THREE.Mesh(o, m); q.position.set(x, y, z); q.renderOrder = ord; t.add(q); return q; };
      const spr = (c: number, s: number, x: number, y: number, z: number, o: number) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: o })); q.scale.setScalar(s); q.position.set(x, y, z); q.renderOrder = -6; t.add(q); };
      {
        // 倒懸在天上的第一口鐘，以及圍繞它的碎片
        const dk = new THREE.MeshBasicMaterial({ color: mix(0.95), fog: false }), gold = new THREE.MeshBasicMaterial({ color: 0xe8c98a, fog: false });
        const pr = [[0, 9], [2, 8.8], [3.4, 6.5], [4, 2], [5.4, -1.5], [7, -3], [7, -4]].map(([x, y]) => new THREE.Vector2(x * 6.5, y * 6.5));
        const b = add(new THREE.LatheGeometry(pr, 26), dk, 0, 128, -200, -3); b.rotation.z = Math.PI + 0.12; const rim = add(new THREE.TorusGeometry(45.5, 0.9, 6, 60), gold, 3, 155, -200, -3); rim.rotation.x = Math.PI / 2 + 0.12;
        spr(0xfff0c8, 230, 0, 130, -204, 0.55);
        for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 62 + (i % 7) * 11, q = add(new THREE.TetrahedronGeometry(2 + (i % 5) * 1.3), i % 4 ? dk : gold, Math.cos(a) * r, 118 + Math.sin(a) * r * 0.55, -190 + (i % 3) * 12, -3); q.rotation.set(i, i * 2, i * 3); }
      }
      t.position.y = -72;
      g.add(t); g.position.set((this.def.w * CELL) / 2, 0, this.farZ = (this.def.core * CELL) / 2); this.group.add(this.far = g); return;
    }
    const near = { bell: 0, spires: 1, void: 2, lake: 3, forge: 4 }[T.backdrop], Z = [-235, -175, -72, -150, -190][near], X = [26, -30, 0, 34, -24][near], S = [1, 1.05, 0.72, 1.1, 1][near], Y = [0, 0, -34, 26, 40][near];
    const dk = flat(0.5), md = flat(0.38), t = new THREE.Group(); t.position.set(X, Y, Z); t.scale.setScalar(S);
    const tb = (w: number, h: number, x: number, y: number, m = dk, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), m); q.position.set(x, y, 0); q.rotation.z = rz; q.renderOrder = -4; t.add(q); };
    tb(22, 90, 0, 40); tb(26, 4, 0, 62, md); tb(5, 38, -11, 100); tb(5, 26, 11, 95); tb(6, 60, -18, 30, md); tb(6, 48, 18, 24, md); tb(24, 5, -2, 119, dk, 0.08); tb(9, 9, 15, 116, md, 0.7);
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.ConeGeometry(4.5, 20, 6), dk); q.position.set(18 * s, s < 0 ? 70 : 58, 0); q.renderOrder = -4; t.add(q); }
    if (T.backdrop === 'lake' || T.backdrop === 'forge') { const q = new THREE.Mesh(new THREE.ConeGeometry(62, 120, 9), flat(0.42)); q.position.set(0, -62, -8); q.renderOrder = -4.5; t.add(q); }
    if (T.backdrop === 'forge') for (const [x, h, z, r] of [[-70, 70, -190, 11], [52, 84, -200, 12], [92, 60, -170, 9], [150, 76, -60, 12], [-160, 70, -40, 11]]) {
      const q = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 10), flat(0.45)); q.position.set(x, h / 2 - 10, z); q.renderOrder = -4; g.add(q);
      const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff6a24, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true, opacity: 0.55 })); e.scale.setScalar(r * 5); e.position.set(x, h - 8, z); e.renderOrder = -6; g.add(e);
    }
    const bellM = new THREE.MeshBasicMaterial({ color: new THREE.Color(T.sun).multiplyScalar(0.95), fog: false });
    const bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 9], [2, 8.8], [3.4, 6.5], [4, 2], [5.4, -1.5], [7, -3], [7, -4]].map(([x, y]) => new THREE.Vector2(x, y)), 18), bellM); bell.position.y = 98; bell.rotation.z = 0.14; bell.renderOrder = -3; t.add(bell);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: T.sun, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, opacity: 0.55, transparent: true })); halo.scale.setScalar(120); halo.position.y = 98; halo.renderOrder = -6; t.add(halo);
    const rm = new THREE.MeshBasicMaterial({ color: new THREE.Color(T.sun), fog: false, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    [[30, 5.1, 0.4], [38, 3.6, 2.2], [46, 2.4, 4.4]].forEach(([r, arc, rot]) => { const q = new THREE.Mesh(new THREE.TorusGeometry(r, 0.35, 5, 70, arc), rm); q.position.y = 98; q.rotation.z = rot; q.renderOrder = -5; t.add(q); });
    g.add(t); g.position.set((this.def.w * CELL) / 2, 0, this.farZ = near === 2 ? 0 : (this.def.core * CELL) / 2); this.group.add(this.far = g);
  }

  private interactives() {
    const b = this.b, std = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.4 }), y = (x: number, z: number) => this.grid.visualAt(x, z);
    const add = (geos: THREE.BufferGeometry[], x: number, z: number, p: THREE.Object3D = this.group) => { const m = new THREE.Mesh(mergeGeometries(geos), std); m.castShadow = m.receiveShadow = true; m.position.set(x, y(x, z), z); p.add(m); return m; };
    // 鐘火：三腳架下吊著一口小鐘
    for (const T of b.camps) { this.bonfire = new THREE.Group();
    const legs = [0, 1, 2].map((i) => { const a = i * 2.09; return paint(new THREE.CylinderGeometry(0.03, 0.045, 1.9, 5), 0x3a2e24, Math.sin(a) * 0.33, 0.9, Math.cos(a) * 0.33, -Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); });
    add([...legs, paint(new THREE.CylinderGeometry(0.07, 0.22, 0.32, 10), 0xb48a44, 0, 1.12, 0), paint(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), 0x7c5c2c, 0, 0.95, 0), ...[0, 1, 2, 3, 4, 5, 6].map((i) => paint(new THREE.IcosahedronGeometry(0.14, 0), 0x6a6458, Math.sin(i * 0.9) * 0.5, 0.05, Math.cos(i * 0.9) * 0.5))], T.x, T.z, this.bonfire);
    this.group.add(this.bonfire); this.flame(T.x, y(T.x, T.z) + 0.38, T.z, 1.5, 0xffb050); this.b.torches.push({ x: T.x, y: y(T.x, T.z) - 0.8, z: T.z }); this.grid.solids.push({ x: T.x, z: T.z, r: 0.5 }); }
    for (const n of b.notes) { add([paint(new THREE.BoxGeometry(0.5, 0.75, 0.16), 0x777260, 0, 0.36, 0, -0.18), paint(new THREE.BoxGeometry(0.7, 0.12, 0.4), 0x5c5848, 0, 0.05, 0)], n.x, n.z); this.flame(n.x, y(n.x, n.z) + 0.5, n.z, 0.6, 0x86b8ff); }
    for (const i of b.items) {
      const f = this.flame(i.x, y(i.x, i.z) + 0.5, i.z, 0.95, i.kind === 'embers' ? 0xffd890 : i.kind === 'shard' ? 0xffc040 : i.kind === 'rune' ? (this.guns ? 0xffa040 : 0x7fe8d0) : 0xd8c0ff); this.items.set(i.id, f);
      f.position.y += 0.35; const o = new THREE.Group(); o.add(f, this.gem(f.position, { embers: 0xff9a10, shard: 0xffd020, rune: this.guns ? 0xff5a08 : 0x10d8a8, stone: 0xa050ff }[i.kind], this.guns && i.kind === 'rune' ? 1.7 : 1)); this.group.add(o); this.items.set(i.id, o);
    }
    if (this.guns) for (const c of b.chests) {
      const wd = 0x5a3e26, wd2 = 0x4a321e, ir = 0x6e6a62, gold = 0xc89c50, box = (w: number, h: number, d: number, col: number, x = 0, yy = 0, zz = 0) => paint(new THREE.BoxGeometry(w, h, d), col, x, yy, zz);
      const o = new THREE.Group(), lid = new THREE.Group(), body = add([box(1.3, 0.06, 0.62, wd2, 0, 0.03), box(1.3, 0.42, 0.06, wd, 0, 0.24, 0.28), box(1.3, 0.42, 0.06, wd, 0, 0.24, -0.28), box(0.06, 0.42, 0.62, wd, 0.62, 0.24), box(0.06, 0.42, 0.62, wd, -0.62, 0.24), box(1.18, 0.02, 0.5, 0x7a2a22, 0, 0.3), ...[-0.42, 0.42].flatMap((x) => [box(0.09, 0.46, 0.67, ir, x, 0.23)]), ...[-0.62, 0.62].map((x) => box(0.09, 0.44, 0.09, ir, x, 0.23, 0.28))], c.x, c.z, o);
      const top = new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(0.31, 0.31, 1.3, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), wd2).scale(1, 0.75, 1), ...[-0.42, 0.42].map((x) => paint(new THREE.CylinderGeometry(0.33, 0.33, 0.09, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), ir).scale(1, 0.75, 1).translate(x, 0, 0)), box(1.3, 0.03, 0.62, wd, 0, 0.005), box(0.16, 0.18, 0.05, gold, 0, -0.02, 0.33)]), std);
      top.castShadow = true; top.position.z = 0.31; lid.add(top); lid.position.set(0, 0.46, -0.31); body.add(lid); body.rotation.y = c.yaw; this.group.add(o);
      this.grid.solids.push({ x: c.x, z: c.z, r: 0.55, h: 0.7 }); this.chests.set(c.id, { lid, glow: this.flame(c.x, y(c.x, c.z) + 0.95, c.z, 0.6, 0xffc850), open: false, t: 0 });
    }
    for (const g of b.gates) {
      const w = g.w * CELL, bars: THREE.BufferGeometry[] = [];
      for (let i = 0; i <= w / 0.4; i++) bars.push(paint(new THREE.BoxGeometry(0.08, 4.4, 0.08), 0x34302c, -w / 2 + i * 0.4, 2.2, 0));
      for (const h of [0.5, 1.7, 2.9, 4.1]) bars.push(paint(new THREE.BoxGeometry(w, 0.12, 0.14), 0x453c32, 0, h, 0));
      const m = add(bars, (g.x + g.w / 2) * CELL, (g.z + g.d / 2) * CELL);
      this.gates.push({ def: g, mesh: m, y: m.position.y, open: false, t: 0 }); this.setBlock(g, true);
      add([paint(new THREE.BoxGeometry(0.4, 0.7, 0.4), 0x5c5348, 0, 0.35, 0), paint(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 5), 0x9a7a40, 0.12, 0.95, 0, 0, 0, -0.45)], g.lx, g.lz);
    }
    const r = b.bossDoor, fw = r.w * CELL;
    this.fog = new THREE.Mesh(new THREE.PlaneGeometry(fw, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.wind, o: { value: 1 }, c: { value: new THREE.Color(this.def.theme.sun) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,o;uniform vec3 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float a=n(u*vec2(5.,4.)+vec2(t*.2,-t*.5))*.6+n(u*vec2(11.,9.)-vec2(t*.3,t*.8))*.4;gl_FragColor=vec4(c*(.7+a*.6),o*(.35+a*.6)*smoothstep(1.,.7,u.y));}' }));
    this.fog.position.set((r.x + r.w / 2) * CELL, y((r.x + 0.5) * CELL, (r.z + 0.5) * CELL) + 2.5, (r.z + 0.5) * CELL); this.group.add(this.fog);
    this.exit = new THREE.Group(); const e = b.exit; this.exit.position.set(e.x, y(e.x, e.z), e.z);
    const em = new THREE.Mesh(new THREE.LatheGeometry([[0, 1.1], [0.25, 1.05], [0.42, 0.75], [0.5, 0.2], [0.72, -0.2], [0.9, -0.4]].map(([a, c]) => new THREE.Vector2(a, c)), 16), new THREE.MeshStandardMaterial({ color: 0xc89c50, metalness: 0.7, roughness: 0.35, emissive: 0x6a4410, side: THREE.DoubleSide })); em.position.y = 1.7; this.exit.add(em);
    const eg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffcc70, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); eg.scale.setScalar(5); eg.position.y = 1.6; this.exit.add(eg); this.exit.visible = false; this.group.add(this.exit);
  }
  private setBlock(r: { x: number; z: number; w: number; d: number }, on: boolean) { for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) { const i = this.grid.idx(x, z); if (on) this.grid.blocked.add(i); else this.grid.blocked.delete(i); } }
  openGate(g: GateObj, instant = false) { g.open = true; this.setBlock(g.def, false); if (instant) g.t = 1; }
  openChest(id: string, instant = false) { const c = this.chests.get(id); if (!c) return; c.open = true; c.glow.visible = false; if (instant) c.t = 1; }
  lockArena(on: boolean) { this.setBlock(this.b.bossDoor, on); }
  inArena(x: number, z: number, m = 0) { const a = this.b.arena; return x > a.x * CELL + m && x < (a.x + a.w) * CELL - m && z > a.z * CELL + m && z < (a.z + a.d) * CELL - m; }

  private makeMotes() {
    const n = this.high ? 260 : 90, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = rand(-14, 14);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: this.def.theme.mote, size: 0.07, map: glowTex(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); this.motes.frustumCulled = false; this.group.add(this.motes);
  }

  update(dt: number, time: number, p: THREE.Vector3, cam: THREE.Vector3) {
    this.wind.value = time; this.sky.position.copy(cam);
    // 遠景跟著人往南退，但退得慢一點，一路走過去會覺得塔越來越近
    this.far.position.z = this.farZ + Math.max(0, cam.z - this.def.core * CELL) * 0.8;
    // 陰影跟著玩家，並對齊網格避免閃爍
    const s = 48 / 1024, sx = Math.round(p.x / s) * s, sz = Math.round(p.z / s) * s;
    this.sun.target.position.set(sx, p.y, sz); this.sun.position.copy(this.sun.userData.d as THREE.Vector3).multiplyScalar(55).add(this.sun.target.position);
    this.flames.forEach((f, i) => { const k = 0.85 + Math.sin(time * 9 + i * 3) * 0.08 + Math.sin(time * 23 + i) * 0.06; f.scale.setScalar((f.userData.s as number) * k); });
    this.gems.forEach((m, i) => { m.rotation.y = time * 1.6 + i; m.position.y = (m.userData.y as number) + Math.sin(time * 2.2 + i) * 0.06; });
    for (const c of this.chests.values()) { if (c.open && c.t < 1) c.t = Math.min(1, c.t + dt / 0.55); c.lid.rotation.x = -1.9 * (1 - (1 - c.t) ** 3); }
    const near = [...this.b.torches].sort((a, b) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 - (b.x - p.x) ** 2 - (b.z - p.z) ** 2);
    this.lights.forEach((l, i) => { const t = near[i]; if (!t) return; l.position.set(t.x, t.y + 2.2, t.z); const d = Math.hypot(t.x - p.x, t.z - p.z); l.intensity = lerp(22, 0, Math.min(1, Math.max(0, (d - 18) / 10))) * (0.9 + Math.sin(time * 11 + i * 2) * 0.08); });
    const a = this.motes.geometry.attributes.position as THREE.BufferAttribute; this.motes.position.copy(p);
    for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (0.18 + (i % 5) * 0.05); if (y > 9) y = -3; a.setXYZ(i, a.getX(i) + Math.sin(time * 0.5 + i) * dt * 0.25, y, a.getZ(i) + Math.cos(time * 0.4 + i) * dt * 0.25); }
    a.needsUpdate = true;
    for (const g of this.gates) if (g.open && g.mesh.visible) { g.t = Math.min(1, g.t + dt / 1.6); g.mesh.position.y = g.y - g.t * 4.6; if (g.t >= 1) g.mesh.visible = false; }
    // 進場後鏡頭還在門外時，別讓霧擋住視線
    const fz = this.fog.position.z; (this.fog.material as THREE.ShaderMaterial).uniforms.o.value = cam.z > fz - 0.3 && p.z < fz ? 0.06 : 1;
    if (this.exit.visible) { this.exit.children[0].rotation.z = Math.sin(time * 1.4) * 0.12; }
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose(); }); this.sun.shadow.map?.dispose(); }
}
