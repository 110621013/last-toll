import * as THREE from 'three';
import { KEY_TURN } from './config';
import { angDiff, clamp, damp } from './core/math';
import { EYE, FOV, FOV_ADS } from './fps/fps';
import type { Game } from './game';

/** 第三人稱鏡頭：滑鼠環繞、鎖定跟隨、撞牆拉近、震動 */
export class CameraRig {
  yaw = Math.PI; pitch = 0.2;
  readonly cam = new THREE.PerspectiveCamera(62, 1, 0.08, 900);
  private focus = new THREE.Vector3(); private dist = 5; private sh = 0; private off = 0; private turnV = 0; private t = 0;
  constructor(private g: Game) {}
  shake(v: number) { this.sh = Math.min(0.6, this.sh + v); }
  snap(yaw: number) { this.yaw = yaw; this.pitch = this.g.fps ? 0 : 0.16; this.feet = this.g.player.pos.y; this.focus.copy(this.g.player.pos).y += 1.55; this.dist = 5; }
  private eye = EYE; private tilt = 0; private feet = 0;
  /** 第一人稱：眼睛在頭部，後座直接加在視角上。翻滾時壓低並側傾，不做整圈旋轉以免頭暈 */
  private first(dt: number) {
    const g = this.g, i = g.input, p = g.player, F = g.fps!, s = 0.0023 * g.settings.sens * (1 - F.ads * 0.35); this.t += dt;
    if (!p.dead) { this.yaw -= i.mx * s; this.pitch = clamp(this.pitch + i.my * s, -1.45, 1.45); const k = +i.held('camLeft') - +i.held('camRight'); this.turnV += (k * KEY_TURN * g.settings.sens - this.turnV) * damp(14, dt); this.yaw += this.turnV * dt; }
    i.mx = i.my = 0; const u = p.state === 'roll' ? Math.sin(Math.min(1, p.t / 0.62) * Math.PI) : 0, side = Math.sign(p.vel.x * -Math.cos(this.yaw) + p.vel.z * Math.sin(this.yaw)) || 1;
    const h = p.dead ? 0.3 : p.state === 'rest' ? 0.95 : p.state === 'broken' ? 1.05 : EYE - u * 0.95; this.eye += (h - this.eye) * damp(p.dead ? 5 : 20, dt); this.tilt += ((p.dead ? 1.1 : u * -0.3 * side + (p.state === 'stagger' ? 0.09 : 0)) - this.tilt) * damp(p.dead ? 5 : 16, dt);
    this.feet = Math.abs(p.pos.y - this.feet) > 1.5 || !p.grounded ? p.pos.y : this.feet + (p.pos.y - this.feet) * damp(18, dt);
    this.cam.position.set(p.pos.x, this.feet + this.eye, p.pos.z); this.cam.rotation.order = 'YXZ'; this.sh *= 1 - damp(8, dt); const q = this.sh * 0.05;
    this.cam.rotation.set(clamp(-this.pitch + F.rx - u * 0.25, -1.55, 1.55) + Math.sin(this.t * 71) * q, this.yaw + Math.PI - F.ry + Math.sin(this.t * 63) * q, this.tilt + Math.sin(this.t * 57) * q);
    const fov = FOV + (FOV_ADS - FOV) * F.ads + (p.sprinting ? 5 : 0); if (Math.abs(this.cam.fov - fov) > 0.05) { this.cam.fov += (fov - this.cam.fov) * damp(18, dt); this.cam.updateProjectionMatrix(); }
  }
  update(dt: number) {
    if (this.g.fps && this.g.mode !== 'title') { this.first(dt); return; }
    if (this.cam.rotation.order !== 'XYZ') { this.cam.rotation.order = 'XYZ'; this.cam.fov = 62; this.cam.updateProjectionMatrix(); }
    const g = this.g, i = g.input, p = g.player, s = 0.0023 * g.settings.sens;
    this.t += dt;
    const L = g.lock;
    if (L) {
      const d = Math.hypot(L.pos.x - p.pos.x, L.pos.z - p.pos.z);
      if (d > 0.8) this.yaw += angDiff(this.yaw, Math.atan2(L.pos.x - p.pos.x, L.pos.z - p.pos.z)) * damp(7, dt);
      const want = clamp((L.isBoss ? 0.36 : 0.27) - (L.pos.y - p.pos.y) * 0.07 - (L.rig.height - 1.8) * 0.03, -0.25, 0.65);
      this.pitch += (want - this.pitch) * damp(4, dt); this.pitch = clamp(this.pitch + i.my * s * 0.3, -0.5, 1.1);
    } else {
      this.yaw -= i.mx * s; this.pitch = clamp(this.pitch + i.my * s, -0.75, 1.25);
      // 鍵盤轉視角：起步與停止都平滑；轉動時俯仰慢慢回正，沒有滑鼠也不會卡在奇怪的角度
      const k = +i.held('camLeft') - +i.held('camRight');
      this.turnV += (k * KEY_TURN * g.settings.sens - this.turnV) * damp(14, dt); this.yaw += this.turnV * dt;
      if (k) this.pitch += (0.18 - this.pitch) * damp(2.5, dt);
    }
    i.mx = i.my = 0;
    const boss = g.boss?.awake ? 1.3 : 0, want = 4.5 + boss, look = p.pos.clone(); look.y += 1.55 + boss * 0.12;
    // 鎖定時鏡頭往右肩偏，主角才不會擋住對手
    this.off += ((L ? (L.isBoss ? 1.25 : 0.75) : 0.25) - this.off) * damp(4, dt); look.x -= Math.cos(this.yaw) * this.off; look.z += Math.sin(this.yaw) * this.off;
    this.focus.x += (look.x - this.focus.x) * damp(16, dt); this.focus.z += (look.z - this.focus.z) * damp(16, dt); this.focus.y += (look.y - this.focus.y) * damp(9, dt);
    const cp = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    let max = want; const grid = g.world.grid;
    for (let d = 0.3; d <= want; d += 0.12) if (grid.visualAt(this.focus.x + dir.x * d, this.focus.z + dir.z * d) > this.focus.y + dir.y * d - 0.22) { max = Math.max(0.7, d - 0.35); break; }
    this.dist += (max - this.dist) * damp(max < this.dist ? 30 : 4, dt);
    this.cam.position.copy(this.focus).addScaledVector(dir, this.dist);
    const look2 = this.focus.clone(); if (L) look2.lerp(L.center(new THREE.Vector3()), 0.18);
    this.cam.lookAt(look2);
    if (this.sh > 0.002) { this.sh *= 1 - damp(8, dt); const k = this.sh * 0.16; this.cam.position.x += Math.sin(this.t * 71) * k; this.cam.position.y += Math.sin(this.t * 93) * k; this.cam.rotation.z += Math.sin(this.t * 57) * k * 0.12; }
  }
}
