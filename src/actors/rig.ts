import * as THREE from 'three';
import { Flask, sip } from '../flask';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, smooth } from '../core/math';
import { signal, vivid } from '../signal';
import { glowTex } from '../world/textures';
import { BASE, JOINTS, SWINGS, type Joint, type Pose, type SwingName } from './poses';

export type Weapon = 'sword' | 'rusty' | 'spear' | 'great' | 'bow' | 'staff' | 'shovel' | 'knight' | 'bell' | 'oar' | 'hammer' | 'claw' | 'handbell';
export interface Look {
  scale: number; bulk: number; skin: number; cloth: number; armor: number; trim: number;
  helm: 'hood' | 'knight' | 'bare' | 'horned' | 'veil';
  weapon: Weapon; shield?: 'kite' | 'round'; cape?: number; robe?: boolean; /** 半透明的回聲 */ alpha?: number; eye?: number; plate?: boolean;
  /** 左手握在武器柄上的位置，有設就用反向運動學貼上去 */ leftHand?: number;
}
export const WEAPON_LEN: Record<Weapon, number> = { sword: 1.05, rusty: 0.85, spear: 1.7, great: 1.5, bow: 0.3, staff: 1.0, shovel: 1.6, knight: 1.4, bell: 1.55, oar: 2.0, hammer: 1.45, claw: 0.3, handbell: 0.5 };

type Bucket = { cloth: THREE.BufferGeometry[]; metal: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] };
const col = new THREE.Color();

/** 給幾何體上頂點色，並移動到指定位置 */
export function paint(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  n.computeVertexNormals();
  col.set(color);
  const c = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; }
  n.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return n;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (a: number, b: number, h: number, s = 8, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
const ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);

function weaponGeo(w: Weapon, L: Look, b: Bucket) {
  const wood = 0x4a3524, steel = w === 'rusty' ? 0x7a6656 : 0xc4ccd4, dark = 0x3c4048;
  const blade = (len: number, wid: number, from = 0.14) => {
    b.metal.push(paint(box(0.025, wid, len - from - 0.12), steel, 0, 0, from + (len - from - 0.12) / 2));
    b.metal.push(paint(cyl(0.001, wid * 0.7, 0.16, 4), steel, 0, 0, len - 0.05, Math.PI / 2, 0, 0).scale(0.35, 1, 1));
    b.metal.push(paint(box(0.04, 0.012, len - from - 0.2), dark, 0, 0, from + (len - from - 0.2) / 2));
  };
  const grip = (len: number, z = 0) => b.cloth.push(paint(cyl(0.02, 0.022, len), wood, 0, 0, z, Math.PI / 2));
  if (w === 'sword' || w === 'rusty' || w === 'knight' || w === 'great') {
    const wid = w === 'great' ? 0.13 : w === 'knight' ? 0.15 : 0.075;
    grip(w === 'great' ? 0.4 : 0.24); blade(WEAPON_LEN[w], wid);
    b.metal.push(paint(box(0.05, w === 'great' ? 0.42 : 0.28, 0.05), L.trim, 0, 0, 0.13));
    b.metal.push(paint(ball(0.04), L.trim, 0, 0, w === 'great' ? -0.22 : -0.14));
  } else if (w === 'spear') {
    b.cloth.push(paint(cyl(0.02, 0.022, 2.2), wood, 0, 0, 0.35, Math.PI / 2));
    b.metal.push(paint(cyl(0.001, 0.07, 0.36, 4), 0xb8c0c6, 0, 0, 1.6, Math.PI / 2));
  } else if (w === 'shovel') {
    b.cloth.push(paint(cyl(0.03, 0.035, 1.9), wood, 0, 0, 0.35, Math.PI / 2));
    b.metal.push(paint(box(0.05, 0.42, 0.5), 0x6d7478, 0, 0, 1.45)); b.metal.push(paint(box(0.03, 0.34, 0.14), 0xa5adb0, 0, 0, 1.74));
    b.metal.push(paint(box(0.08, 0.1, 0.16), dark, 0, 0, 1.16));
  } else if (w === 'staff') {
    b.cloth.push(paint(cyl(0.022, 0.028, 1.8), wood, 0, 0, 0.1, Math.PI / 2));
    b.metal.push(paint(new THREE.TorusGeometry(0.13, 0.02, 5, 12), L.trim, 0, 0, 1.08, 0, Math.PI / 2));
    b.glow.push(paint(ball(0.065), L.eye ?? 0x88bbff, 0, 0, 1.08));
  } else if (w === 'oar') {
    b.cloth.push(paint(cyl(0.028, 0.032, 2.3), wood, 0, 0, 0.4, Math.PI / 2)); b.cloth.push(paint(box(0.05, 0.3, 0.7), 0x5d4a34, 0, 0, 1.68));
    b.metal.push(paint(box(0.07, 0.34, 0.06), 0x5f8078, 0, 0, 1.98)); b.metal.push(paint(box(0.07, 0.12, 0.1), L.trim, 0, 0, 1.3));
  } else if (w === 'hammer') {
    b.cloth.push(paint(cyl(0.032, 0.036, 1.6), wood, 0, 0, 0.45, Math.PI / 2)); b.metal.push(paint(box(0.3, 0.62, 0.34), 0x4a4644, 0, 0, 1.28)); b.metal.push(paint(box(0.33, 0.12, 0.37), 0x7a6a58, 0, 0.27, 1.28)); b.metal.push(paint(box(0.33, 0.12, 0.37), 0x7a6a58, 0, -0.27, 1.28));
    if (L.eye) b.glow.push(paint(box(0.31, 0.08, 0.1), L.eye, 0, 0, 1.28));
  } else if (w === 'claw') {
    for (const i of [-1, 0, 1]) b.metal.push(paint(cyl(0.002, 0.014, 0.24, 4), 0x8a9a8c, i * 0.03, 0, 0.12, Math.PI / 2));
  } else if (w === 'handbell') {
    b.cloth.push(paint(cyl(0.022, 0.026, 0.3), wood, 0, 0, 0.02, Math.PI / 2)); b.metal.push(paint(ball(0.035), L.trim, 0, 0, -0.14));
    b.metal.push(paint(cyl(0.055, 0.15, 0.26, 10), 0xc09a50, 0, 0, 0.3, -Math.PI / 2)); b.metal.push(paint(cyl(0.16, 0.16, 0.035, 10), 0x8a6a34, 0, 0, 0.44, -Math.PI / 2));
    b.glow.push(paint(ball(0.045), 0xffe0a0, 0, 0, 0.45));
  } else if (w === 'bell') {
    b.metal.push(paint(cyl(0.028, 0.034, 1.9), dark, 0, 0, 0.3, Math.PI / 2));
    b.metal.push(paint(cyl(0.13, 0.27, 0.46, 12), 0xb08a48, 0, -0.1, 1.35)); b.metal.push(paint(cyl(0.28, 0.28, 0.05, 12), 0x7a5c2c, 0, -0.33, 1.35));
    b.metal.push(paint(ball(0.12), 0xc9a45c, 0, 0.16, 1.35));
  } else {
    b.cloth.push(paint(new THREE.TorusGeometry(0.6, 0.022, 5, 14, 2.1), wood, 0, 0, -0.42, 0, Math.PI / 2, 0));
  }
}

/** 全程式生成的人形骨架：13 個關節，每個關節合併成少量 mesh */
export class Rig {
  root = new THREE.Group();
  private tumble = new THREE.Group();
  private body = new THREE.Group();
  j = {} as Record<Joint, THREE.Object3D>;
  tip = new THREE.Object3D();
  hilt = new THREE.Object3D();
  private mats: THREE.MeshStandardMaterial[] = [];
  private cape: THREE.Object3D[] = [];
  private cur = {} as Record<Joint, THREE.Vector3>;
  /** 站姿，招式收招後會回到這裡 */
  base: Pose = BASE;
  private mount = new THREE.Group();
  private curY = 0; private curTilt = 0;
  private flashT = 0;
  private flashC = new THREE.Color();
  aura = 0;
  /** 招式預警：武器（或盾）發光的顏色與強度 */
  readonly tellColor = new THREE.Color(); tell = 0; tellShield = false; shiver = 0;
  private armMats: THREE.MeshStandardMaterial[] = []; private shieldMats: THREE.MeshStandardMaterial[] = [];
  private halo = new THREE.Sprite(signal(new THREE.SpriteMaterial({ map: glowTex(), depthWrite: false, transparent: true, fog: false })));
  phase = Math.random() * 6;
  readonly look: Look;
  readonly height: number;

  constructor(L: Look) {
    this.look = L; this.height = 1.8 * L.scale;
    this.root.add(this.tumble); this.tumble.position.y = 0.7; this.tumble.add(this.body); this.body.position.y = -0.7;
    this.root.scale.setScalar(L.scale);
    const mk = (n: Joint, p: THREE.Object3D, x: number, y: number, z: number) => {
      const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; p.add(o); this.j[n] = o; this.cur[n] = new THREE.Vector3(...(BASE[n] ?? [0, 0, 0])); return o;
    };
    const B = L.bulk;
    const hips = mk('hips', this.body, 0, 0.95, 0), spine = mk('spine', hips, 0, 0.08, 0), head = mk('head', spine, 0, 0.56, 0.01);
    const shR = mk('shR', spine, -0.23 * B, 0.45, 0), elR = mk('elR', shR, 0, -0.3, 0), wrR = mk('wrR', elR, 0, -0.3, 0);
    const shL = mk('shL', spine, 0.23 * B, 0.45, 0), elL = mk('elL', shL, 0, -0.3, 0), wrL = mk('wrL', elL, 0, -0.3, 0);
    const thR = mk('thR', hips, -0.11 * B, -0.02, 0), knR = mk('knR', thR, 0, -0.45, 0), thL = mk('thL', hips, 0.11 * B, -0.02, 0), knL = mk('knL', thL, 0, -0.45, 0);

    const mc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
    const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.65, flatShading: true });
    const mg = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.mats.push(mc, mm);
    const put = (o: THREE.Object3D, f: (b: Bucket) => void, own?: THREE.MeshStandardMaterial[]) => {
      const c = own ? mc.clone() : mc, m2 = own ? mm.clone() : mm; if (own) { own.push(c, m2); this.mats.push(c, m2); }
      const b: Bucket = { cloth: [], metal: [], glow: [] }; f(b);
      ([['cloth', c], ['metal', m2], ['glow', mg]] as const).forEach(([k, m]) => {
        if (!b[k].length) return;
        const mesh = new THREE.Mesh(mergeGeometries(b[k]), m); mesh.castShadow = k !== 'glow'; mesh.receiveShadow = true; o.add(mesh);
      });
    };
    const P = L.plate, limb = P ? L.armor : L.cloth;
    put(hips, (b) => {
      b.cloth.push(paint(cyl(0.16 * B, 0.18 * B, 0.2), L.cloth, 0, 0, 0));
      b.metal.push(paint(cyl(0.175 * B, 0.175 * B, 0.06), L.trim, 0, 0.09, 0));
      if (L.robe) b.cloth.push(paint(cyl(0.17 * B, 0.4 * B, 0.86, 9, true), L.cloth, 0, -0.45, 0));
      else {
        b.cloth.push(paint(box(0.22 * B, 0.42, 0.03), L.cloth, 0, -0.24, 0.15 * B, -0.12)); b.cloth.push(paint(box(0.24 * B, 0.46, 0.03), L.cloth, 0, -0.26, -0.15 * B, 0.12));
        if (P) for (const s of [-1, 1]) b.metal.push(paint(box(0.05, 0.24, 0.2), L.armor, 0.19 * B * s, -0.12, 0, 0, 0, 0.2 * s));
      }
    });
    put(spine, (b) => {
      const t = P ? b.metal : b.cloth;
      t.push(paint(cyl(0.225 * B, 0.165 * B, 0.36), P ? L.armor : L.cloth, 0, 0.3, 0).scale(1, 1, 0.72));
      t.push(paint(cyl(0.12 * B, 0.225 * B, 0.1), P ? L.armor : L.cloth, 0, 0.52, 0).scale(1, 1, 0.75));
      b.cloth.push(paint(cyl(0.155 * B, 0.155 * B, 0.18), L.cloth, 0, 0.06, 0).scale(1, 1, 0.8));
      b.cloth.push(paint(cyl(0.055, 0.065, 0.1), L.skin, 0, 0.58, 0));
      if (!P) b.cloth.push(paint(box(0.06, 0.52, 0.34 * B), L.trim, 0, 0.28, 0, 0, 0, 0.6));
      else b.metal.push(paint(box(0.03, 0.3, 0.03), L.trim, 0, 0.32, 0.165 * B));
    });
    put(head, (b) => {
      b.cloth.push(paint(ball(0.115), L.skin, 0, 0.12, 0).scale(0.92, 1.1, 1));
      if (L.helm === 'hood') { b.cloth.push(paint(cyl(0.05, 0.19, 0.34, 8, true), L.cloth, 0, 0.14, -0.035, -0.22)); b.cloth.push(paint(ball(0.13), L.cloth, 0, 0.17, -0.045)); }
      if (L.helm === 'knight' || L.helm === 'horned') {
        b.metal.push(paint(cyl(0.12, 0.14, 0.24, 8), L.armor, 0, 0.12, 0)); b.metal.push(paint(cyl(0.02, 0.12, 0.1, 8), L.armor, 0, 0.29, 0));
        b.cloth.push(paint(box(0.18, 0.025, 0.03), 0x0a0a0a, 0, 0.14, 0.125)); b.metal.push(paint(box(0.02, 0.28, 0.04), L.trim, 0, 0.16, 0.13));
      }
      if (L.helm === 'horned') for (const s of [-1, 1]) b.metal.push(paint(cyl(0.005, 0.035, 0.32, 6), L.trim, 0.17 * s, 0.32, 0, 0, 0, -0.55 * s));
      if (L.helm === 'veil') {
        b.cloth.push(paint(cyl(0.12, 0.24, 0.5, 9, true), L.trim, 0, 0.02, -0.03)); b.cloth.push(paint(ball(0.13), L.trim, 0, 0.19, -0.02));
        for (let i = -2; i <= 2; i++) b.metal.push(paint(cyl(0.004, 0.016, 0.2 - Math.abs(i) * 0.03, 4), L.armor, i * 0.05, 0.37 - Math.abs(i) * 0.02, 0.05, 0, 0, -i * 0.16));
      }
      if (L.eye) for (const s of [-1, 1]) b.glow.push(paint(ball(0.018, 0), L.eye, 0.042 * s, 0.14, L.helm === 'knight' || L.helm === 'horned' ? 0.145 : 0.108));
    });
    const arm = (up: THREE.Object3D, lo: THREE.Object3D, s: number) => {
      put(up, (b) => {
        (P ? b.metal : b.cloth).push(paint(cyl(0.062 * B, 0.05 * B, 0.3, 7), limb, 0, -0.15, 0));
        (P ? b.metal : b.cloth).push(paint(ball(P ? 0.12 * B : 0.08 * B), P ? L.armor : L.cloth, 0.02 * s, 0.01, 0).scale(1, 0.8, 1));
        if (P) b.metal.push(paint(cyl(0.12 * B, 0.13 * B, 0.03, 8), L.trim, 0.02 * s, -0.05, 0));
      });
      put(lo, (b) => { b.cloth.push(paint(cyl(0.048 * B, 0.036 * B, 0.28, 7), P ? L.cloth : L.skin, 0, -0.14, 0)); b.metal.push(paint(cyl(0.056 * B, 0.048 * B, 0.17, 7), L.armor, 0, -0.17, 0)); b.cloth.push(paint(ball(0.045 * B, 0), 0x2a2320, 0, -0.3, 0)); });
    };
    arm(shR, elR, -1); arm(shL, elL, 1);
    const leg = (up: THREE.Object3D, lo: THREE.Object3D) => {
      put(up, (b) => (P ? b.metal : b.cloth).push(paint(cyl(0.085 * B, 0.06 * B, 0.45, 7), P ? L.armor : L.cloth, 0, -0.22, 0)));
      put(lo, (b) => { b.cloth.push(paint(cyl(0.058 * B, 0.045 * B, 0.44, 7), L.cloth, 0, -0.22, 0)); b.metal.push(paint(cyl(0.068 * B, 0.052 * B, 0.26, 7), L.armor, 0, -0.2, 0.005)); b.metal.push(paint(ball(0.065 * B, 0), L.trim, 0, 0, 0.025)); b.cloth.push(paint(box(0.1 * B, 0.08, 0.24), 0x1e1a18, 0, -0.45, 0.045)); });
    };
    leg(thR, knR); leg(thL, knL);
    put(L.weapon === 'bow' ? wrL : wrR, (b) => weaponGeo(L.weapon, L, b), this.armMats);
    this.halo.visible = false; this.root.add(this.halo);
    wrR.add(this.tip, this.hilt); this.tip.position.z = WEAPON_LEN[L.weapon]; this.hilt.position.z = WEAPON_LEN[L.weapon] * 0.35;
    this.mount.position.y = 0.06; wrL.add(this.mount);
    if (L.shield) put(this.mount, (b) => {
      const k = L.shield === 'kite';
      const g = k ? cyl(0.3, 0.3, 0.05, 5) : cyl(0.3, 0.3, 0.05, 12);
      if (k) g.scale(0.85, 1, 1.35);
      b.metal.push(paint(g, L.armor, 0, 0.04, 0.09, Math.PI / 2, 0, k ? Math.PI : 0));
      const r = k ? cyl(0.235, 0.235, 0.062, 5) : cyl(0.23, 0.23, 0.062, 12);
      if (k) r.scale(0.85, 1, 1.35);
      b.cloth.push(paint(r, L.cape ?? L.cloth, 0, 0.04, 0.09, Math.PI / 2, 0, k ? Math.PI : 0));
      b.metal.push(paint(ball(0.07), L.trim, 0, 0.04, 0.125));
    }, this.shieldMats);
    if (L.alpha) queueMicrotask(() => this.fade(1));
    if (L.cape) {
      let p: THREE.Object3D = spine;
      for (let i = 0; i < 4; i++) {
        const o = new THREE.Group(); o.position.set(0, i ? -0.27 : 0.52, i ? 0 : -0.15 * B); p.add(o);
        put(o, (b) => b.cloth.push(paint(box((0.4 + i * 0.05) * B, 0.28, 0.02), L.cape!, 0, -0.135, 0)));
        this.cape.push(o); p = o;
      }
    }
  }

  flash(c: number, t = 0.12) { this.flashC.set(c); this.flashT = t; }

  private flask?: Flask; private drink = -1; private slung = false;
  /** 喝藥進度 0～1，負的表示沒在喝。瓶子拿在左手，盾先背到背後，雙手武器改成單手拿 */
  sipping(u: number) {
    this.drink = u; const on = u >= 0; if (!on && !this.flask) return;
    if (!this.flask) { this.flask = new Flask(); this.j.wrL.add(this.flask.group); }
    this.flask.group.visible = on; if (on) this.flask.level(sip(u).left);
    if (this.look.shield && on !== this.slung) { this.slung = on; if (on) { this.j.spine.add(this.mount); this.mount.position.set(0, 0.28, -0.3); this.mount.rotation.set(0, Math.PI, 0); } else { this.j.wrL.add(this.mount); this.mount.position.set(0, 0.06, 0); } }
  }
  /** 套用目標姿勢，k 越大越俐落 */
  pose(target: Pose, dt: number, k: number, speed = 0, fwd = 1, side = 0, tumble = 0) {
    const a = damp(k, dt);
    let lx = 0, lz = 0, lift = 0;
    if (speed > 0.05) {
      this.phase += dt * (3.2 + speed * 1.55) / Math.sqrt(this.look.scale);
      const amp = Math.min(0.95, 0.22 + speed * 0.12), s = Math.sin(this.phase);
      lx = s * amp * fwd; lz = s * amp * 0.5 * side; lift = amp;
    }
    const t = performance.now() / 1000;
    for (const n of JOINTS) {
      const b = target[n] ?? this.base[n] ?? [0, 0, 0], c = this.cur[n];
      let [x, y, z] = b;
      if (speed > 0.05) {
        const c1 = Math.cos(this.phase);
        if (n === 'thR') { x = x * 0.3 - lx; z += lz; } if (n === 'thL') { x = x * 0.3 + lx; z -= lz; }
        if (n === 'knR') x = 0.2 + Math.max(0, c1) * lift * 1.15; if (n === 'knL') x = 0.2 + Math.max(0, -c1) * lift * 1.15;
        if (n === 'hips') { y += lx * 0.18; x += speed * 0.022 * fwd; }
        if (!target.shR && n === 'shR') x += lx * 0.55; if (!target.shL && n === 'shL') x -= lx * 0.3;
      } else if (n === 'spine') x += Math.sin(t * 1.7 + this.phase) * 0.022;
      c.x = lerp(c.x, x, a); c.y = lerp(c.y, y, a); c.z = lerp(c.z, z, a);
      this.j[n].rotation.set(c.x, c.y, c.z);
    }
    if (this.shiver > 0) { this.j.spine.rotation.z += Math.sin(t * 58) * 0.035 * this.shiver; this.j.spine.rotation.x -= 0.09 * this.shiver; }
    const bob = speed > 0.05 ? Math.abs(Math.sin(this.phase)) * 0.045 * Math.min(1, speed / 4) : 0;
    this.curY = lerp(this.curY, (target.y ?? this.base.y ?? 0) + bob, a);
    this.curTilt = lerp(this.curTilt, target.tilt ?? 0, damp(7, dt));
    this.j.hips.position.y = 0.95 + this.curY;
    this.tumble.rotation.x = tumble + this.curTilt;
    this.tumble.position.y = 0.7 - Math.min(1, Math.abs(this.curTilt) / 1.5) * 0.55 - (tumble ? 0.12 : 0);
    if (this.drink >= 0) this.hoist(); else { if (this.look.leftHand !== undefined) this.grip(this.look.leftHand); if (this.look.shield) this.faceShield(); }
    this.cape.forEach((o, i) => {
      const want = (i ? 0.05 : 0.12) + speed * (i ? 0.035 : 0.075) * Math.max(0, fwd) + Math.sin(t * 2.4 + i * 0.9 + this.phase) * 0.05;
      o.rotation.x = lerp(o.rotation.x, want, damp(6, dt));
      o.rotation.z = Math.sin(t * 1.3 + i) * 0.02;
    });
    if (this.flashT > 0) this.flashT -= dt;
    for (const m of this.mats) {
      if (this.flashT > 0) m.emissive.copy(this.flashC).multiplyScalar(0.11);
      else m.emissive.setRGB(0.5 * this.aura, 0.16 * this.aura, 0.04 * this.aura);
    }
    const on = this.tell > 0.01; this.halo.visible = on;
    for (const m of this.armMats) vivid(m, on && !this.tellShield); for (const m of this.shieldMats) vivid(m, on && this.tellShield);
    if (on) {
      for (const m of this.tellShield ? this.shieldMats : this.armMats) m.emissive.copy(this.tellColor).multiplyScalar(this.tell * 0.9);
      this.root.updateMatrixWorld(true);
      (this.tellShield ? this.j.wrL : this.tip).getWorldPosition(this.halo.position); this.root.worldToLocal(this.halo.position);
      this.halo.material.color.copy(this.tellColor); this.halo.material.opacity = Math.min(1, this.tell * 0.75); this.halo.scale.setScalar(0.35 + this.tell * 0.65);
    }
  }

  /** 盾面永遠直立、朝向身體外側。只跟著手腕轉的話，手臂一彎盾就會平躺 */
  private faceShield() {
    this.root.updateWorldMatrix(true, true);
    const w = this.j.wrL, p = this.body.worldToLocal(w.getWorldPosition(new THREE.Vector3())), q = this.body.getWorldQuaternion(new THREE.Quaternion());
    const a = Math.atan2(p.x * 1.25, p.z), want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a < 0 ? a * 0.15 : a);
    this.mount.quaternion.copy(w.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q).multiply(want));
  }
  /** 左手把瓶子從腰間舉到嘴邊再傾倒。瓶子的角度對著身體算，手腕怎麼轉都不會歪 */
  /** 盾被打碎 */
  dropShield() { if (this.look.shield) this.mount.visible = false; }
  private hoist() {
    const { raise, tilt } = sip(this.drink); this.root.updateWorldMatrix(true, true);
    const mouth = this.j.spine.worldToLocal(this.j.head.localToWorld(new THREE.Vector3(0.02, -0.09, 0.2))), v = new THREE.Vector3(0.3, 0.02, 0.24).lerp(mouth, raise); v.y += tilt * 0.03; this.reach(v.sub(this.j.shL.position), Math.min(1, raise * 3));
    this.j.wrL.updateWorldMatrix(true, false); const q = this.body.getWorldQuaternion(new THREE.Quaternion()); this.flask!.group.quaternion.copy(this.j.wrL.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.2 - tilt * 1.5)));
    this.flask!.group.position.set(0, -0.06, 0);
  }
  /** 左手貼到武器柄上；柄離肩膀太遠時漸漸放開 */
  private grip(at: number) {
    this.root.updateWorldMatrix(true, true);
    const v = this.j.spine.worldToLocal(this.j.wrR.localToWorld(new THREE.Vector3(0, 0, at))).sub(this.j.shL.position), k = clamp((0.86 - v.length()) / 0.2, 0, 1); if (k) this.reach(v, k);
  }
  /** 左臂伸到離肩膀 v 的位置，k 是套用程度 */
  private reach(v: THREE.Vector3, k: number) {
    const s = this.j.shL, e = this.j.elL, d = v.length();
    const r = clamp(d, 0.16, 0.595), bend = -(Math.PI - Math.acos(clamp((0.18 - r * r) / 0.18, -1, 1)));
    const hand = new THREE.Vector3(0, -0.3 - 0.3 * Math.cos(bend), -0.3 * Math.sin(bend)).normalize();
    s.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(hand, v.normalize()), k);
    e.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(bend, 0, 0)), k);
  }

  /** 依攻擊時間軸擺姿勢。回傳旋身角度 */
  swing(name: SwingName, t: number, w: number, a: number, r: number, dt: number): number {
    const s = SWINGS[name] as { wind: Pose; hit: Pose; spin?: number };
    const back = s.spin ? -0.8 : 0;
    if (t < w) { this.pose(s.wind, dt, Math.min(16, 3.4 / w + 4)); return back * smooth(t / w); }
    this.shiver = 0;
    if (t < w + a) { this.pose(s.hit, dt, 5.5 / a); return s.spin ? back + (s.spin - back) * smooth((t - w) / a) : 0; }
    const u = (t - w - a) / r;
    this.pose(u < 0.4 ? s.hit : this.base, dt, u < 0.4 ? 14 : 8);
    return 0;
  }

  fade(o: number) { o *= this.look.alpha ?? 1; for (const m of this.mats) { m.transparent = o < 1; m.opacity = o; } }
  dispose() {
    this.flask?.dispose(); this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.mats.forEach((m) => m.dispose());
  }
}
