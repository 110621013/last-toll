/** 手感數值集中在這裡，調難度先改這個檔 */
export const PLAYER = {
  hp: 105, stamina: 100, posture: 100, atk: 0.9, flasks: 3, healAmount: 50,
  walk: 2.2, run: 4.7, sprint: 6.9, guardWalk: 2.0,
  gravity: 21, jumpSpeed: 7.4, radius: 0.36,
  staminaRegen: 42, staminaDelay: 0.55, guardRegenMul: 0.35,
  postureRegen: 16, postureDelay: 1.8,
  rollCost: 17, rollTime: 0.62, rollSpeed: 8.4, rollIFrame: [0.03, 0.4] as const,
  jumpCost: 10, sprintCost: 11,
  perfectGuard: 0.18, perfectPosture: 42, guardArc: 1.35,
  counterWindow: 0.55,
  /** 重攻擊舉劍超過這麼久後，不會被架式傷害低於 armorMax 的攻擊打斷（仍會扣血） */
  armorFrom: 0.2, armorMax: 24,
  /** 小怪被打斷後，這段時間內不會再被打斷（秒）。避免無限連到死 */
  poiseHeavy: 3.2, poiseLight: 1.6, lightCuts: 2,
};
export interface PlayerAttack { swing: 'slashR' | 'slashL' | 'overhead' | 'thrust' | 'slam' | 'sweep' | 'scoop' | 'row' | 'bash' | 'cast'; wind: number; active: number; recover: number; dmg: number; posture: number; cost: number; range: number; arc: number; lunge: number; knock: number }
export const PLAYER_ATTACKS = {
  light1: { swing: 'slashR', wind: 0.17, active: 0.13, recover: 0.36, dmg: 20, posture: 15, cost: 13, range: 2.35, arc: 2.5, lunge: 0.7, knock: 1.6 },
  light2: { swing: 'slashL', wind: 0.15, active: 0.13, recover: 0.36, dmg: 21, posture: 15, cost: 13, range: 2.35, arc: 2.5, lunge: 0.7, knock: 1.6 },
  light3: { swing: 'overhead', wind: 0.24, active: 0.12, recover: 0.5, dmg: 30, posture: 24, cost: 16, range: 2.5, arc: 1.5, lunge: 1.0, knock: 2.6 },
  heavy: { swing: 'overhead', wind: 0.46, active: 0.12, recover: 0.62, dmg: 38, posture: 38, cost: 29, range: 2.6, arc: 1.5, lunge: 1.4, knock: 3.4 },
  counter: { swing: 'slashR', wind: 0.2, active: 0.14, recover: 0.5, dmg: 36, posture: 60, cost: 18, range: 2.5, arc: 2.4, lunge: 1.0, knock: 3.4 },
  jump: { swing: 'overhead', wind: 0.14, active: 0.2, recover: 0.42, dmg: 34, posture: 34, cost: 18, range: 2.5, arc: 1.7, lunge: 0.6, knock: 3 },
  dash: { swing: 'thrust', wind: 0.18, active: 0.14, recover: 0.5, dmg: 27, posture: 22, cost: 16, range: 2.9, arc: 0.9, lunge: 2.4, knock: 2.6 },
} satisfies Record<string, PlayerAttack>;
export type PlayerAttackName = keyof typeof PLAYER_ATTACKS;

/**
 * 難度。normal 就是原本的數值，改這裡不會動到招式表。
 * 刻意不改前搖和閃光時間：同一招在每個難度的節奏都一樣，練起來的反應不會白費。
 */
export const DIFFICULTY = {
  easy: { name: '簡易', text: '受到的傷害較低，敵人連段較少、間隔較長，也不會圍攻', dmg: 0.6, drain: 0.75, hp: 0.85, wait: 2.6, combo: 0.5, attackers: 1, phase2: 0.5, perfect: 0.08 },
  normal: { name: '中等', text: '原本的難度', dmg: 1, drain: 1, hp: 1, wait: 1, combo: 1, attackers: 2, phase2: 0.5, perfect: 0 },
  hard: { name: '困難', text: '傷害更高，敵人更耐打、連段更多，頭目提早進入第二階段', dmg: 1.4, drain: 1.2, hp: 1.2, wait: 0.3, combo: 1.35, attackers: 3, phase2: 0.7, perfect: 0 },
} as const;
export type Difficulty = keyof typeof DIFFICULTY;

/** 一般模式的小怪傷害：每關的倍率，以及個別調整。射擊模式不套用。目標是普通玩家每關死幾次才走到頭目，用 e2e/deaths.py 量 */
export const MOB_DMG = [1.2, 1.1, 0.95, 0.9, 0.5, 0.5];
export const MOB_DMG_OF: Record<string, number> = { slag: 0.6, slaglet: 0.6 };

/** 一般模式的敵人血量與架式倍率，招式表的數字不動。使用者要求戰鬥時間至少是原本的兩倍 */
export const SOUL_HP = { mob: 2, boss: 1.5 };
/** 個別調整 [血量, 架式]，沒列的小怪是 [2, 1.6]、頭目是 [1.5, 1.25]。同樣倍率打起來差很多：有殼的靠架式、會分裂的靠數量 */
export const SOUL_HP_OF: Record<string, [number, number]> = { husk: [2.8, 1.6], knight: [2.3, 1.6], acolyte: [3.2, 1.6], crab: [1.6, 1.15], slag: [3.1, 1.8], slaglet: [2.4, 1.6], gravedigger: [1.9, 1.35], helga: [1.95, 1.4], nameless: [1.25, 1.1] };

/** 射擊模式的滑鏟：衝刺中按下，朝移動方向滑出去，途中可以開槍、換彈、跳起 */
export const SLIDE = { time: 0.85, from: 12, to: 4.2, cost: 14, rest: 0.45 };

/** 玩家的成長，一般與射擊模式共用。每點能力的加成，以及每顆磨刃石的攻擊倍率 */
export const GROWTH = { vig: 9, end: 5, str: 0.05, stone: 0.08, heal: 2 };
/** 遞減：前 10 點全額，11～20 點一半，之後四分之一。等級可以一直升，但不會強到沒有挑戰 */
export const soft = (n: number) => Math.min(n, 10) + Math.min(Math.max(0, n - 10), 10) * 0.5 + Math.max(0, n - 20) * 0.25;
/** 能力值換算成實際數值，不含符文 */
export const statsOf = (s: { vig: number; end: number; str: number; stones: number }) => ({ hp: Math.round(PLAYER.hp + soft(s.vig) * GROWTH.vig), stamina: Math.round(PLAYER.stamina + soft(s.end) * GROWTH.end), atk: PLAYER.atk * (1 + soft(s.str) * GROWTH.str + s.stones * GROWTH.stone), heal: Math.round(PLAYER.healAmount + soft(s.vig) * GROWTH.heal) });

export const levelCost = (lv: number) => Math.round(90 + lv * 55 + lv * lv * 6);

/** 用鍵盤轉視角的速度（弧度／秒），會再乘上靈敏度設定 */
export const KEY_TURN = 2.3;

/** 預設鍵位（KeyboardEvent.code，滑鼠為 Mouse0～4；3 是側鍵靠後、4 是側鍵靠前）。玩家可在設定裡改，每個動作最多兩個鍵 */
export const KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  roll: ['ShiftLeft'], slide: ['KeyC'], jump: ['Space'], guard: ['KeyR', 'Mouse3'],
  lock: ['Mouse1', 'KeyQ'], heal: ['KeyE'], interact: ['KeyF'],
  light: ['Mouse0', 'KeyJ'], heavy: ['Mouse2', 'KeyK'],
  menu: ['Tab'],
  camLeft: ['KeyU'], camRight: ['KeyI'],
} as const;
export type Action = keyof typeof KEYS;
export type Bindings = Record<Action, string[]>;
export const defaultKeys = (): Bindings => Object.fromEntries(Object.entries(KEYS).map(([a, k]) => [a, [...k]])) as Bindings;
