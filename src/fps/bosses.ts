import type { EnemyAttack } from '../actors/defs';
import type { EnemyType } from '../levels/builder';

const A = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'swing' | 'wind'>): EnemyAttack =>
  ({ active: 0.14, recover: 0.9, dmg: 0, range: 0, arc: 6.3, posture: 14, stamina: 14, lunge: 0, min: 4, max: 34, weight: 1.2, ...a });

/** 近身招：玩家靠太近才會用，讓人不能貼著臉掃射。沒有格擋和翻滾，所以距離短、退得開 */
const M = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'swing' | 'wind' | 'dmg' | 'range'>): EnemyAttack =>
  ({ active: 0.18, recover: 0.9, arc: 2.2, posture: 20, stamina: 20, lunge: 1, min: 0, max: a.range + 0.8, weight: 1.2, ...a });

/**
 * 射擊模式的頭目招式表，完整而且獨立：這裡沒列的招，射擊模式就不會出。
 * 魂系版的招式在 actors/defs.ts。兩邊各改各的，互不影響。
 */
export const FPS_MOVES: Partial<Record<EnemyType, Record<string, EnemyAttack>>> = {
  // 掘墓者：什麼都往你身上丟，還會把人叫起來
  gravedigger: {
    swat: M({ swing: 'slashR', wind: 0.85, dmg: 26, range: 3.8, arc: 2.6 }),
    smash: M({ swing: 'slam', wind: 1.1, recover: 1.2, dmg: 36, range: 3.8, arc: 1.2, wave: { max: 6, speed: 10, dmg: 16 } }),
    leap: A({ swing: 'leap', wind: 1.05, active: 0.45, recover: 1.2, dmg: 34, range: 3.2, leap: true, unblockable: true, min: 7, max: 22, weight: 0.8, wave: { max: 7, speed: 11, dmg: 18 } }),
    graves: A({ swing: 'plant', wind: 1.1, phase: 2, weight: 1.4, zones: { n: 6, r: 1.9, delay: 0.95, dmg: 26 } }),
    toss: A({ swing: 'scoop', wind: 0.95, dmg: 24, weight: 1.6, shot: { kind: 'stone', speed: 15, n: 3, spread: 0.17 } }),
    furrow: A({ swing: 'overhead', wind: 1.0, max: 24, weight: 1.4, zones: { n: 9, r: 1.3, delay: 0.55, dmg: 26, lanes: 3 } }),
    rush: A({ swing: 'charge', wind: 0.95, active: 0.6, recover: 1.1, dmg: 32, range: 2.8, arc: 2, lunge: 12, min: 6, max: 22, weight: 1.3, unblockable: true }),
    wake: A({ swing: 'raise', wind: 1.4, recover: 1.2, weight: 0.8, summon: { type: 'husk', n: 2, max: 3 } }),
  },
  // 無旗騎士：衝鋒、扇形劍氣、下令放箭
  severin: {
    cut: M({ swing: 'slashR', wind: 0.75, recover: 0.6, dmg: 24, range: 3.0, next: ['cut2', 0.7] }),
    cut2: M({ swing: 'slashL', wind: 0.6, dmg: 24, range: 3.0, weight: 0 }),
    whirl: M({ swing: 'spin', wind: 1.05, active: 0.28, dmg: 30, range: 3.4, arc: 6.3, lunge: 2.4, unblockable: true, phase: 2 }),
    lance: A({ swing: 'salute', wind: 0.95, recover: 1.5, dmg: 20, phase: 2, weight: 1.6, shot: { kind: 'blade', speed: 19 }, volley: { count: 3, gap: 0.42 } }),
    ram: A({ swing: 'charge', wind: 0.9, active: 0.55, recover: 0.9, dmg: 30, range: 2.6, arc: 1.8, lunge: 13, min: 6, max: 22, weight: 1.4, unblockable: true }),
    fan: A({ swing: 'scoop', wind: 0.95, dmg: 22, weight: 1.5, shot: { kind: 'blade', speed: 14, n: 5, spread: 0.3 } }),
    rain: A({ swing: 'stars', wind: 1.1, weight: 1.3, zones: { n: 9, r: 1.5, delay: 1.0, dmg: 22 } }),
    squad: A({ swing: 'raise', wind: 1.3, weight: 0.7, phase: 2, summon: { type: 'archer', n: 2, max: 2 } }),
  },
  // 敲鐘者：整圈的光、連發的光
  elaine: {
    arc: M({ swing: 'slashR', wind: 0.85, dmg: 28, range: 3.6, arc: 2.6 }),
    toll: A({ swing: 'slam', wind: 1.15, recover: 1.3, dmg: 0, min: 0, max: 14, weight: 1, wave: { max: 15, speed: 10, dmg: 22, count: 1 } }),
    blink: A({ swing: 'spin', wind: 0.95, active: 0.42, dmg: 28, range: 3.5, lunge: 1.4, min: 7, weight: 1.1, blink: true }),
    tolls: A({ swing: 'raise', wind: 1.4, recover: 3.0, min: 0, max: 20, phase: 2, weight: 1.2, wave: { max: 17, speed: 10.5, dmg: 22, count: 3 } }),
    sigils: A({ swing: 'kneel', wind: 1.05, phase: 2, weight: 1.3, zones: { n: 8, r: 1.9, delay: 1.0, dmg: 26 } }),
    ring: A({ swing: 'cast', wind: 1.05, dmg: 18, weight: 1.2, shot: { kind: 'orb', speed: 7, n: 12, spread: 0.5236 } }),
    stream: A({ swing: 'thrust', wind: 0.95, recover: 2.0, dmg: 13, weight: 1.4, shot: { kind: 'orb', speed: 13, homing: 0.7 }, volley: { count: 7, gap: 0.2 } }),
  },
  // 擺渡人：水柱、水彈、放燈籠
  moren: {
    pole: M({ swing: 'slashR', wind: 0.95, active: 0.24, dmg: 28, range: 4.6, arc: 2.5 }),
    skim: M({ swing: 'sweep', wind: 1.0, active: 0.24, dmg: 30, range: 4.8, arc: 3.6, low: true }),
    tide: A({ swing: 'row', wind: 1.0, dmg: 26, weight: 1.4, shot: { kind: 'tide', speed: 12 } }),
    drown: A({ swing: 'sink', wind: 2.0, active: 0.3, recover: 1.3, dmg: 40, range: 2.8, weight: 1, burrow: true, unblockable: true }),
    whirl: A({ swing: 'stir', wind: 1.9, active: 0.28, recover: 1.4, dmg: 38, range: 4.4, min: 0, max: 10, phase: 2, weight: 1.3, pull: 2.4, unblockable: true }),
    triple: A({ swing: 'raise', wind: 1.2, recover: 1.3, dmg: 26, phase: 2, weight: 1.4, shot: { kind: 'tide', speed: 11, n: 3, spread: 0.5 } }),
    geyser: A({ swing: 'cast', wind: 1.0, weight: 1.3, zones: { n: 8, r: 1.6, delay: 0.95, dmg: 26 } }),
    lob: A({ swing: 'scoop', wind: 0.95, dmg: 22, weight: 1.4, shot: { kind: 'glob', speed: 14, n: 4, spread: 0.2 } }),
    lamps: A({ swing: 'kneel', wind: 1.3, weight: 0.8, summon: { type: 'jelly', n: 2, max: 3 } }),
  },
  // 鑄鐘匠：噴火星、甩渣塊
  helga: {
    swing: M({ swing: 'slashL', wind: 0.95, active: 0.2, dmg: 34, range: 3.9, arc: 2.6 }),
    forge: M({ swing: 'slam', wind: 1.25, recover: 1.3, dmg: 46, range: 3.9, arc: 1.2, wave: { max: 8, speed: 10, dmg: 24 } }),
    rush: A({ swing: 'charge', wind: 1.05, active: 0.6, recover: 1.4, dmg: 40, range: 2.6, arc: 1.7, lunge: 14, min: 6, max: 24, weight: 1.3, unblockable: true }),
    rift: A({ swing: 'plant', wind: 1.15, recover: 1.3, max: 24, phase: 2, weight: 1.6, zones: { n: 8, r: 1.2, delay: 0.9, dmg: 30, lanes: 3, linger: 2 } }),
    spray: A({ swing: 'cast', wind: 1.05, recover: 2.1, dmg: 15, weight: 1.5, shot: { kind: 'ember', speed: 17 }, volley: { count: 9, gap: 0.14 } }),
    slagfall: A({ swing: 'overhead', wind: 1.1, dmg: 30, weight: 1.3, shot: { kind: 'stone', speed: 14, n: 5, spread: 0.18 } }),
    dross: A({ swing: 'kneel', wind: 1.3, weight: 0.8, summon: { type: 'slaglet', n: 3, max: 4 } }),
  },
  // 初代守鐘人：連你的槍也學會了
  nameless: {
    cut: M({ swing: 'slashR', wind: 0.72, recover: 0.55, dmg: 28, range: 2.9, next: ['cut2', 0.8] }),
    cut2: M({ swing: 'slashL', wind: 0.6, dmg: 28, range: 2.9, weight: 0 }),
    // 架勢中別開槍：打到他就會被一輪子彈還回來
    mirror: A({ swing: 'stance', wind: 0.8, active: 1.6, recover: 0.7, min: 0, max: 26, weight: 0.9, stance: true }),
    riposte: A({ swing: 'thrust', wind: 0.6, recover: 1.2, dmg: 9, weight: 0, shot: { kind: 'bolt', speed: 30 }, volley: { count: 8, gap: 0.07 } }),
    choir: A({ swing: 'salute', wind: 1.05, recover: 1.9, dmg: 26, weight: 1, clones: 3 }),
    memFurrow: A({ swing: 'plant', wind: 1.1, recover: 1.2, max: 24, phase: 2, weight: 1.1, zones: { n: 9, r: 1.2, delay: 0.7, dmg: 28, lanes: 3 } }),
    memTide: A({ swing: 'row', wind: 1.0, dmg: 28, phase: 2, weight: 1.1, shot: { kind: 'tide', speed: 12, n: 3, spread: 0.55 } }),
    memToll: A({ swing: 'raise', wind: 1.3, recover: 2.6, min: 0, max: 18, phase: 2, weight: 1, wave: { max: 16, speed: 10.5, dmg: 26, count: 3 } }),
    gun: A({ swing: 'cast', wind: 0.9, recover: 1.9, dmg: 9, weight: 1.8, shot: { kind: 'bolt', speed: 27 }, volley: { count: 12, gap: 0.1 } }),
    toss: A({ swing: 'scoop', wind: 0.9, dmg: 24, weight: 1.1, shot: { kind: 'stone', speed: 16, n: 3, spread: 0.2 } }),
    step: A({ swing: 'spin', wind: 0.8, active: 0.3, recover: 0.7, dmg: 30, range: 3.4, lunge: 1.4, min: 6, weight: 1.2, blink: true }),
  },
};
