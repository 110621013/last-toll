import * as THREE from 'three';
import { PLAYER } from '../config';
import { angDiff, clamp, damp, rand, turn } from '../core/math';
import type { Game } from '../game';
import type { Spawn } from '../levels/builder';
import { CELL } from '../world/grid';
import { ENEMIES, type EnemyAttack, type EnemyDef } from './defs';
import { GUARD, POSES } from './poses';
import { Rig } from './rig';

export type EnemyState = 'idle' | 'chase' | 'strafe' | 'attack' | 'stagger' | 'broken' | 'dead' | 'return' | 'roar' | 'dormant';

export class Enemy {
  def: EnemyDef; rig: Rig;
  pos = new THREE.Vector3(); yaw: number;
  hp: number; posture = 0;
  state: EnemyState = 'idle';
  t = 0; phase = 1;
  radius: number;
  atk?: EnemyAttack; atkName = '';
  showBar = 0; guarding = false;
  dropped = false;
  private home: THREE.Vector3; private homeYaw: number;
  private hitDone = false; private fired = false; private waves = 0;
  private strafeDir = 1; private wait = 0; private postureDelay = 0;
  private knock = new THREE.Vector3(); private leapFrom = new THREE.Vector3(); private leapTo = new THREE.Vector3();
  private stepT = 0; private moveSpeed = 0; private fwd = 1; private side = 0; private spin = 0; private lost = 0;

  constructor(private g: Game, readonly spawn: Spawn) {
    this.def = ENEMIES[spawn.type]; this.rig = new Rig(this.def.look);
    this.pos.set(spawn.x, g.world.grid.heightAt(spawn.x, spawn.z), spawn.z);
    this.home = this.pos.clone(); this.yaw = this.homeYaw = spawn.yaw;
    this.hp = this.def.hp; this.radius = 0.4 * this.def.look.scale * Math.max(1, this.def.look.bulk);
    if (this.def.boss) this.state = 'dormant';
    g.scene.add(this.rig.root); this.sync(0);
  }
  get alive() { return this.state !== 'dead'; }
  get isBoss() { return !!this.def.boss; }
  get awake() { return !['idle', 'return', 'dead', 'dormant'].includes(this.state); }
  /** 鎖定點與血條位置 */
  center(out: THREE.Vector3, k = 0.62) { return out.set(this.pos.x, this.pos.y + this.rig.height * k, this.pos.z); }

  private set(s: EnemyState) { this.state = s; this.t = 0; this.guarding = false; }
  private distP() { return Math.hypot(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }
  private angP() { return Math.atan2(this.g.player.pos.x - this.pos.x, this.g.player.pos.z - this.pos.z); }

  wake() { if (['idle', 'return', 'dormant'].includes(this.state)) this.set(this.isBoss ? 'roar' : 'chase'); }

  update(dt: number) {
    const g = this.g, p = g.player;
    this.t += dt; this.showBar -= dt;
    this.moveSpeed = 0; this.fwd = 1; this.side = 0; this.spin = 0;
    if (this.posture > 0 && this.state !== 'broken' && (this.postureDelay -= dt) <= 0) this.posture = Math.max(0, this.posture - dt * this.def.posture * 0.085);
    if (this.knock.lengthSq() > 0.01) { g.world.grid.move(this.pos, this.knock.x * dt, this.knock.z * dt, this.radius, true); this.knock.multiplyScalar(1 - damp(9, dt)); }
    const d = this.distP(), dy = Math.abs(p.pos.y - this.pos.y);

    switch (this.state) {
      case 'dormant': this.rig.pose(this.g.save.level === 0 ? POSES.rest : {}, dt, 5); break;
      case 'idle': {
        this.rig.pose({ spine: [0.3, 0, 0], head: [0.25, Math.sin(this.t * 0.6) * 0.4, 0], shR: [0, 0, -0.12], elR: [-0.2, 0, 0], ...(this.def.look.shield ? {} : { shL: [0, 0, 0.12], elL: [-0.2, 0, 0] }) }, dt, 4);
        const seen = Math.abs(angDiff(this.yaw, this.angP())) < 1.25 || d < 3.4 || (p.sprinting && d < 7);
        if (!p.dead && d < this.def.aggro && dy < 5 && seen && g.world.grid.sight(this.pos.x, this.pos.y + 1.6, this.pos.z, p.pos.x, p.pos.y + 1.4, p.pos.z)) {
          this.wake();
          for (const e of g.enemies) if (e !== this && e.state === 'idle' && e.pos.distanceTo(this.pos) < 5) e.wake();
        }
        break;
      }
      case 'roar':
        this.rig.pose(POSES.roar, dt, 7); this.yaw = turn(this.yaw, this.angP(), dt * 4);
        if (this.t > 1.5) this.set('chase');
        break;
      case 'chase': case 'strafe': this.think(dt, d); break;
      case 'attack': this.attack(dt); break;
      case 'stagger': this.rig.pose(POSES.stagger, dt, 18); if (this.t > (this.isBoss ? 0.7 : 0.55)) this.set('chase'); break;
      case 'broken':
        this.rig.pose(POSES.broken, dt, 10);
        if (Math.random() < dt * 9) g.fx.burst(this.center(new THREE.Vector3(), 0.95), 1, 0xffd070, 0.6, 0.09, 0.7);
        if (this.t > (this.isBoss ? 4.2 : 3.2)) { this.posture = 0; this.set('chase'); }
        break;
      case 'return': {
        const h = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
        this.hp = Math.min(this.def.hp, this.hp + dt * this.def.hp * 0.2);
        // 回家的路不一定直線：太久走不到就直接重置（通常已在霧裡）
        if (h < 0.6 || this.t > 9) { this.pos.copy(this.home); this.yaw = this.homeYaw; this.hp = this.def.hp; this.posture = 0; this.set('idle'); }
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
    if (this.state !== 'attack' || !this.atk?.leap) this.pos.y += clamp(ground - this.pos.y, -14 * dt, 14 * dt);
    this.sync(dt);
  }

  private sync(_dt: number) { this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw + this.spin; }

  private walk(dir: number, speed: number, dt: number, face = dir) {
    const m = this.phase > 1 ? 1.15 : 1;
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
      this.lost = d > D.aggro * 1.7 || far > 26 ? this.lost + dt : 0;
      if (this.lost > 1.5) { this.lost = 0; this.set('return'); return; }
    }
    const see = g.world.grid.sight(this.pos.x, this.pos.y + 1.5, this.pos.z, p.pos.x, p.pos.y + 1.3, p.pos.z);
    const level = Math.abs(p.pos.y - this.pos.y) < 1.3 || !p.grounded;
    this.wait -= dt;
    if (this.wait <= 0 && see && (this.isBoss || g.attackers() < 2)) {
      const pick = this.choose(d, level);
      if (pick) { this.begin(pick); return; }
    }
    const nav = this.navDir();
    if (this.state === 'chase') {
      const want = D.ranged ? D.keep : D.keep;
      if (nav === null || (D.ranged && see && d < D.keep)) { this.strafeStart(); }
      else if (d > want || !see) this.walk(nav, D.speed * (d > 7 ? 1.55 : 1), dt);
      else this.strafeStart();
      this.rig.pose({}, dt, 10, this.moveSpeed, this.fwd, this.side);
      return;
    }
    // strafe：保持距離繞圈，有盾的會舉盾
    this.guarding = !!D.guard && this.posture < D.posture * 0.85 && this.wantGuard;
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
    this.hitDone = this.fired = false; this.waves = 0;
    this.leapFrom.copy(this.pos);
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

  private attack(dt: number) {
    const g = this.g, a = this.atk!, p = g.player, sp = this.phase > 1 ? 0.9 : 1;
    const w = a.wind * sp, ac = a.active, r = a.recover * sp, t = this.t;
    this.spin = this.rig.swing(a.swing, t, w, ac, r, dt);
    if (t < w) {
      // 前 75% 會追著玩家轉向，最後鎖定方向——這就是該翻滾的時機
      if (t < w * 0.75) this.yaw = turn(this.yaw, this.angP(), dt * (this.isBoss ? 5 : 4));
      if (a.leap && t > w * 0.75) { this.leapFrom.copy(this.pos); const d = Math.max(0, this.distP() - 1.6), an = this.angP(); this.leapTo.set(this.pos.x + Math.sin(an) * d, 0, this.pos.z + Math.cos(an) * d); }
      if (t + dt >= w) {
        g.audio.play(a.dmg > 25 ? 'heavy' : a.shot ? 'shot' : 'swing', clamp(1.3 - this.distP() / 20, 0.1, 1));
      }
    } else if (t < w + ac) {
      const u = (t - w) / ac;
      if (a.leap) {
        const x = this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * u, z = this.leapFrom.z + (this.leapTo.z - this.leapFrom.z) * u;
        g.world.grid.move(this.pos, x - this.pos.x, z - this.pos.z, this.radius, true);
        this.pos.y = g.world.grid.heightAt(this.pos.x, this.pos.z) + Math.sin(u * Math.PI) * 3;
      } else if (a.lunge) {
        const room = a.swing === 'spin' ? 9 : this.distP() - this.radius - 0.8;
        if (room > 0) g.world.grid.move(this.pos, Math.sin(this.yaw) * a.lunge * dt / ac, Math.cos(this.yaw) * a.lunge * dt / ac, this.radius, true);
      }
      this.rig.root.updateMatrixWorld(true);
      if (a.range > 0) g.fx.trail(this, this.rig, this.phase > 1 ? 0xffa060 : 0xd8d0c0);
      if (!this.hitDone && a.range > 0 && a.dmg > 0 && (!a.leap || u > 0.85) && u > 0.25) {
        const d = this.distP(), dy = p.pos.y - this.pos.y;
        if (d < a.range + PLAYER.radius && Math.abs(angDiff(this.yaw, this.angP())) < a.arc / 2 && dy < this.rig.height && dy > -1.6 && !(a.low && dy > 0.35)) {
          const res = p.receive({ dmg: a.dmg, posture: a.posture, stamina: a.stamina, x: this.pos.x, z: this.pos.z, unblockable: a.unblockable, knock: 3 + a.dmg * 0.1 });
          if (res !== 'miss') this.hitDone = true;
          if (res === 'perfect') { this.deflected(); return; }
        }
      }
      if (!this.fired && (a.shot || a.zones)) { this.fired = true; this.release(a); }
    } else {
      if (a.leap) this.pos.y = g.world.grid.heightAt(this.pos.x, this.pos.z);
      if (a.wave && this.waves < (a.wave.count ?? 1) && t > w + ac + this.waves * 0.62) {
        this.waves++;
        const f = a.leap || a.arc > 6 ? 0 : 2.6 * this.def.look.scale * 0.6;
        g.hazards.wave(this.pos.x + Math.sin(this.yaw) * f, this.pos.y, this.pos.z + Math.cos(this.yaw) * f, a.wave.max, a.wave.speed, a.wave.dmg, this.def.look.weapon === 'bell' ? 0x9fc8ff : 0xd8b070);
        g.cam.shake(0.3); g.audio.play('slam'); if (this.def.look.weapon === 'bell') g.audio.play('bell');
      }
      const nx = a.next;
      if (nx && t > w + ac + r * 0.35 && !this.chained) { this.chained = true; if (Math.random() < nx[1] && this.distP() < 6.5 && !p.dead) { this.begin(nx[0]); this.chained = false; return; } }
      if (t > w + ac + r) { this.chained = false; this.wait = this.isBoss ? rand(0.15, this.phase > 1 ? 0.5 : 0.9) : rand(0.6, 1.8); this.strafeStart(); }
    }
  }
  private chained = false;

  private release(a: EnemyAttack) {
    const g = this.g, p = g.player;
    if (a.shot) {
      const o = this.center(new THREE.Vector3(), 0.72), n = a.shot.n ?? 1;
      const base = this.angP(), d = Math.max(1, this.distP()), vy = (p.pos.y + 1.1 - o.y) / d;
      for (let i = 0; i < n; i++) g.hazards.shoot(a.shot.kind, o, base + (i - (n - 1) / 2) * (a.shot.spread ?? 0), vy, a.shot.speed, a.shot.homing ?? 0, a.dmg, a.posture, a.stamina, this);
    }
    if (a.zones) {
      const z = a.zones;
      for (let i = 0; i < z.n; i++) {
        const an = rand(Math.PI * 2), r = i ? rand(1.5, 6) : 0;
        g.hazards.zone(p.pos.x + Math.sin(an) * r + (i ? 0 : p.vel.x * 0.25), p.pos.z + Math.cos(an) * r + (i ? 0 : p.vel.z * 0.25), z.r, z.delay + i * 0.14, z.dmg, this.def.look.eye ?? 0xffb060);
      }
    }
  }

  private deflected() {
    this.addPosture(PLAYER.perfectPosture);
    if (this.state !== 'broken' && !this.isBoss) this.set('stagger');
  }
  addPosture(v: number) {
    if (this.state === 'broken' || !this.alive) return;
    this.posture += v; this.postureDelay = 2.2; this.showBar = 5;
    if (this.posture >= this.def.posture) {
      this.posture = this.def.posture; this.set('broken'); this.chained = false;
      this.pos.y = this.g.world.grid.heightAt(this.pos.x, this.pos.z);
      this.g.audio.play('break'); this.g.fx.burst(this.center(new THREE.Vector3()), 40, 0xffd070, 5, 0.1, 0.6); this.g.cam.shake(0.25); this.g.slow(0.25, 0.25);
    }
  }

  receive(dmg: number, posture: number, x: number, z: number, knock: number, crit = false): 'hit' | 'guard' | 'none' {
    if (!this.alive || this.state === 'dormant' || (this.isBoss && this.state === 'roar')) return 'none';
    const g = this.g, front = Math.abs(angDiff(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z))) < 1.2;
    this.showBar = 5; this.lost = 0;
    if (!this.awake) { dmg *= 1.5; this.wake(); }
    if (this.guarding && front && !crit) {
      this.hp -= dmg * 0.12; this.addPosture(posture * 0.9);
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
    if (!this.def.hyper && this.state !== 'broken') this.set('stagger');
    if (this.isBoss && this.phase === 1 && this.hp < this.def.hp * 0.5) {
      this.phase = 2; this.rig.aura = 0.35; this.posture = 0; this.set('roar'); this.chained = false;
      g.audio.play('roar'); g.cam.shake(0.5); g.ui.subtitle(this.def.boss!.phase2, 4); g.fx.burst(this.center(new THREE.Vector3()), 90, this.def.look.eye ?? 0xffa060, 7, 0.14, 1);
    }
    return 'hit';
  }
  die() {
    this.hp = 0; this.set('dead'); this.rig.aura = 0;
    this.g.onEnemyDeath(this);
  }
  dispose() { this.rig.dispose(); }
}
