import * as THREE from 'three';
import type { Rig } from './actors/rig';
import { rand } from './core/math';
import { signal } from './signal';
import { glowTex } from './world/textures';

const N = 1400, SEG = 14;
interface Trail { mesh: THREE.Mesh; pts: Float32Array; n: number; idle: number }

/** 粒子池與刀光 */
export class Fx {
  private p = new Float32Array(N * 3); private c = new Float32Array(N * 3); private s = new Float32Array(N); private a = new Float32Array(N);
  private v = new Float32Array(N * 3); private life = new Float32Array(N); private max = new Float32Array(N); private up = new Float32Array(N); private base = new Float32Array(N);
  private i = 0; private g = new THREE.BufferGeometry(); private col = new THREE.Color();
  private trails = new Map<object, Trail>();
  private rings: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; t: number; r: number; max: number }[] = [];
  readonly points: THREE.Points;
  constructor(private scene: THREE.Scene) {
    this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.g.setAttribute('size', new THREE.BufferAttribute(this.s, 1)); this.g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1));
    this.points = new THREE.Points(this.g, signal(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { m: { value: glowTex() } },
      vertexShader: 'attribute float size,alpha; attribute vec3 color; varying vec4 k; void main(){k=vec4(color,alpha); vec4 q=modelViewMatrix*vec4(position,1.); gl_PointSize=size*900./max(.1,-q.z); gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform sampler2D m; varying vec4 k; void main(){ float t=texture2D(m,gl_PointCoord).a; gl_FragColor=vec4(k.rgb*1.6,t*k.a); }',
    })));
    this.points.frustumCulled = false; scene.add(this.points);
  }
  /** up > 0 會往上飄，否則受重力 */
  burst(o: THREE.Vector3, n: number, color: number, speed: number, size: number, life: number, up = 0) {
    this.col.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % N, a = rand(Math.PI * 2), y = rand(-0.5, 1), r = Math.sqrt(1 - y * y * 0.9), s = speed * rand(0.35, 1);
      this.p.set([o.x + rand(-0.1, 0.1), o.y + rand(-0.1, 0.1), o.z + rand(-0.1, 0.1)], i * 3); this.v.set([Math.cos(a) * r * s, y * s + up, Math.sin(a) * r * s], i * 3);
      this.c.set([this.col.r, this.col.g, this.col.b], i * 3); this.base[i] = size * rand(0.6, 1.4); this.life[i] = this.max[i] = life * rand(0.6, 1.2); this.up[i] = up;
    }
  }
  /** 出招期間每幀呼叫，沿著武器留下刀光 */
  trail(key: object, rig: Pick<Rig, 'hilt' | 'tip'>, color: number) {
    let t = this.trails.get(key);
    if (!t) {
      const g = new THREE.BufferGeometry(), pts = new Float32Array(SEG * 6), al = new Float32Array(SEG * 2), idx: number[] = [];
      for (let i = 0; i < SEG; i++) { al[i * 2] = (1 - i / SEG) * 0.15; al[i * 2 + 1] = 1 - i / SEG; if (i < SEG - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      g.setAttribute('position', new THREE.BufferAttribute(pts, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
      const mesh = new THREE.Mesh(g, signal(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, o: { value: 1 } }, vertexShader: 'attribute float al; varying float a; void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float o;varying float a;void main(){gl_FragColor=vec4(c,a*a*o*.6);}' })));
      mesh.frustumCulled = false; this.scene.add(mesh); t = { mesh, pts, n: 0, idle: 1 }; this.trails.set(key, t);
    }
    const a = rig.hilt.getWorldPosition(new THREE.Vector3()), b = rig.tip.getWorldPosition(new THREE.Vector3());
    if (t.idle > 0.12) for (let i = 0; i < SEG; i++) { t.pts.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); }
    t.pts.copyWithin(6, 0, SEG * 6 - 6); t.pts.set([a.x, a.y, a.z, b.x, b.y, b.z], 0);
    t.idle = 0; t.mesh.visible = true; const m = t.mesh.material as THREE.ShaderMaterial; m.uniforms.o.value = 1; (m.uniforms.c.value as THREE.Color).set(color);
    t.mesh.geometry.attributes.position.needsUpdate = true;
  }
  /** 往外擴散的圓環，純粹是效果，沒有判定 */
  ring(x: number, y: number, z: number, r: number, color: number, sec = 0.35) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), signal(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    m.position.set(x, y + 0.12, z); this.scene.add(m); this.rings.push({ m, t: 0, r, max: sec });
  }
  private endRing(q: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }) { q.m.removeFromParent(); q.m.geometry.dispose(); q.m.material.dispose(); }
  update(dt: number) {
    this.rings = this.rings.filter((q) => { q.t += dt; const u = Math.min(1, q.t / q.max); q.m.scale.setScalar(Math.max(0.05, q.r * (1 - (1 - u) ** 2))); q.m.material.opacity = (1 - u) * 0.85; if (u < 1) return true; this.endRing(q); return false; });
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const j = i * 3; this.v[j + 1] -= (this.up[i] > 0 ? 0 : 9) * dt;
      const d = 1 - 1.6 * dt; this.v[j] *= d; this.v[j + 1] *= d; this.v[j + 2] *= d;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      const k = Math.max(0, this.life[i] / this.max[i]); this.a[i] = k; this.s[i] = this.base[i] * (0.5 + k * 0.5);
    }
    for (const k of ['position', 'color', 'size', 'alpha']) this.g.attributes[k].needsUpdate = true;
    for (const t of this.trails.values()) { t.idle += dt; if (t.idle > 0.001) { const m = t.mesh.material as THREE.ShaderMaterial; m.uniforms.o.value = Math.max(0, 1 - t.idle / 0.16); if (t.idle > 0.16) t.mesh.visible = false; } }
  }
  clear() { this.life.fill(0); for (const t of this.trails.values()) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); } this.trails.clear(); this.rings.forEach((q) => this.endRing(q)); this.rings = []; }
}
