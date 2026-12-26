import * as THREE from 'three';
import { PLAYER as P, SLIDE, type PlayerAttack, type PlayerAttackName, statsOf } from '../config';
import { SPECIAL, WEAPONS, bonus, equipped, type WeaponDef, type WeaponId } from '../weapons';
import { angDiff, clamp, damp, turn } from '../core/math';
import { FPS } from '../core/save';
import type { Game } from '../game';
import { PIT_Y } from '../world/grid';
import { BASE, GUARD, GUARD2, HOLD2, HOLD_SHIELD, POSES } from './poses';
import { Rig, type Look } from './rig';
import type { Enemy } from './enemy';

export interface Hit { dmg: number; posture: number; stamina: number; x: number; z: number; knock: number; unblockable?: boolean }
type State = 'move' | 'attack' | 'roll' | 'stagger' | 'broken' | 'heal' | 'dead' | 'riposte' | 'rest';

const LOOK: Look = { scale: 1, bulk: 1, skin: 0xb59a80, cloth: 0x33404a, armor: 0x8b929a, trim: 0xb08d4c, helm: 'hood', weapon: 'sword', cape: 0x4f2623 };
const lookOf = (w: WeaponDef): Look => ({ ...LOOK, weapon: w.model, shield: w.shield ? 'kite' : undefined, leftHand: w.leftHand, eye: undefined });
const baseOf = (w: WeaponDef) => (w.shield ? HOLD_SHIELD : w.leftHand === undefined ? BASE : HOLD2);
/** 這些招式算重擊：能敲開盾與鐘殼、打斷出招 */
const HEAVY: PlayerAttackName[] = ['heavy', 'counter', 'jump'];

export class Player {
  weaponId: WeaponId = 'sword'; weapon: WeaponDef = WEAPONS.sword; bonus = bonus({ bosses: [], taken: [], level: 0 } as never);
  rig = new Rig(lookOf(WEAPONS.sword));
  /** 熔心鎚的熱度（0～100）、長劍完美格擋後的強化秒數、蓄力秒數 */
  heat = 0; edge = 0; private heatHold = 0; private chargeT = 0; private landed = false;
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = Math.PI;
  hp = P.hp; stamina = P.stamina; posture = 0; flasks = P.flasks;
  maxHp = P.hp; maxStamina = P.stamina; atkMul = 1; maxFlasks = P.flasks;
  state: State = 'move'; t = 0;
  grounded = true; guarding = false; sprinting = false;
  /** 濕重剩餘秒數：不能翻滾和衝刺，跑步變慢 */
  soaked = 0;
  /** 泡在毒水裡，給介面顯示用（剩餘秒數） */
  poison = 0;
  /** 衝到耐力見底後要放開按鍵再按一次才能再衝，按著不放只會走路並回復耐力 */
  private winded = false;
  private slideT = 0; private slideRest = 0; private slideDir = new THREE.Vector3();
  /** 射擊模式：人在空中、以及在空中按過滑鏟 */
  private aloft = false; private airSlide = false;
  get sliding() { return this.slideT > 0; }
  private guardT = 0; private guardFlash = 0; private counterT = 0;
  private stamDelay = 0; private postDelay = 0;
  private atk?: PlayerAttack; private atkName: PlayerAttackName = 'light1'; private combo = 0; private comboT = 0; private hits = new Set<Enemy>();
  private rollDir = new THREE.Vector3(); private rolled = false; private invuln = 0;
  private push = 0; private stepT = 0; private airT = 0; private healed = false; private target?: Enemy; private fallFrom = 0;
  private safe = new THREE.Vector3();

  constructor(private g: Game) { this.rig.base = baseOf(this.weapon); }
  get dead() { return this.state === 'dead'; }

  /** 依存檔換上武器，模型整個重建 */
  equip() {
    const id = equipped(this.g.save); this.heat = this.edge = this.chargeT = 0;
    if (id !== this.weaponId) {
      // 揮到一半換武器：這一擊取消
      if (this.state === 'attack' || this.state === 'riposte') this.set('move');
      this.weaponId = id; this.weapon = WEAPONS[id]; const old = this.rig; this.rig = new Rig(lookOf(this.weapon)); this.rig.base = baseOf(this.weapon);
      this.rig.root.position.copy(old.root.position); this.rig.root.rotation.copy(old.root.rotation); old.dispose(); this.g.scene.add(this.rig.root); this.rig.pose(this.state === 'rest' ? POSES.rest : {}, 1, 20);
    }
    this.applyStats();
  }
  applyStats() {
    const s = this.g.save, b = this.bonus = bonus(FPS ? { ...s, runes: {} } : s);
    const q = statsOf(s); this.maxHp = q.hp + b.hp; this.maxStamina = q.stamina + b.stamina;
    this.atkMul = q.atk * (1 + b.atk); this.maxFlasks = P.flasks + s.shards;
    this.hp = Math.min(this.hp, this.maxHp); this.stamina = Math.min(this.stamina, this.maxStamina);
  }
  spawnAt(x: number, z: number, yaw: number) {
    this.applyStats();
    this.pos.set(x, this.g.world.grid.heightAt(x, z), z); this.safe.copy(this.pos); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.hp = this.maxHp; this.stamina = this.maxStamina; this.posture = 0; this.flasks = this.maxFlasks;
    this.set('move'); this.grounded = true; this.invuln = 1; this.soaked = this.poison = 0; this.winded = false; this.heat = this.edge = 0;
  }
  /** 喝藥進度 0～1，沒在喝是 -1 */
  get sip() { return this.state === 'heal' ? Math.min(1, this.t / 1.05) : -1; }
  private set(s: State) { if (s !== 'heal') this.rig.sipping(-1); this.state = s; this.t = 0; this.chargeT = 0; this.rig.shiver = 0; if (s !== 'move') { this.guarding = false; this.sprinting = false; this.slideT = 0; } }
  private spend(v: number) { this.stamina = Math.max(-15, this.stamina - v); this.stamDelay = P.staminaDelay; }

  private wish() {
    const i = this.g.input, y = this.g.cam.yaw;
    const f = +i.held('forward') - +i.held('back') + i.stick.y, r = +i.held('right') - +i.held('left') + i.stick.x;
    const v = new THREE.Vector3(Math.sin(y) * f - Math.cos(y) * r, 0, Math.cos(y) * f + Math.sin(y) * r);
    // 搖桿推一半就慢走；鍵盤斜走不會比較快
    this.push = Math.min(1, v.length());
    return v.lengthSq() > 0 ? v.normalize() : v;
  }

  update(dt: number) {
    const g = this.g, i = g.input;
    if (!i.held('roll')) this.winded = false; else if (this.stamina <= 0) this.winded = true;
    this.poison -= dt; this.slideRest -= dt;
    this.t += dt; this.invuln -= dt; if (this.soaked > 0) { this.soaked -= dt; if (Math.random() < dt * 14) g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 1, 0x9fe0e8, 0.5, 0.1, 0.5); } this.guardFlash -= dt; this.counterT -= dt; this.comboT -= dt;
    if ((this.stamDelay -= dt) <= 0 && !this.sprinting) this.stamina = Math.min(this.maxStamina, this.stamina + P.staminaRegen * (1 + this.bonus.regen) * dt * (this.guarding ? P.guardRegenMul : 1));
    if (this.state !== 'broken' && (this.postDelay -= dt) <= 0) this.posture = Math.max(0, this.posture - P.postureRegen * dt * (this.guarding ? 0.6 : 1));
    if (this.edge > 0) this.edge -= dt;
    if (this.heat > 0 && (this.heatHold -= dt) <= 0) this.heat = Math.max(0, this.heat - SPECIAL.heat.cool * dt);
    // 武器發光代表狀態：強化中、發燙、蓄力
    const hot = this.heat / 100, ch = this.weapon.charge ? this.chargeT / this.weapon.charge.time : 0;
    this.rig.tell = this.edge > 0 ? 0.7 : hot > 0.05 ? hot * (hot > 0.8 ? 0.85 + Math.sin(this.g.time * 22) * 0.25 : 0.8) : ch * 0.9; this.rig.tellColor.set(hot > 0.05 ? 0xff5a1c : 0xffe2a0);
    const w = this.wish(), lock = g.lock;
    let speed = 0, fwd = 1, side = 0, tumble = 0;
    const face = (rate: number) => { if (lock) this.yaw = turn(this.yaw, Math.atan2(lock.pos.x - this.pos.x, lock.pos.z - this.pos.z), rate * dt); else if (w.lengthSq()) this.yaw = turn(this.yaw, Math.atan2(w.x, w.z), rate * dt); };
    const slide = (x: number, z: number) => { this.vel.x = x; this.vel.z = z; };

    switch (this.state) {
      case 'move': {
        if (this.tryActions(w)) break;
        const was = this.guarding;
        this.guarding = !g.fps && i.held('guard') && this.grounded && this.stamina > -10;
        this.guardT = this.guarding ? (was ? this.guardT + dt : 0) : 99;
        // 衝刺中按下，或在空中按過（或按著）落地，都會滑鏟
        let land = false; if (!this.grounded) { this.aloft = true; if (i.take('slide')) this.airSlide = true; } else if (this.aloft) { land = (this.airSlide || i.held('slide')) && Math.hypot(this.vel.x, this.vel.z) > 1.5 && this.stamina > 0 && this.soaked <= 0; this.aloft = this.airSlide = false; }
        // 手機的衝刺和滑鏟都在右手拇指，沒辦法同時按，所以移動中就能滑
        const dash = g.touch.on && this.grounded && this.slideT <= 0 && this.stamina > 0 && this.soaked <= 0 && Math.hypot(this.vel.x, this.vel.z) > 1.5;
        if (g.fps && (land || ((this.sprinting || dash) && this.slideRest <= 0 && i.take('slide')))) { this.slideT = SLIDE.time; if (w.lengthSq()) this.slideDir.copy(w); else this.slideDir.set(this.vel.x, 0, this.vel.z).normalize(); this.spend(SLIDE.cost); g.audio.play('roll'); g.fx.burst(this.pos, 16, 0x9a8c70, 2.4, 0.14, 0.6); }
        if (this.slideT > 0 && !this.grounded) this.slideT = 0;
        this.sprinting = !this.winded && this.slideT <= 0 && i.held('roll') && (g.fps ? this.soaked <= 0 && !g.fps.shooting : this.rolled) && w.lengthSq() > 0 && !this.guarding && this.stamina > 0 && this.grounded;
        if (!i.held('roll')) this.rolled = false;
        if (this.sprinting) { this.stamina -= P.sprintCost * dt; this.stamDelay = 0.3; }
        const max = this.guarding ? P.guardWalk : this.sprinting ? P.sprint : P.run * Math.max(0.4, this.push) * (this.soaked > 0 ? 0.62 : 1) * (g.fps && !this.sprinting ? g.fps.pace : 1), k = damp(this.grounded ? 14 : 2.5, dt);
        slide(this.vel.x + (w.x * max - this.vel.x) * k, this.vel.z + (w.z * max - this.vel.z) * k);
        if (this.slideT > 0) {
          // 滑鏟：方向可以稍微修正，速度一路遞減
          if (w.lengthSq()) this.slideDir.lerp(w, damp(1.6, dt)).normalize();
          const k = this.slideT / SLIDE.time, v = SLIDE.to + (SLIDE.from - SLIDE.to) * k; slide(this.slideDir.x * v, this.slideDir.z * v); if (Math.random() < dt * 40) g.fx.burst(this.pos, 1, 0x9a8c70, 1.2, 0.12, 0.45);
          if ((this.slideT -= dt) <= 0) this.slideRest = SLIDE.rest;
        }
        speed = Math.hypot(this.vel.x, this.vel.z);
        if (lock && !this.sprinting) {
          face(12);
          if (speed > 0.2) { const a = angDiff(this.yaw, Math.atan2(this.vel.x, this.vel.z)); fwd = Math.cos(a); side = Math.sin(a); }
        } else if (w.lengthSq()) this.yaw = turn(this.yaw, Math.atan2(w.x, w.z), dt * 13);
        const pose = !this.grounded ? POSES.jump : this.guardFlash > 0 && this.weapon.shield ? POSES.guardHit : this.guarding ? (this.weapon.shield ? GUARD : GUARD2) : {};
        this.rig.pose(pose, dt, this.guarding ? 22 : 13, this.grounded ? speed : 0, fwd, side);
        if (this.grounded && this.slideT <= 0 && speed > 0.5 && (this.stepT += speed * dt) > (this.sprinting ? 2.3 : 1.75)) { this.stepT = 0; g.audio.play('step', this.sprinting ? 1.6 : 1); }
        break;
      }
      case 'roll': {
        const u = this.t / P.rollTime, s = P.rollSpeed * (1 - u * u * 0.72);
        slide(this.rollDir.x * s, this.rollDir.z * s);
        this.yaw = turn(this.yaw, Math.atan2(this.rollDir.x, this.rollDir.z), dt * 25);
        tumble = Math.min(1, u * 1.18) * Math.PI * 2;
        this.rig.pose(u < 0.75 ? POSES.roll : {}, dt, 26, 0, 1, 0, tumble);
        if (u >= 1) this.set('move');
        else if (u > 0.78 && (i.peek('light') || i.peek('heavy'))) { this.set('move'); this.tryActions(w); }
        break;
      }
      case 'attack': this.attack(dt, w, face, slide); break;
      case 'riposte': {
        const e = this.target!;
        slide(0, 0); this.yaw = turn(this.yaw, Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z), dt * 18);
        this.rig.swing('thrust', this.t, 0.4, 0.12, 0.6, dt);
        if (this.t > 0.42 && !this.hits.has(e)) {
          this.hits.add(e);
          const c = e.center(new THREE.Vector3(), 0.5);
          e.receive(115 * this.atkMul * (1 + this.bonus.crit), 0, this.pos.x, this.pos.z, 4, true);
          g.audio.play('crit'); g.cam.shake(0.45); g.stop(0.13); g.fx.burst(c, 60, 0xff5a30, 6, 0.1, 0.7); g.fx.burst(c, 30, 0xffe0a0, 8, 0.07, 0.4);
        }
        if (this.t > 1.1) this.set('move');
        break;
      }
      case 'heal':
        for (const [at, n] of [[0.12, 'cork'], [0.36, 'gulp'], [0.55, 'gulp'], [0.73, 'gulp']] as const) if (this.t >= at && this.t - dt < at) g.audio.play(n);
        slide(w.x * 1.2, w.z * 1.2); face(6); this.rig.sipping(this.sip); this.rig.pose(POSES.heal, dt, 10, w.lengthSq() ? 1.2 : 0);
        if (this.t > 0.55 && !this.healed) { this.healed = true; this.flasks--; this.hp = Math.min(this.maxHp, this.hp + statsOf(g.save).heal * (1 + this.bonus.heal)); g.audio.play('heal'); g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 36, 0xffc860, 1.8, 0.09, 1.1, 1.6); }
        if (this.t > 1.05) this.set('move');
        break;
      case 'stagger': slide(this.vel.x * (1 - damp(6, dt)), this.vel.z * (1 - damp(6, dt))); this.rig.pose(POSES.stagger, dt, 20); if (this.t > 0.42) this.set('move'); break;
      case 'broken': slide(this.vel.x * (1 - damp(6, dt)), this.vel.z * (1 - damp(6, dt))); this.rig.pose(POSES.broken, dt, 11); if (this.t > 1.55) { this.posture = 0; this.set('move'); this.invuln = 0.35; } break;
      case 'rest': slide(0, 0); this.rig.pose(POSES.rest, dt, 6); break;
      case 'dead': slide(this.vel.x * (1 - damp(5, dt)), this.vel.z * (1 - damp(5, dt))); this.rig.pose(POSES.dead, dt, 7); break;
    }
    this.physics(dt); if (g.fps && !this.dead) this.yaw = g.cam.yaw;
    this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw;
  }

  private tryActions(w: THREE.Vector3): boolean {
    const g = this.g, i = g.input;
    if (g.fps) { i.take('roll'); if (this.soaked > 0 && i.held('roll')) g.ui.hint('衣服浸濕了，暫時跑不快'); }
    else if (this.soaked > 0 && i.peek('roll')) { i.take('roll'); g.ui.hint('衣服浸濕了，暫時無法翻滾'); }
    if (this.stamina > 0 && this.grounded && i.take('roll')) {
      g.observe('roll');
      this.spend(P.rollCost * (1 - this.bonus.roll)); this.set('roll'); this.rolled = true;
      if (w.lengthSq()) this.rollDir.copy(w); else this.rollDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).negate();
      g.audio.play('roll'); g.fx.burst(this.pos, 8, 0x9a8c70, 1.5, 0.12, 0.5); return true;
    }
    if (this.stamina > 0 && this.grounded && i.take('jump')) {
      g.observe('jump'); this.spend(P.jumpCost); this.vel.y = P.jumpSpeed; this.grounded = false; this.airT = 0; this.fallFrom = this.pos.y; this.guarding = false;
      if (this.state !== 'move') this.set('move');
      g.audio.play('jump'); return true;
    }
    if (!g.fps && this.stamina > 0 && (i.peek('light') || i.peek('heavy'))) {
      const heavy = i.peek('heavy'); i.take('light'); i.take('heavy');
      const e = g.nearestBroken(this.pos, 3.2);
      if (e && this.grounded) { this.target = e; this.hits.clear(); this.set('riposte'); this.invuln = 1.2; return true; }
      if (!this.grounded) this.begin('jump');
      else if (heavy) this.begin(this.counterT > 0 ? 'counter' : 'heavy');
      else if (this.sprinting) this.begin('dash');
      else { const n = (['light1', 'light2', 'light3'] as const)[this.comboT > 0 ? this.combo % 3 : 0]; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.begin(n); }
      return true;
    }
    if (this.grounded && i.take('heal') && this.flasks > 0 && this.hp < this.maxHp) { this.healed = false; this.set('heal'); return true; }
    return false;
  }
  private begin(n: PlayerAttackName) { this.atkName = n; this.atk = this.weapon.attacks[n]; this.landed = this.warmed = false; this.swingId++; this.g.observe(HEAVY.includes(n) ? 'heavy' : 'light'); this.set('attack'); this.hits.clear(); this.spend(this.atk.cost); this.counterT = 0; }

  private attack(dt: number, w: THREE.Vector3, face: (r: number) => void, slide: (x: number, z: number) => void) {
    const g = this.g, a = this.atk!, W = this.weapon, heavy = HEAVY.includes(this.atkName), was = this.t - dt;
    // 蓄力：按住重擊就停在舉起的那一刻
    if (W.charge && this.atkName === 'heavy' && was < a.wind && this.t >= a.wind && this.chargeT < W.charge.time && g.input.held('heavy')) {
      this.t = was; this.chargeT += dt; this.rig.shiver = this.chargeT / W.charge.time * 0.6;
      if (this.chargeT >= W.charge.time) { g.audio.play('tellGuard', 0.7); g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 2, 0)), 24, 0xffe2a0, 3, 0.09, 0.4); }
      this.rig.swing(a.swing, a.wind - 0.001, a.wind, a.active, a.recover, dt); face(5); slide(0, 0); return;
    }
    const t = this.t;
    this.rig.swing(a.swing, t, a.wind, a.active, a.recover, dt);
    if (t < a.wind) { face(12); if (this.grounded) slide(this.vel.x * (1 - damp(12, dt)), this.vel.z * (1 - damp(12, dt))); if (t + dt >= a.wind) g.audio.play(a.dmg > 28 ? 'heavy' : 'swing'); }
    else if (t < a.wind + a.active) {
      // 鎖定太近時少衝一點，避免穿過敵人
      const near = g.lock ? clamp(Math.hypot(g.lock.pos.x - this.pos.x, g.lock.pos.z - this.pos.z) - g.lock.radius - W.standoff, 0, a.lunge) : a.lunge;
      if (this.grounded) slide(Math.sin(this.yaw) * near / a.active, Math.cos(this.yaw) * near / a.active);
      this.rig.root.updateMatrixWorld(true); g.fx.trail(this, this.rig, this.atkName === 'counter' ? 0xffc060 : 0xe8eef5);
      if (was < a.wind) this.release(a);
      for (const e of g.enemies) {
        if (this.hits.has(e) || !e.alive) continue;
        const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz), dy = e.pos.y - this.pos.y;
        if (d > a.range + e.radius || dy > 1.5 || dy < -2.6 - (this.grounded ? 0 : 1) || (d > e.radius + 0.7 && Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) > a.arc / 2)) continue;
        this.hits.add(e);
        const c = e.center(new THREE.Vector3(), 0.58); c.x -= (dx / (d || 1)) * e.radius; c.z -= (dz / (d || 1)) * e.radius;
        const near = W.close && d - e.radius < W.close.d ? W.close.mul : 1, k = this.power(), bell = W.special === 'mark' && !heavy;
        if (near < 1) g.ui.hint('太近了，槳揮不開。拉開距離再打');
        const res = this.deal(e, a.dmg * k.dmg * near, a.posture * k.posture, a.knock, heavy);
        if (res !== 'none') this.warm();
        if (bell && res === 'hit') this.mark(e);
        if (res === 'hit') { g.audio.play('hit'); g.fx.burst(c, 16, 0xd8502c, 4, 0.08, 0.45); g.fx.burst(c, 8, 0xffe8c0, 6, 0.05, 0.25); g.stop(a.dmg > 28 ? 0.075 : 0.045); g.cam.shake(a.dmg > 28 ? 0.2 : 0.1); }
        else if (res === 'guard') { g.stop(0.05); g.cam.shake(0.12); }
      }
    } else {
      if (!this.landed && (this.atkName !== 'jump' || this.grounded)) { this.landed = true; this.impact(a); if (this.hits.size) this.edge = 0; }
      const u = (t - a.wind - a.active) / a.recover;
      if (this.grounded) slide(this.vel.x * (1 - damp(14, dt)), this.vel.z * (1 - damp(14, dt)));
      this.comboT = 0.5;
      if (u > 0.38 && this.grounded && this.tryActions(w)) return;
      if (u >= 1 || (u > 0.55 && (w.lengthSq() > 0 || g.input.held('guard')))) { this.set('move'); this.comboT = 0.5; }
    }
  }

  /** 這一擊的倍率：能力、銘刻、蓄力、長劍強化、鎚子熱度 */
  private power() {
    const b = this.bonus, W = this.weapon, n = this.atkName, c = W.charge ? 1 + (W.charge.mul - 1) * (this.chargeT / W.charge.time) : 1, E = this.edge > 0 ? SPECIAL.riposte : null;
    return { dmg: this.atkMul * (n === 'heavy' || n === 'counter' ? 1 + b.heavy : n === 'jump' ? 1 + b.jump : 1) * c * (E?.dmg ?? 1) * (1 + this.heat / 100 * SPECIAL.heat.dmg), posture: (1 + b.posture) * c * (E?.posture ?? 1) };
  }
  private deal(e: Enemy, dmg: number, posture: number, knock: number, heavy: boolean) { return e.receive(dmg, posture, this.pos.x, this.pos.z, knock, false, heavy); }
  private mark(e: Enemy) { const M = SPECIAL.mark; if (!e.alive) return; e.marks = Math.min(M.max, e.marks + 1); e.markT = M.time; this.g.audio.play('tellGuard', 0.18 + e.marks * 0.05); }
  private warmed = false; private swingId = 0;
  /** 同一次揮擊打到多個敵人時，熱度只加一次 */
  private warm() {
    if (this.weapon.special !== 'heat' || this.warmed) return;
    this.warmed = true; this.heatHold = SPECIAL.heat.hold; this.heat += SPECIAL.heat.perHit;
  }
  /** 出手瞬間：手鐘的鐘波與引爆 */
  private release(a: PlayerAttack) {
    const g = this.g, M = SPECIAL.mark; if (this.weapon.special !== 'mark') return;
    if (['light1', 'light2', 'light3'].includes(this.atkName)) {
      const o = this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.6, 1.15, Math.cos(this.yaw) * 0.6)), d = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      if (g.lock && Math.abs(angDiff(this.yaw, Math.atan2(g.lock.pos.x - this.pos.x, g.lock.pos.z - this.pos.z))) < 0.5) d.copy(g.lock.center(new THREE.Vector3(), 0.55)).sub(o).normalize();
      const k = this.power(), id = this.swingId;
      g.hazards.chime(o, d, M.speed, M.life, (e) => { if (id === this.swingId) { if (this.hits.has(e)) return false; this.hits.add(e); } const r = this.deal(e, a.dmg * k.dmg, a.posture * k.posture, a.knock, false); if (r === 'none') return false; if (r === 'hit') { this.mark(e); g.audio.play('hit', 0.6); } return true; });
    } else if (this.atkName === 'heavy' || this.atkName === 'counter') {
      g.audio.play('bell', 0.6); g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 4, 0xffd890, 0.45); const k = this.power();
      for (const e of g.enemies) if (e.alive && e.marks && e.pos.distanceTo(this.pos) < M.reach) {
        const n = e.marks, c = e.center(new THREE.Vector3(), 0.6); e.marks = 0; this.hits.add(e);
        this.deal(e, (a.dmg * 0.5 + M.dmg * n) * k.dmg, (a.posture * 0.5 + M.posture * n) * k.posture, 1 + n, n >= 3);
        g.fx.burst(c, 14 + n * 9, 0xffd070, 3 + n, 0.11, 0.55); g.fx.ring(e.pos.x, e.pos.y, e.pos.z, 1 + n * 0.35, 0xffd070); g.stop(0.03 + n * 0.012); g.cam.shake(0.06 * n);
      }
    }
  }
  /** 重擊落地：震波、放熱、過熱 */
  private impact(a: PlayerAttack) {
    const g = this.g, W = this.weapon, H = SPECIAL.heat, heavy = this.atkName === 'heavy' || this.atkName === 'jump', x = this.pos.x + Math.sin(this.yaw) * 1.6, z = this.pos.z + Math.cos(this.yaw) * 1.6, k = this.power();
    const area = (cx: number, cz: number, r: number, dmg: number, posture: number, all: boolean) => { for (const e of [...g.enemies]) if (e.alive && (all || !this.hits.has(e)) && Math.hypot(e.pos.x - cx, e.pos.z - cz) < r + e.radius && Math.abs(e.pos.y - this.pos.y) < 1.6) { this.hits.add(e); this.deal(e, dmg, posture, 4, true); } };
    const q = W.quake ?? (this.weaponId === 'oar' && this.atkName === 'jump' ? { r: 3, k: 0.4 } : null);
    if (q && heavy) { const r = q.r * (0.8 + 0.4 * (W.charge ? this.chargeT / W.charge.time : 0.5)); area(x, z, r, a.dmg * q.k * k.dmg, a.posture * q.k * k.posture, false); g.fx.ring(x, this.pos.y, z, r, this.weaponId === 'oar' ? 0x7fd8e8 : 0xe0c890); g.fx.burst(new THREE.Vector3(x, this.pos.y + 0.1, z), 34, this.weaponId === 'oar' ? 0xa8e8f0 : 0x9a8c70, 4, 0.16, 0.6); g.audio.play('slam', 0.7); g.cam.shake(0.22); }
    if (W.special === 'heat') {
      const boom = (c: number) => { g.fx.ring(this.pos.x, this.pos.y, this.pos.z, H.r, 0xff6a20); g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 70, c, 7, 0.18, 0.7); g.audio.play('slam'); g.cam.shake(0.35); };
      if (this.atkName === 'heavy' && this.heat >= H.vent) { const p = this.heat / 100; this.heat = 0; boom(0xffa040); area(this.pos.x, this.pos.z, H.r, H.burst * p * this.atkMul * (1 + this.bonus.heavy), 34 * p * (1 + this.bonus.posture), true); }
      else if (this.heat >= 100) { this.heat = 0; boom(0xff4020); g.ui.hint('過熱了。熱度過六成時用重擊放掉'); this.rig.flash(0xff4030, 0.2); this.hurt(this.maxHp * H.self); g.audio.play('hurt'); if (!this.dead) this.set('stagger'); }
    }
  }

  private physics(dt: number) {
    const g = this.g, grid = g.world.grid;
    grid.move(this.pos, this.vel.x * dt, this.vel.z * dt, P.radius, false);
    if (!this.dead) for (const e of g.enemies) {
      if (!e.alive || e.state === 'dormant' || e.hidden || Math.abs(e.pos.y - this.pos.y) > 1.6) continue;
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = Math.hypot(dx, dz), m = e.radius + P.radius;
      if (d < m && d > 1e-3 && !(this.state === 'roll' && !e.isBoss)) grid.move(this.pos, (dx / d) * (m - d), (dz / d) * (m - d), P.radius, false);
    }
    const ground = grid.heightAt(this.pos.x, this.pos.z);
    if (this.grounded) {
      if (this.pos.y - ground > 0.5) { this.grounded = false; this.vel.y = 0; this.airT = 0; this.fallFrom = this.pos.y; }
      else { this.pos.y = ground > this.pos.y ? Math.min(ground, this.pos.y + 9 * dt) : ground; }
    }
    if (!this.grounded) {
      this.airT += dt; this.vel.y -= P.gravity * dt; this.pos.y += this.vel.y * dt; this.fallFrom = Math.max(this.fallFrom, this.pos.y);
      if (this.pos.y <= ground && this.vel.y <= 0) {
        this.pos.y = ground; this.grounded = true; this.vel.y = 0;
        const h = this.fallFrom - ground;
        g.audio.play('land', h > 2.5 ? 1.6 : 0.8); if (h > 1.4) g.cam.shake(0.12);
        if (h > 4.5 && !this.dead) this.hurt((h - 4.5) * 22);
      }
      if (this.pos.y < Math.max(PIT_Y + 1, this.safe.y - 14, g.world.def.liquid?.y ?? -99) && !this.dead) { this.hp = 0; this.die(true); }
    } else if (ground > PIT_Y) this.safe.copy(this.pos);
  }

  receive(q: Hit): 'miss' | 'hit' | 'blocked' | 'perfect' {
    const g = this.g, D = g.diff, h = { ...q, dmg: q.dmg * D.dmg * g.foe.dmg, posture: q.posture * D.drain, stamina: q.stamina * D.drain };
    if (this.dead || this.invuln > 0 || this.state === 'riposte' || this.state === 'rest') return 'miss';
    if (this.state === 'roll' && this.t > P.rollIFrame[0] && this.t < P.rollIFrame[1]) return 'miss';
    const a = Math.atan2(h.x - this.pos.x, h.z - this.pos.z), front = Math.abs(angDiff(this.yaw, a)) < P.guardArc;
    const sp = this.pos.clone().add(new THREE.Vector3(Math.sin(a) * 0.55, 1.2, Math.cos(a) * 0.55));
    if (this.guarding && front && !h.unblockable) {
      this.guardFlash = 0.16; this.counterT = P.counterWindow;
      if (this.guardT < this.weapon.guard.perfect + D.perfect) {
        if (this.weapon.special === 'riposte') this.edge = SPECIAL.riposte.time;
        g.audio.play('perfect'); g.fx.burst(sp, 40, 0xffd890, 7, 0.07, 0.45); g.stop(0.09); g.slow(0.35, 0.22); g.cam.shake(0.15); this.stamina = Math.min(this.maxStamina, this.stamina + 12);
        this.posture = Math.max(0, this.posture - 15); return 'perfect';
      }
      this.spend(h.stamina * this.weapon.guard.stamina * (1 - this.bonus.guard)); if (this.weapon.guard.chip) { this.hurt(h.dmg * this.weapon.guard.chip); if (this.dead) return 'hit'; } this.addPosture(h.posture * 0.55);
      this.vel.set(-Math.sin(a) * h.knock * 0.8, this.vel.y, -Math.cos(a) * h.knock * 0.8);
      g.audio.play('block'); g.fx.burst(sp, 16, 0xffe0b0, 5, 0.05, 0.3); g.cam.shake(0.14); g.stop(0.03);
      if (this.stamina <= -10) this.breakGuard();
      return 'blocked';
    }
    this.hurt(h.dmg); g.audio.play('hurt'); g.cam.shake(0.32); g.stop(0.06); g.fx.burst(sp, 22, 0xc03020, 4, 0.09, 0.5); this.rig.flash(0xff4030, 0.15);
    this.vel.set(-Math.sin(a) * h.knock, this.vel.y, -Math.cos(a) * h.knock);
    // 重攻擊的霸體：扛住小怪的攻擊把劍揮完
    const armor = this.state === 'attack' && ['heavy', 'counter'].includes(this.atkName) && this.t > P.armorFrom && this.t < this.atk!.wind + this.atk!.active && q.posture < (this.weapon.armor ?? P.armorMax) && !h.unblockable;
    if (armor && !this.dead) { this.vel.set(0, this.vel.y, 0); this.addPosture(h.posture); this.invuln = Math.max(this.invuln, 0.2); }
    else if (!this.dead) { if (this.state !== 'broken') { this.set('stagger'); this.addPosture(h.posture); } this.invuln = Math.max(this.invuln, 0.3); }
    return 'hit';
  }
  private addPosture(v: number) { this.posture += v; this.postDelay = P.postureDelay; if (this.posture >= P.posture) this.breakGuard(); }
  private breakGuard() { if (this.state === 'broken') return; this.posture = P.posture; this.set('broken'); this.g.audio.play('break'); this.g.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 34, 0xffc060, 5, 0.09, 0.6); }
  hurt(d: number) { this.hp -= d; if (this.hp <= 0) { this.hp = 0; this.die(false); } }
  private die(fell: boolean) { this.set('dead'); this.g.onPlayerDeath(fell ? this.safe : this.pos); }
  rest() { this.set('rest'); }
  stand() { this.set('move'); this.invuln = 0.5; }
}
