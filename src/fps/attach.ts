import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from '../actors/rig';
import { signal } from '../signal';
import type { GunId } from './guns';
import type { PartId } from './parts';

const dark = 0x1a1b1e, steel = 0x2c2e32;
const bx = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
const tube = (r: number, l: number, c: number, y: number, z: number, x = 0, s = 12) => paint(new THREE.CylinderGeometry(r, r, l, s), c, x, y, z, Math.PI / 2);
const ring = (r: number, w: number, c: number, y: number, z: number) => paint(new THREE.TorusGeometry(r, w, 6, 20), c, 0, y, z);
/** 每把槍的安裝點：鏡座高度與位置、握把、槍口、雷射 */
export const MOUNT: Record<GunId, { rail: [number, number]; grip: [number, number]; muzzle: [number, number]; laser: [number, number, number] }> = {
  ak: { rail: [0.12, -0.12], grip: [0.028, -0.39], muzzle: [0.068, -0.815], laser: [0.04, 0.075, -0.4] },
  m4: { rail: [0.116, -0.12], grip: [0.03, -0.38], muzzle: [0.062, -0.75], laser: [0.042, 0.075, -0.4] },
};
/** 鏡片中心離鏡座的高度，開鏡時眼睛對準這裡 */
export const LINE = { reddot: 0.056, holo: 0.058, scope: 0.058 } as const;
/** 槍口配件讓槍口往前多少 */
export const REACH: Partial<Record<PartId, number>> = { silencer: 0.25, hider: 0.06, comp: 0.075 };

const glow = (c: number, o = 1) => signal(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE.DoubleSide }));
/** 做出一個配件的模型。彈匣是把原本的放大，不在這裡 */
export function partMesh(g: GunId, p: PartId, mat: THREE.Material): THREE.Group | null {
  const o = new THREE.Group(), m = MOUNT[g], add = (l: THREE.BufferGeometry[]) => o.add(new THREE.Mesh(mergeGeometries(l), mat));
  const flat = (q: THREE.BufferGeometry, c: number, y: number, z: number, op = 1) => { const k = new THREE.Mesh(q, glow(c, op)); k.position.set(0, y, z); o.add(k); };
  const [ry, rz] = m.rail;
  if (p === 'reddot') {
    const y = ry + LINE.reddot; add([bx(0.034, 0.022, 0.07, dark, 0, ry + 0.01, rz), bx(0.02, 0.014, 0.04, dark, 0, ry + 0.026, rz), ring(0.026, 0.0045, dark, y, rz - 0.03), ring(0.026, 0.0045, dark, y, rz + 0.03), paint(new THREE.CylinderGeometry(0.0285, 0.0285, 0.06, 20, 1, true), steel, 0, y, rz, Math.PI / 2), bx(0.012, 0.012, 0.018, steel, 0.033, y, rz)]);
    flat(new THREE.CircleGeometry(0.0031, 14), 0xff3020, y, rz);
  } else if (p === 'holo') {
    const y = ry + LINE.holo; add([bx(0.042, 0.03, 0.1, dark, 0, ry + 0.014, rz + 0.01), bx(0.005, 0.058, 0.045, dark, 0.032, y, rz - 0.01), bx(0.005, 0.058, 0.045, dark, -0.032, y, rz - 0.01), bx(0.069, 0.005, 0.045, dark, 0, y + 0.029, rz - 0.01), bx(0.069, 0.004, 0.045, steel, 0, y - 0.027, rz - 0.01)]);
    flat(new THREE.RingGeometry(0.0115, 0.0128, 32), 0xff3a28, y, rz - 0.01); flat(new THREE.CircleGeometry(0.0014, 10), 0xff3a28, y, rz - 0.01); for (const a of [0, 1, 2, 3]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(0.0012, 0.005), glow(0xff3a28)); k.position.set(Math.sin(a * Math.PI / 2) * 0.0145, y + Math.cos(a * Math.PI / 2) * 0.0145, rz - 0.01); k.rotation.z = a * Math.PI / 2; o.add(k); }
  } else if (p === 'scope') {
    const y = ry + LINE.scope; add([bx(0.03, 0.03, 0.03, dark, 0, ry + 0.014, rz - 0.05), bx(0.03, 0.03, 0.03, dark, 0, ry + 0.014, rz + 0.05), tube(0.021, 0.2, steel, y, rz), tube(0.031, 0.06, dark, y, rz - 0.12), tube(0.028, 0.05, dark, y, rz + 0.12), tube(0.026, 0.026, 0x3a3d42, y, rz + 0.075), paint(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), dark, 0, y + 0.028, rz), paint(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), dark, 0.028, y, rz, 0, 0, Math.PI / 2)]);
    flat(new THREE.CircleGeometry(0.026, 20), 0x6080b0, y, rz + 0.1455, 0.35);
  } else if (p === 'vertical') add([bx(0.036, 0.014, 0.06, dark, 0, m.grip[0], m.grip[1]), paint(new THREE.CylinderGeometry(0.017, 0.021, 0.12, 10), dark, 0, m.grip[0] - 0.062, m.grip[1]), paint(new THREE.CylinderGeometry(0.0235, 0.0235, 0.014, 10), steel, 0, m.grip[0] - 0.122, m.grip[1])]);
  else if (p === 'triangle') { const w = new THREE.Shape([new THREE.Vector2(0.055, 0), new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.03, -0.05)]), e = new THREE.ExtrudeGeometry(w, { depth: 0.03, bevelEnabled: false }); add([bx(0.036, 0.012, 0.14, dark, 0, m.grip[0], m.grip[1]), paint(e.translate(0, 0, -0.015), dark, 0, m.grip[0] - 0.004, m.grip[1], 0, -Math.PI / 2)]); }
  else if (p === 'silencer') { const [y, z] = m.muzzle; add([tube(0.027, 0.25, dark, y, z - 0.11, 0, 16), tube(0.0285, 0.014, steel, y, z - 0.01, 0, 16), tube(0.0285, 0.014, steel, y, z - 0.225, 0, 16), tube(0.009, 0.006, 0x050506, y, z - 0.237)]); }
  else if (p === 'hider') { const [y, z] = m.muzzle; add([tube(0.016, 0.03, dark, y, z), ...[0, 1, 2, 3].map((k) => bx(0.008, 0.008, 0.075, steel, Math.cos(k * 1.571 + 0.785) * 0.014, y + Math.sin(k * 1.571 + 0.785) * 0.014, z - 0.045))]); }
  else if (p === 'comp') { const [y, z] = m.muzzle; add([bx(0.044, 0.04, 0.09, steel, 0, y, z - 0.035), ...[0, 1, 2].map((k) => bx(0.047, 0.012, 0.012, 0x0a0a0c, 0, y + 0.006, z - 0.01 - k * 0.025)), ...[0, 1].map((k) => bx(0.018, 0.043, 0.012, 0x0a0a0c, 0, y + 0.002, z - 0.022 - k * 0.025))]); }
  else if (p === 'red' || p === 'blue') { const [x, y, z] = m.laser, c = p === 'red' ? 0xff3020 : 0x3080ff; add([bx(0.024, 0.026, 0.075, dark, x, y, z), tube(0.008, 0.01, steel, y, z - 0.041, x)]); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 1.1, 5).rotateX(Math.PI / 2).translate(x, y, z - 0.6), glow(c, 0.35)); o.add(k); }
  else return null;
  return o;
}
/** 沒裝瞄具時的機械瞄具。AK 的本來就在槍身上，只有 M4 需要另外加 */
export const ironSight = (mat: THREE.Material) => { const o = new THREE.Group(); o.add(new THREE.Mesh(mergeGeometries([bx(0.03, 0.012, 0.03, dark, 0, 0.12, 0.0), bx(0.004, 0.038, 0.012, dark, 0.012, 0.142, 0.0), bx(0.004, 0.038, 0.012, dark, -0.012, 0.142, 0.0), bx(0.028, 0.004, 0.012, dark, 0, 0.161, 0.0), bx(0.016, 0.05, 0.02, dark, 0, 0.105, -0.5), bx(0.0045, 0.03, 0.005, dark, 0, 0.133, -0.5), bx(0.004, 0.04, 0.012, dark, 0.014, 0.14, -0.5), bx(0.004, 0.04, 0.012, dark, -0.014, 0.14, -0.5)]), mat)); return o; };
