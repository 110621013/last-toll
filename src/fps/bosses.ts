import type { EnemyAttack } from '../actors/defs';
import type { EnemyType } from '../levels/builder';

const A = (a: Partial<EnemyAttack> & Pick<EnemyAttack, 'swing' | 'wind'>): EnemyAttack =>
  ({ active: 0.14, recover: 0.9, dmg: 0, range: 0, arc: 6.3, posture: 14, stamina: 14, lunge: 0, min: 4, max: 34, weight: 1.2, ...a });

/**
 * 射擊模式專用的頭目招式。玩家都站在遠處，原本的近戰招沒機會用，所以每個頭目補一套遠距離的打法。
 * 一般模式不會用到這裡的任何東西。
 */
export const FPS_MOVES: Partial<Record<EnemyType, Record<string, EnemyAttack>>> = {
  // 掘墓者：什麼都往你身上丟，還會把人叫起來
  gravedigger: {
    toss: A({ swing: 'scoop', wind: 0.95, dmg: 24, weight: 1.6, shot: { kind: 'stone', speed: 15, n: 3, spread: 0.17 } }),
    furrow: A({ swing: 'overhead', wind: 1.0, max: 24, weight: 1.4, zones: { n: 9, r: 1.3, delay: 0.55, dmg: 26, lanes: 3 } }),
    rush: A({ swing: 'charge', wind: 0.95, active: 0.6, recover: 1.1, dmg: 32, range: 2.8, arc: 2, lunge: 12, min: 6, max: 22, weight: 1.3, unblockable: true }),
    wake: A({ swing: 'raise', wind: 1.4, recover: 1.2, weight: 0.8, summon: { type: 'husk', n: 2, max: 3 } }),
  },
  // 無旗騎士：衝鋒、扇形劍氣、下令放箭
  severin: {
    ram: A({ swing: 'charge', wind: 0.9, active: 0.55, recover: 0.9, dmg: 30, range: 2.6, arc: 1.8, lunge: 13, min: 6, max: 22, weight: 1.4, unblockable: true }),
    fan: A({ swing: 'scoop', wind: 0.95, dmg: 22, weight: 1.5, shot: { kind: 'blade', speed: 14, n: 5, spread: 0.3 } }),
    rain: A({ swing: 'stars', wind: 1.1, weight: 1.3, zones: { n: 9, r: 1.5, delay: 1.0, dmg: 22 } }),
    squad: A({ swing: 'raise', wind: 1.3, weight: 0.7, phase: 2, summon: { type: 'archer', n: 2, max: 2 } }),
  },
  // 敲鐘者：整圈的光、連發的光
  elaine: {
    ring: A({ swing: 'cast', wind: 1.05, dmg: 18, weight: 1.2, shot: { kind: 'orb', speed: 7, n: 12, spread: 0.5236 } }),
    stream: A({ swing: 'thrust', wind: 0.95, recover: 2.0, dmg: 13, weight: 1.4, shot: { kind: 'orb', speed: 13, homing: 0.7 }, volley: { count: 7, gap: 0.2 } }),
  },
  // 擺渡人：水柱、水彈、放燈籠
  moren: {
    geyser: A({ swing: 'cast', wind: 1.0, weight: 1.3, zones: { n: 8, r: 1.6, delay: 0.95, dmg: 26 } }),
    lob: A({ swing: 'scoop', wind: 0.95, dmg: 22, weight: 1.4, shot: { kind: 'glob', speed: 14, n: 4, spread: 0.2 } }),
    lamps: A({ swing: 'kneel', wind: 1.3, weight: 0.8, summon: { type: 'jelly', n: 2, max: 3 } }),
  },
  // 鑄鐘匠：噴火星、甩渣塊
  helga: {
    spray: A({ swing: 'cast', wind: 1.05, recover: 2.1, dmg: 15, weight: 1.5, shot: { kind: 'ember', speed: 17 }, volley: { count: 9, gap: 0.14 } }),
    slagfall: A({ swing: 'overhead', wind: 1.1, dmg: 30, weight: 1.3, shot: { kind: 'stone', speed: 14, n: 5, spread: 0.18 } }),
    dross: A({ swing: 'kneel', wind: 1.3, weight: 0.8, summon: { type: 'slaglet', n: 3, max: 4 } }),
  },
  // 初代守鐘人：連你的槍也學會了
  nameless: {
    gun: A({ swing: 'cast', wind: 0.9, recover: 1.9, dmg: 9, weight: 1.8, shot: { kind: 'bolt', speed: 27 }, volley: { count: 12, gap: 0.1 } }),
    toss: A({ swing: 'scoop', wind: 0.9, dmg: 24, weight: 1.1, shot: { kind: 'stone', speed: 16, n: 3, spread: 0.2 } }),
    step: A({ swing: 'spin', wind: 0.8, active: 0.3, recover: 0.7, dmg: 30, range: 3.4, lunge: 1.4, min: 6, weight: 1.2, blink: true }),
  },
};
