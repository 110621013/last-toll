import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Enemy } from './actors/enemy';
import { Player } from './actors/player';
import { CameraRig } from './camera';
import { crowd } from './fps/crowd';
import { Pace } from './pace';
import { DIFFICULTY, levelCost, MOB_DMG } from './config';
import { Audio } from './core/audio';
import { Input } from './core/input';
import { angDiff } from './core/math';
import { FPS, backupSave, loadSave, loadSettings, newSave, writeSave, writeSettings, type SaveData } from './core/save';
import { RUNES, WEAPONS, WEAPON_IDS, dropAt, reachedLevel, rollDrops, travelTo, toggleRune, upgradeSave, type RuneId, type WeaponId } from './weapons';
import { FPS_BIND, Fps } from './fps/fps';
import type { GunId } from './fps/guns';
import { CHEST_EMBERS, PILE_EMBERS, buyGun, buyPart, openShop } from './fps/shop';
import { fit, variedDrops, type PartId, type Slot } from './fps/parts';
import { Flask } from './flask';
import { clearedOf, cycleOf, foeOf, reward, startCycle, type Foe } from './cycle';
import { Fx } from './fx';
import { setPainted, signal } from './signal';
import { StylePass } from './style';
import { GroundTell, Hazards } from './hazards';
import { LEVELS } from './levels';
import { Touch } from './ui/touch';
import { UI, keyName } from './ui/ui';
import { LevelBuilder, type Spawn } from './levels/builder';
import { CELL } from './world/grid';
import { Traps } from './world/traps';
import { World } from './world/world';

type Mode = 'title' | 'play' | 'pause' | 'panel' | 'busy';
const ITEM = { shard: '鐘火瓶碎片：回復次數 +1', stone: '磨刃石：攻擊力提升', embers: '餘燼', rune: '符文' };

/** 每關的頭目，選關和再戰用 */
export const BOSSES = LEVELS.map((d) => new LevelBuilder(d).boss.type as string);
const EMBERS: ReadonlySet<string> = new Set(LEVELS.flatMap((d) => new LevelBuilder(d).items.filter((i) => i.kind === 'embers').map((i) => i.id)));
/** 射擊模式的寶箱與大堆餘燼，新周目也要重置 */
const CACHES: ReadonlySet<string> = new Set([...EMBERS, ...LEVELS.flatMap((d) => { const b = new LevelBuilder(d); return [...b.items.filter((i) => i.kind === 'rune'), ...b.chests].map((i) => i.id); })]);
/** 地圖拉長後小怪變三倍，餘燼打折，等級才不會衝得比頭目快太多 */
const MOB_EMBERS = 0.5;  // 射擊模式的小怪又多一倍，再打對折，升級速度才不變
/** 該從哪個鐘火醒來。沒坐過就一定是第一個，不從其他紀錄推測，不然新區域會被跳過 */
export const campAt = (s: SaveData, b: LevelBuilder) => Math.min(Math.max(0, Math.floor(Number(s.fire?.[s.level])) || 0), b.camps.length - 1);
/** 遊戲主體：模式切換、關卡載入、互動、每幀更新 */
export class Game {
  scene = new THREE.Scene(); renderer: THREE.WebGLRenderer; composer!: EffectComposer; private bloom?: UnrealBloomPass; private style!: StylePass;
  input: Input; audio = new Audio(); settings = loadSettings(); save: SaveData = loadSave() ?? newSave();
  world!: World; player: Player; enemies: Enemy[] = []; boss?: Enemy; cam: CameraRig; fx: Fx; hazards: Hazards; ui: UI; touch: Touch;
  /** 第一人稱射擊模式，網址帶 ?fps 才有 */
  fps?: Fps; private traps?: Traps;
  lock?: Enemy; flow!: Int16Array;
  mode: Mode = 'title';
  time = 0;
  private flowCell = -1; private freeze = 0; private slowT = 0; private slowK = 1; private stain?: { x: number; y: number; z: number; n: number; o: THREE.Object3D };
  private interact?: () => void; private bossFight = false; private spawned = 0; private gen = 0;
  /** 觸控或測試時不使用滑鼠鎖定 */
  noLock = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.input = new Input(canvas); this.cam = new CameraRig(this); this.fx = new Fx(this.scene); this.hazards = new Hazards(this); this.player = new Player(this); this.scene.add(this.player.rig.root); this.ui = new UI(this); this.touch = new Touch(this); this.touch.mount(this.ui.root);
    this.setupPost(); this.applySettings(); if (FPS) { this.fps = new Fps(this); document.body.classList.add('is-fps'); }
    addEventListener('resize', () => this.resize());
    for (const n of ['keydown', 'pointerdown'] as const) addEventListener(n, () => this.audio.revive(), true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.audio.revive(); });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.mode === 'play' && !this.noLock) this.pause(); });
    canvas.addEventListener('click', () => { if (this.mode === 'play' && !document.pointerLockElement) this.grab(); });
    // 沒有鎖定滑鼠時瀏覽器不會通知，Esc 要自己接
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && this.mode === 'play') { if (!document.pointerLockElement) this.pause(); return; }
      const menu = this.input.keys.menu.includes(e.code);
      if (menu && this.mode === 'play') { e.preventDefault(); this.status(); return; }
      // Esc 退出目前的面板；用互動鍵或角色鍵打開的，再按一次也會關
      const leave = e.code === 'Escape' || (this.mode === 'panel' && (menu || this.input.keys.interact.includes(e.code)));
      if (leave && this.ui.escape && performance.now() - this.panelAt > 250) { e.preventDefault(); this.ui.escape(); }
    });
  }
  private panelAt = 0;

  private setupPost() {
    const hi = this.settings.quality === 'high';
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: hi ? 4 : 0, depthTexture: new THREE.DepthTexture(4, 4) }));
    this.composer.addPass(new RenderPass(this.scene, this.cam.cam));
    if (hi) { this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.7, 0.86); this.composer.addPass(this.bloom); }
    this.composer.addPass(new OutputPass());
    this.style = new StylePass(); this.composer.addPass(this.style);
  }
  private resize() { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, (this.settings.quality === 'high' ? 1.5 : 1) + (this.touch.on ? 0.4 : 0)) * (this.touch.on ? this.pace.scale : 1); this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(r); this.composer.setSize(w, h); this.cam.cam.aspect = w / h; this.cam.cam.updateProjectionMatrix(); }
  saveSettings() { writeSettings(this.settings); }
  applySettings() {
    writeSettings(this.settings); this.input.bind(this.settings.keys);
    if (FPS) { const used = Object.values(FPS_BIND).flat(), k = Object.fromEntries(Object.entries(this.input.keys).map(([a, l]) => [a, l.filter((c) => !used.includes(c))])); this.input.bind({ ...k, ...FPS_BIND }); }
    this.audio.setVolume(this.settings.volume); }

  // ───── 流程 ─────
  start() { this.toTitle(); this.renderer.setAnimationLoop((t) => this.frame(t)); }
  toTitle() { this.mode = 'title'; this.input.enabled = false; this.gen++; this.player.equip(); this.fps?.refit(); this.load(this.save.level); this.ui.showHud(false); this.ui.fade(false); this.ui.title(!!loadSave()); document.exitPointerLock?.(); }
  begin(fresh: boolean) {
    this.audio.start(); this.touch.fullscreen();
    if (fresh) { this.save = newSave(); writeSave(this.save); }
    const up = upgradeSave(this.save);
    if (up) { backupSave(this.save); this.save = up.save; writeSave(this.save); }
    if (rollDrops(this.save, Math.random, this.fps ? variedDrops : undefined)) writeSave(this.save);
    if (this.fps && openShop(this.save)) writeSave(this.save);
    this.player.equip(); this.fps?.refit(); this.load(this.save.level); this.warm(); this.enter();
    if (up && (up.weapons || up.runes)) this.ui.toast(`進度已沿用，補上 ${up.weapons} 把武器、${up.runes} 枚符文。按 ${keyName(this.input.keys.menu[0] ?? '')} 可以更換`);
  }
  private enter() { const d = this.world.def; this.ui.showHud(true); this.ui.fade(false); this.resume(); this.audio.ambience(d.root); this.ui.showBanner('', d.name, cycleOf(this.save) > 1 ? `${cycleOf(this.save)} 周目　${d.sub}` : d.sub, 3.4); this.ui.lines(['', ...d.intro], 3.8); }
  resume() { if (this.mode === 'busy') return; if (this.player.state === 'rest') this.player.stand(); this.ui.close(); this.mode = 'play'; this.input.clear(); this.input.enabled = true; this.grab(); }
  /** 鎖定滑鼠。剛按過 Esc 的一秒多內瀏覽器會拒絕，所以隔一下自動再試，不然滑鼠碰到螢幕邊緣視角就卡住 */
  private grab(left = 6) {
    if (this.noLock || document.pointerLockElement) return;
    const again = () => { if (left > 0) setTimeout(() => { if (this.mode === 'play') this.grab(left - 1); }, 300); };
    try { const r = this.input.el.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(again); } catch { again(); }
  }
  pause() { this.mode = 'pause'; this.panelAt = performance.now(); this.input.enabled = false; this.input.clear(); this.ui.pause(); }
  /** 角色頁：遊戲暫停，可看數值、換武器、改銘刻 */
  status() { if (this.mode !== 'play' || this.player.dead) return; this.audio.play('ui'); this.panel(() => this.ui.arms(() => this.resume())); }
  private panel(f: () => void) { this.mode = 'panel'; this.panelAt = performance.now(); this.input.enabled = false; this.input.clear(); f(); if (!this.noLock) document.exitPointerLock?.(); }

  load(i: number) {
    this.tune();
    this.traps?.dispose(); this.world?.dispose(); this.fx.clear(); this.hazards.clear(); this.stain?.o.removeFromParent(); this.stain = undefined;
    const d = LEVELS[i]; setPainted((d.theme.style ?? 'stone') !== 'stone'); this.world = new World(d, this.scene, this.settings.quality === 'high', this.save.seed ? this.save.seed + i * 7919 : 0, FPS); this.traps = new Traps(this); this.renderer.toneMappingExposure = d.theme.exposure; const art = d.theme.style ?? 'stone'; this.style.setStyle(art, d.theme.fade ?? 0); if (this.bloom) this.bloom.enabled = art === 'stone'; document.body.dataset.art = d.theme.style ?? 'stone';
    this.fps?.clear(); this.flow = new Int16Array(d.w * d.h);
    for (const g of this.world.gates) if (this.save.opened.includes(g.def.id)) this.world.openGate(g, true);
    for (const [id, o] of this.world.items) if (this.save.taken.includes(id)) o.visible = false;
    for (const id of this.world.chests.keys()) if (this.save.taken.includes(id)) this.world.openChest(id, true);
    this.respawn();
  }
  /** 重置敵人並把玩家放回鐘火 */
  /** 直達頭目：在王房門口出生，死了也回到門口，直到坐下鐘火或離開這一關 */
  private atDoor = false;
  private respawn() {
    const b = this.world.b, dead = this.save.bosses.includes(b.boss.type);
    this.enemies.forEach((e) => e.dispose()); this.born = []; this.fx.clear(); this.hazards.clear(); this.lock = undefined; this.bossFight = false; this.audio.boss(false);
    this.enemies = (this.fps ? crowd(b) : b.enemies).filter((s) => !this.atDoor || dead || Math.hypot(s.x - (b.bossDoor.x + b.bossDoor.w / 2) * CELL, s.z - (b.bossDoor.z + b.bossDoor.d) * CELL) > 20).map((s) => new Enemy(this, s)); this.boss = undefined;
    if (!dead) { this.boss = new Enemy(this, b.boss); this.enemies.push(this.boss); }
    this.fps?.refill(); this.world.lockArena(false); this.world.fog.visible = !dead; this.world.exit.visible = dead;
    const n = campAt(this.save, this.world.b), c = b.camps[n], s = n || (this.spawned && this.mode !== 'title') ? { x: c.x, z: c.z + 1.6 } : { x: b.spawn.x, z: b.spawn.z }; this.spawned++;
    const D = b.bossDoor; if (this.atDoor && !dead) { s.x = (D.x + D.w / 2) * CELL; s.z = (D.z + D.d + 1.2) * CELL; }
    this.player.spawnAt(s.x, s.z, Math.PI); this.cam.snap(Math.PI); this.flowCell = -1; this.updateFlow();
  }

  // ───── 戰鬥輔助 ─────
  /** 一般模式各關的小怪傷害倍率 */
  mobDmg = [...MOB_DMG];
  /** 周目的敵人倍率，載入存檔或調整後呼叫 tune 更新 */
  foe: Foe = { hp: 1, dmg: 1 };
  tune(f?: Foe) { if (f) { this.save.foe = f; writeSave(this.save); } this.foe = foeOf(this.save); }
  /** 目前難度的倍率，切換後立即生效 */
  get diff() { return DIFFICULTY[this.settings.difficulty] ?? DIFFICULTY.normal; }
  observe(act: string) { for (const e of this.enemies) e.observe(act); }
  private born: Enemy[] = [];
  /** 戰鬥中途加入的敵人，下一步才生效，避免更新迴圈中改動清單 */
  addEnemy(s: Spawn) { if (this.world.grid.heightAt(s.x, s.z) > 900) return; const e = new Enemy(this, s); e.wake(); this.born.push(e); }
  attackers() { return this.enemies.filter((e) => e.state === 'attack' && !e.isBoss).length; }
  nearestBroken(p: THREE.Vector3, r: number) { return this.enemies.filter((e) => e.state === 'broken' && Math.abs(e.pos.y - p.y) < 1.5 && e.pos.distanceTo(p) < r + e.radius).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0]; }
  stop(t: number) { this.freeze = Math.max(this.freeze, t); }
  slow(t: number, k: number) { this.slowT = t; this.slowK = k; }
  onEnemyDeath(e: Enemy) {
    this.save.embers += Math.round(e.def.embers * (e.isBoss ? 1 : this.fps ? MOB_EMBERS / 2 : MOB_EMBERS) * reward(this.foe) * (1 + this.player.bonus.embers)); this.audio.play('crit', 0.5);
    if (!e.isBoss) return;
    this.save.bosses.push(e.spawn.type); this.save.cleared = clearedOf(this.save); this.bossFight = false; this.audio.boss(false); this.hazards.clear(); this.world.lockArena(false); this.world.fog.visible = false; this.world.exit.visible = true; writeSave(this.save);
    if (this.fps) for (const q of this.enemies) if (q !== e && q.alive && this.world.inArena(q.pos.x, q.pos.z)) q.die();
    const won = !this.fps && WEAPON_IDS.find((w) => WEAPONS[w].boss === e.spawn.type); if (won) this.ui.toast(`獲得武器：${WEAPONS[won].name}。在角色頁更換`);
    this.slow(1.2, 0.25); this.audio.play('bell'); this.ui.showBanner('win', '鐘聲歸位', e.def.boss!.title, 4.5);
    const g = this.gen; setTimeout(() => { if (g === this.gen) this.ui.lines(this.world.def.outro, 4.2); }, 4200);
  }
  onPlayerDeath(at: THREE.Vector3) {
    const lost = this.save.embers, p = at.clone(), g = this.gen; this.save.embers = 0; writeSave(this.save);
    // 同一個頭目累積死三次，而且還沒開招式預警，就在重生後提醒一次
    const foe = this.bossFight && this.boss?.alive ? this.boss : undefined, n = foe ? ((this.save.deaths ??= {})[foe.spawn.type] = (this.save.deaths[foe.spawn.type] ?? 0) + 1) : 0; if (foe) writeSave(this.save);
    const remind = n === 3 && !this.settings.tells;
    this.audio.play('death'); this.audio.boss(false); this.ui.showBanner('death', '菜就多練', '', 3.4); this.lock = undefined; this.stain?.o.removeFromParent(); this.stain = undefined;
    // 死在頭目場裡的話，餘燼留在霧門外，不會拿不回來
    const d = this.world.b.bossDoor; if (this.world.inArena(p.x, p.z) && this.boss?.alive) { p.x = (d.x + d.w / 2) * CELL; p.z = (d.z + d.d + 0.7) * CELL; p.y = this.world.grid.visualAt(p.x, p.z); }
    setTimeout(() => { if (g === this.gen) this.ui.fade(true); }, 3000);
    setTimeout(() => { if (g !== this.gen) return; this.respawn(); if (lost > 0) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: (this.world.exit.children[1] as THREE.Sprite).material.map, color: 0xffb030, blending: THREE.AdditiveBlending, depthWrite: false })); o.scale.setScalar(1.6); o.position.set(p.x, p.y + 0.85, p.z); const h = new THREE.Group(); h.add(o, this.world.gem(o.position, 0xff5010)); this.scene.add(h); this.stain = { x: p.x, y: p.y, z: p.z, n: lost, o: h }; } this.ui.fade(false); if (remind && this.mode === 'play') this.panel(() => this.ui.tellsTip(foe!.def.name, () => this.resume())); }, 3900);
  }
  /** 歇息：補滿狀態，代價是小怪全部重生 */
  restAtBonfire() {
    const { yaw } = this.player, at = this.player.pos.clone(), cy = this.cam.yaw; this.audio.play('rest');
    this.respawn(); this.player.pos.copy(at); this.player.yaw = yaw; this.cam.snap(cy); this.player.rest(); writeSave(this.save); this.ui.bonfire(true);
  }
  /** 選關：標題和鐘火都能用。平常從那一關的起點走起；direct 是直達王房門口。直達或破關之後，那裡的頭目會重生 */
  travel(i: number, direct: boolean) { this.depart(() => { travelTo(this.save, i, BOSSES[i], direct || clearedOf(this.save) > 0); (this.save.fire ??= {})[this.save.level] = direct ? 2 : 0; this.atDoor = direct; }); }
  /** 開始新的周目 */
  newCycle(n: number, foe: Foe) { this.depart(() => {
    // 從標題直接開新周目時還沒經過 begin：要先把舊存檔的槍與配件抄進 shop，再清掉寶箱紀錄，順序反了就會弄丟
    if (this.fps) openShop(this.save); startCycle(this.save, n, foe, this.fps ? CACHES : EMBERS);
  }); }
  private depart(change: () => void) {
    const go = () => { this.atDoor = false; change(); writeSave(this.save); this.spawned = 0; };
    if (this.mode === 'title') { go(); this.begin(false); return; }
    this.mode = 'busy'; this.input.enabled = false; this.ui.close(); this.audio.play('bell'); this.ui.fade(true); this.ui.setPrompt(null); const g = this.gen;
    setTimeout(() => { if (g !== this.gen) return; go(); this.load(this.save.level); this.mode = 'panel'; this.enter(); }, 900);
  }
  /** 換武器或改銘刻，在鐘火或角色頁進行 */
  equip(id: WeaponId) { this.save.weapon = id; this.player.equip(); this.audio.play('block', 0.5); writeSave(this.save); }
  inscribe(id: WeaponId, r: RuneId) { if (!toggleRune(this.save, id, r)) return false; this.player.applyStats(); this.audio.play('pickup'); writeSave(this.save); return true; }
  /** 作弊用：直接增減能力，不花餘燼 */
  cheatStat(k: 'vig' | 'end' | 'str', n: number) { if (!this.save.cheat) return; const d = Math.max(-this.save[k], n); this.save[k] += d; this.save.lv = Math.max(1, this.save.lv + d); this.player.applyStats(); this.player.hp = this.player.maxHp; writeSave(this.save); }
  /** 射擊模式：換配件，不給 p 就是拆掉 */
  /** 用餘燼買槍或配件。買槍只在鐘火，買完直接換上 */
  buy(k: { gun?: GunId; part?: PartId }): boolean {
    const F = this.fps!, ok = (k.gun ? buyGun(this.save, k.gun) : buyPart(this.save, k.part!, F.id)) === 'ok'; if (!ok) return false;
    if (k.gun) { F.refill(k.gun); F.swap(k.gun); } F.refit(); this.audio.play('chest'); writeSave(this.save); return true;
  }
  attach(gun: GunId, slot: Slot, p?: PartId) { fit(this.save, gun, slot, p); this.fps!.refit(); this.audio.play('bolt', 0.6); writeSave(this.save); }
  /** 槍聲驚動附近的小怪。埋伏中的和頭目不受影響 */
  alarm(r: number) { for (const e of this.enemies) if (e.state === 'idle' && !e.hidden && !e.isBoss && Math.hypot(e.pos.x - this.player.pos.x, e.pos.z - this.player.pos.z) < r) e.wake(); }
  levelUp(k: 'vig' | 'end' | 'str') { const c = levelCost(this.save.lv); if (this.save.embers < c) return; this.save.embers -= c; this.save.lv++; this.save[k]++; const hp = this.player.maxHp; this.player.applyStats(); this.player.hp += this.player.maxHp - hp; this.audio.play('pickup'); writeSave(this.save); }

  private nextLevel() {
    this.mode = 'busy'; this.input.enabled = false; this.audio.play('bell'); this.ui.fade(true); this.ui.setPrompt(null); const g = this.gen;
    setTimeout(() => {
      if (g !== this.gen) return;
      this.atDoor = false; if (this.save.level + 1 < LEVELS.length) { this.save.level++; (this.save.fire ??= {})[this.save.level] = 0; this.save.reached = reachedLevel(this.save); writeSave(this.save); this.spawned = 0; this.load(this.save.level); this.mode = 'panel'; this.enter(); return; }
      this.panel(() => this.ui.crawl('殘鐘', ['你把鐘舌掛了回去，握住鐘繩。這一次，它響了。', '山是青的，瓦是紅的。顏色一筆一筆回到原來的地方。', '墓園裡，歐恩在那座小小的墓前，說了再見。', '你等著忘記些什麼。可是什麼也沒有少。', '第一個守鐘人把名字拿回去了，鐘不再需要別人的。', '天亮的時候，塔頂有人探出頭來，對你笑，喊了你的名字。'], '回到標題', () => { writeSave(this.save); this.toTitle(); })); this.ui.fade(false);
    }, 1400);
  }

  // ───── 互動 ─────
  private scan() {
    // 畫面上看不看得到一律跟著存檔，撿得到的就一定要顯示
    for (const [id, o] of this.world.items) o.visible = !this.save.taken.includes(id);
    const p = this.player.pos, b = this.world.b; let best = 2.1, text: string | null = null; this.interact = undefined;
    const near = (x: number, z: number, t: string, f: () => void, r = 0) => { const d = Math.hypot(p.x - x, p.z - z) - r; if (d < best && Math.abs(this.world.grid.visualAt(x, z) - p.y) < 1.6) { best = d; text = t; this.interact = f; } };
    if (this.player.dead || this.player.state !== 'move') { this.ui.setPrompt(null); return; }
    if (!this.bossFight) b.camps.forEach((c, n) => near(c.x, c.z, '在鐘火旁坐下', () => {
      (this.save.fire ??= {})[this.save.level] = n; this.atDoor = false; this.audio.play('ui'); writeSave(this.save); this.player.rest(); this.panel(() => this.ui.bonfire());
    }, 0.4));
    for (const n of b.notes) near(n.x, n.z, '閱讀', () => this.panel(() => this.ui.note(n.title, n.text)));
    for (const i of b.items) if (!this.save.taken.includes(i.id)) near(i.x, i.z, '拾取', () => {
      this.save.taken.push(i.id); this.world.items.get(i.id)!.visible = false; this.audio.play('pickup');
      if (i.kind === 'shard') { this.save.shards++; this.player.flasks++; } else if (i.kind === 'stone') this.save.stones++; else if (i.kind === 'embers') this.save.embers += i.amount;
      const pile = this.fps && i.kind === 'rune' ? PILE_EMBERS[this.save.level] : 0; this.save.embers += pile; this.player.applyStats(); const rune = i.kind === 'rune' ? RUNES[dropAt(this.save, i.id as RuneId)] : null;
      this.ui.toast(pile ? `拾取大堆餘燼 +${pile}` : rune ? `符文「${rune.ch}」：${rune.text}。在角色頁刻到武器上` : ITEM[i.kind] + (i.kind === 'embers' ? ` +${i.amount}` : '')); writeSave(this.save);
    });
    if (this.fps) for (const c of b.chests) if (!this.save.taken.includes(c.id)) near(c.x, c.z, '打開寶箱', () => {
      const n = CHEST_EMBERS[this.save.level]; this.save.taken.push(c.id); this.save.embers += n; this.world.openChest(c.id); this.audio.play('chest'); this.fx.burst(new THREE.Vector3(c.x, p.y + 0.6, c.z), 60, 0xffa030, 3.4, 0.11, 1);
      this.ui.toast(`寶箱裡全是餘燼 +${n}`); writeSave(this.save);
    }, 0.55);
    if (this.stain) { const s = this.stain; near(s.x, s.z, '取回餘燼', () => { this.save.embers += s.n; s.o.removeFromParent(); this.stain = undefined; this.audio.play('pickup'); this.ui.toast(`取回餘燼 +${s.n}`); writeSave(this.save); }); }
    for (const g of this.world.gates) if (!g.open) {
      near(g.def.lx, g.def.lz, '拉下拉桿', () => { this.world.openGate(g); this.save.opened.push(g.def.id); writeSave(this.save); this.audio.play('gate'); this.cam.shake(0.25); this.flowCell = -1; this.ui.toast('捷徑已開啟'); });
      const gx = (g.def.x + g.def.w / 2) * CELL, gz = (g.def.z + g.def.d / 2) * CELL; near(gx, gz, '從這一側打不開', () => this.audio.play('block', 0.5), 1.2);
    }
    if (this.world.exit.visible) near(b.exit.x, b.exit.z, this.world.def.exitText ?? '敲響殘鐘，前往下一處', () => this.nextLevel(), 0.6);
    this.ui.setPrompt(text);
    if (this.input.take('interact') && this.interact) (this.interact as () => void)();
  }

  private updateLock() {
    if (this.fps) { this.lock = undefined; if (this.input.wheel) this.fps.wheel(Math.sign(this.input.wheel)); this.input.wheel = 0; return; }
    const p = this.player.pos, L = this.lock;
    const cand = () => this.enemies.filter((e) => e.alive && e.state !== 'dormant' && !(e.hidden && !e.isBoss) && e.pos.distanceTo(p) < 19 && Math.abs(e.pos.y - p.y) < 7 && this.world.grid.sight(p.x, p.y + 1.6, p.z, e.pos.x, e.pos.y + 1.4, e.pos.z)).map((e) => ({ e, a: angDiff(this.cam.yaw, Math.atan2(e.pos.x - p.x, e.pos.z - p.z)), d: e.pos.distanceTo(p) }));
    const pick = (max: number) => cand().filter((c) => Math.abs(c.a) < max).sort((a, b) => a.d + Math.abs(a.a) * 6 - b.d - Math.abs(b.a) * 6)[0]?.e;
    if (this.input.take('lock')) { if (L) this.lock = undefined; else { this.lock = pick(1.1); if (!this.lock) this.cam.yaw = this.player.yaw; } }
    // 滾輪或 U／I 切換鎖定目標
    const sw = L ? +this.input.take('camLeft') - +this.input.take('camRight') : 0;
    if ((this.input.wheel || sw) && L) { const dir = sw || -Math.sign(this.input.wheel); const n = cand().filter((c) => c.e !== L && c.a * dir > 0).sort((a, b) => Math.abs(a.a) - Math.abs(b.a))[0]; if (n) this.lock = n.e; }
    this.input.wheel = 0;
    if (this.lock && (!this.lock.alive || (!this.lock.isBoss && this.lock.pos.distanceTo(p) > 23))) this.lock = this.lock.alive ? undefined : pick(1.6);
    if (this.player.dead) this.lock = undefined;
  }
  private warmed?: THREE.Group;
  /** 特效用完就銷毀，連帶把著色器也丟掉，下次要重新編譯就會頓一下。先編好並各留一份，之後都不用再編 */
  private warm() {
    if (this.warmed) return; const w = this.warmed = new THREE.Group(), q = new THREE.PlaneGeometry(0.01, 0.01), std = { flatShading: true };
    const add = (m: THREE.Material) => w.add(new THREE.Mesh(q, m)); for (const side of [THREE.DoubleSide, THREE.FrontSide]) add(signal(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side })));
    add(new THREE.MeshBasicMaterial()); add(new THREE.MeshStandardMaterial(std)); add(new THREE.MeshStandardMaterial()); add(new THREE.MeshStandardMaterial({ ...std, vertexColors: true })); add(new THREE.MeshStandardMaterial({ ...std, vertexColors: true, transparent: true })); w.add(new GroundTell(this.scene, 1, 4, 0, 0).m); w.add(new THREE.Sprite(signal(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }))));
    const fl = new Flask(); fl.group.visible = true; w.add(fl.group);
    const t = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.composer.readBuffer); this.renderer.compile(w, this.cam.cam, this.scene); this.renderer.setRenderTarget(t);
  }
  private updateFlow() { const p = this.player.pos, c = this.world.grid.idx(Math.floor(p.x / CELL), Math.floor(p.z / CELL)); if (c !== this.flowCell && this.player.grounded) { this.flowCell = c; this.world.grid.flow(p.x, p.z, 'enemy', this.flow); } }
  private checkBoss() {
    const b = this.boss; if (!b?.alive || this.bossFight || this.player.dead) return;
    if (this.world.inArena(this.player.pos.x, this.player.pos.z, 0.6)) { this.bossFight = true; this.world.lockArena(true); b.wake(); this.audio.boss(true); this.audio.play('roar'); this.ui.subtitle(b.def.boss!.line, 4); if (!this.fps) this.lock = b;
      if (!this.save.level) { this.ui.toast(this.fps ? '金光：跑開' : '金光：可以格擋'); this.ui.toast('藍光：跳起來'); this.ui.toast(this.fps ? '紅光：範圍大，快跑' : '紅光：擋不住，翻滾避開'); if (this.fps) this.ui.toast('飛過來的東西可以打掉'); } }
  }

  // ───── 每幀 ─────
  private last = 0;
  /** 手機的幀率上限與自動解析度；電腦不限制 */
  readonly pace = new Pace();
  private frame(t: number) {
    const phone = this.touch.on, live = this.mode === 'play' || this.mode === 'busy', fps = live && !this.settings.eco ? 60 : 30;
    if (phone && !this.pace.ready(t, fps)) return;
    const ms = t - this.last, dt = Math.min(0.05, ms / 1000); this.last = t; if (phone && live && this.pace.report(ms, fps, t)) this.resize();
    // 手機的陰影隔幀更新：每次都要把場景多畫一遍
    const S = this.renderer.shadowMap; S.autoUpdate = !phone; if (phone && (this.odd = !this.odd)) S.needsUpdate = true;
    this.tick(dt); this.render();
  }
  private odd = false;
  tick(real: number) {
    this.time += real;
    if (this.mode === 'play' || this.mode === 'busy') {
      let dt = real;
      if (this.freeze > 0) { this.freeze -= real; dt = 0; } else if (this.slowT > 0) { this.slowT -= real; dt *= this.slowK; }
      if (dt > 0 && this.mode === 'play') this.step(dt);
      this.cam.update(real); this.fx.update(dt);
      this.audio.update(real, this.boss?.phase ?? 1);
    } else if (this.mode === 'title') { const b = this.world.b; this.cam.yaw = Math.PI + Math.sin(this.time * 0.06) * 0.35; this.cam.pitch = 0.05; this.cam.update(real); this.player.rig.root.position.set(b.spawn.x, this.player.pos.y, b.spawn.z); this.player.rig.root.rotation.y = Math.PI; this.player.rig.pose({}, real, 6); this.fx.update(real); }
    else { this.player.rig.pose(this.player.state === 'rest' ? { hips: [0, 0, 0], y: -0.45, thR: [-0.2, 0, 0], knR: [2, 0, 0], thL: [-1.5, 0, 0], knL: [1.5, 0, 0], spine: [0.35, 0, 0] } : {}, real, 6); }
    if (this.fps) { this.player.rig.root.visible = this.mode === 'title'; this.fps.frame(real); }
    this.world.update(real, this.time, this.player.pos, this.cam.cam.position); this.ui.update(real); this.touch.update();
  }
  private step(dt: number) {
    // 大 dt 拆小步，低幀率時判定仍然準確
    const n = Math.ceil(dt / 0.02), h = dt / n;
    for (let i = 0; i < n; i++) { this.player.update(h); this.fps?.step(h); for (const e of this.enemies) e.warded = false; for (const e of this.enemies) if (e.def.special === 'ward') e.update(h); for (const e of this.enemies) if (e.def.special !== 'ward') { const z = e.asleep; if (z) e.rig.root.visible = false; else { if (!e.rig.root.visible && e.alive) e.rig.root.visible = true; e.update(h); } } this.traps?.update(h);
      if (this.born.length) { this.enemies.push(...this.born); this.born = []; } this.hazards.update(h); this.input.tick(h); }
    this.updateFlow(); this.updateLock(); this.checkBoss(); this.scan();
  }
  render() { const d = this.style.uniforms.d as { value: number }; d.value += ((this.player.dead ? 1 : 0) - d.value) * 0.04; this.composer.render(); }
  init() { this.resize(); this.start(); }
}
