import type { EnemyType } from '../levels/builder';
import type { SwingName } from './poses';
import type { Body } from './creature';
import type { Look } from './rig';

/** stone／glob 是拋物線，落地會濺開；ember／bolt 是直線快彈 */
export type ShotKind = 'arrow' | 'orb' | 'blade' | 'tide' | 'stone' | 'glob' | 'ember' | 'bolt';
export interface EnemyAttack {
  swing: SwingName;
  /** 秒：預備（可看見的前搖）／判定／硬直 */
  wind: number; active: number; recover: number;
  range: number; arc: number; dmg: number; posture: number; stamina: number;
  /** 出手時往前衝的距離 */
  lunge: number;
  /** 何時會選這招：與玩家的距離區間、權重、最低階段 */
  min: number; max: number; weight: number; phase?: number;
  /** 掃地招：跳起來就躲得掉 */
  low?: boolean;
  unblockable?: boolean;
  /** 往玩家位置跳 */
  leap?: boolean;
  /** 落地震波：max 半徑、連續次數 */
  wave?: { max: number; speed: number; dmg: number; count?: number };
  shot?: { kind: ShotKind; speed: number; homing?: number; n?: number; spread?: number };
  /** 延遲爆發的圈，預設在玩家腳下。lanes：改成從自己往外的裂縫；linger：爆發後留在地上燒幾秒 */
  zones?: { n: number; r: number; delay: number; dmg: number; lanes?: number; linger?: number };
  /** 沉入地面，從玩家腳下竄出 */
  burrow?: boolean;
  /** 預備時把玩家往自己拉（公尺／秒） */
  pull?: number;
  /** 反擊架勢：這時打他會被反擊（接 riposte 招） */
  stance?: boolean;
  /** 命中後讓玩家濕重（秒）：不能翻滾和衝刺 */
  soak?: number;
  /** 貼地橫掃的火焰：長度與掃過的角度 */
  jet?: { len: number; arc: number };
  /** 召喚分身從不同方向突刺 */
  clones?: number;
  blink?: boolean;
  /** 連發：shot 重複幾次、間隔幾秒 */
  volley?: { count: number; gap: number };
  /** 叫出小怪，場上同種不超過 max */
  summon?: { type: EnemyType; n: number; max: number };
  /** 連段：打完有機率接下一招 */
  next?: [string, number];
}
/** 特殊行為，實作在 enemy.ts */
export type Special = 'ambush' | 'shell' | 'bomb' | 'split' | 'turret' | 'heat' | 'mimic' | 'faceless' | 'ward';
export interface EnemyDef {
  special?: Special;
  /** 非人形的身體；有設定時 look 只用來取顏色 */
  body?: Body; bodyScale?: number;
  name: string; look: Look; hp: number; posture: number; speed: number; embers: number;
  aggro: number; keep: number; ranged?: boolean; guard?: number;
  /** 霸體：只有崩架才會停下 */
  hyper?: boolean; boss?: { title: string; line: string; phase2: string };
  attacks: Record<string, EnemyAttack>;
}
/** 玩家該怎麼應對。guard 金：可格擋；jump 藍：跳；dodge 紅：擋不住，要翻滾或離開；wait 紫：別打他 */
export type Tell = 'guard' | 'jump' | 'dodge' | 'wait';
export const TELL_COLOR: Record<Tell, number> = { guard: 0xffc860, jump: 0x4cc8ff, dodge: 0xff3a28, wait: 0xc08aff };
export const tellOf = (a: EnemyAttack): Tell => (a.stance ? 'wait' : a.unblockable || a.zones ? 'dodge' : a.low || a.jet || a.shot?.kind === 'tide' || (a.wave && !a.range) ? 'jump' : 'guard');
/** 閃光到出手固定間隔這麼久（秒），所有敵人都一樣，看到閃光就能照同一個節奏反應 */
export const CUE = 0.34;

const BLANK: Look = { scale: 1, bulk: 1, skin: 0x888888, cloth: 0x444444, armor: 0x666666, trim: 0x998855, helm: 'bare', weapon: 'claw', eye: 0xff8030 };
const A = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'swing' | 'wind' | 'dmg'>): EnemyAttack =>
  ({ active: 0.16, recover: 0.7, range: 2.2, arc: 1.9, posture: 18, stamina: 18, lunge: 0.8, min: 0, max: 3, weight: 1, ...a });

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  husk: {
    name: '空殼', hp: 58, posture: 42, speed: 2.5, embers: 24, aggro: 10, keep: 2,
    look: { scale: 0.96, bulk: 0.88, skin: 0x7d7a66, cloth: 0x4c4334, armor: 0x5a4c3e, trim: 0x6b5638, helm: 'bare', weapon: 'rusty', eye: 0xffc070 },
    attacks: {
      cut: A({ swing: 'slashR', wind: 0.55, dmg: 16, next: ['back', 0.45] }), back: A({ swing: 'slashL', wind: 0.32, dmg: 15, weight: 0 }),
      chop: A({ swing: 'overhead', wind: 0.8, dmg: 24, arc: 1.2, lunge: 1.5, max: 3.6, recover: 0.95 }),
    },
  },
  spear: {
    name: '持矛衛兵', hp: 82, posture: 60, speed: 2.3, embers: 42, aggro: 11, keep: 3.2, guard: 0.65,
    look: { scale: 1.02, bulk: 1, skin: 0x7d7a66, cloth: 0x3f4438, armor: 0x7a7468, trim: 0x8a6c3a, helm: 'knight', weapon: 'spear', shield: 'round', eye: 0xffa850 },
    attacks: {
      poke: A({ swing: 'thrust', wind: 0.5, dmg: 18, range: 3.4, arc: 0.7, lunge: 1.0, max: 4, next: ['poke2', 0.4] }), poke2: A({ swing: 'thrust', wind: 0.34, dmg: 17, range: 3.4, arc: 0.7, lunge: 0.9, weight: 0 }),
      low: A({ swing: 'sweep', wind: 0.75, dmg: 20, range: 3.1, arc: 2.6, low: true, max: 3, weight: 0.6, recover: 0.9 }),
    },
  },
  archer: {
    name: '霧中弓手', hp: 44, posture: 30, speed: 2.4, embers: 32, aggro: 19, keep: 11, ranged: true,
    look: { scale: 0.98, bulk: 0.86, skin: 0x7d7a66, cloth: 0x3a4038, armor: 0x54483a, trim: 0x6b5638, helm: 'hood', weapon: 'bow', eye: 0xffc070 },
    attacks: {
      shoot: A({ swing: 'shoot', wind: 1.0, active: 0.08, recover: 1.1, dmg: 15, stamina: 12, posture: 12, lunge: 0, range: 0, min: 3, max: 22, shot: { kind: 'arrow', speed: 21 } }),
      shove: A({ swing: 'bash', wind: 0.45, dmg: 8, range: 1.9, max: 2.6, weight: 2 }),
    },
  },
  knight: {
    name: '殘存的騎士', hp: 190, posture: 105, speed: 2.4, embers: 150, aggro: 10, keep: 2.8, guard: 0.35, hyper: true,
    look: { scale: 1.18, bulk: 1.16, skin: 0x6e6a5c, cloth: 0x4a2a26, armor: 0x868c94, trim: 0xa8863e, helm: 'knight', weapon: 'great', cape: 0x5a2420, plate: true, eye: 0xff8a40 },
    attacks: {
      wide: A({ swing: 'slashR', wind: 0.72, active: 0.2, dmg: 27, posture: 34, stamina: 32, range: 3.0, arc: 2.7, max: 3.4, next: ['wide2', 0.55] }), wide2: A({ swing: 'slashL', wind: 0.45, active: 0.2, dmg: 27, posture: 34, stamina: 32, range: 3.0, arc: 2.7, weight: 0, next: ['smash', 0.4] }),
      smash: A({ swing: 'overhead', wind: 1.05, dmg: 40, posture: 50, stamina: 46, range: 3.2, arc: 1.1, lunge: 1.8, max: 4.4, recover: 1.15 }),
      stab: A({ swing: 'thrust', wind: 0.62, dmg: 30, posture: 30, stamina: 30, range: 3.2, arc: 0.7, lunge: 3.2, min: 3, max: 6 }),
    },
  },
  acolyte: {
    name: '無聲侍僧', hp: 62, posture: 40, speed: 2.1, embers: 70, aggro: 16, keep: 9, ranged: true,
    look: { scale: 1.02, bulk: 0.9, skin: 0x8a8c96, cloth: 0x2c3350, armor: 0x565c70, trim: 0x9aa4c0, helm: 'hood', weapon: 'staff', robe: true, eye: 0x8fc4ff },
    attacks: {
      orb: A({ swing: 'cast', wind: 0.95, active: 0.1, recover: 1.2, dmg: 18, stamina: 18, range: 0, lunge: 0, min: 3, max: 19, shot: { kind: 'orb', speed: 7.5, homing: 1.5 } }),
      ring: A({ swing: 'slam', wind: 0.9, dmg: 14, range: 1.9, arc: 6.3, max: 3.4, weight: 2, wave: { max: 5, speed: 8, dmg: 16 } }),
      sigil: A({ swing: 'cast', wind: 0.8, active: 0.1, recover: 1.4, dmg: 0, range: 0, lunge: 0, min: 4, max: 17, weight: 0.6, zones: { n: 1, r: 2.1, delay: 1.0, dmg: 24 } }),
    },
  },
  gravedigger: {
    name: '歐恩', hp: 640, posture: 165, speed: 2.9, embers: 700, aggro: 99, keep: 3, hyper: true,
    boss: { title: '掘墓者 歐恩', line: '「小聲一點……她剛睡著。」', phase2: '「鐘不能響！一響，她就走了！」' },
    look: { scale: 1.62, bulk: 1.3, skin: 0x86806c, cloth: 0x3b3a30, armor: 0x5e5a50, trim: 0x7a6038, helm: 'hood', weapon: 'shovel', cape: 0x2e3028, eye: 0xffb050 },
    attacks: {
      swing: A({ swing: 'slashR', wind: 0.95, active: 0.2, recover: 0.75, dmg: 26, posture: 30, stamina: 30, range: 4.1, arc: 2.7, max: 4.6, lunge: 1.4, next: ['swing2', 0.7] }),
      swing2: A({ swing: 'slashL', wind: 0.7, active: 0.2, recover: 0.8, dmg: 26, posture: 30, stamina: 30, range: 4.1, arc: 2.7, lunge: 1.4, weight: 0, next: ['smash', 0.45] }),
      smash: A({ swing: 'slam', wind: 1.25, active: 0.14, recover: 1.25, dmg: 40, posture: 48, stamina: 48, range: 4.1, arc: 1.1, lunge: 1.4, max: 5, wave: { max: 5.5, speed: 11, dmg: 16 } }),
      reap: A({ swing: 'sweep', wind: 1.05, active: 0.24, recover: 0.95, dmg: 28, posture: 34, stamina: 36, range: 4.3, arc: 3.4, low: true, max: 4.6, weight: 0.9 }),
      leap: A({ swing: 'leap', wind: 1.05, active: 0.42, recover: 1.2, dmg: 36, posture: 44, stamina: 44, range: 3.4, arc: 6.3, leap: true, unblockable: true, min: 5.5, max: 20, weight: 1.6, wave: { max: 7, speed: 11, dmg: 18 } }),
      graves: A({ swing: 'plant', wind: 1.1, active: 0.12, recover: 1.1, dmg: 0, range: 0, lunge: 0, min: 3, max: 25, phase: 2, weight: 1.3, zones: { n: 5, r: 1.9, delay: 0.95, dmg: 26 } }),
    },
  },
  severin: {
    name: '賽維爾', hp: 780, posture: 185, speed: 3.5, embers: 1100, aggro: 99, keep: 3.2, guard: 0.6, hyper: true,
    boss: { title: '無旗騎士 賽維爾', line: '「鐘未響，誰也不准上去。這是命令。」', phase2: '「我知道不會有人來了。……我一直都知道。」' },
    look: { scale: 1.32, bulk: 1.12, skin: 0x9a8872, cloth: 0x54241c, armor: 0x9aa0a8, trim: 0xc09a48, helm: 'horned', weapon: 'knight', shield: 'kite', cape: 0x7a261c, plate: true, eye: 0xff9a50 },
    attacks: {
      c1: A({ swing: 'slashR', wind: 0.75, active: 0.15, recover: 0.55, dmg: 24, posture: 24, stamina: 24, range: 3.1, arc: 2.3, max: 3.8, lunge: 1.3, weight: 1.6, next: ['c2', 0.85] }),
      c2: A({ swing: 'slashL', wind: 0.55, active: 0.15, recover: 0.55, dmg: 24, posture: 24, stamina: 24, range: 3.1, arc: 2.3, lunge: 1.3, weight: 0, next: ['c3', 0.7] }),
      c3: A({ swing: 'overhead', wind: 0.85, active: 0.14, recover: 0.95, dmg: 34, posture: 38, stamina: 38, range: 3.2, arc: 1.2, lunge: 1.7, weight: 0 }),
      dash: A({ swing: 'thrust', wind: 0.95, active: 0.2, recover: 0.85, dmg: 32, posture: 34, stamina: 34, range: 3.2, arc: 0.7, lunge: 5.5, min: 4, max: 9, weight: 1.6 }),
      bash: A({ swing: 'bash', wind: 0.7, active: 0.14, recover: 0.5, dmg: 12, posture: 46, stamina: 42, range: 2.5, arc: 1.6, lunge: 1.4, max: 2.8, next: ['c1', 0.6] }),
      low: A({ swing: 'sweep', wind: 0.95, active: 0.2, recover: 0.8, dmg: 26, posture: 28, stamina: 30, range: 3.3, arc: 3.2, low: true, max: 3.6 }),
      flame: A({ swing: 'salute', wind: 1.05, active: 0.14, recover: 0.7, dmg: 26, posture: 22, stamina: 26, range: 2.8, arc: 2, lunge: 0.4, min: 3.5, max: 18, phase: 2, weight: 1.7, shot: { kind: 'blade', speed: 13 }, next: ['flame2', 0.7] }),
      flame2: A({ swing: 'slashR', wind: 0.7, active: 0.14, recover: 0.9, dmg: 26, posture: 22, stamina: 26, range: 2.8, arc: 2, lunge: 0.4, weight: 0, shot: { kind: 'blade', speed: 13, n: 3, spread: 0.4 } }),
      whirl: A({ swing: 'spin', wind: 1.15, active: 0.28, recover: 1.0, dmg: 30, posture: 34, stamina: 36, range: 3.4, arc: 6.3, lunge: 2.6, unblockable: true, max: 4.4, phase: 2, weight: 1.1 }),
    },
  },
  elaine: {
    name: '伊蓮', hp: 940, posture: 200, speed: 3.2, embers: 1500, aggro: 99, keep: 4, hyper: true,
    boss: { title: '敲鐘者 伊蓮', line: '「……你是誰？算了。別碰那條繩子。」', phase2: '「我想起來了。你怕黑，所以我總是多敲一聲。」' },
    look: { scale: 1.42, bulk: 1.0, skin: 0xb8b2b0, cloth: 0x39415e, armor: 0xb89a5a, trim: 0xd8d4cc, helm: 'veil', weapon: 'bell', robe: true, cape: 0x4a5478, eye: 0xa8d4ff },
    attacks: {
      arc: A({ swing: 'slashR', wind: 0.9, active: 0.2, recover: 0.6, dmg: 28, posture: 30, stamina: 32, range: 3.8, arc: 2.6, max: 4.4, lunge: 1.4, weight: 1.4, next: ['arc2', 0.8] }),
      arc2: A({ swing: 'slashL', wind: 0.65, active: 0.2, recover: 0.7, dmg: 28, posture: 30, stamina: 32, range: 3.8, arc: 2.6, lunge: 1.4, weight: 0, next: ['late', 0.5] }),
      late: A({ swing: 'overhead', wind: 1.55, active: 0.13, recover: 1.0, dmg: 42, posture: 50, stamina: 48, range: 3.9, arc: 1.1, lunge: 2.0, unblockable: true, max: 5.5, weight: 0.8 }),
      toll: A({ swing: 'slam', wind: 1.25, active: 0.14, recover: 1.3, dmg: 34, posture: 40, stamina: 42, range: 0, arc: 6.3, lunge: 0, max: 12, weight: 1.1, wave: { max: 14, speed: 10, dmg: 24, count: 1 } }),
      stars: A({ swing: 'stars', wind: 1.1, active: 0.12, recover: 0.9, dmg: 17, posture: 14, stamina: 16, range: 0, lunge: 0, min: 5, max: 26, weight: 1.4, shot: { kind: 'orb', speed: 8.5, homing: 1.7, n: 3, spread: 0.7 } }),
      blink: A({ swing: 'spin', wind: 0.95, active: 0.42, recover: 0.85, dmg: 30, posture: 32, stamina: 34, range: 3.7, arc: 6.3, lunge: 1.6, min: 5, max: 26, weight: 1.3, blink: true }),
      tolls: A({ swing: 'raise', wind: 1.45, active: 0.14, recover: 3.0, dmg: 36, posture: 40, stamina: 42, range: 0, arc: 6.3, lunge: 0, max: 18, phase: 2, weight: 1.3, wave: { max: 15, speed: 10.5, dmg: 24, count: 3 } }),
      sigils: A({ swing: 'kneel', wind: 1.05, active: 0.12, recover: 0.9, dmg: 0, range: 0, lunge: 0, min: 4, max: 26, phase: 2, weight: 1.2, zones: { n: 6, r: 2.0, delay: 1.0, dmg: 28 } }),
    },
  },
  // ───── 第四關：水 ─────
  /** 泡在水裡等人經過。被抓到會濕重，一陣子不能翻滾和衝刺 */
  drowned: {
    name: '溺者', hp: 84, posture: 46, speed: 2.6, embers: 60, aggro: 4.6, keep: 1.8, special: 'ambush',
    look: { scale: 1.0, bulk: 0.95, skin: 0x6f8c84, cloth: 0x2e4444, armor: 0x4a5c54, trim: 0x5c6a4a, helm: 'bare', weapon: 'claw', eye: 0x8affea },
    attacks: {
      grab: A({ swing: 'bash', wind: 0.8, dmg: 18, posture: 14, range: 2.0, arc: 1.4, lunge: 2.6, max: 4.4, recover: 1.1, soak: 3.5, unblockable: true }),
      flail: A({ swing: 'slashR', wind: 0.6, dmg: 18, range: 1.8, max: 2.4, weight: 0.6, next: ['flail2', 0.6] }), flail2: A({ swing: 'slashL', wind: 0.36, dmg: 18, range: 1.8, weight: 0 }),
    },
  },
  /** 正面是鐘殼，刀砍不進去。繞到後面，或用重擊／完美格擋把牠敲翻 */
  crab: {
    name: '鐘蟹', hp: 170, posture: 88, speed: 2.7, embers: 130, aggro: 9, keep: 2.2, special: 'shell', hyper: true, body: 'crab', bodyScale: 1.15,
    look: BLANK,
    attacks: {
      pinch: A({ swing: 'slashR', wind: 0.7, dmg: 26, posture: 26, stamina: 26, range: 2.3, arc: 1.5, max: 2.8, recover: 0.9, next: ['pinch2', 0.5] }), pinch2: A({ swing: 'slashL', wind: 0.45, dmg: 26, posture: 26, stamina: 26, range: 2.3, arc: 1.5, weight: 0, recover: 1.0 }),
      ram: A({ swing: 'thrust', wind: 1.0, active: 0.4, dmg: 34, posture: 38, stamina: 38, range: 1.7, arc: 1.6, lunge: 7.5, min: 3.5, max: 9, recover: 1.5, unblockable: true }),
    },
  },
  /** 飄過來自爆。砍牠會把牠打飛並點燃，可以炸到別的敵人 */
  jelly: {
    name: '燈籠水母', hp: 999, posture: 999, speed: 1.9, embers: 45, aggro: 12, keep: 0, special: 'bomb', body: 'jelly', bodyScale: 0.9, look: BLANK, attacks: {},
  },
  // ───── 第五關：火與鐵 ─────
  /** 走過的地方會燒，死掉會裂成兩隻小的 */
  slag: {
    name: '熔渣', hp: 130, posture: 60, speed: 2.0, embers: 70, aggro: 9, keep: 1.6, special: 'split', body: 'slag', bodyScale: 1.35, look: BLANK,
    attacks: { hop: A({ swing: 'leap', wind: 0.85, active: 0.42, dmg: 28, posture: 30, stamina: 30, range: 1.9, arc: 6.3, leap: true, min: 1.5, max: 6.5, recover: 1.1 }), splat: A({ swing: 'slam', wind: 0.7, dmg: 22, posture: 22, stamina: 22, range: 2.0, arc: 6.3, max: 2.2 }) },
  },
  slaglet: {
    name: '小熔渣', hp: 34, posture: 20, speed: 3.4, embers: 15, aggro: 14, keep: 1.0, body: 'slag', bodyScale: 0.72, look: BLANK,
    attacks: { hop: A({ swing: 'leap', wind: 0.6, active: 0.34, dmg: 15, posture: 14, stamina: 14, range: 1.5, arc: 6.3, leap: true, max: 4.5, recover: 0.9 }) },
  },
  /** 不會移動的砲台。火焰貼地橫掃，跳過去；或丟熔池逼你移動 */
  pourer: {
    name: '澆鑄臂', hp: 120, posture: 70, speed: 0, embers: 110, aggro: 15, keep: 99, ranged: true, special: 'turret', body: 'pourer', bodyScale: 1, look: BLANK, hyper: true,
    attacks: {
      jet: A({ swing: 'thrust', wind: 1.1, active: 1.7, recover: 1.6, dmg: 24, posture: 24, stamina: 26, range: 0, lunge: 0, max: 9, weight: 1.4, jet: { len: 9, arc: 2.3 } }),
      lob: A({ swing: 'cast', wind: 0.95, active: 0.12, recover: 1.7, dmg: 0, range: 0, lunge: 0, min: 5, max: 16, zones: { n: 2, r: 1.8, delay: 1.0, dmg: 24, linger: 3 } }),
    },
  },
  /** 越打越燙：過熱時出手更快、鎚子會留下火；撐過去它就會當機，露出大破綻 */
  smith: {
    name: '無名鑄工', hp: 190, posture: 95, speed: 2.3, embers: 140, aggro: 10, keep: 2.4, special: 'heat', hyper: true,
    look: { scale: 1.16, bulk: 1.3, skin: 0x8a6a54, cloth: 0x3c2a22, armor: 0x5a4c44, trim: 0x9a6a30, helm: 'knight', weapon: 'hammer', eye: 0xff8a3a },
    attacks: {
      pound: A({ swing: 'slam', wind: 1.05, dmg: 34, posture: 40, stamina: 40, range: 2.7, arc: 1.2, lunge: 1.4, max: 3.8, recover: 1.1 }),
      side: A({ swing: 'slashR', wind: 0.75, active: 0.18, dmg: 28, posture: 30, stamina: 30, range: 2.7, arc: 2.4, max: 3.2, next: ['side2', 0.5] }), side2: A({ swing: 'slashL', wind: 0.5, active: 0.18, dmg: 28, posture: 30, stamina: 30, range: 2.7, arc: 2.4, weight: 0 }),
    },
  },
  // ───── 第六關：記憶 ─────
  /** 不主動出招，而是重複你剛才的動作 */
  echo: {
    name: '回聲', hp: 120, posture: 62, speed: 3.7, embers: 140, aggro: 11, keep: 3.4, special: 'mimic',
    look: { scale: 1.0, bulk: 1, skin: 0xb59a80, cloth: 0x33404a, armor: 0x8b929a, trim: 0xb08d4c, helm: 'hood', weapon: 'sword', shield: 'kite', cape: 0x4a4e58, eye: 0x5a8cff, alpha: 0.85 },
    attacks: {
      light: A({ swing: 'slashR', wind: 0.42, active: 0.13, recover: 0.6, dmg: 24, posture: 20, stamina: 22, lunge: 2.6, range: 2.2 }),
      heavy: A({ swing: 'overhead', wind: 0.7, dmg: 36, posture: 38, stamina: 36, arc: 1.2, lunge: 3.0, recover: 1.0, weight: 0 }),
      roll: A({ swing: 'thrust', wind: 0.55, dmg: 26, posture: 24, stamina: 26, range: 2.2, arc: 0.8, lunge: 5, recover: 0.9, weight: 0 }),
      jump: A({ swing: 'leap', wind: 0.55, active: 0.38, dmg: 30, posture: 32, stamina: 32, range: 2.0, arc: 6.3, leap: true, recover: 1.0, weight: 0 }),
    },
  },
  /** 你看著它時，它是一尊石像。別開視線，它就會衝過來。只有出手時才砍得動 */
  faceless: {
    name: '無面人', hp: 96, posture: 40, speed: 7.2, embers: 170, aggro: 16, keep: 1.8, special: 'faceless',
    look: { scale: 1.16, bulk: 0.74, skin: 0xd8d4cc, cloth: 0xc4c0b8, armor: 0xb8b4ac, trim: 0xa8a49c, helm: 'bare', weapon: 'claw' },
    attacks: { rend: A({ swing: 'slashR', wind: 0.75, dmg: 36, posture: 34, stamina: 36, range: 2.3, arc: 2.2, lunge: 2.4, max: 4, recover: 1.7 }) },
  },
  /** 浮在半空的鐘：附近的敵人都打不傷，直到它碎掉 */
  chime: {
    name: '守聲鐘', hp: 88, posture: 60, speed: 1.2, embers: 160, aggro: 15, keep: 9, ranged: true, special: 'ward', body: 'chime', bodyScale: 1, look: BLANK, hyper: true,
    attacks: { ring: A({ swing: 'slam', wind: 1.2, active: 0.14, recover: 2.6, dmg: 0, range: 0, arc: 6.3, lunge: 0, max: 14, wave: { max: 11, speed: 8, dmg: 22 } }) },
  },
  // ───── 後三關的頭目 ─────
  moren: {
    name: '墨倫', hp: 1080, posture: 205, speed: 3.0, embers: 2200, aggro: 99, keep: 4.6, hyper: true,
    boss: { title: '擺渡人 墨倫', line: '「鐘舌？沉了。她付過船錢了。」', phase2: '「船上還有位子。你也坐下來，一起等。」' },
    look: { scale: 1.7, bulk: 0.95, skin: 0x7c9088, cloth: 0x24383c, armor: 0x4c5c58, trim: 0x8a8a5c, helm: 'hood', weapon: 'oar', robe: true, cape: 0x1c2c30, eye: 0x8affea },
    attacks: {
      pole: A({ swing: 'slashR', wind: 1.0, active: 0.24, recover: 0.8, dmg: 30, posture: 32, stamina: 34, range: 5.0, arc: 2.5, max: 5.6, lunge: 1.0, weight: 1.2, next: ['pole2', 0.65] }),
      pole2: A({ swing: 'slashL', wind: 0.72, active: 0.24, recover: 0.9, dmg: 30, posture: 32, stamina: 34, range: 5.0, arc: 2.5, lunge: 1.0, weight: 0 }),
      skim: A({ swing: 'sweep', wind: 1.05, active: 0.26, recover: 1.0, dmg: 32, posture: 34, stamina: 36, range: 5.2, arc: 3.6, low: true, max: 5.4 }),
      jab: A({ swing: 'thrust', wind: 0.95, active: 0.18, recover: 0.7, dmg: 32, posture: 32, stamina: 34, range: 5.0, arc: 0.6, lunge: 3.2, min: 3, max: 9, next: ['jab2', 0.55] }),
      jab2: A({ swing: 'thrust', wind: 0.6, active: 0.18, recover: 1.0, dmg: 32, posture: 32, stamina: 34, range: 5.0, arc: 0.6, lunge: 3.2, weight: 0 }),
      tide: A({ swing: 'row', wind: 1.0, active: 0.16, recover: 1.0, dmg: 28, posture: 26, stamina: 28, range: 0, lunge: 0, min: 4, max: 24, weight: 1.5, shot: { kind: 'tide', speed: 11 }, next: ['tide2', 0.6] }),
      tide2: A({ swing: 'row', wind: 0.8, active: 0.16, recover: 1.1, dmg: 28, posture: 26, stamina: 28, range: 0, lunge: 0, weight: 0, shot: { kind: 'tide', speed: 11 } }),
      drown: A({ swing: 'sink', wind: 2.0, active: 0.3, recover: 1.3, dmg: 44, posture: 48, stamina: 48, range: 3.0, arc: 6.3, lunge: 0, min: 4, max: 26, weight: 1.3, burrow: true, unblockable: true }),
      whirl: A({ swing: 'stir', wind: 1.9, active: 0.28, recover: 1.4, dmg: 42, posture: 44, stamina: 46, range: 4.4, arc: 6.3, lunge: 0, max: 9, phase: 2, weight: 1.4, pull: 2.7, unblockable: true }),
      triple: A({ swing: 'raise', wind: 1.3, active: 0.16, recover: 1.3, dmg: 28, posture: 26, stamina: 28, range: 0, lunge: 0, min: 5, max: 26, phase: 2, weight: 1.3, shot: { kind: 'tide', speed: 10, n: 3, spread: 0.5 } }),
    },
  },
  helga: {
    name: '赫爾嘉', hp: 1320, posture: 245, speed: 2.7, embers: 3000, aggro: 99, keep: 3.4, hyper: true,
    boss: { title: '鑄鐘匠 赫爾嘉', line: '「又一個來要鐘舌的。你知道它是用什麼做的嗎？」', phase2: '「我記得他們每一個人。每一個！只有我記得！」' },
    look: { scale: 1.78, bulk: 1.38, skin: 0x94705a, cloth: 0x40261e, armor: 0x54484a, trim: 0xb0702c, helm: 'horned', weapon: 'hammer', cape: 0x3a1a14, eye: 0xff6a20 },
    attacks: {
      left: A({ swing: 'slashL', wind: 1.0, active: 0.2, recover: 0.9, dmg: 36, posture: 40, stamina: 40, range: 4.0, arc: 2.6, max: 4.8, lunge: 1.6, weight: 1.3, next: ['right', 0.6] }),
      right: A({ swing: 'slashR', wind: 0.75, active: 0.2, recover: 1.0, dmg: 36, posture: 40, stamina: 40, range: 4.0, arc: 2.6, lunge: 1.6, weight: 0, next: ['forge', 0.4] }),
      forge: A({ swing: 'slam', wind: 1.35, active: 0.14, recover: 1.4, dmg: 50, posture: 56, stamina: 54, range: 4.0, arc: 1.1, lunge: 1.2, max: 5, wave: { max: 7, speed: 10, dmg: 24 } }),
      rush: A({ swing: 'charge', wind: 1.1, active: 0.5, recover: 1.4, dmg: 42, posture: 48, stamina: 46, range: 2.6, arc: 1.6, lunge: 11, min: 5, max: 16, weight: 1.6, unblockable: true }),
      fling: A({ swing: 'scoop', wind: 1.05, active: 0.14, recover: 1.0, dmg: 0, range: 0, lunge: 0, min: 4, max: 24, weight: 1.2, zones: { n: 3, r: 1.9, delay: 0.9, dmg: 28, linger: 4 } }),
      toll: A({ swing: 'raise', wind: 1.35, active: 0.14, recover: 1.6, dmg: 34, posture: 34, stamina: 36, range: 0, arc: 6.3, lunge: 0, max: 10, weight: 0.9, wave: { max: 13, speed: 10, dmg: 28, count: 2 } }),
      rift: A({ swing: 'plant', wind: 1.2, active: 0.14, recover: 1.4, dmg: 0, range: 0, lunge: 0, min: 2.5, max: 20, phase: 2, weight: 1.7, zones: { n: 5, r: 1.2, delay: 0.95, dmg: 32, lanes: 3, linger: 2.0 } }),
    },
  },
  nameless: {
    name: '無名', hp: 1380, posture: 215, speed: 3.9, embers: 0, aggro: 99, keep: 3, guard: 0.45, hyper: true,
    boss: { title: '初代守鐘人', line: '「別再往前了。這些都是別人託我保管的。」', phase2: '「歐恩。賽維爾。伊蓮。墨倫。……你看，我都還記得。」' },
    look: { scale: 1.2, bulk: 1.05, skin: 0xc8b8a4, cloth: 0x23242c, armor: 0x4a4a54, trim: 0xe8bc50, helm: 'hood', weapon: 'sword', shield: 'kite', cape: 0x17171f, eye: 0xffe49a },
    attacks: {
      a1: A({ swing: 'slashR', wind: 0.72, active: 0.14, recover: 0.55, dmg: 30, posture: 26, stamina: 26, range: 2.9, arc: 2.3, max: 3.6, lunge: 1.5, weight: 1.6, next: ['a2', 0.9] }),
      a2: A({ swing: 'slashL', wind: 0.55, active: 0.14, recover: 0.55, dmg: 30, posture: 26, stamina: 26, range: 2.9, arc: 2.3, lunge: 1.5, weight: 0, next: ['a3', 0.75] }),
      a3: A({ swing: 'overhead', wind: 0.8, active: 0.13, recover: 0.95, dmg: 40, posture: 40, stamina: 40, range: 3.0, arc: 1.2, lunge: 1.8, weight: 0 }),
      dash: A({ swing: 'thrust', wind: 0.85, active: 0.2, recover: 0.8, dmg: 36, posture: 34, stamina: 36, range: 3.0, arc: 0.7, lunge: 6, min: 4, max: 10, weight: 1.5 }),
      dive: A({ swing: 'leap', wind: 0.95, active: 0.4, recover: 1.0, dmg: 42, posture: 44, stamina: 44, range: 2.8, arc: 6.3, leap: true, unblockable: true, min: 5, max: 18, weight: 1.2, wave: { max: 5, speed: 10, dmg: 22 } }),
      mirror: A({ swing: 'stance', wind: 0.75, active: 1.6, recover: 0.7, dmg: 0, range: 0, lunge: 0, max: 6, weight: 1.1, stance: true }),
      riposte: A({ swing: 'thrust', wind: 0.6, active: 0.16, recover: 0.8, dmg: 40, posture: 40, stamina: 40, range: 3.4, arc: 0.9, lunge: 2.4, weight: 0 }),
      choir: A({ swing: 'salute', wind: 1.1, active: 0.14, recover: 1.9, dmg: 28, posture: 26, stamina: 26, range: 0, lunge: 0, min: 2, max: 24, weight: 1.2, clones: 3 }),
      // 第二階段：想起前面每一個人的招
      memReap: A({ swing: 'sweep', wind: 1.0, active: 0.22, recover: 0.9, dmg: 36, posture: 34, stamina: 36, range: 4.0, arc: 3.4, low: true, max: 4.6, phase: 2, weight: 1.1 }),
      memTide: A({ swing: 'row', wind: 1.05, active: 0.16, recover: 1.0, dmg: 32, posture: 28, stamina: 30, range: 0, lunge: 0, min: 4, max: 24, phase: 2, weight: 1, shot: { kind: 'tide', speed: 11, n: 3, spread: 0.55 } }),
      memToll: A({ swing: 'raise', wind: 1.4, active: 0.14, recover: 2.6, dmg: 34, posture: 34, stamina: 36, range: 0, arc: 6.3, lunge: 0, max: 14, phase: 2, weight: 1, wave: { max: 14, speed: 10.5, dmg: 28, count: 3 } }),
      memRift: A({ swing: 'plant', wind: 1.15, active: 0.14, recover: 1.3, dmg: 0, range: 0, lunge: 0, min: 3, max: 18, phase: 2, weight: 1, zones: { n: 5, r: 1.2, delay: 0.95, dmg: 34, lanes: 3 } }),
    },
  },
};
