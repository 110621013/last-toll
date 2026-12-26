import type { EnemyType } from '../levels/builder';
import type { SwingName } from './poses';
import type { Look } from './rig';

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
  shot?: { kind: 'arrow' | 'orb' | 'blade'; speed: number; homing?: number; n?: number; spread?: number };
  /** 在玩家腳下生成延遲爆發的圈 */
  zones?: { n: number; r: number; delay: number; dmg: number };
  blink?: boolean;
  /** 連段：打完有機率接下一招 */
  next?: [string, number];
}
export interface EnemyDef {
  name: string; look: Look; hp: number; posture: number; speed: number; embers: number;
  aggro: number; keep: number; ranged?: boolean; guard?: number;
  /** 霸體：只有崩架才會停下 */
  hyper?: boolean; boss?: { title: string; line: string; phase2: string };
  attacks: Record<string, EnemyAttack>;
}
/** 玩家該怎麼應對。guard 金：可格擋；jump 藍：跳；dodge 紅：擋不住，要翻滾或離開 */
export type Tell = 'guard' | 'jump' | 'dodge';
export const TELL_COLOR: Record<Tell, number> = { guard: 0xffc860, jump: 0x4cc8ff, dodge: 0xff3a28 };
export const tellOf = (a: EnemyAttack): Tell => (a.unblockable || a.zones ? 'dodge' : a.low || (a.wave && !a.range) ? 'jump' : 'guard');
/** 閃光到出手固定間隔這麼久（秒），所有敵人都一樣，看到閃光就能照同一個節奏反應 */
export const CUE = 0.34;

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
    boss: { title: '掘墓者 歐恩', line: '「躺好……拜託你們，躺好……」', phase2: '「我已經……埋過你們了啊！」' },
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
    boss: { title: '無旗騎士 賽維爾', line: '「旗已經折了。你還要我讓開嗎？」', phase2: '「那就讓這把火，替我們撤退。」' },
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
    name: '伊蓮', hp: 940, posture: 200, speed: 3.2, embers: 0, aggro: 99, keep: 4, hyper: true,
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
};
