import * as THREE from 'three';
import { PLAYER, MOB_DMG_OF, SOUL_HP, SOUL_HP_OF } from '../config';
import { angDiff, clamp, damp, rand, turn } from '../core/math';
import type { Game } from '../game';
import type { Spawn } from '../levels/builder';
import { CELL } from '../world/grid';
import { GroundTell } from '../hazards';
import { FPS_MOVES } from '../fps/bosses';
import { CUE, ENEMIES, TELL_COLOR, tellOf, type Tell, type EnemyAttack, type EnemyDef } from './defs';
import { GUARD, POSES } from './poses';
import { Creature, type AnyRig } from './creature';
import { Rig } from './rig';

export type EnemyState = 'idle' | 'chase' | 'strafe' | 'attack' | 'stagger' | 'broken' | 'dead' | 'return' | 'roar' | 'dormant';

export class Enemy {
  def: EnemyDef; rig: AnyRig;
  pos = new THREE.Vector3(); yaw: number;
  hp: number; posture = 0;
  state: EnemyState = 'idle';
  t = 0; phase = 1;
  radius: number;
  atk?: EnemyAttack; atkName = '';
  showBar = 0; guarding = false;
  dropped = false;
  /** 手鐘留下的鐘印層數與剩餘秒數 */
  marks = 0; markT = 0;
  private home: THREE.Vector3; private homeYaw: number;
  private hitDone = false; private fired = false; private waves = 0; private volleys = 0; private weave = 1; private weaveT = 0;
  private strafeDir = 1; private wait = 0; private postureDelay = 0;
  private knock = new THREE.Vector3(); private leapFrom = new THREE.Vector3(); private leapTo = new THREE.Vector3();
  private stepT = 0; private moveSpeed = 0; private fwd = 1; private side = 0; private spin = 0; private lost = 0;

  constructor(private g: Game, readonly spawn: Spawn) {
    this.def = ENEMIES[spawn.type]; const own = g.fps && FPS_MOVES[spawn.type]; if (own) this.def = { ...this.def, attacks: own };
    if (!g.fps && !this.def.boss) { const m = g.mobDmg[g.save.level] * (MOB_DMG_OF[spawn.type] ?? 1); if (m !== 1) this.def = { ...this.def, attacks: Object.fromEntries(Object.entries(this.def.attacks).map(([n, a]) => [n, { ...a, dmg: Math.round(a.dmg * m) }])) }; }
    if (!g.fps) { const [h, q] = SOUL_HP_OF[spawn.type] ?? (this.def.boss ? [SOUL_HP.boss, 1.25] : [SOUL_HP.mob, 1.6]); this.def = { ...this.def, hp: Math.round(this.def.hp * h), posture: Math.round(this.def.posture * q) }; }
    if (spawn.buried) this.def = { ...this.def, special: 'ambush', aggro: 4.4 }; this.rig = this.def.body ? new Creature(this.def.body, this.def.bodyScale ?? 1) : new Rig(this.def.look);
    this.pos.set(spawn.x, g.world.grid.heightAt(spawn.x, spawn.z), spawn.z);
    this.home = this.pos.clone(); this.yaw = this.homeYaw = spawn.yaw;
    this.hp = this.def.hp; this.radius = this.def.body ? { crab: 0.85, jelly: 0.45, slag: 0.6, pourer: 0.8, chime: 0.6 }[this.def.body] * (this.def.bodyScale ?? 1) : 0.4 * this.def.look.scale * Math.max(1, this.def.look.bulk);
    if (this.def.special === 'ambush') { this.sink = this.rig.height * 0.86; this.hidden = true; }
    if (this.def.boss) this.state = 'dormant';
    g.scene.add(this.rig.root); this.sync(0);
  }
  get alive() { return this.state !== 'dead'; }
  /** 引信已經點燃（水母） */
  get lit() { return this.fuse >= 0; }
  get isBoss() { return !!this.def.boss; }
  get awake() { return !['idle', 'return', 'dead', 'dormant'].includes(this.state); }
  /** 鎖定點與血條位置 */
  center(out: THREE.Vector3, k = 0.62) { return out.set(this.pos.x, this.pos.y + this.rig.height * k, this.pos.z); }

  /** 閃光之後、出手結束之前 */
  get committed() { return this.state === 'attack' && this.t >= Math.max(this.windTime * 0.35, this.windTime - CUE) && this.t < this.windTime + (this.atk?.active ?? 0); }
  /** 正在預備的近身招類型，給介面顯示用。震波與法陣由 Hazards 在該反應時提示 */
  get warning(): Tell | null { return this.state === 'attack' && this.atk && this.t < this.windTime && this.t > this.windTime * 0.3 && (this.atk.range > 0 || this.atk.stance) ? tellOf(this.atk) : this.stanceUp ? 'wait' : null; }
  private windTime = 0; private cued = false; private tells: { g: GroundTell; off: number; at?: THREE.Vector3 }[] = [];
  private clearTells() { this.tells.forEach((t) => t.g.dispose()); this.tells = []; this.rig.tell = 0; this.rig.shiver = 0; }
  private set(s: EnemyState) { this.clearTells(); this.stanceUp = false; this.hidden = false; this.sink = 0; this.state = s; this.t = 0; this.guarding = false; }
  private distP() { return Math.hypot(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }
  private angP() { return Math.atan2(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }

  wake() {
    if (!['idle', 'return', 'dormant'].includes(this.state)) return;
    const ambush = this.def.special === 'ambush' && this.hidden; this.set(this.isBoss || ambush ? 'roar' : 'chase');
    if (ambush) { this.sink = this.rig.height * 0.86; this.g.audio.play('slam', 0.4); this.g.fx.burst(this.pos, 34, this.spawn.buried ? 0x8a7a58 : 0xa8e0e0, 4, 0.14, 0.6, 1.5); }
  }

  // ───── 特殊行為 ─────
  /** 過熱值 0～1（鑄工）；引信秒數（水母）；模仿的動作與倒數（回聲） */
  private heat = 0; private hotT = 0; private fuse = -1; private mimic = ''; private mimicT = 0; private trailT = 0; private frozen = false;
  /** 被守聲鐘保護中 */
  warded = false;
  private links: THREE.Line[] = [];
  /** 玩家做了動作，讓附近的回聲記住 */
  observe(act: string) { if (this.def.special === 'mimic' && this.awake && !['attack', 'stagger', 'broken'].includes(this.state) && !this.mimic && this.distP() < 9) { this.mimic = act; this.mimicT = 0.5; this.rig.flash(0x6090ff, 0.3); } }
  /** 玩家的視野內而且沒被牆擋住 */
  private watched() {
    const v = this.center(new THREE.Vector3(), 0.6).project(this.g.cam.cam); if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.15) return false;
    const c = this.g.cam.cam.position; return this.g.world.grid.sight(c.x, c.y, c.z, this.pos.x, this.pos.y + 1.4, this.pos.z);
  }
  private explode() {
    const g = this.g, c = this.center(new THREE.Vector3(), 0.6), R = 3.0; this.clearTells(); g.fx.burst(c, 90, 0xff6030, 8, 0.2, 0.7); g.fx.burst(c, 40, 0xffd080, 5, 0.14, 0.9); g.audio.play('slam'); g.cam.shake(0.35);
    this.hp = 0; this.set('dead'); this.rig.root.visible = false; g.onEnemyDeath(this);
    if (this.distP() < R && Math.abs(g.player.pos.y - this.pos.y) < 2) g.player.receive({ dmg: 34, posture: 36, stamina: 36, x: this.pos.x, z: this.pos.z, knock: 7, unblockable: true });
    for (const e of g.enemies) if (e !== this && e.alive && e.pos.distanceTo(this.pos) < R + e.radius) e.receive(75 * (g.fps ? 1 : SOUL_HP.mob), 60, this.pos.x, this.pos.z, 5, false, true);
  }
  /** 回傳 true 表示這一幀由特殊行為接管，不跑一般 AI */
  private special(dt: number, d: number): boolean {
    const g = this.g, p = g.player, S = this.def.special;
    if (S === 'bomb') {
      if (this.fuse >= 0) {
        this.fuse -= dt; const k = 1 - this.fuse / 1.1; if (!this.tells.length) this.tells.push({ g: new GroundTell(g.scene, 3, 4, 0, TELL_COLOR.dodge), off: 0 });
        this.tells[0].g.set(this.pos.x, this.pos.y, this.pos.z, 0, k, k > 0.6 ? 0.5 + Math.sin(this.t * 50) * 0.5 : 0); this.rig.tellColor.set(TELL_COLOR.dodge); this.rig.tell = 0.5 + k; this.rig.shiver = k; this.rig.pose({}, dt, 9);
        if (this.fuse <= 0) this.explode(); return true;
      }
      const nav = this.navDir(); if (nav !== null) this.walk(nav, this.def.speed, dt); this.rig.pose({}, dt, 9, this.moveSpeed);
      if (d < 1.9 && !p.dead) { this.fuse = 1.1; g.audio.play('tellDodge', 0.8); } return true;
    }
    if (S === 'split' && this.moveSpeedPrev > 0.5 && (this.trailT -= dt) <= 0) { this.trailT = 1.0; g.hazards.pool(this.pos.x, this.pos.z, 0.85, 2.6); }
    if (S === 'heat') {
      if (this.hotT > 0) { this.hotT -= dt; this.rig.aura = 0.9 + Math.sin(this.t * 9) * 0.3; if (Math.random() < dt * 25) g.fx.burst(this.center(new THREE.Vector3(), 0.8), 1, 0xff8030, 1, 0.14, 0.7, 1.5);
        if (this.hotT <= 0) { this.heat = 0; this.rig.aura = 0; this.posture = this.def.posture; this.set('broken'); g.audio.play('break'); g.fx.burst(this.center(new THREE.Vector3(), 0.8), 50, 0xd8d8d8, 3, 0.2, 1.2, 2); return true; } }
      else if (this.state !== 'broken') { this.heat += dt / 11; this.rig.aura = this.heat * 0.5; if (this.heat >= 1) { this.hotT = 6.5; g.audio.play('roar', 0.5); g.fx.burst(this.center(new THREE.Vector3()), 40, 0xff7020, 5, 0.14, 0.6); } }
    }
    if (S === 'faceless') {
      // 出手後的硬直不受凍結影響，那就是反擊時機
      const was = this.frozen; this.frozen = this.watched();
      if (d < 3.7 && this.wait <= 0 && Math.abs(p.pos.y - this.pos.y) < 1.3 && !p.dead) { this.begin('rend'); this.frozen = false; return true; }
      this.wait -= dt;
      if (this.frozen) { if (!was) g.audio.play('block', 0.25); return true; }
      const nav = this.navDir(); if (nav !== null && d > 1.7) this.walk(nav, this.def.speed, dt); this.yaw = this.angP(); this.rig.pose({ spine: [0.35, 0, 0], shR: [-1.4, 0.3, 0], elR: [-0.6, 0, 0], shL: [-1.4, -0.3, 0], elL: [-0.6, 0, 0] }, dt, 14, this.moveSpeed); return true;
    }
    if (S === 'mimic') {
      if (this.mimic) { this.yaw = turn(this.yaw, this.angP(), dt * 8); this.rig.pose(GUARD, dt, 14); if ((this.mimicT -= dt) <= 0) { const m = this.mimic; this.mimic = ''; this.begin(m); this.wait = 4; } return true; }
    }
    if (S === 'ward') { this.wards(dt); }
    if (S === 'turret') { this.wait -= dt; this.yaw = turn(this.yaw, this.angP(), dt * 1.6); this.rig.pose({}, dt, 8); const see = g.world.grid.sight(this.pos.x, this.pos.y + 1.8, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z); if (d > 24 || p.dead) { this.set('idle'); return true; } if (this.wait <= 0 && see) { const n = this.choose(d, true); if (n) this.begin(n); } return true; }
    return false;
  }
  private moveSpeedPrev = 0;
  /** 守聲鐘：用光線連住附近的敵人，替他們擋下傷害 */
  private wards(_dt: number) {
    const g = this.g, near = this.alive ? g.enemies.filter((e) => e !== this && e.alive && e.def.special !== 'ward' && !e.isBoss && e.pos.distanceTo(this.pos) < 14) : [], c = this.center(new THREE.Vector3(), 0.6), q = new THREE.Vector3();
    while (this.links.length < near.length) { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: 0xffa820, transparent: true, opacity: 0.9, fog: false })); l.frustumCulled = false; g.scene.add(l); this.links.push(l); }
    this.links.forEach((l, i) => { const e = near[i]; l.visible = !!e; if (!e) return; e.warded = true; e.center(q); const a = l.geometry.attributes.position as THREE.BufferAttribute; a.setXYZ(0, c.x, c.y, c.z); a.setXYZ(1, q.x, q.y, q.z); a.needsUpdate = true; if (Math.random() < 0.06) g.fx.burst(q.lerp(c, Math.random()), 1, 0xffb040, 0.2, 0.12, 0.5, 0.1); });
  }

  update(dt: number) {
    const g = this.g, p = g.player;
    this.moveSpeedPrev = this.moveSpeed; this.t += dt; this.showBar -= dt; this.steady -= dt; this.cutT -= dt; if (this.marks && (this.markT -= dt) <= 0) this.marks = 0;
    this.moveSpeed = 0; this.fwd = 1; this.side = 0; this.spin = 0;
    if (this.posture > 0 && this.state !== 'broken' && (this.postureDelay -= dt) <= 0) this.posture = Math.max(0, this.posture - dt * this.def.posture * 0.085);
    if (this.knock.lengthSq() > 0.01) { g.world.grid.move(this.pos, this.knock.x * dt, this.knock.z * dt, this.radius, true); this.knock.multiplyScalar(1 - damp(9, dt)); }
    const d = this.distP(), dy = Math.abs(p.pos.y - this.pos.y);

    switch (this.state) {
      case 'dormant': this.rig.pose(this.g.save.level === 0 ? POSES.rest : {}, dt, 5); break;
      case 'idle': {
        if (this.def.special === 'ambush' && this.hidden) { this.sink = this.rig.height * 0.86; if (Math.random() < dt * 2.2) g.fx.burst(this.pos, 2, this.spawn.buried ? 0x9a8a68 : 0xc8f0f0, 0.5, 0.12, 0.7, 0.5); }
        this.rig.pose({ spine: [0.3, 0, 0], head: [0.25, Math.sin(this.t * 0.6) * 0.4, 0], shR: [0, 0, -0.12], elR: [-0.2, 0, 0], ...(this.def.look.shield ? {} : { shL: [0, 0, 0.12], elL: [-0.2, 0, 0] }) }, dt, 4);
        const seen = Math.abs(angDiff(this.yaw, this.angP())) < 1.25 || d < 3.4 || (p.sprinting && d < 7) || !!this.def.body || this.hidden;
        if (!p.dead && d < this.def.aggro * (g.fps ? g.fps.mod.sight : 1) && dy < 5 && seen && !g.world.haven(p.pos.x, p.pos.z) && g.world.grid.sight(this.pos.x, this.pos.y + 1.6, this.pos.z, p.pos.x, p.pos.y + 1.4, p.pos.z)) {
          this.wake();
          for (const e of g.enemies) if (e !== this && e.state === 'idle' && e.pos.distanceTo(this.pos) < 5) e.wake();
        }
        break;
      }
      case 'roar':
        this.rig.pose(POSES.roar, dt, 7); this.yaw = turn(this.yaw, this.angP(), dt * 4);
        if (this.def.special === 'ambush') { this.sink = Math.max(0, 1 - this.t / 0.45) * this.rig.height * 0.86; if (this.t > 0.7) this.set('chase'); }
        else if (this.t > 1.5) this.set('chase');
        break;
      case 'chase': case 'strafe': if (!this.special(dt, d)) this.think(dt, d); break;
      case 'attack': if (this.def.special === 'heat') this.special(dt, d); if (this.def.special === 'ward') this.wards(dt); if (this.state === 'attack') this.attack(dt); break;
      case 'stagger': this.rig.pose(POSES.stagger, dt, 18); if (this.t > (this.isBoss ? 0.7 : this.staggerTime)) this.set('chase'); break;
      case 'broken':
        this.rig.pose(POSES.broken, dt, 10);
        if (Math.random() < dt * 9) g.fx.burst(this.center(new THREE.Vector3(), 0.95), 1, 0xffd070, 0.6, 0.09, 0.7);
        if (this.t > (this.isBoss ? 4.2 : 3.2)) { this.posture = 0; this.set('chase'); }
        break;
      case 'return': {
        const h = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
        this.hp = Math.min(this.def.hp, this.hp + dt * this.def.hp * 0.2);
        // 回家的路不一定直線：太久走不到就直接重置（通常已在霧裡）
        if (h < 0.6 || this.t > 9) { this.pos.copy(this.home); this.yaw = this.homeYaw; this.hp = this.def.hp; this.posture = 0; this.set('idle'); if (this.def.special === 'ambush') this.hidden = true; }
        else { this.walk(Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z), this.def.speed * 0.8, dt); this.rig.pose({}, dt, 9, this.moveSpeed); }
        break;
      }
      case 'dead':
        this.rig.pose(POSES.dead, dt, 7);
        if (this.t > 1.4) { this.rig.fade(clamp(1 - (this.t - 1.4) / 1.2, 0, 1)); if (Math.random() < dt * 40) g.fx.burst(this.center(new THREE.Vector3(), 0.1).add(new THREE.Vector3(rand(-0.6, 0.6), 0, rand(-0.6, 0.6))), 1, g.world.def.theme.mote, 0.5, 0.08, 1.4, 1.2); }
        if (this.t > 2.7) this.rig.root.visible = false;
        break;
    }
    const ground = g.world.grid.heightAt(this.pos.x, this.pos.z);
    if (this.def.special === 'ambush' && this.state === 'idle' && this.hidden) this.pos.y = ground;
    if (this.state !== 'attack' || !this.atk?.leap) this.pos.y += clamp(ground - this.pos.y, -14 * dt, 14 * dt);
    this.sync(dt);
  }

  /** 離玩家很遠又沒在追人：不更新也不畫，地圖拉長後才不會變慢 */
  get asleep() { return !this.isBoss && !this.awake && this.state !== 'dead' && Math.abs(this.g.player.pos.z - this.pos.z) + Math.abs(this.g.player.pos.x - this.pos.x) > 80; }
  private sync(_dt: number) { this.rig.root.position.copy(this.pos); this.rig.root.position.y -= this.sink; this.rig.root.rotation.y = this.yaw + this.spin; }

  private walk(dir: number, speed: number, dt: number, face: number = dir) {
    const m = (this.phase > 1 ? 1.15 : 1) * (this.g.fps ? 1.35 : 1);
    this.yaw = turn(this.yaw, face, dt * 6.5);
    const a = angDiff(this.yaw, dir); this.fwd = Math.cos(a); this.side = Math.sin(a);
    this.moveSpeed = speed * m;
    this.g.world.grid.move(this.pos, Math.sin(dir) * speed * m * dt, Math.cos(dir) * speed * m * dt, this.radius, true);
    if ((this.stepT += dt * speed) > 1.7) { this.stepT = 0; const v = 1 - this.distP() / 16; if (v > 0) this.g.audio.play('step', v * (this.isBoss ? 2.5 : 1)); if (this.isBoss) this.g.cam.shake(0.03 * v); }
  }

  /** 能直線走就直線，不然沿著尋路圖往玩家靠近 */
  private navDir(): number | null {
    const g = this.g.world.grid, p = this.g.player.pos;
    if (g.walkable(this.pos.x, this.pos.z, p.x, p.z)) return this.angP();
    const f = this.g.flow, cx = Math.floor(this.pos.x / CELL), cz = Math.floor(this.pos.z / CELL);
    let best = f[g.idx(cx, cz)], bx = -1, bz = -1;
    if (best < 0) return null;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.cell(cx + dx, cz + dz)) continue;
      const v = f[g.idx(cx + dx, cz + dz)];
      if (v >= 0 && v < best && g.walkable(this.pos.x, this.pos.z, (cx + dx + 0.5) * CELL, (cz + dz + 0.5) * CELL)) { best = v; bx = cx + dx; bz = cz + dz; }
    }
    if (bx < 0) { bx = cx; bz = cz; }
    return Math.atan2((bx + 0.5) * CELL - this.pos.x, (bz + 0.5) * CELL - this.pos.z);
  }

  private think(dt: number, d: number) {
    const g = this.g, p = g.player, D = this.def;
    if (p.dead) { this.rig.pose({}, dt, 6); if (this.t > 1.5 && !this.isBoss) this.set('return'); return; }
    if (!this.isBoss) {
      const far = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
      this.lost = d > D.aggro * (g.fps ? 2.8 : 1.7) || far > (g.fps ? 40 : 26) ? this.lost + dt : 0;
      if (this.lost > 1.5) { this.lost = 0; this.set('return'); return; }
    }
    const see = g.world.grid.sight(this.pos.x, this.pos.y + 1.5, this.pos.z, p.pos.x, p.pos.y + 1.3, p.pos.z);
    const level = Math.abs(p.pos.y - this.pos.y) < 1.3 || !p.grounded;
    this.wait -= dt / g.diff.wait;
    if (this.wait <= 0 && see && (this.isBoss || g.attackers() < g.diff.attackers)) {
      const pick = this.choose(d, level);
      if (pick) { this.begin(pick); return; }
    }
    const nav = this.navDir();
    if (this.state === 'chase') {
      const want = D.ranged ? D.keep : D.keep;
      if (nav === null || (D.ranged && see && d < D.keep)) { this.strafeStart(); }
      else if (d > want || !see) {
        // 射擊模式的頭目會左右閃著靠近，不會直直走過來當靶
        const zig = !!g.fps && this.isBoss && d > 6 && see; if (zig && (this.weaveT -= dt) <= 0) { this.weaveT = rand(0.7, 1.4); this.weave = -this.weave; }
        this.walk(zig ? nav + this.weave * 0.75 : nav, D.speed * (d > 7 ? 1.55 : 1), dt, zig ? this.angP() : undefined);
      }
      else this.strafeStart();
      this.rig.pose({}, dt, 10, this.moveSpeed, this.fwd, this.side);
      return;
    }
    // strafe：保持距離繞圈，有盾的會舉盾
    this.guarding = !!D.guard && !this.bare && this.posture < D.posture * 0.85 && this.wantGuard;
    const a = this.angP(), back = D.ranged && d < D.keep * 0.55;
    if (nav !== null) this.walk(back ? a + Math.PI : a + this.strafeDir * (d < D.keep * 0.8 ? 1.9 : 1.35), D.speed * 0.5, dt, a);
    else this.yaw = turn(this.yaw, a, dt * 5);
    this.rig.pose(this.guarding ? GUARD : {}, dt, 10, this.moveSpeed, this.fwd, this.side);
    if (this.t > 1.3 || (d > D.keep + 2.2 && !D.ranged)) this.set('chase');
  }
  private wantGuard = false;
  private strafeStart() { this.set('strafe'); this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.wantGuard = Math.random() < (this.def.guard ?? 0); }

  private choose(d: number, level: boolean): string | null {
    const list = Object.entries(this.def.attacks).filter(([n, a]) => a.weight > 0 && (a.phase ?? 1) <= this.phase && d >= a.min && d <= a.max && (level || a.shot || a.zones) && !(n === this.atkName && Math.random() < 0.6));
    let s = 0; for (const [, a] of list) s += a.weight;
    let r = Math.random() * s;
    for (const [n, a] of list) if ((r -= a.weight) <= 0) return n;
    return null;
  }
  begin(name: string) {
    this.set('attack'); this.atkName = name; this.atk = this.def.attacks[name];
    this.hitDone = this.fired = false; this.waves = 0; this.volleys = 0;
    this.leapFrom.copy(this.pos); this.leapTo.copy(this.pos); this.cued = false; this.windTime = this.atk.wind * (this.phase > 1 ? 0.95 : 1) * (this.hotT > 0 ? 0.8 : 1);
    if (this.atk.blink) {
      const g = this.g, p = g.player.pos;
      g.fx.burst(this.center(new THREE.Vector3()), 40, 0x9fc8ff, 3, 0.12, 0.7); g.audio.play('shot', 0.8);
      for (let i = 0; i < 12; i++) {
        const a = g.player.yaw + Math.PI + rand(-1.2, 1.2), x = p.x + Math.sin(a) * 3.6, z = p.z + Math.cos(a) * 3.6;
        if (g.world.inArena(x, z, 1.2) && Math.abs(g.world.grid.heightAt(x, z) - p.y) < 1) { this.pos.set(x, p.y, z); this.yaw = this.angP(); break; }
      }
      g.fx.burst(this.center(new THREE.Vector3()), 40, 0x9fc8ff, 3, 0.12, 0.7);
    }
  }

  /** 頭目招式的地面範圍，形狀就是實際判定 */
  private groundTells(a: EnemyAttack) {
    if (a.jet) { this.tells.push({ g: new GroundTell(this.g.scene, a.jet.len, a.jet.arc / 2, 0, TELL_COLOR.jump), off: 0 }); return; }
    const g = this.g, c = TELL_COLOR[tellOf(a)], add = (r: number, half: number, lane = 0, off = 0, at?: THREE.Vector3) => this.tells.push({ g: new GroundTell(g.scene, r, half, lane, c), off, at });
    if (a.leap) add(a.range + 0.3, 4, 0, 0, this.leapTo);
    else if (a.stance) add(2.2, 4);
    else if (a.shot) { if (a.shot.kind === 'blade' || a.shot.kind === 'tide') { const n = a.shot.n ?? 1; for (let i = 0; i < n; i++) add(15, 0, a.shot.kind === 'tide' ? 3.4 : 2.2, (i - (n - 1) / 2) * (a.shot.spread ?? 0)); } }
    else if (a.range > 0) { if (a.swing === 'thrust') add(a.range + a.lunge, 0, 1.6); else add(a.range + a.lunge * (a.arc > 6 ? 1 : 0.6), Math.min(4, a.arc / 2)); }
    else if (a.wave) add(3, 4);
  }
  private telegraph(a: EnemyAttack, t: number, w: number, dt: number) {
    const g = this.g, R = this.rig, k = clamp(t / w, 0, 1), cue = Math.max(w * 0.35, w - CUE), kind = tellOf(a);
    if ((this.isBoss || a.jet || a.unblockable || a.leap) && g.settings.tells && !this.tells.length && t < w * 0.5) this.groundTells(a);
    R.tellColor.set(TELL_COLOR[kind]); R.tellShield = a.swing === 'bash' && !!this.def.look.shield;
    const after = t >= cue;
    R.tell = after ? 1.5 : (this.isBoss ? 0.75 : 0.35) * k; R.shiver = this.isBoss ? clamp((t - w * 0.4) / (w * 0.4), 0, 1) : 0;
    for (const q of this.tells) { const o = q.at ?? this.pos; q.g.set(o.x, this.leapFrom.y, o.z, this.yaw + q.off, k, after ? 0.6 + Math.sin(t * 50) * 0.4 : 0); }
    if (a.shot?.kind === 'orb' && this.isBoss && Math.random() < dt * 45) { const n = a.shot.n ?? 1, i = Math.floor(rand(n)), s = (i - (n - 1) / 2) * 0.9; g.fx.burst(this.center(new THREE.Vector3(), 1.25).add(new THREE.Vector3(Math.cos(this.yaw) * s, 0, -Math.sin(this.yaw) * s)), 1, 0x9fd0ff, 0.2, 0.16 + k * 0.2, 0.3, 0.1); }
    if (a.shot?.kind === 'blade') { R.root.updateMatrixWorld(true); if (Math.random() < dt * 60) g.fx.burst(R.tip.getWorldPosition(new THREE.Vector3()).lerp(R.hilt.getWorldPosition(new THREE.Vector3()), Math.random()), 1, 0xff8a3c, 0.4, 0.2, 0.4, 0.9); }
    if (after && !this.cued) {
      this.cued = true; R.root.updateMatrixWorld(true);
      const o = (R.tellShield ? R.j.wrL : R.tip).getWorldPosition(new THREE.Vector3());
      g.fx.burst(o, this.isBoss ? 26 : 8, TELL_COLOR[kind], this.isBoss ? 4.5 : 2.5, 0.09, 0.28);
      const v = clamp(1.4 - this.distP() / 16, 0, 1) * (this.isBoss ? 1 : 0.45); if (v > 0.05) g.audio.play(kind === 'jump' ? 'tellJump' : kind === 'dodge' ? 'tellDodge' : kind === 'wait' ? 'tellWait' : 'tellGuard', v);
    }
    return after;
  }

  private attack(dt: number) {
    const g = this.g, a = this.atk!, p = g.player, sp = this.phase > 1 ? 0.95 : 1;
    const w = this.windTime, ac = a.active, r = a.recover * sp, t = this.t;
    const cued = t < w && this.telegraph(a, t, w, dt);
    // 射擊模式沒有翻滾：早一點停止追蹤，讓玩家用跑的就來得及離開
    const locked = cued || (!!g.fps && t < w && t > Math.max(w * 0.35, w - CUE - 0.3));
    this.spin = this.rig.swing(a.swing, t, w, ac, r, dt);
    if (t < w) {
      // 閃光之前會追著玩家轉向，閃光那一刻鎖定方向與落點
      if (!locked) this.yaw = turn(this.yaw, this.angP(), dt * (this.isBoss ? 5 : 4));
      if (a.burrow) {
        // 沉下去、跟著玩家移動，閃光時停住
        this.sink = clamp(t / 0.45, 0, 1) * this.rig.height * 1.15; this.hidden = t > 0.3;
        if (!locked && t > 0.45) { const d = this.distP(), an = this.angP(), v = Math.min(d, 9 * dt); g.world.grid.move(this.pos, Math.sin(an) * v, Math.cos(an) * v, this.radius, true); }
        if (Math.random() < dt * 50) g.fx.burst(this.pos, 1, this.def.look.eye ?? 0xffffff, 1.4, 0.16, 0.5, 0.8);
      }
      if (a.pull && t > w * 0.25 && p.grounded && !p.dead && this.distP() < 11 && this.distP() > 1.6) {
        const an = this.angP(); g.world.grid.move(p.pos, -Math.sin(an) * a.pull * dt, -Math.cos(an) * a.pull * dt, PLAYER.radius, true);
        if (Math.random() < dt * 60) { const q = rand(6.28), r = rand(3, 7); g.fx.burst(new THREE.Vector3(this.pos.x + Math.sin(q) * r, this.pos.y + 0.2, this.pos.z + Math.cos(q) * r), 1, 0x7fd8e0, 0.6, 0.14, 0.5, 0.2); }
      }
      if (a.leap && !locked) { this.leapFrom.copy(this.pos); const d = Math.max(0, this.distP() - (this.isBoss ? 1.6 : 0.9)), an = this.angP(); this.leapTo.set(this.pos.x + Math.sin(an) * d, 0, this.pos.z + Math.cos(an) * d); }
      if (t + dt >= w) {
        g.audio.play(a.dmg > 25 ? 'heavy' : a.shot ? 'shot' : 'swing', clamp(1.3 - this.distP() / 20, 0.1, 1));
      }
    } else if (t < w + ac) {
      const u = (t - w) / ac; this.rig.tell = 1.2;
      if (a.burrow) { this.sink = Math.max(0, 1 - u * 3) * this.rig.height * 1.15; if (this.hidden) { this.hidden = false; g.audio.play('slam'); g.cam.shake(0.35); g.fx.burst(this.pos, 70, this.def.look.eye ?? 0xffffff, 6, 0.16, 0.8, 3); } }
      if (a.stance) this.stanceUp = true;
      if (a.jet) {
        // 火舌由一側掃到另一側，貼著地面，跳起來就會從腳下過去
        const an = this.yaw + (u - 0.5) * a.jet.arc, d = this.distP(); this.rig.root.rotation.y = an; this.spin = (u - 0.5) * a.jet.arc;
        for (let k = 0; k < 4; k++) { const r = 1 + Math.random() * a.jet.len; const o = new THREE.Vector3(this.pos.x + Math.sin(an) * r, this.pos.y + 0.25 + Math.random() * 0.3, this.pos.z + Math.cos(an) * r); if (g.world.grid.sight(this.pos.x, this.pos.y + 0.8, this.pos.z, o.x, o.y + 0.5, o.z)) g.fx.burst(o, 1, k % 2 ? 0xff7a20 : 0x4cc8ff, 0.7, 0.34, 0.35, 0.5); }
        if (Math.floor(u * 14) !== Math.floor((u - dt / ac) * 14)) g.audio.play('swing', 0.6);
        if (d < a.jet.len && Math.abs(angDiff(an, this.angP())) < 0.16 + 0.3 / Math.max(1, d) && p.pos.y - this.pos.y < 0.4 && !this.hitDone && g.world.grid.sight(this.pos.x, this.pos.y + 1, this.pos.z, p.pos.x, p.pos.y + 1, p.pos.z)) { if (p.receive({ dmg: a.dmg, posture: a.posture, stamina: a.stamina, x: this.pos.x, z: this.pos.z, knock: 4 }) !== 'miss') this.hitDone = true; }
      }
      for (const q of this.tells) q.g.m.material.uniforms.f.value = 1;
      if (a.leap) {
        const x = this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * u, z = this.leapFrom.z + (this.leapTo.z - this.leapFrom.z) * u;
        // 用起跳點的高度判斷地形，否則人在空中會被當成要摔下懸崖而動不了
        this.pos.y = this.leapFrom.y; g.world.grid.move(this.pos, x - this.pos.x, z - this.pos.z, this.radius, true);
        this.pos.y = this.leapFrom.y + Math.sin(u * Math.PI) * 3.4;
      } else if (a.lunge) {
        const room = a.swing === 'spin' ? 9 : this.distP() - this.radius - 0.8;
        if (room > 0) g.world.grid.move(this.pos, Math.sin(this.yaw) * a.lunge * dt / ac, Math.cos(this.yaw) * a.lunge * dt / ac, this.radius, true);
      }
      this.rig.root.updateMatrixWorld(true);
      if (a.range > 0) g.fx.trail(this, this.rig, TELL_COLOR[tellOf(a)]);
      if (!this.hitDone && a.range > 0 && a.dmg > 0 && (!a.leap || u > 0.85) && u > 0.25) {
        const d = this.distP(), dy = p.pos.y - this.pos.y;
        if (d < a.range + PLAYER.radius && Math.abs(angDiff(this.yaw, this.angP())) < a.arc / 2 && dy < this.rig.height && dy > -1.6 && !(a.low && dy > 0.35)) {
          const res = p.receive({ dmg: a.dmg, posture: a.posture, stamina: a.stamina, x: this.pos.x, z: this.pos.z, unblockable: a.unblockable, knock: 3 + a.dmg * 0.1 });
          if (res !== 'miss') this.hitDone = true;
          if (res === 'hit' && a.soak) p.soaked = a.soak;
          if (res === 'perfect') { this.deflected(); return; }
        }
      }
      if (!this.fired && (a.shot || a.zones || a.clones || a.summon)) { this.fired = true; this.volleys = 1; this.release(a); }
    } else {
      if (this.tells.length || this.rig.tell) this.clearTells(); this.stanceUp = false;
      if (a.volley && this.volleys < a.volley.count) { this.yaw = turn(this.yaw, this.angP(), dt * 5); if (t > w + this.volleys * a.volley.gap) { this.volleys++; this.release(a); g.audio.play(a.shot?.kind === 'bolt' ? 'm4' : 'shot', 0.6); } }
      if (!this.fired && (this.hotT > 0 && a.range > 0 || a.leap && this.def.special === 'split')) { this.fired = true; g.hazards.pool(this.pos.x + Math.sin(this.yaw) * (a.leap ? 0 : 2), this.pos.z + Math.cos(this.yaw) * (a.leap ? 0 : 2), 1.5, 3.2); }
      if (a.leap) this.pos.y = g.world.grid.heightAt(this.pos.x, this.pos.z);
      if (a.wave && this.waves < (a.wave.count ?? 1) && t > w + ac + this.waves * 1.0) {
        this.waves++;
        const f = a.leap || a.arc > 6 ? 0 : 2.6 * this.def.look.scale * 0.6;
        g.hazards.wave(this.pos.x + Math.sin(this.yaw) * f, this.pos.y, this.pos.z + Math.cos(this.yaw) * f, a.wave.max, a.wave.speed, a.wave.dmg, TELL_COLOR.jump);
        g.cam.shake(0.3); g.audio.play('slam'); if (this.def.look.weapon === 'bell') g.audio.play('bell');
      }
      const nx = a.next;
      if (nx && t > w + ac + r * 0.35 && !this.chained) { this.chained = true; if (Math.random() < nx[1] * g.diff.combo && this.distP() < 6.5 && !p.dead) { this.begin(nx[0]); this.chained = false; return; } }
      if (t > w + ac + r) { this.chained = false; this.wait = this.isBoss ? rand(0.45, this.phase > 1 ? 0.8 : 1.15) : rand(0.6, 1.8); this.strafeStart(); }
    }
  }
  private chained = false; private staggerTime = 0.55; private steady = 0; private cuts = 0; private cutT = 0;
  /** 反擊架勢中 */
  private stanceUp = false;
  /** 沉入地面：打不到也撞不到，sink 是下沉深度 */
  hidden = false; private sink = 0;

  private release(a: EnemyAttack) {
    const g = this.g, p = g.player;
    if (a.summon) { const S = a.summon; let have = g.enemies.filter((e) => e.alive && e.spawn.type === S.type && g.world.inArena(e.pos.x, e.pos.z)).length; for (let i = 0; i < S.n && have < S.max; i++, have++) { const an = this.angP() + (i - (S.n - 1) / 2) * 1.3, x = this.pos.x + Math.sin(an) * 3.2, z = this.pos.z + Math.cos(an) * 3.2; if (g.world.inArena(x, z, 0.8)) { g.addEnemy({ type: S.type, x, z, yaw: this.yaw }); g.fx.burst(new THREE.Vector3(x, this.pos.y + 0.5, z), 40, this.def.look.eye ?? 0xffc060, 4, 0.15, 0.8, 1.5); } } g.audio.play('roar', 0.5); }
    if (a.shot) {
      const o = this.center(new THREE.Vector3(), 0.72), n = a.shot.n ?? 1;
      const base = this.angP(), d = Math.max(1, this.distP()), vy = (p.pos.y + 1.1 - o.y) / d;
      for (let i = 0; i < n; i++) g.hazards.shoot(a.shot.kind, o, base + (i - (n - 1) / 2) * (a.shot.spread ?? 0), vy, a.shot.speed, a.shot.homing ?? 0, a.dmg, a.posture, a.stamina, this);
    }
    if (a.clones) for (let i = 0; i < a.clones; i++) {
      const an = this.yaw + Math.PI + (i - (a.clones - 1) / 2) * 1.5 + rand(-0.2, 0.2);
      g.hazards.ghost(this.def.look, p.pos.x - Math.sin(an) * 5.5, p.pos.y, p.pos.z - Math.cos(an) * 5.5, 0.75 + i * 0.55, a.dmg, a.posture, a.stamina);
    }
    if (a.zones?.lanes) {
      // 裂縫：從自己腳邊往外一路炸開
      const z = a.zones, L = z.lanes!;
      for (let i = 0; i < L; i++) for (let k = 0; k < z.n; k++) { const an = this.yaw + (i - (L - 1) / 2) * 1.05, r = 3.4 + k * z.r * 1.7; g.hazards.zone(this.pos.x + Math.sin(an) * r, this.pos.z + Math.cos(an) * r, z.r, z.delay + k * 0.11, z.dmg, this.def.look.eye ?? 0xffb060, z.linger); }
    } else if (a.zones) {
      const z = a.zones;
      for (let i = 0; i < z.n; i++) {
        const an = rand(Math.PI * 2), r = i ? rand(1.5, 6) : 0;
        g.hazards.zone(p.pos.x + Math.sin(an) * r + (i ? 0 : p.vel.x * 0.25), p.pos.z + Math.cos(an) * r + (i ? 0 : p.vel.z * 0.25), z.r, z.delay + i * 0.14, z.dmg, this.def.look.eye ?? 0xffb060, z.linger);
      }
    }
  }

  private deflected() {
    this.addPosture(PLAYER.perfectPosture);
    if (this.state !== 'broken' && !this.isBoss) this.set('stagger');
  }
  addPosture(v: number) {
    if (this.state === 'broken' || !this.alive) return;
    this.posture += v / Math.sqrt(this.g.foe.hp); this.postureDelay = 2.2; this.showBar = 5;
    if (this.posture >= this.def.posture) {
      this.posture = this.def.posture; this.set('broken'); this.chained = false;
      this.pos.y = this.g.world.grid.heightAt(this.pos.x, this.pos.z);
      this.g.audio.play('break'); this.g.fx.burst(this.center(new THREE.Vector3()), 40, 0xffd070, 5, 0.1, 0.6); this.g.cam.shake(0.25); this.g.slow(0.25, 0.25);
    }
  }

  private cracks = 0; private bare = false;
  /** 穿甲彈打在舉起的盾上：滿 n 發就碎，踉蹌一下，之後不能再舉盾 */
  crack(n: number) {
    if (this.bare || ++this.cracks < n) return; const g = this.g; this.bare = true; this.guarding = false; this.rig.dropShield?.();
    g.fx.burst(this.center(new THREE.Vector3()), 34, 0xffd9a0, 6, 0.1, 0.5); g.fx.burst(this.center(new THREE.Vector3()), 16, 0x7a7468, 4, 0.16, 0.7); g.audio.play('break'); g.ui.hint('盾碎了');
    if (!this.def.hyper && this.state !== 'broken') { this.staggerTime = 0.7; this.set('stagger'); }
  }
  receive(dmg: number, posture: number, x: number, z: number, knock: number, crit = false, heavy = false, ap = 0): 'hit' | 'guard' | 'none' {
    if (!this.alive || this.state === 'dormant' || (this.isBoss && this.state === 'roar') || this.hidden) return 'none';
    const g = this.g, front = Math.abs(angDiff(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z))) < 1.2;
    this.showBar = 5; this.lost = 0; dmg /= g.diff.hp * g.foe.hp;
    if (!this.awake) { dmg *= 1.5; this.wake(); }
    if (this.stanceUp && !crit) { this.stanceUp = false; g.audio.play('perfect'); g.fx.burst(this.center(new THREE.Vector3()), 40, TELL_COLOR.wait, 6, 0.09, 0.4); g.cam.shake(0.2); g.stop(0.1); this.begin('riposte'); return 'guard'; }
    if (this.def.special === 'bomb') {
      // 打飛並點燃，方向就是揮擊方向
      const n = new THREE.Vector3(this.pos.x - x, 0, this.pos.z - z).normalize(); this.knock.addScaledVector(n, heavy ? 22 : 14); if (this.fuse < 0) this.fuse = 1.1; else this.fuse = Math.max(this.fuse, 0.55); this.rig.flash(0xffffff); g.audio.play('hit'); return 'hit';
    }
    if (this.warded && !crit) { g.fx.burst(this.center(new THREE.Vector3()), 20, 0xffb030, 5, 0.09, 0.4); g.audio.play('perfect', 0.4); g.ui.hint('有鐘在保護它，先打碎那口鐘'); return 'guard'; }
    if (this.def.special === 'faceless' && !crit && !['attack', 'stagger', 'broken'].includes(this.state)) { g.fx.burst(this.center(new THREE.Vector3()), 14, 0xffe0a0, 4, 0.07, 0.3); g.audio.play('block'); g.ui.hint('石像砍不動，等它出手'); return 'guard'; }
    if (this.def.special === 'shell' && !crit && this.state !== 'broken' && Math.abs(angDiff(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z))) < 1.45) {
      this.addPosture(heavy ? 46 : 5); g.fx.burst(this.center(new THREE.Vector3(), 0.7), 18, 0xffd890, 6, 0.07, 0.3); g.audio.play('block'); if (heavy) g.audio.play('bell', 0.4); else g.ui.hint('鐘殼擋住了，繞到後面或用重擊敲翻'); return 'guard';
    }
    // 重攻擊會把小怪的盾砸開
    if (heavy && this.guarding && !this.isBoss && this.steady <= 0) { this.guarding = false; g.audio.play('break', 0.5); }
    // 射擊模式的穿甲彈：盾牌只能擋掉一部分
    if (this.guarding && front && ap) dmg *= ap;
    else if (this.guarding && front && !crit) {
      this.hp -= dmg * 0.12; if (this.hp <= 0) { this.die(); return 'hit'; } this.addPosture(posture * 0.9);
      g.fx.burst(this.center(new THREE.Vector3()), 14, 0xffd9a0, 5, 0.06, 0.3); g.audio.play('block');
      if (this.state === 'strafe') this.wait = Math.min(this.wait, 0.25);
      return 'guard';
    }
    if (this.state === 'broken' && !crit) dmg *= 1.25;
    this.hp -= dmg; this.rig.flash(0xffffff);
    const n = new THREE.Vector3(this.pos.x - x, 0, this.pos.z - z).normalize();
    this.knock.addScaledVector(n, knock * (this.def.hyper ? 0.3 : 1.6));
    if (this.hp <= 0) { this.die(); return 'hit'; }
    if (crit) { this.posture = 0; this.set('stagger'); } else this.addPosture(posture);
    // 一般模式：小怪閃光之後就下定決心出手，輕攻擊打不斷，只有重攻擊可以。逼玩家看到閃光要擋、要躲，不能一路按過去
    const set = !g.fps && !heavy && !crit && this.state === 'attack' && this.committed;
    if (!set && !this.def.hyper && this.alive && this.state !== 'broken' && this.steady <= 0) {
      const cut = this.state === 'attack' && this.t < this.windTime + this.atk!.active;
      this.set('stagger'); this.chained = false;
      // 站穩之後會有一段時間打不斷：重擊一次、輕擊兩次就觸發
      this.cuts = heavy ? 9 : this.cutT > 0 ? this.cuts + 1 : 1; this.cutT = 2.5;
      if (this.cuts >= PLAYER.lightCuts) { this.steady = heavy ? PLAYER.poiseHeavy : PLAYER.poiseLight; this.cuts = 0; }
      // 被重攻擊打中會踉蹌更久，而且不會一回神就馬上出手
      this.staggerTime = heavy ? 0.95 : 0.55; this.wait = Math.max(this.wait, heavy ? 1.2 : 0.5);
      if (heavy && cut) { g.audio.play('break', 0.6); g.fx.burst(this.center(new THREE.Vector3(), 0.7), 30, 0xffe0a0, 6, 0.09, 0.4); g.stop(0.1); }
    }
    if (this.isBoss && this.phase === 1 && this.hp < this.def.hp * g.diff.phase2) {
      this.phase = 2; this.rig.aura = 0.35; this.posture = 0; this.set('roar'); this.chained = false;
      g.audio.play('roar'); g.cam.shake(0.5); g.ui.subtitle(this.def.boss!.phase2, 4); g.fx.burst(this.center(new THREE.Vector3()), 90, this.def.look.eye ?? 0xffa060, 7, 0.14, 1);
    }
    return 'hit';
  }
  die() {
    this.hp = 0; this.set('dead'); this.rig.aura = 0; this.links.forEach((l) => (l.visible = false));
    if (this.def.special === 'split') for (const s of [-1, 1]) this.g.addEnemy({ type: 'slaglet', x: this.pos.x + s * 0.7, z: this.pos.z + s * 0.4, yaw: this.yaw });
    this.g.onEnemyDeath(this);
  }
  dispose() { this.clearTells(); this.links.forEach((l) => { l.removeFromParent(); l.geometry.dispose(); }); this.links = []; this.rig.dispose(); }
}
