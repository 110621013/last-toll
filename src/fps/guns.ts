/** ?fps 模式的槍。角度單位是度，時間是秒，傷害會再乘玩家的攻擊倍率 */
export type GunId = 'ak' | 'm4';
export interface GunDef {
  name: string; desc: string; trait: string; weak: string;
  rpm: number; mag: number; dmg: number; head: number; posture: number;
  reload: number; draw: number;
  /** 基本擴散、每發增加、上限；移動與空中另外加 */
  spread: { base: number; shot: number; max: number; move: number };
  /** 每一發的後座 [往上, 往右]，打完清單後在 loop 之後循環。固定彈道，可以練壓槍 */
  recoil: [number, number][]; loop: number;
  /** 畫面回正的速度 */ settle: number;
  /** 槍身後退的距離 */ kick: number;
  sfx: 'ak' | 'm4';
}
export const GUNS: Record<GunId, GunDef> = {
  ak: {
    name: 'AK-47', desc: '木頭護木，鋼的脾氣。', trait: '單發傷害高，爆頭很痛。', weak: '後座大，前十發一路往上跳，之後左右甩。',
    rpm: 600, mag: 30, dmg: 9.5, head: 3, posture: 2.4, reload: 2.45, draw: 0.75, spread: { base: 0.22, shot: 0.16, max: 1.5, move: 2.4 },
    recoil: [[0.55, 0], [0.8, 0.05], [1.05, -0.1], [1.15, 0.1], [1.1, 0.2], [0.95, -0.15], [0.8, -0.35], [0.55, -0.5], [0.35, -0.6], [0.2, 0.5], [0.15, 0.8], [0.2, 0.85], [0.1, 0.7], [0.15, 0.4], [0.05, -0.5], [0.15, -0.85], [0.1, -0.9], [0.1, -0.7], [0.15, -0.3], [0.1, 0.5]], loop: 9, settle: 6.5, kick: 0.085, sfx: 'ak',
  },
  m4: {
    name: 'M4A1', desc: '聽話、安靜、不出錯。', trait: '射速快，後座小，連射也壓得住。', weak: '單發傷害較低，爆頭沒那麼痛。',
    rpm: 720, mag: 30, dmg: 7.4, head: 2.6, posture: 2, reload: 2.15, draw: 0.65, spread: { base: 0.15, shot: 0.1, max: 1.05, move: 2.0 },
    recoil: [[0.38, 0], [0.5, 0.04], [0.62, 0.08], [0.66, -0.06], [0.6, -0.14], [0.5, -0.2], [0.38, 0.14], [0.26, 0.32], [0.18, 0.38], [0.12, 0.24], [0.1, -0.26], [0.12, -0.42], [0.08, -0.44], [0.1, -0.2], [0.08, 0.24]], loop: 8, settle: 8, kick: 0.055, sfx: 'm4',
  },
};
export const GUN_IDS = Object.keys(GUNS) as GunId[];
