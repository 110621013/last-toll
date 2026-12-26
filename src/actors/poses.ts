export type Joint = 'hips' | 'spine' | 'head' | 'shR' | 'elR' | 'wrR' | 'shL' | 'elL' | 'wrL' | 'thR' | 'knR' | 'thL' | 'knL';
export const JOINTS: Joint[] = ['hips', 'spine', 'head', 'shR', 'elR', 'wrR', 'shL', 'elL', 'wrL', 'thR', 'knR', 'thL', 'knL'];
/** 每個關節的旋轉 [x, y, z]（弧度，順序 YXZ）。y = 身體下沉量，tilt = 整個人前後傾倒 */
export type Pose = Partial<Record<Joint, readonly [number, number, number]>> & { y?: number; tilt?: number };

/** 站姿。之後所有姿勢都疊在這上面 */
export const BASE: Pose = {
  spine: [0.08, 0.25, 0], head: [-0.02, -0.22, 0],
  shR: [-0.25, 0, -0.22], elR: [-0.65, 0, 0], wrR: [0.55, 0, 0],
  shL: [-0.55, -0.15, 0.25], elL: [-1.25, 0, 0],
  thR: [0.18, 0, -0.08], knR: [0.18, 0, 0], thL: [-0.22, 0, 0.08], knL: [0.2, 0, 0], y: -0.03,
};
export const GUARD: Pose = {
  spine: [0.16, -0.45, 0], head: [0, 0.42, 0], shL: [-1.25, -0.5, 0.1], elL: [-0.9, 0, 0], wrL: [0, 0.35, 0],
  shR: [0.1, 0, -0.35], elR: [-0.9, 0, 0], thR: [0.35, 0, -0.1], knR: [0.35, 0, 0], thL: [-0.5, 0, 0.1], knL: [0.5, 0, 0], y: -0.09,
};
export const POSES = {
  guard: GUARD,
  guardHit: { ...GUARD, spine: [-0.12, -0.3, 0], shL: [-0.95, -0.4, 0.1], y: -0.12 } as Pose,
  stagger: { spine: [-0.4, -0.35, 0.1], head: [-0.3, 0.2, 0], shR: [0.4, 0, -0.9], shL: [0.3, 0, 0.9], elL: [-0.5, 0, 0], thR: [0.5, 0, 0], knR: [0.4, 0, 0], y: -0.08 } as Pose,
  broken: { spine: [0.65, 0, 0], head: [0.45, 0, 0], shR: [-0.35, 0, -0.35], elR: [-0.2, 0, 0], shL: [-0.35, 0, 0.35], elL: [-0.2, 0, 0], thR: [0.15, 0, 0], knR: [1.75, 0, 0], thL: [-1.4, 0, 0], knL: [1.5, 0, 0], y: -0.45 } as Pose,
  dead: { tilt: -1.5, spine: [0.1, 0.2, 0], head: [-0.2, 0.5, 0], shR: [-0.3, 0, -1.1], elR: [-0.3, 0, 0], shL: [-0.2, 0, 1.0], elL: [-0.5, 0, 0], thR: [-0.2, 0, -0.2], knR: [0.5, 0, 0], thL: [0, 0, 0.15], knL: [0.2, 0, 0] } as Pose,
  jump: { spine: [0.2, 0.2, 0], shR: [-0.5, 0, -0.8], shL: [-0.7, 0, 0.8], thR: [-0.4, 0, 0], knR: [1.1, 0, 0], thL: [-1.0, 0, 0], knL: [1.2, 0, 0] } as Pose,
  roll: { spine: [1.0, 0, 0], head: [0.7, 0, 0], shR: [-1.0, 0, -0.2], elR: [-1.5, 0, 0], shL: [-1.0, 0, 0.2], elL: [-1.5, 0, 0], thR: [-1.9, 0, 0], knR: [2.1, 0, 0], thL: [-1.9, 0, 0], knL: [2.1, 0, 0], y: -0.35 } as Pose,
  heal: { spine: [-0.1, 0.1, 0], head: [-0.4, 0, 0], shL: [-2.0, 0.3, 0.2], elL: [-1.7, 0, 0], shR: [0, 0, -0.2] } as Pose,
  rest: { spine: [0.35, 0, 0], head: [0.2, 0, 0], shR: [-0.7, 0, -0.1], elR: [-0.5, 0, 0], shL: [-0.7, 0, 0.1], elL: [-0.6, 0, 0], thR: [-0.2, 0, 0], knR: [2.0, 0, 0], thL: [-1.5, 0, 0], knL: [1.5, 0, 0], y: -0.45 } as Pose,
  roar: { spine: [-0.45, 0, 0], head: [-0.5, 0, 0], shR: [-0.4, 0, -1.3], elR: [-0.5, 0, 0], shL: [-0.4, 0, 1.3], elL: [-0.5, 0, 0], thR: [0.3, 0, -0.2], thL: [-0.3, 0, 0.2], y: -0.08 } as Pose,
};

/** 一次揮擊 = 預備姿勢 → 出手姿勢。時間由攻擊資料的 wind / active / recover 決定，所以畫面和判定必定同步 */
export interface Swing { wind: Pose; hit: Pose; spin?: number }
const legsF: Pose = { thR: [0.55, 0, -0.1], knR: [0.3, 0, 0], thL: [-0.75, 0, 0.1], knL: [0.65, 0, 0], y: -0.13 };
const legsB: Pose = { thR: [0.05, 0, -0.1], knR: [0.4, 0, 0], thL: [-0.35, 0, 0.1], knL: [0.2, 0, 0], y: -0.06 };

export const SWINGS = {
  slashR: {
    wind: { ...legsB, spine: [0, -0.95, 0], head: [0, 0.8, 0], shR: [-1.3, -1.15, -0.2], elR: [-0.7, 0, 0], wrR: [0.7, 0, 0] },
    hit: { ...legsF, spine: [0.2, 0.75, 0], head: [0, -0.6, 0], shR: [-1.2, 0.85, 0], elR: [-0.15, 0, 0], wrR: [1.5, 0, 0], shL: [0.2, 0, 0.6] },
  },
  slashL: {
    wind: { ...legsB, spine: [0.05, 0.9, 0], head: [0, -0.75, 0], shR: [-1.35, 1.0, 0], elR: [-1.0, 0, 0], wrR: [0.9, 0, 0] },
    hit: { ...legsF, spine: [0.15, -0.8, 0], head: [0, 0.65, 0], shR: [-1.25, -1.0, -0.2], elR: [-0.1, 0, 0], wrR: [1.45, 0, 0] },
  },
  overhead: {
    wind: { ...legsB, spine: [-0.3, -0.2, 0], head: [0.1, 0.15, 0], shR: [-2.75, 0, -0.1], elR: [-0.9, 0, 0], wrR: [0.1, 0, 0] },
    hit: { ...legsF, spine: [0.6, 0.15, 0], head: [-0.4, 0, 0], shR: [-0.75, 0.15, 0], elR: [-0.1, 0, 0], wrR: [1.35, 0, 0], shL: [0.4, 0, 0.5] },
  },
  slam: {
    wind: { ...legsB, spine: [-0.45, 0, 0], head: [0.2, 0, 0], shR: [-2.9, 0.25, 0], elR: [-0.6, 0, 0], wrR: [0.2, 0, 0], shL: [-2.9, -0.25, 0], elL: [-0.6, 0, 0] },
    hit: { ...legsF, spine: [0.85, 0, 0], head: [-0.6, 0, 0], shR: [-0.8, 0.3, 0], elR: [-0.1, 0, 0], wrR: [1.45, 0, 0], shL: [-0.8, -0.4, 0], elL: [-0.1, 0, 0], y: -0.25 },
  },
  thrust: {
    wind: { ...legsB, spine: [0.05, -0.8, 0], head: [0, 0.7, 0], shR: [0.55, 0, -0.25], elR: [-1.7, 0, 0], wrR: [1.2, 0, 0] },
    hit: { ...legsF, spine: [0.3, 0.55, 0], head: [-0.2, -0.45, 0], shR: [-1.45, -0.3, 0], elR: [-0.05, 0, 0], wrR: [1.5, 0, 0] },
  },
  sweep: {
    wind: { ...legsB, spine: [0.35, -1.15, 0], head: [-0.2, 0.9, 0], shR: [-0.7, -1.1, 0], elR: [-0.4, 0, 0], wrR: [0.9, 0, 0], y: -0.2 },
    hit: { ...legsF, spine: [0.55, 1.0, 0], head: [-0.3, -0.8, 0], shR: [-0.75, 0.9, 0], elR: [-0.1, 0, 0], wrR: [1.2, 0, 0], y: -0.3 },
  },
  spin: {
    wind: { ...legsB, spine: [0.1, -1.1, 0], head: [0, 0.8, 0], shR: [-1.35, -1.2, 0], elR: [-0.3, 0, 0], wrR: [1.3, 0, 0], y: -0.12 },
    hit: { ...legsF, spine: [0.15, 0.6, 0], shR: [-1.4, 0.3, 0], elR: [-0.1, 0, 0], wrR: [1.5, 0, 0], shL: [-0.9, 0, 1.0], y: -0.12 }, spin: Math.PI * 2,
  },
  bash: {
    wind: { ...legsB, spine: [0.1, 0.85, 0], head: [0, -0.7, 0], shL: [-0.7, 0.5, 0.4], elL: [-1.8, 0, 0] },
    hit: { ...legsF, spine: [0.35, -0.75, 0], head: [-0.1, 0.6, 0], shL: [-1.5, -0.2, 0], elL: [-0.35, 0, 0] },
  },
  shoot: {
    wind: { ...legsB, spine: [0, -1.1, 0], head: [0, 1.05, 0], shL: [-1.5, 1.05, 0], elL: [0, 0, 0], shR: [-1.45, 0.5, 0], elR: [-2.1, 0, 0] },
    hit: { ...legsB, spine: [-0.05, -1.1, 0], head: [0, 1.05, 0], shL: [-1.5, 1.05, 0], elL: [0, 0, 0], shR: [-1.2, -0.6, -0.4], elR: [-1.5, 0, 0] },
  },
  cast: {
    wind: { ...legsB, spine: [-0.25, 0, 0], head: [-0.2, 0, 0], shR: [-2.6, 0, -0.3], elR: [-0.4, 0, 0], wrR: [0, 0, 0], shL: [-1.3, -0.3, 0.3], elL: [-0.6, 0, 0] },
    hit: { ...legsF, spine: [0.3, 0, 0], head: [-0.2, 0, 0], shR: [-1.5, 0, 0], elR: [-0.1, 0, 0], wrR: [0.4, 0, 0], shL: [-1.4, 0, 0.3], elL: [-0.1, 0, 0] },
  },
} satisfies Record<string, Swing>;
export type SwingName = keyof typeof SWINGS;
