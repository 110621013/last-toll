import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, smooth } from '../core/math';
import { signal, vivid } from '../signal';
import { glowTex } from '../world/textures';
import type { Pose, SwingName } from './poses';
import { paint, type Rig } from './rig';

export type Body = 'crab' | 'jelly' | 'slag' | 'pourer' | 'chime';
/** 敵人程式需要的外觀介面；人形骨架和非人形生物都符合 */
export type AnyRig = Pick<Rig, 'root' | 'height' | 'tip' | 'hilt' | 'tellColor' | 'pose' | 'swing' | 'flash' | 'fade' | 'dispose'> & { tell: number; tellShield: boolean; shiver: number; aura: number; j: { wrL: THREE.Object3D }; dropShield?(): void };

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), cyl = (a: number, b: number, h: number, s = 10, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
const bell = (s: number, seg = 14, arc = Math.PI * 2) => new THREE.LatheGeometry([[0.02, 1.0], [0.3, 0.97], [0.48, 0.72], [0.56, 0.3], [0.78, 0.02], [0.8, -0.06]].map(([x, y]) => new THREE.Vector2(x * s, y * s)), seg, 0, arc);

/** 非人形敵人：螃蟹、燈籠水母、熔渣、澆鑄臂、浮鐘。沒有骨架，各自用幾個部件做程式動畫 */
export class Creature implements AnyRig {
  root = new THREE.Group(); tip = new THREE.Object3D(); hilt = new THREE.Object3D(); j = { wrL: this.tip };
  readonly tellColor = new THREE.Color(); tell = 0; tellShield = false; shiver = 0; aura = 0;
  readonly height: number;
  private body = new THREE.Group(); private parts: THREE.Object3D[] = [];
  private mats: THREE.MeshStandardMaterial[] = []; private hot: THREE.MeshStandardMaterial; private glow: THREE.MeshBasicMaterial;
  private halo = new THREE.Sprite(signal(new THREE.SpriteMaterial({ map: glowTex(), depthWrite: false, transparent: true, fog: false })));
  private flashT = 0; private flashC = new THREE.Color(); private ph = Math.random() * 6; private lean = 0; private push = 0; private tilt = 0;

  constructor(readonly kind: Body, readonly scale: number, tint?: number) {
    this.height = { crab: 1.25, jelly: 2.3, slag: 1.1, pourer: 2.4, chime: 2.9 }[kind] * scale;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true, metalness: 0.2 }); this.hot = m.clone(); this.glow = new THREE.MeshBasicMaterial({ vertexColors: true }); this.mats = [m, this.hot];
    const mesh = (g: THREE.BufferGeometry[], mt: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(mergeGeometries(g), mt); q.castShadow = mt !== this.glow; q.receiveShadow = true; q.position.set(x, y, z); p.add(q); return q; };
    const part = (g: THREE.BufferGeometry[], mt: THREE.Material, x = 0, y = 0, z = 0, p: THREE.Object3D = this.body) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; p.add(o); mesh(g, mt, o); this.parts.push(o); return o; };
    this.root.add(this.body); this.root.scale.setScalar(scale);
    if (kind === 'crab') {
      // 背著一口鐘的蟹。parts: 0-1 螯、2-7 腳
      mesh([paint(bell(0.95), 0x9c7a3c, 0, 0.42, -0.08), paint(cyl(0.79, 0.79, 0.1, 14), 0x5c4420, 0, 0.38, -0.08), paint(ball(0.12), 0xc49a4c, 0, 1.42, -0.08), paint(ball(0.55), 0x4c5e60, 0, 0.42, 0.1).scale(1.1, 0.5, 1)], m, this.body);
      mesh([paint(ball(0.06), 0xffd870, -0.16, 0.62, 0.72), paint(ball(0.06), 0xffd870, 0.16, 0.62, 0.72)], this.glow, this.body);
      for (const s of [-1, 1]) part([paint(cyl(0.09, 0.12, 0.6, 7), 0x4c5e60, s * 0.12, 0, 0.26, 1.3), paint(ball(0.27), 0x6c8486, s * 0.16, 0.04, 0.68).scale(0.85, 0.75, 1.2), paint(cyl(0.01, 0.12, 0.45, 5), 0x8aa2a2, s * 0.05, 0.08, 1.05, 1.5), paint(cyl(0.01, 0.09, 0.4, 5), 0x8aa2a2, s * 0.28, 0.02, 1.02, 1.5)], this.hot, s * 0.55, 0.45, 0.35);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) part([paint(cyl(0.05, 0.07, 0.6, 6), 0x43565a, s * 0.26, 0.1, 0, 0, 0, s * -1.1), paint(cyl(0.015, 0.05, 0.62, 5), 0x5a7072, s * 0.62, -0.06, 0, 0, 0, s * 0.45)], m, s * 0.5, 0.38, 0.25 - k * 0.38);
      this.tip.position.set(0, 0.5, 1.7); this.hilt.position.set(0, 0.5, 0.8);
    } else if (kind === 'jelly') {
      // 紅燈籠水母。parts: 觸鬚
      mesh([paint(cyl(0.42, 0.5, 0.42, 12), 0xe2412c, 0, 1.55, 0), paint(cyl(0.2, 0.42, 0.26, 12), 0xe2412c, 0, 1.89, 0), paint(cyl(0.5, 0.3, 0.22, 12), 0xc93422, 0, 1.23, 0)], this.hot, this.body); mesh([paint(cyl(0.22, 0.22, 0.08, 12), 0x241612, 0, 2.05, 0), paint(cyl(0.31, 0.31, 0.06, 12), 0x241612, 0, 1.1, 0), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => paint(box(0.025, 0.6, 0.025), 0x8a2418, Math.cos(k * 0.785) * 0.49, 1.55, Math.sin(k * 0.785) * 0.49))], m, this.body);
      for (let k = 0; k < 7; k++) { const a = k * 0.9; part([paint(cyl(0.02, 0.028, 0.5, 4), 0xd8a03c, 0, -0.25, 0), paint(cyl(0.008, 0.02, 0.5, 4), 0xd8a03c, 0.02, -0.72, 0.03, 0.1)], m, Math.cos(a) * 0.2, 1.08, Math.sin(a) * 0.2); }
      this.tip.position.set(0, 1.55, 0); this.hilt.position.set(0, 1.2, 0);
    } else if (kind === 'slag') {
      const g = ball(0.72, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + Math.sin(p.getX(i) * 7) * Math.cos(p.getZ(i) * 6 + p.getY(i) * 5) * 0.16; p.setXYZ(i, p.getX(i) * k, Math.max(-0.42, p.getY(i) * k * 0.86), p.getZ(i) * k); }
      mesh([paint(g, tint ?? 0x3a2c2a, 0, 0.44, 0)], m, this.body); mesh([[0.3, 0.72, 0.42, 0.2], [-0.34, 0.6, 0.46, 0.15], [0.05, 0.98, 0.1, 0.24], [-0.5, 0.4, -0.2, 0.18], [0.5, 0.36, -0.3, 0.2], [0.0, 0.32, 0.62, 0.14]].map(([x, y, z, r]) => paint(ball(r, 1), 0xff6a1c, x, y, z)), this.hot, this.body);
      mesh([paint(ball(0.08), 0xfff0a0, -0.17, 0.62, 0.64), paint(ball(0.08), 0xfff0a0, 0.17, 0.62, 0.64)], this.glow, this.body); this.tip.position.set(0, 0.7, 0.8); this.hilt.position.set(0, 0.5, 0.3);
    } else if (kind === 'pourer') {
      // 固定在地上的澆鑄臂。parts: 0 砲頭
      mesh([paint(cyl(0.75, 0.95, 0.4, 12), 0x4a4446, 0, 0.2, 0), paint(cyl(0.22, 0.3, 1.5, 10), 0x6a6264, 0, 1.0, 0), paint(cyl(0.36, 0.36, 0.2, 12), 0x9a6438, 0, 0.6, 0), ...[0, 1, 2, 3, 4, 5].map((k) => paint(ball(0.08, 0), 0x9a6438, Math.cos(k * 1.047) * 0.78, 0.42, Math.sin(k * 1.047) * 0.78))], m, this.body);
      const h = part([paint(ball(0.52), 0x5a5254, 0, 0, -0.1).scale(1, 0.9, 1.15), paint(cyl(0.2, 0.34, 0.9, 10), 0x4a4446, 0, -0.02, 0.62, Math.PI / 2), paint(cyl(0.29, 0.29, 0.12, 10), 0x9a6438, 0, -0.02, 1.02, Math.PI / 2), paint(cyl(0.12, 0.12, 0.5, 8), 0x9a6438, 0, 0.5, -0.2)], m, 0, 1.85, 0); mesh([paint(cyl(0.17, 0.17, 0.06, 10), 0xff7a20, 0, -0.02, 1.09, Math.PI / 2), paint(box(0.7, 0.1, 0.06), 0xff7a20, 0, 0.12, 0.42)], this.hot, h);
      h.add(this.tip, this.hilt); this.tip.position.set(0, 0, 1.1); this.hilt.position.set(0, 0, 0.5);
    } else {
      // 漂浮的破鐘。parts: 0 鐘舌、之後是環繞碎片
      mesh([paint(bell(1.15, 14, 5.0), 0xc09a50, 0, 1.55, 0), paint(bell(1.08, 14, 5.0).scale(1, 0.97, 1), 0x6a5028, 0, 1.55, 0), paint(new THREE.TorusGeometry(0.16, 0.05, 6, 14), 0x9a7838, 0, 2.86, 0)], this.hot, this.body); (this.hot as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      part([paint(cyl(0.035, 0.035, 0.9, 6), 0x6a5a40, 0, -0.45, 0), paint(ball(0.18), 0xe0b45a, 0, -0.98, 0)], m, 0, 2.4, 0);
      for (let k = 0; k < 5; k++) part([paint(new THREE.TetrahedronGeometry(0.2 + (k % 3) * 0.06), 0xd8b060, 1.35, 0, 0)], this.hot, 0, 1.4 + (k % 3) * 0.5, 0);
      this.tip.position.set(0, 1.5, 0); this.hilt.position.set(0, 2.2, 0);
    }
    if (!this.tip.parent) this.body.add(this.tip, this.hilt);
    this.halo.visible = false; this.root.add(this.halo);
  }
  flash(c: number, t = 0.12) { this.flashC.set(c); this.flashT = t; }

  private animate(dt: number, speed: number, lean: number, push: number, k: number) {
    const t = performance.now() / 1000 + this.ph, a = damp(k, dt), P = this.parts; this.lean = lerp(this.lean, lean, a); this.push = lerp(this.push, push, a);
    const L = this.lean, X = this.push, sh = this.shiver * Math.sin(t * 55) * 0.05; this.body.position.set(sh, 0, 0);
    this.ph += dt * speed * 1.2;
    if (this.kind === 'crab') {
      this.body.rotation.set(-L * 0.35 + this.tilt * 2.9, 0, 0); this.body.position.y = this.tilt * 1.15 + Math.abs(Math.sin(t * 5)) * 0.03;
      for (const [i, s] of [[0, -1], [1, 1]]) P[i].rotation.set(-0.15 - L * 1.5 + X * 0.35, s * (0.35 - X * 0.5), 0);
      for (let i = 2; i < 8; i++) { const w = Math.sin(t * (this.tilt > 0.5 ? 16 : 9) + i * 2.1) * (speed > 0.1 || this.tilt > 0.5 ? 0.42 : 0.04); P[i].rotation.set(0, w, Math.max(0, w) * (i < 5 ? -0.5 : 0.5)); }
      this.body.position.z = X * 0.3;
    } else if (this.kind === 'jelly') {
      const b = Math.sin(t * 2.4); this.body.position.y = 0.15 + b * 0.16 + X * 0.2; const s = 1 + b * 0.05 + L * 0.35; this.body.scale.set(s, 1 / Math.sqrt(s), s); this.body.rotation.z = Math.sin(t * 1.1) * 0.08;
      P.forEach((p, i) => p.rotation.set(Math.sin(t * 2.4 - 0.8 + i) * 0.22 - speed * 0.12, 0, Math.cos(t * 2 + i * 1.7) * 0.2));
    } else if (this.kind === 'slag') {
      const hop = speed > 0.1 ? Math.abs(Math.sin(t * 5.5)) : 0.5 + Math.sin(t * 2.2) * 0.12, sq = 1 + (hop - 0.5) * 0.3 - L * 0.42 + X * 0.5; this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.body.position.y = speed > 0.1 ? Math.max(0, hop - 0.4) * 0.35 : 0; if (this.tilt > 0.01) this.body.scale.set(1 + this.tilt * 0.5, 1 - this.tilt * 0.6, 1 + this.tilt * 0.5);
    } else if (this.kind === 'pourer') {
      P[0].rotation.set(-L * 0.5 + X * 0.16 + this.tilt * 0.9, Math.sin(t * 0.7) * 0.25 * (1 - Math.min(1, Math.abs(L) + X)), 0); P[0].position.z = -L * 0.22 + X * 0.1;
    } else {
      this.body.position.y = 0.1 + Math.sin(t * 1.3) * 0.14 - this.tilt * 1.2; this.body.rotation.set(Math.sin(t * 1.1) * 0.06 + L * 0.35, 0, Math.sin(t * 1.7) * 0.07 + (L + X) * Math.sin(t * 14) * 0.16); P[0].rotation.set(Math.sin(t * 2) * 0.2, 0, Math.sin(t * (4 + L * 12)) * (0.2 + L * 0.6));
      for (let i = 1; i < P.length; i++) { P[i].rotation.y = t * (0.5 + L * 2) + i * 1.257; P[i].position.y = 1.5 + Math.sin(t + i * 2) * 0.5; }
    }
    if (this.flashT > 0) this.flashT -= dt;
    for (const m of this.mats) { if (this.flashT > 0) m.emissive.copy(this.flashC).multiplyScalar(0.14); else if (m === this.hot && this.tell > 0.01) m.emissive.copy(this.tellColor).multiplyScalar(this.tell * 0.7); else if (m === this.hot && this.kind !== 'crab' && this.kind !== 'chime') m.emissive.setRGB(0.75, 0.2, 0.05); else m.emissive.setRGB(0, 0, 0); }
    const on = this.tell > 0.01; this.halo.visible = on; vivid(this.hot, on || this.kind === 'jelly' || this.kind === 'slag');
    if (on) { this.root.updateMatrixWorld(true); this.tip.getWorldPosition(this.halo.position); this.root.worldToLocal(this.halo.position); this.halo.material.color.copy(this.tellColor); this.halo.material.opacity = Math.min(1, this.tell * 0.75); this.halo.scale.setScalar(0.5 + this.tell * 0.8); }
  }
  /** 崩架與死亡都表現為翻倒／塌陷；其餘姿勢對非人形沒有意義 */
  pose(p: Pose, dt: number, _k: number, speed = 0) { const down = p.tilt !== undefined || (p.y ?? 0) < -0.4; this.tilt = lerp(this.tilt, down ? 1 : 0, damp(9, dt)); this.animate(dt, speed, 0, 0, 9); }
  swing(_n: SwingName, t: number, w: number, a: number, _r: number, dt: number) { this.tilt = lerp(this.tilt, 0, damp(9, dt)); if (t < w) this.animate(dt, 0, smooth(clamp(t / w, 0, 1)), 0, 14); else this.animate(dt, 0, 0, t < w + a + 0.15 ? 1 : 0, t < w + a ? 26 : 8); return 0; }
  fade(o: number) { for (const m of this.mats) { m.transparent = o < 1; m.opacity = o; } }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.mats.forEach((m) => m.dispose()); this.glow.dispose(); }
}
