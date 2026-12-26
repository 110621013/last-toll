import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAYER } from '../config';
import { clamp, damp, lerp, rand } from '../core/math';
import type { Game } from '../game';
import type { Enemy } from '../actors/enemy';
import { paint } from '../actors/rig';
import { signal } from '../signal';
import { glowTex } from '../world/textures';
import { LINE, MOUNT, REACH, ironSight, partMesh } from './attach';
import { BARE, GUNS, GUN_IDS, type GunDef, type GunId } from './guns';
import { PART_IDS, loadout, mods, type Mods, type PartId, type Slot } from './parts';

const RAD = Math.PI / 180, V = () => new THREE.Vector3();
const bx = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
/** 沿槍管方向（-z）的圓柱 */
const tube = (r: number, l: number, c: number, y: number, z: number, x = 0, s = 10) => paint(new THREE.CylinderGeometry(r, r, l, s), c, x, y, z, Math.PI / 2);

/** 兩點之間的一段手臂 */
const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number, c: number) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = p.lerp(q, 0.5); return paint(g, c, m.x, m.y, m.z);
};
/** 槍的模型：原點在握把，槍口朝 -z。sight 是瞄準線高度，muzzle 是槍口位置 */
function build(id: GunId) {
  const steel = 0x2c2e32, dark = 0x1a1b1e, wood = 0x8a4a22, wood2 = 0x6e3818;
  if (id === 'ak') return {
    body: [bx(0.05, 0.075, 0.3, steel, 0, 0.055, -0.1), bx(0.046, 0.03, 0.27, 0x3a3d42, 0, 0.103, -0.09), bx(0.052, 0.012, 0.3, dark, 0, 0.02, -0.1), bx(0.056, 0.05, 0.2, wood, 0, 0.055, -0.36), bx(0.044, 0.03, 0.18, wood2, 0, 0.1, -0.35), tube(0.0125, 0.34, dark, 0.068, -0.6), tube(0.011, 0.22, steel, 0.104, -0.42), bx(0.03, 0.05, 0.03, dark, 0, 0.09, -0.52), bx(0.007, 0.07, 0.007, dark, 0, 0.13, -0.7), bx(0.005, 0.045, 0.012, dark, 0.017, 0.133, -0.7), bx(0.005, 0.045, 0.012, dark, -0.017, 0.133, -0.7), bx(0.034, 0.012, 0.014, dark, 0, 0.105, -0.7), tube(0.018, 0.07, dark, 0.068, -0.78), bx(0.03, 0.03, 0.05, dark, 0, 0.128, -0.22), bx(0.011, 0.012, 0.01, dark, 0.0125, 0.147, -0.21), bx(0.011, 0.012, 0.01, dark, -0.0125, 0.147, -0.21), bx(0.038, 0.11, 0.05, wood2, 0, -0.045, 0.03, -0.35), bx(0.006, 0.03, 0.05, dark, 0, -0.012, -0.045), bx(0.04, 0.075, 0.22, wood, 0, 0.03, 0.17, 0.12), bx(0.042, 0.11, 0.03, dark, 0, 0.0, 0.285, 0.12), bx(0.022, 0.012, 0.05, 0x9a9ea4, 0.034, 0.085, -0.06)],
    mag: [bx(0.032, 0.09, 0.066, 0x33363a, 0, -0.02, -0.14, 0.12), bx(0.032, 0.09, 0.066, 0x33363a, 0, -0.095, -0.158, 0.32), bx(0.032, 0.07, 0.066, 0x33363a, 0, -0.158, -0.188, 0.52)],
    sight: 0.165, muzzle: [0, 0.068, -0.83], left: [0, 0.02, -0.36],
  };
  return {
    body: [bx(0.046, 0.07, 0.25, 0x26282c, 0, 0.055, -0.09), bx(0.036, 0.02, 0.29, dark, 0, 0.099, -0.1), ...[0, 1, 2, 3, 4, 5, 6].map((k) => bx(0.04, 0.008, 0.016, 0x34373c, 0, 0.112, 0.02 - k * 0.036)), tube(0.031, 0.25, 0x222428, 0.062, -0.35, 0, 8), ...[0, 1, 2, 3, 4].map((k) => tube(0.0335, 0.016, 0x303338, 0.062, -0.255 - k * 0.046, 0, 8)), tube(0.0115, 0.24, dark, 0.062, -0.58), tube(0.017, 0.06, 0x141517, 0.062, -0.72),
      bx(0.036, 0.105, 0.045, dark, 0, -0.045, 0.025, -0.3), bx(0.006, 0.028, 0.05, dark, 0, -0.01, -0.045), tube(0.016, 0.16, dark, 0.055, 0.11), bx(0.036, 0.075, 0.12, 0x26282c, 0, 0.035, 0.2), bx(0.038, 0.105, 0.022, dark, 0, 0.025, 0.268), bx(0.03, 0.012, 0.03, 0x7a7e84, 0, 0.1, 0.03)],
    mag: [bx(0.028, 0.1, 0.06, 0x3a3d42, 0, -0.03, -0.13, 0.06), bx(0.028, 0.08, 0.06, 0x3a3d42, 0, -0.112, -0.138, 0.16)],
    sight: 0.15, muzzle: [0, 0.062, -0.76], left: [0, 0.015, -0.35],
  };
}
type Model = { parts: Partial<Record<PartId, THREE.Group>>; iron?: THREE.Group; magMesh: THREE.Mesh; tip: THREE.Vector3; root: THREE.Group; mag: THREE.Group; sight: number; muzzle: THREE.Object3D; hand: THREE.Group; home: THREE.Vector3 };

/** 第一人稱射擊：開火、後座、換彈、槍的動作、命中判定。人物移動沿用 Player，沒有翻滾和格擋，左 Shift 是衝刺 */
export class Fps {
  id: GunId; ammo: Record<GunId, number> = { ak: 30, m4: 30 };
  /** 目前這把槍裝上配件後的倍率，以及各槽裝了什麼 */
  mod!: Mods; kit: Partial<Record<Slot, PartId>> = {};
  /** 可調倍率鏡目前的倍率 */
  zoom = 1; private wheelT = 0; private dot: THREE.Sprite;
  /** 後座造成的視角偏移（弧度），鏡頭會加上它 */
  rx = 0; ry = 0; private tx = 0; private ty = 0;
  /** 瞄準程度 0～1、畫面晃動 */
  ads = 0; private bloom = 0; private shots = 0; private cd = 0; private since = 9;
  /** 換彈剩餘時間；拿槍動作剩餘時間 */
  reloadT = 0; private filled = false; private drawT = 0; private autoT = 0; private stage = 0;
  private models: Record<GunId, Model>; private vm = new THREE.Group(); private kick = 0; private roll = 0; private swayX = 0; private swayY = 0; private bob = 0; private py = 0; private pp = 0; private low = 0; private lift = 0;
  private flash: THREE.Sprite; private light = new THREE.PointLight(0xffb060, 0, 14, 1.8); private flashT = 0;
  private tracers: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number }[] = []; private shells: { m: THREE.Mesh; v: THREE.Vector3; t: number; spin: number }[] = []; private holes: THREE.InstancedMesh; private holeI = 0; private ti = 0; private si = 0;
  /** 給介面用：命中標記 */
  mark = { t: 0, kill: false, head: false };

  constructor(private g: Game) {
    this.id = g.settings.gun ?? 'ak'; const cam = g.cam.cam; g.scene.add(cam); cam.add(this.vm, this.light); this.vm.scale.setScalar(0.3); this.light.position.set(0.15, 0.25, -1.7);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, flatShading: true }), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    const mk = (id: GunId): Model => {
      const d = build(id), root = new THREE.Group(), mag = new THREE.Group(), hand = new THREE.Group(), muzzle = new THREE.Object3D(); muzzle.position.set(...(d.muzzle as [number, number, number]));
      const glove = 0x2a2320, sleeve = 0x33404a, brace = 0x4c5058;
      const magMesh = new THREE.Mesh(mergeGeometries(d.mag), mat); root.add(new THREE.Mesh(mergeGeometries(d.body), mat), mag, hand, muzzle); mag.add(magMesh);
      const parts: Model['parts'] = {}; for (const p of PART_IDS) { const q = partMesh(id, p, mat); if (q) { q.visible = false; parts[p] = q; root.add(q); } }
      const iron = id === 'm4' ? ironSight(mat) : undefined; if (iron) root.add(iron);
      // 右手握把、左手托護木，袖子延伸到畫面外
      root.add(new THREE.Mesh(mergeGeometries([bx(0.075, 0.07, 0.075, glove, 0.004, -0.045, 0.03, -0.3), bx(0.02, 0.022, 0.07, glove, 0.034, 0.0, -0.03), limb([0.01, -0.06, 0.05], [0.07, -0.17, 0.22], 0.036, 0.046, brace), limb([0.07, -0.17, 0.22], [0.16, -0.32, 0.46], 0.052, 0.064, sleeve)]), cloth));
      hand.add(new THREE.Mesh(mergeGeometries([bx(0.085, 0.05, 0.1, glove, 0, -0.03, 0), bx(0.02, 0.055, 0.085, glove, 0.043, 0.005, 0), bx(0.02, 0.05, 0.04, glove, -0.043, 0.005, 0.01), limb([-0.005, -0.045, 0.02], [-0.07, -0.16, 0.17], 0.034, 0.046, brace), limb([-0.07, -0.16, 0.17], [-0.2, -0.4, 0.5], 0.052, 0.07, sleeve)]), cloth)); hand.position.set(...(d.left as [number, number, number]));
      root.visible = false; this.vm.add(root); return { parts, iron, magMesh, tip: muzzle.position.clone(), root, mag, sight: d.sight, muzzle, hand, home: hand.position.clone() };
    };
    this.models = { ak: mk('ak'), m4: mk('m4') };
    this.flash = new THREE.Sprite(signal(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc070, transparent: true, depthWrite: false, fog: false }))); this.flash.visible = false; this.vm.add(this.flash);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 1), signal(new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, depthWrite: false, fog: false }))); m.visible = false; m.frustumCulled = false; g.scene.add(m); this.tracers.push({ m, t: 0 }); }
    const brass = new THREE.MeshStandardMaterial({ color: 0xc89a40, metalness: 0.7, roughness: 0.35 }), sg = new THREE.CylinderGeometry(0.0032, 0.0032, 0.02, 6);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(sg, brass); m.visible = false; g.scene.add(m); this.shells.push({ m, v: V(), t: 0, spin: 0 }); }
    this.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 8), new THREE.MeshBasicMaterial({ color: 0x0c0b0a, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 60); this.holes.frustumCulled = false; g.scene.add(this.holes); this.clear();
    this.dot = new THREE.Sprite(signal(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3020, transparent: true, depthWrite: false, fog: false }))); this.dot.visible = false; g.scene.add(this.dot);
    addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat) this.flip(); }); addEventListener('mousedown', (e) => { if (e.button === 3) this.flip(); });
    this.refit(); this.refill(); this.drawT = this.def.draw;
  }
  /** 依存檔重新套用配件：數值、模型、瞄準線、槍口位置 */
  refit() {
    const s = this.g.save; this.kit = loadout(s, this.id); this.mod = mods(s, this.id); if (this.kit.sight !== 'scope') this.zoom = 1;
    for (const id of GUN_IDS) { const M = this.models[id], k = loadout(s, id), on = new Set(Object.values(k)); for (const [p, o] of Object.entries(M.parts)) o.visible = on.has(p as PartId); if (M.iron) M.iron.visible = !k.sight; const big = k.mag === 'mag60' ? [1.75, 1.32] : k.mag === 'mag45' ? [1, 1.36] : [1, 1]; M.magMesh.scale.set(big[0], big[1], 1); M.muzzle.position.copy(M.tip); M.muzzle.position.z -= (k.muzzle && REACH[k.muzzle]) || 0; this.ammo[id] = Math.min(this.ammo[id], mods(s, id).mag); }
    const c = this.kit.laser === 'blue' ? 0x3a8cff : 0xff3020; this.dot.material.color.set(c);
  }
  /** 換彈秒數、開鏡到定位約需幾秒 */
  get reloadTime() { return this.def.reload * this.mod.reload; }
  get adsTime() { return 2.6 / (BARE.ads * this.mod.ads); }
  get scoped() { return this.kit.sight === 'scope'; }
  /** 開鏡後的視野。1 倍和其他瞄具一樣，倍率越高越窄 */
  get fovAds() { return this.scoped ? Math.atan(Math.tan(FOV_ADS * RAD / 2) / this.zoom) * 2 / RAD : FOV_ADS; }
  /** 滾輪：用倍鏡開鏡時調倍率，平常換槍。觸控板會連續送出很多格，所以限制頻率 */
  wheel(d: number) {
    if (this.g.input.held('heavy')) { if (this.scoped) this.setZoom(this.zoom - d * 0.5); return; }
    const n = performance.now(); if (n - this.wheelT < 220) return; this.wheelT = n; this.swap();
  }
  private setZoom(z: number) { const v = clamp(z, 1, this.mod.zoom); if (v !== this.zoom) { this.zoom = v; this.g.audio.play('case', 1.4); } }
  /** 側鍵或 V：直接在 1 倍與最大倍率間切換 */
  flip() { if (this.g.mode === 'play' && this.scoped) this.setZoom(this.zoom > 1 ? 1 : this.mod.zoom); }
  get def(): GunDef { return GUNS[this.id]; }
  get busy() { return this.reloadT > 0 || this.drawT > 0; }
  /** 目前總擴散（度），準星大小就是它 */
  get spread() { const p = this.g.player, s = this.def.spread, m = this.mod, v = Math.hypot(p.vel.x, p.vel.z), hip = lerp(m.hip, 1, this.ads); return (s.base + this.bloom + (p.grounded ? s.move * lerp(m.move, 1, this.ads) * clamp((v - 1.2) / 4, 0, 1) : 4)) * hip * (1 - this.ads * 0.72); }
  /** 移動速度倍率：瞄準與開火時變慢 */
  get pace() { return (1 - this.ads * 0.42 * this.mod.aimPace) * (this.since < 0.15 ? 0.82 : 1); }
  clear() { const m = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 60; i++) this.holes.setMatrixAt(i, m); this.holes.instanceMatrix.needsUpdate = true; this.shells.forEach((s) => { s.t = 0; s.m.visible = false; }); this.tracers.forEach((t) => { t.t = 0; t.m.visible = false; }); }
  /** 鐘火歇息或重生：補滿彈匣 */
  refill() { for (const id of GUN_IDS) this.ammo[id] = mods(this.g.save, id).mag; this.reloadT = 0; this.rx = this.ry = this.tx = this.ty = 0; }
  swap(id: GunId = this.id === 'ak' ? 'm4' : 'ak') { if (id === this.id) return; this.id = id; this.refit(); this.reloadT = 0; this.drawT = this.def.draw; this.shots = 0; this.g.settings.gun = id; this.g.saveSettings(); this.g.audio.play('bolt', 0.7); }
  private reload() { if (this.busy || this.ammo[this.id] >= this.mod.mag) return; this.reloadT = this.reloadTime; this.filled = false; this.stage = 0; }

  /** 想開槍或開鏡時不能衝刺，跑步會自動停下來 */
  get shooting() { const i = this.g.input; return !this.busy && (i.held('light') || i.held('heavy')); }
  /** 每個物理步呼叫：開火節奏與後座 */
  step(dt: number) {
    const g = this.g, i = g.input, p = g.player, D = this.def; this.cd -= dt; this.since += dt; if (this.drawT > 0) this.drawT -= dt;
    if (i.take('lock')) this.swap(); if (i.take('guard')) this.reload();
    const able = p.state === 'move' && !p.sprinting && !p.dead;
    if (this.reloadT > 0 && !p.dead) {
      this.reloadT -= dt; const u = 1 - this.reloadT / this.reloadTime, at = [[0.18, 'magOut'], [0.55, 'magIn'], [0.8, 'bolt']] as const;
      if (this.stage < 3 && u >= at[this.stage][0]) { g.audio.play(at[this.stage][1]); this.stage++; }
      if (!this.filled && u >= 0.6) { this.filled = true; this.ammo[this.id] = this.mod.mag; }
    }
    const aim = able && !this.busy && i.held('heavy'); this.ads += (+aim - this.ads) * damp(aim ? BARE.ads * this.mod.ads : 15, dt); i.take('heavy');
    const want = i.held('light') || i.peek('light');
    if (able && !this.busy && want) {
      if (this.ammo[this.id] <= 0) this.reload();
      else while (this.cd <= 0 && this.ammo[this.id] > 0) { this.fire(); this.cd = Math.max(this.cd, -dt) + 60 / D.rpm; }
      i.take('light');
    }
    if (this.ammo[this.id] <= 0 && !this.busy && able) { if ((this.autoT += dt) > 0.22) this.reload(); } else this.autoT = 0;
    if (this.since > 60 / D.rpm * 1.4) { this.tx *= 1 - damp(D.settle * this.mod.settle, dt); this.ty *= 1 - damp(D.settle * this.mod.settle, dt); this.shots = Math.max(0, this.shots - dt * 22); this.bloom *= 1 - damp(9 * this.mod.settle, dt); }
    this.rx += (this.tx - this.rx) * damp(32, dt); this.ry += (this.ty - this.ry) * damp(32, dt);
  }

  private fire() {
    const g = this.g, D = this.def, n = Math.floor(this.shots), idx = n < D.recoil.length ? n : D.loop + ((n - D.loop) % (D.recoil.length - D.loop)), [up, side] = D.recoil[idx], k = (1 - this.ads * 0.28) * BARE.recoil;
    if (!this.shots) g.observe('light'); const sp = this.spread * RAD; this.ammo[this.id]--; this.since = 0;
    // 方向以目前畫面中心為準，所以壓槍就是把準星拉回來
    const cam = g.cam.cam; cam.updateMatrixWorld(); const o = cam.getWorldPosition(V()), a = rand(Math.PI * 2), r = Math.sqrt(Math.random()) * sp, d = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().transformDirection(cam.matrixWorld);
    this.shots++; this.tx += up * RAD * k * this.mod.up * rand(0.9, 1.1); this.ty += side * RAD * k * this.mod.side + rand(-0.08, 0.08) * RAD; this.bloom = Math.min(D.spread.max, this.bloom + D.spread.shot);
    this.kick = Math.min(1.5, this.kick + 1); this.roll += rand(-1, 1) * 0.02; this.flashT = 0.045; g.audio.play(this.mod.quiet ? 'hush' : D.sfx); g.cam.shake(0.018); g.alarm(this.mod.noise);
    const end = this.trace(o, d); this.tracer(end); this.shell();
  }
  private tracer(to: THREE.Vector3) { const from = this.models[this.id].muzzle.getWorldPosition(V()), t = this.tracers[this.ti = (this.ti + 1) % 8], l = from.distanceTo(to); if (l < 2) return; from.lerp(to, Math.min(0.5, 1.2 / l)); t.m.position.copy(from).lerp(to, 0.5); t.m.scale.set(1, 1, from.distanceTo(to)); t.m.lookAt(to); t.m.visible = true; t.t = 0.055; }
  private shell() { const s = this.shells[this.si = (this.si + 1) % 14], c = this.g.cam.cam; s.m.position.copy(new THREE.Vector3(0.09, -0.045, -0.26).applyMatrix4(c.matrixWorld)); s.v.set(rand(1.4, 2.2), rand(1.2, 1.9), rand(-0.1, 0.5)).transformDirection(c.matrixWorld).multiplyScalar(rand(2, 2.8)); s.t = 1.1; s.spin = rand(-20, 20); s.m.visible = true; }

  /** 射線與一段線段（膠囊中心線）最近距離，回傳射線上的距離；沒碰到回傳 null */
  private capsule(o: THREE.Vector3, d: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, r: number): number | null {
    const u = b.clone().sub(a), w = o.clone().sub(a), uu = u.dot(u), ud = u.dot(d), uw = u.dot(w), dw = d.dot(w), den = uu - ud * ud; let s = den < 1e-6 ? 0 : clamp((uw - ud * dw) / den, 0, 1); let t = Math.max(0, ud * s - dw); s = uu < 1e-6 ? 0 : clamp((uw + ud * t) / uu, 0, 1); t = Math.max(0, ud * s - dw);
    const m = o.clone().addScaledVector(d, t).distanceTo(a.clone().addScaledVector(u, s)); return m < r ? Math.max(0, t - Math.sqrt(r * r - m * m)) : null;
  }
  /** 命中判定跟著骨架走，敵人彎腰、蹲下時頭也在正確的位置 */
  private hitbox(e: Enemy, o: THREE.Vector3, d: THREE.Vector3): { t: number; head: boolean } | null {
    const c = V().set(e.pos.x, e.pos.y + e.rig.height * 0.5, e.pos.z).sub(o), along = c.dot(d); if (c.lengthSq() - along * along > (e.rig.height + e.radius) ** 2) return null;
    const j = e.rig.j as Partial<Record<'head' | 'hips' | 'knR' | 'knL', THREE.Object3D>>;
    if (!j.head || !j.hips) { const t = this.capsule(o, d, V().set(e.pos.x, e.pos.y + e.radius * 0.6, e.pos.z), V().set(e.pos.x, e.pos.y + Math.max(e.radius * 0.6, e.rig.height - e.radius * 0.6), e.pos.z), e.radius * 0.95); return t === null ? null : { t, head: false }; }
    e.rig.root.updateWorldMatrix(true, true); const L = e.def.look, at = (q: THREE.Object3D, y = 0) => q.localToWorld(new THREE.Vector3(0, y, 0)), h = at(j.head, 0.13), hip = at(j.hips), neck = at(j.head, -0.08), rs = 0.25 * L.scale * L.bulk;
    const th = this.capsule(o, d, h, h, 0.165 * L.scale); let tb = this.capsule(o, d, hip, neck, rs); const foot = V().set(e.pos.x, e.pos.y + rs * 0.5, e.pos.z);
    const legs = [j.knR, j.knL].map((k) => (k ? this.capsule(o, d, hip, at(k), 0.12 * L.scale) : null)).concat(this.capsule(o, d, hip, foot, 0.17 * L.scale)); for (const t of legs) if (t !== null && (tb === null || t < tb)) tb = t;
    if (th !== null && (tb === null || th <= tb + 0.12)) return { t: th, head: true }; return tb === null ? null : { t: tb, head: false };
  }
  private trace(o: THREE.Vector3, d: THREE.Vector3): THREE.Vector3 {
    const g = this.g, grid = g.world.grid, D = this.def; let wall = 90; const p = V();
    for (let t = 0.2; t < 90; t += 0.2) { p.copy(o).addScaledVector(d, t); if (grid.visualAt(p.x, p.z) > p.y) { let a = t - 0.2, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; p.copy(o).addScaledVector(d, m); if (grid.visualAt(p.x, p.z) > p.y) b = m; else a = m; } wall = a; break; } }
    // 柱子、石像之類的擺設也擋子彈
    let prop = false; for (const s of grid.solids) { if (!s.h) continue; const y = grid.visualAt(s.x, s.z), t = this.capsule(o, d, V().set(s.x, y, s.z), V().set(s.x, y + s.h, s.z), s.r * 0.85); if (t !== null && t < wall) { wall = t; prop = true; } }
    const hits: { e: Enemy; t: number; head: boolean }[] = []; for (const e of g.enemies) { if (!e.alive || e.hidden) continue; const h = this.hitbox(e, o, d); if (h && h.t < wall) hits.push({ e, ...h }); }
    hits.sort((a, b) => a.t - b.t);
    const shot = g.hazards.shootDown(o, d, Math.min(wall, hits[0]?.t ?? 90)); if (shot !== null) { this.mark = { t: 0.12, kill: false, head: false }; return o.clone().addScaledVector(d, shot); }
    for (const { e, t, head } of hits) {
      const at = o.clone().addScaledVector(d, t); if (e.lit) { g.fx.burst(at, 6, 0xffc070, 3, 0.07, 0.25); return at; }
      const res = e.receive(D.dmg * g.player.atkMul * (e.isBoss ? 0.65 * (head ? 1 + (D.head - 1) * 0.5 : 1) : head ? D.head : 1), D.posture * (1 + g.player.bonus.posture) * (head ? 2 : 1), o.x, o.z, 0.12); if (res === 'none') continue;
      if (res === 'guard') { g.fx.burst(at, 8, 0xffe0a0, 4, 0.05, 0.25); return at; }
      g.fx.burst(at, head ? 18 : 9, 0xc03820, head ? 4.5 : 3, 0.07, 0.4); if (head) g.fx.burst(at, 6, 0xffe8c0, 5, 0.05, 0.2);
      this.mark = { t: 0.22, kill: !e.alive, head }; g.audio.play(!e.alive ? 'ding' : head ? 'head' : 'tick'); if (!e.alive) g.ui.kill(D.name, e.def.name, head); return at;
    }
    const at = o.clone().addScaledVector(d, wall); if (wall < 89) this.impact(at, d, prop); return at;
  }
  private impact(at: THREE.Vector3, d: THREE.Vector3, prop: boolean) {
    const g = this.g, grid = g.world.grid, n = V(), e = 0.08; if (at.y < (g.world.def.liquid?.y ?? -30)) return;
    if (prop) n.set(-d.x, 0, -d.z).normalize(); else if (grid.visualAt(at.x + Math.sign(d.x) * e, at.z) > at.y + 0.1) n.set(-Math.sign(d.x), 0, 0); else if (grid.visualAt(at.x, at.z + Math.sign(d.z) * e) > at.y + 0.1) n.set(0, 0, -Math.sign(d.z)); else n.set(0, 1, 0);
    g.fx.burst(at.clone().addScaledVector(n, 0.05), 7, 0xb8a890, 2.2, 0.1, 0.45); g.fx.burst(at, 4, 0xffd890, 4.5, 0.04, 0.18);
    if (!prop) { this.holes.setMatrixAt(this.holeI = (this.holeI + 1) % 60, new THREE.Matrix4().compose(at.addScaledVector(n, 0.012), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(1, 1, 1).multiplyScalar(rand(0.7, 1.2)))); this.holes.instanceMatrix.needsUpdate = true; }
  }

  /** 雷射點：照在正中央那條線碰到的東西上 */
  private point(show: boolean) {
    const on = show && !!this.kit.laser && this.ads < 0.5 && !this.g.player.sprinting && !this.busy; this.dot.visible = on; if (!on) return;
    const g = this.g, c = g.cam.cam, o = c.position.clone(), d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), grid = g.world.grid, p = V(); let t = 60;
    for (let k = 0.4; k < 60; k += 0.4) { p.copy(o).addScaledVector(d, k); if (grid.visualAt(p.x, p.z) > p.y) { let a = k - 0.4, b = k; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; p.copy(o).addScaledVector(d, m); if (grid.visualAt(p.x, p.z) > p.y) b = m; else a = m; } t = a; break; } }
    for (const e of g.enemies) if (e.alive && !e.hidden) { const h = this.hitbox(e, o, d); if (h && h.t < t) t = h.t; }
    this.dot.position.copy(o).addScaledVector(d, Math.max(0.3, t - 0.06)); this.dot.scale.setScalar(0.045 + t * 0.008);
  }
  /** 每幀呼叫：槍的位置、晃動、換彈動作、火光。要在鏡頭更新之後 */
  frame(dt: number) {
    const g = this.g, p = g.player, c = g.cam, show = g.mode !== 'title' && !p.dead && p.state !== 'rest'; this.vm.visible = show; this.mark.t -= dt;
    for (const id of ['ak', 'm4'] as const) this.models[id].root.visible = id === this.id;
    for (const t of this.tracers) if (t.m.visible) { t.t -= dt; t.m.material.opacity = Math.max(0, t.t / 0.055) * 0.75; if (t.t <= 0) t.m.visible = false; }
    for (const s of this.shells) if (s.m.visible) { s.t -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.spin * dt; s.m.rotation.z += s.spin * 0.6 * dt; const y = g.world.grid.visualAt(s.m.position.x, s.m.position.z); if (s.m.position.y < y + 0.02 && s.v.y < 0) { s.m.position.y = y + 0.02; if (s.v.y < -1.5) g.audio.play('case', 0.5); s.v.multiplyScalar(0.35); s.v.y *= -1; } if (s.t <= 0) s.m.visible = false; }
    // 倍鏡開到底時改用整個畫面的鏡筒，槍本身先藏起來
    if (this.scoped && this.ads > 0.86) this.vm.visible = false;
    this.point(show); this.flashT -= dt; const on = this.flashT > 0 && show; this.light.intensity = on ? this.mod.flash * 5 * (1 - this.ads * 0.8) : 0; this.flash.visible = on && this.mod.flash > 0.5;
    const M = this.models[this.id], A = this.ads, v = Math.hypot(p.vel.x, p.vel.z), D = this.def;
    if (on) { this.flash.position.copy(M.muzzle.position).add(M.root.position); this.flash.scale.setScalar(rand(0.16, 0.3) * (1 - A * 0.3)); this.flash.material.rotation = rand(6.28); this.flash.material.opacity = 0.75 - A * 0.4; }
    // 視角移動時槍會慢半拍，走路時上下晃，瞄準時都收斂
    const dy = Math.atan2(Math.sin(c.yaw - this.py), Math.cos(c.yaw - this.py)), dp = c.pitch - this.pp; this.py = c.yaw; this.pp = c.pitch; const k = damp(10, dt);
    this.swayX += (clamp(dy * 1.4, -0.09, 0.09) - this.swayX) * k; this.swayY += (clamp(dp * 1.4, -0.07, 0.07) - this.swayY) * k; if (p.grounded) this.bob += dt * (2 + v * 1.9);
    this.kick *= 1 - damp(16, dt); this.roll *= 1 - damp(12, dt); this.low = lerp(this.low, p.sprinting || p.state === 'heal' ? 1 : 0, damp(11, dt)); this.lift = lerp(this.lift, p.grounded ? 0 : clamp(p.vel.y * 0.012, -0.05, 0.05), damp(10, dt));
    const w = (1 - A * 0.88) * clamp(v / 4.7, 0, 1.3), bx2 = Math.cos(this.bob) * 0.012 * w, by = -Math.abs(Math.sin(this.bob)) * 0.016 * w, draw = Math.max(0, this.drawT / D.draw), dr = draw * draw;
    let rz = 0, ry = 0, rx = 0, oy = 0; const u = this.reloadT > 0 ? 1 - this.reloadT / this.reloadTime : 0;
    const env = (a: number, b: number, f = 0.09) => clamp((u - a) / f, 0, 1) * clamp((b - u) / f, 0, 1), sm = (x: number) => x * x * (3 - 2 * x);
    const grip = this.kit.grip; M.hand.position.copy(M.home); if (grip) { M.hand.position.y = MOUNT[this.id].grip[0] - (grip === 'vertical' ? 0.055 : 0.02); M.hand.position.z = MOUNT[this.id].grip[1] + (grip === 'vertical' ? 0 : 0.02); } M.mag.position.set(0, 0, 0); M.mag.visible = true;
    if (u) {
      // 換彈：槍身側翻 → 左手拔彈匣 → 插上新的 → 拉槍機
      const tilt = sm(env(0, 0.95, 0.13)); rz = -0.42 * tilt; ry = 0.22 * tilt; rx = 0.2 * tilt; oy = -0.035 * tilt;
      const out = sm(clamp((u - 0.17) / 0.12, 0, 1)), back = sm(clamp((u - 0.4) / 0.16, 0, 1)), off = out * (1 - back), grab = sm(clamp(u / 0.13, 0, 1)) * (1 - sm(clamp((u - 0.6) / 0.1, 0, 1)));
      M.mag.position.set(-0.06 * off, -0.5 * off, 0.1 * off); M.mag.visible = !(u > 0.31 && u < 0.37);
      const m = new THREE.Vector3(0, -0.13, -0.15).add(M.mag.position); M.hand.position.lerp(m, grab);
      const bolt = env(0.7, 0.92, 0.07); M.hand.position.lerp(new THREE.Vector3(this.id === 'ak' ? 0.05 : -0.01, 0.12, 0.0 + 0.06 * sm(clamp((u - 0.79) / 0.05, 0, 1))), sm(bolt)); this.kick = Math.max(this.kick, u > 0.55 && u < 0.58 ? 0.35 : 0);
    }
    const hip = new THREE.Vector3(0.2, -0.235, -0.5), sg = this.kit.sight as keyof typeof LINE | undefined, aim = new THREE.Vector3(0, -(sg ? MOUNT[this.id].rail[0] + LINE[sg] : M.sight), sg ? -0.24 : this.id === 'ak' ? -0.36 : -0.42), q = M.root.position.copy(hip).lerp(aim, sm(clamp(A, 0, 1)));
    q.x += bx2 + this.swayX * (1 - A * 0.8); q.y += by + this.swayY * (1 - A * 0.8) + oy + this.lift - dr * 0.4 - this.low * 0.12; q.z += this.kick * D.kick * (1 - A * 0.35);
    M.root.rotation.set(rx + this.kick * 0.055 * (1 - A * 0.75) - dr * 0.9 - this.low * 0.42, ry + this.low * 0.65 + this.swayX * 0.6 * (1 - A), rz + this.roll * (1 - A * 0.6) + this.swayX * 0.9 * (1 - A) + this.low * 0.25);
  }
}
/** 模式專用鍵位：E 改回復、R 換彈、Q 換槍，1／2 直接選槍。其餘沿用玩家設定 */
export const FPS_BIND = { heal: ['KeyE'], guard: ['KeyR'], lock: ['KeyQ', 'Mouse1'] };
export const EYE = 1.62, FOV = 74, FOV_ADS = 50, HIP_SPEED = PLAYER.run;
