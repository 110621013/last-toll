/** 手感數值集中在這裡，調難度先改這個檔 */
export const PLAYER = {
  hp: 120, stamina: 100, posture: 100, atk: 1, flasks: 3, healAmount: 65,
  walk: 2.2, run: 4.7, sprint: 6.9, guardWalk: 2.0,
  gravity: 21, jumpSpeed: 7.4, radius: 0.36,
  staminaRegen: 42, staminaDelay: 0.55, guardRegenMul: 0.35,
  postureRegen: 16, postureDelay: 1.8,
  rollCost: 17, rollTime: 0.62, rollSpeed: 8.4, rollIFrame: [0.03, 0.4] as const,
  jumpCost: 10, sprintCost: 11,
  perfectGuard: 0.18, perfectPosture: 42, guardArc: 1.35,
  counterWindow: 0.55,
};
export interface PlayerAttack { swing: 'slashR' | 'slashL' | 'overhead' | 'thrust'; wind: number; active: number; recover: number; dmg: number; posture: number; cost: number; range: number; arc: number; lunge: number; knock: number }
export const PLAYER_ATTACKS = {
  light1: { swing: 'slashR', wind: 0.17, active: 0.13, recover: 0.36, dmg: 20, posture: 15, cost: 13, range: 2.35, arc: 2.5, lunge: 0.7, knock: 1.6 },
  light2: { swing: 'slashL', wind: 0.15, active: 0.13, recover: 0.36, dmg: 21, posture: 15, cost: 13, range: 2.35, arc: 2.5, lunge: 0.7, knock: 1.6 },
  light3: { swing: 'overhead', wind: 0.24, active: 0.12, recover: 0.5, dmg: 30, posture: 24, cost: 16, range: 2.5, arc: 1.5, lunge: 1.0, knock: 2.6 },
  heavy: { swing: 'overhead', wind: 0.44, active: 0.12, recover: 0.55, dmg: 42, posture: 38, cost: 25, range: 2.6, arc: 1.5, lunge: 1.4, knock: 3.4 },
  counter: { swing: 'slashR', wind: 0.2, active: 0.14, recover: 0.5, dmg: 36, posture: 60, cost: 18, range: 2.5, arc: 2.4, lunge: 1.0, knock: 3.4 },
  jump: { swing: 'overhead', wind: 0.14, active: 0.2, recover: 0.42, dmg: 34, posture: 34, cost: 18, range: 2.5, arc: 1.7, lunge: 0.6, knock: 3 },
  dash: { swing: 'thrust', wind: 0.18, active: 0.14, recover: 0.5, dmg: 27, posture: 22, cost: 16, range: 2.9, arc: 0.9, lunge: 2.4, knock: 2.6 },
} satisfies Record<string, PlayerAttack>;
export type PlayerAttackName = keyof typeof PLAYER_ATTACKS;

export const levelCost = (lv: number) => Math.round(90 + lv * 55 + lv * lv * 6);

/** 用鍵盤轉視角的速度（弧度／秒），會再乘上靈敏度設定 */
export const KEY_TURN = 2.3;

/** 鍵位（KeyboardEvent.code）。同一動作可以放多個鍵 */
export const KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  roll: ['ShiftLeft', 'KeyC'], jump: ['Space'], guard: ['KeyE'],
  lock: ['KeyQ', 'Mouse1'], heal: ['KeyR'], interact: ['KeyF'],
  light: ['Mouse0', 'KeyJ'], heavy: ['Mouse2', 'KeyK', 'KeyV'],
  camLeft: ['KeyU'], camRight: ['KeyI'],
} as const;
export type Action = keyof typeof KEYS;
