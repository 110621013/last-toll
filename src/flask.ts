import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './actors/rig';
import { vivid } from './signal';

/** 鐘火瓶的模型，兩個模式共用。原點在瓶身中央，瓶口朝 +y，高約 0.2 公尺 */
export class Flask {
  group = new THREE.Group();
  private fill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  constructor() {
    const pts = (l: number[][]) => l.map(([x, y]) => new THREE.Vector2(x, y));
    const glass = new THREE.Mesh(new THREE.LatheGeometry(pts([[0.001, -0.066], [0.05, -0.062], [0.068, -0.03], [0.066, 0.005], [0.045, 0.036], [0.022, 0.056], [0.02, 0.095], [0.028, 0.1], [0.028, 0.112], [0.02, 0.114]]), 14), new THREE.MeshStandardMaterial({ color: 0xcfe0dc, transparent: true, opacity: 0.32, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    this.fill = new THREE.Mesh(new THREE.LatheGeometry(pts([[0.001, 0], [0.046, 0.003], [0.062, 0.034], [0.06, 0.066], [0.038, 0.09], [0.001, 0.091]]), 14), new THREE.MeshStandardMaterial({ color: 0xffa030, emissive: 0xff8a18, emissiveIntensity: 0.85, roughness: 0.4 }));
    this.fill.position.y = -0.062;
    const band = new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12), 0x9a7a40, 0, 0.066, 0), paint(new THREE.TorusGeometry(0.0675, 0.005, 5, 18).rotateX(Math.PI / 2), 0x9a7a40, 0, -0.018, 0)]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.4 }));
    this.group.add(this.fill, glass, band); this.group.visible = false;
  }
  /** 剩下多少藥水，0～1 */
  level(k: number) { vivid(this.fill.material, true); this.fill.visible = k > 0.03; this.fill.scale.set(1, Math.max(0.03, k), 1); }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 喝藥的時間軸，u 是 0～1。raise 舉起、tilt 傾倒、left 剩餘量 */
export const sip = (u: number) => ({ raise: s(0, 0.24, u) * (1 - s(0.76, 1, u)), tilt: s(0.2, 0.42, u) * (1 - s(0.7, 0.86, u)), left: 1 - s(0.34, 0.72, u) });
