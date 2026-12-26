import type { SaveData } from '../core/save';
import type { Mods, PartId, Slot } from './parts';

/** ?fps 模式的槍，裸槍數值；配件見 parts.ts，模型見 models.ts。角度單位是度，時間是秒，傷害會再乘玩家的攻擊倍率 */
export type GunId = 'ak' | 'm4' | 'ak12' | 'spear' | 'val' | 'm870' | 'mp7' | 'm249' | 'm110' | 'm700';
export interface GunDef {
  name: string; kind: string; desc: string; trait: string; weak: string;
  rpm: number; dmg: number; head: number; posture: number;
  reload: number; draw: number;
  /** 基本擴散、每發增加、上限；移動與空中另外加 */
  spread: { base: number; shot: number; max: number; move: number };
  /** 每一發的後座 [往上, 往右]，打完清單後在 loop 之後循環。固定彈道，可以練壓槍 */
  recoil: [number, number][]; loop: number;
  /** 畫面回正的速度 */ settle: number;
  /** 槍身後退的距離 */ kick: number;
  sfx: 'ak' | 'm4' | 'ak12' | 'spear' | 'm870' | 'mp7' | 'm249' | 'm110' | 'm700';
  /** 彈匣發數：原廠、加長、大容量。0 是這把槍沒有這種彈匣 */
  mags: [number, number, number];
  /** 這把槍天生的倍率，之後再乘上配件 */
  base?: Partial<Mods>;
  /** 走路速度倍率 */ walk?: number;
  /** 每按一次才打一發 */ semi?: boolean;
  /** 每發之後要拉槍機 */ bolt?: boolean;
  /** 每發之後要拉泵 */ pump?: boolean;
  /** 一顆一顆裝彈，每顆幾秒。這種槍的 reload 是從空裝到滿的總秒數，只給介面和平衡測試用 */ shell?: number;
  /** 一發有幾顆彈丸，dmg 和 posture 是每一顆的量，spread.base 就是散布角 */ pellets?: number;
  /** 傷害隨距離遞減：開始、結束（公尺）、剩下的比例 */ fall?: [number, number, number];
  /** 一發能多穿過幾隻 */ pierce?: number;
  /** 打在舉盾敵人身上仍有的傷害比例 */ ap?: number;
  /** 敵人還沒發現你時的傷害倍率 */ sneak?: number;
  /** 連射越久越準 */ steady?: boolean;
  /** 原廠瞄準鏡的倍率範圍 */ scope?: [number, number];
  /** 不能裝配件的槽與原因 */ no?: Partial<Record<Slot, string>>;
  /** 個別裝不上的配件 */ not?: PartId[];
}
export const GUNS: Record<GunId, GunDef> = {
  ak: {
    name: 'AK-47', kind: '突擊步槍', desc: '木頭護木，鋼的脾氣。', trait: '單發傷害高，爆頭很痛。', weak: '後座大，前十發一路往上跳，之後左右甩。', mags: [30, 45, 60],
    rpm: 600, dmg: 9.5, head: 3, posture: 2.4, reload: 2.45, draw: 0.75, spread: { base: 0.55, shot: 0.19, max: 1.8, move: 2.9 },
    recoil: [[0.55, 0], [0.8, 0.05], [1.05, -0.1], [1.15, 0.1], [1.1, 0.2], [0.95, -0.15], [0.8, -0.35], [0.55, -0.5], [0.35, -0.6], [0.2, 0.5], [0.15, 0.8], [0.2, 0.85], [0.1, 0.7], [0.15, 0.4], [0.05, -0.5], [0.15, -0.85], [0.1, -0.9], [0.1, -0.7], [0.15, -0.3], [0.1, 0.5]], loop: 9, settle: 6.5, kick: 0.085, sfx: 'ak',
  },
  m4: {
    name: 'M4A1', kind: '突擊步槍', desc: '聽話、安靜、不出錯。', trait: '射速快，後座小，連射也壓得住。', weak: '單發傷害較低，爆頭沒那麼痛。', mags: [30, 45, 60],
    rpm: 720, dmg: 7.4, head: 2.6, posture: 2, reload: 2.15, draw: 0.65, spread: { base: 0.45, shot: 0.13, max: 1.35, move: 2.5 },
    recoil: [[0.38, 0], [0.5, 0.04], [0.62, 0.08], [0.66, -0.06], [0.6, -0.14], [0.5, -0.2], [0.38, 0.14], [0.26, 0.32], [0.18, 0.38], [0.12, 0.24], [0.1, -0.26], [0.12, -0.42], [0.08, -0.44], [0.1, -0.2], [0.08, 0.24]], loop: 8, settle: 8, kick: 0.055, sfx: 'm4',
  },
  ak12: {
    name: 'AK-12', kind: '突擊步槍', desc: '老血統，換了一身新骨頭。', trait: '停火後的前兩發幾乎不跳，兩發兩發點放最準。', weak: '連射到第三發之後，後座仍然比 M4 大。', mags: [30, 45, 60],
    rpm: 700, dmg: 8.1, head: 2.8, posture: 2.2, reload: 2.3, draw: 0.7, spread: { base: 0.4, shot: 0.15, max: 1.5, move: 2.6 },
    recoil: [[0.31, 0], [0.32, 0.02], [0.75, -0.06], [0.85, 0.08], [0.8, 0.16], [0.68, -0.12], [0.52, -0.28], [0.38, -0.4], [0.24, 0.3], [0.16, 0.55], [0.14, 0.5], [0.12, -0.3], [0.12, -0.6], [0.1, -0.5], [0.1, 0.3]], loop: 8, settle: 8.5, kick: 0.065, sfx: 'ak12',
  },
  spear: {
    name: 'MCX Spear', kind: '戰鬥步槍', desc: '一種口徑，專門用來回答盔甲。', trait: '6.8 公釐穿甲彈：打得穿盾牌，還能貫穿一隻小怪打到後面。', weak: '彈匣只有 20 發，後座重。', mags: [20, 25, 0], base: { ads: 0.92 }, walk: 0.96, pierce: 1, ap: 0.7,
    rpm: 560, dmg: 12.4, head: 2.7, posture: 3.6, reload: 2.5, draw: 0.8, spread: { base: 0.42, shot: 0.22, max: 1.8, move: 3 },
    recoil: [[0.85, 0], [1.05, 0.08], [1.25, -0.12], [1.25, 0.18], [1.1, 0.3], [0.9, -0.3], [0.6, -0.55], [0.4, -0.6], [0.3, 0.6], [0.25, 0.8], [0.25, 0.4], [0.2, -0.7], [0.2, -0.8], [0.2, 0.2]], loop: 8, settle: 6.5, kick: 0.095, sfx: 'spear',
  },
  val: {
    name: 'AS Val', kind: '微聲步槍', desc: '它說話的時候，只有被打中的人聽得見。', trait: '槍身就是消音器，槍聲只傳 5 公尺。打還沒發現你的敵人，傷害加倍。', weak: '次音速彈，超過 22 公尺傷害開始下降。彈匣 20 發。', mags: [20, 30, 0], base: { noise: 5, sight: 0.9, flash: 0.05, quiet: true }, sneak: 2, fall: [22, 45, 0.55],
    no: { muzzle: '內建消音器，不能更換' },
    rpm: 900, dmg: 7.4, head: 2.6, posture: 2, reload: 2.1, draw: 0.6, spread: { base: 0.45, shot: 0.15, max: 1.5, move: 2.2 },
    recoil: [[0.42, 0], [0.55, 0.05], [0.65, -0.08], [0.68, 0.1], [0.62, 0.18], [0.52, -0.2], [0.4, -0.32], [0.28, -0.34], [0.2, 0.3], [0.16, 0.45], [0.14, 0.3], [0.12, -0.35], [0.12, -0.42], [0.1, 0.2]], loop: 8, settle: 8, kick: 0.05, sfx: 'm4',
  },
  m870: {
    name: 'M870', kind: '霰彈槍', desc: '門後面有什麼，先問過它再說。', trait: '一發九顆鹿彈。近距離中六顆以上會把小怪轟退、砸開盾牌、打斷出手。', weak: '超過 9 公尺威力快速下降。每發都要拉泵，子彈一顆一顆裝（按射擊可以中斷）。', mags: [6, 8, 0], base: { ads: 1.1, noise: 34 }, pump: true, shell: 0.5, pellets: 9, fall: [9, 24, 0.25],
    no: { grip: '前護木要前後拉動，裝不了握把' }, not: ['hider'],
    rpm: 70, dmg: 9.2, head: 1.6, posture: 3.4, reload: 3.3, draw: 0.75, spread: { base: 2.7, shot: 0.5, max: 0.8, move: 1 },
    recoil: [[2.9, 0.25], [2.9, -0.3]], loop: 0, settle: 6.5, kick: 0.15, sfx: 'm870',
  },
  mp7: {
    name: 'MP7', kind: '衝鋒槍', desc: '小得像玩具，直到它開始說話。', trait: '射速最快，4.6 公釐小口徑彈打得穿盾牌，換彈也快。', weak: '單發傷害最低，彈匣一下就空，超過 18 公尺開始變弱。', mags: [30, 40, 0], base: { ads: 1.35, hip: 0.75, move: 0.5, noise: 18 }, walk: 1.1, fall: [18, 38, 0.55], ap: 0.75,
    no: { grip: '內建折疊握把，不能更換' }, not: ['comp'],
    rpm: 950, dmg: 5.7, head: 2.4, posture: 1.5, reload: 1.7, draw: 0.45, spread: { base: 0.52, shot: 0.1, max: 1.25, move: 2.2 },
    recoil: [[0.32, 0], [0.36, -0.04], [0.42, 0.06], [0.44, 0.1], [0.42, -0.1], [0.36, -0.2], [0.28, -0.22], [0.2, 0.2], [0.14, 0.3], [0.1, 0.2], [0.1, -0.26], [0.1, -0.3], [0.1, 0.12]], loop: 7, settle: 9.5, kick: 0.035, sfx: 'mp7',
  },
  m249: {
    name: 'M249', kind: '輕機槍', desc: '有些問題，用一整條彈鏈來回答。', trait: '一百發彈鏈，連射越久準星越收，適合站定壓制。', weak: '很重：走得慢、開鏡慢，換一次彈鏈要五秒。', mags: [100, 0, 200], base: { ads: 0.6, hip: 1.35, noise: 30, reload: 1 }, walk: 0.82, steady: true,
    rpm: 800, dmg: 7.9, head: 2.4, posture: 2.4, reload: 5, draw: 1.1, spread: { base: 0.95, shot: 0.12, max: 0.5, move: 3.6 },
    recoil: [[0.5, 0], [0.55, 0.08], [0.6, -0.1], [0.55, 0.14], [0.45, -0.18], [0.35, 0.2], [0.22, -0.26], [0.14, 0.3], [0.1, -0.3], [0.1, 0.34], [0.1, -0.34], [0.08, 0.28], [0.08, -0.26]], loop: 7, settle: 7, kick: 0.05, sfx: 'm249',
  },
  m110: {
    name: 'M110', kind: '半自動狙擊槍', desc: '一次呼吸，一發子彈，再一次呼吸。', trait: '附 3.5–10 倍鏡，每按一下打一發，貫穿一隻小怪。', weak: '不能連射，腰射很散。彈匣 10 發。', mags: [10, 20, 0], base: { ads: 0.72, hip: 5, noise: 34 }, walk: 0.92, semi: true, scope: [3.5, 10], pierce: 1, ap: 0.6,
    not: ['comp'],
    rpm: 240, dmg: 31, head: 3, posture: 9, reload: 2.6, draw: 0.9, spread: { base: 0.12, shot: 0.35, max: 1.2, move: 3.2 },
    recoil: [[1.7, 0.1], [1.8, -0.2], [1.8, 0.3], [1.7, -0.35]], loop: 1, settle: 7, kick: 0.11, sfx: 'm110',
  },
  m700: {
    name: 'M700', kind: '栓動狙擊槍', desc: '打獵的槍。你不會有第二次機會，也不需要。', trait: '附 3–9 倍鏡，單發威力最大，一槍貫穿三隻小怪，架式傷害也最高。', weak: '每發都要拉槍機，彈倉只有 5 發，被貼身很危險。', mags: [5, 10, 0], base: { ads: 0.68, hip: 6, noise: 38 }, walk: 0.94, bolt: true, scope: [3, 9], pierce: 3, ap: 0.8,
    no: { grip: '槍托沒有導軌，裝不了握把' },
    rpm: 50, dmg: 98, head: 3, posture: 30, reload: 3.1, draw: 0.9, spread: { base: 0.06, shot: 0.6, max: 1.2, move: 3.4 },
    recoil: [[3.4, 0.2], [3.4, -0.3]], loop: 0, settle: 5.5, kick: 0.16, sfx: 'm700',
  },
};
/** 沒裝配件時的後座倍率與開鏡速度。刻意比理想狀態差一些，配件才有感：裝滿之後會比原始彈道更穩 */
export const BARE = { recoil: 1.22, ads: 8.5 };
export const GUN_IDS = Object.keys(GUNS) as GunId[];
/** 直接選槍的按鍵，順序和 GUN_IDS 一樣 */
export const GUN_KEYS = GUN_IDS.map((_, i) => `Digit${(i + 1) % 10}`);

/** 寶箱的 id 與預設內容。一開始就有 AK 和 M4，其餘都在寶箱裡。之後要加槍，就加新的寶箱 id，不要改舊的 */
export const CHESTS = { 'gun-1': 'm870', 'gun-2': 'ak12', 'gun-3': 'val', 'gun-4': 'm110', 'gun-5': 'mp7', 'gun-6': 'm249', 'gun-7': 'spear', 'gun-8': 'm700' } as const satisfies Record<string, GunId>;
export type ChestId = keyof typeof CHESTS;
export const CHEST_IDS = Object.keys(CHESTS) as ChestId[];
const START: GunId[] = ['ak', 'm4'];
/** 改版時換掉的槍：舊存檔的寶箱內容照這裡對應 */
const RENAMED: Record<string, GunId> = { mp5: 'm870' };
export const gunIn = (s: SaveData, c: ChestId): GunId => { const r = s.chests?.[c], g = r && (RENAMED[r] ?? r); return g && Object.hasOwn(GUNS, g) ? g : CHESTS[c]; };
export const ownsGun = (s: SaveData, g: GunId) => Object.hasOwn(GUNS, g) && (!!s.cheat || START.includes(g) || CHEST_IDS.some((c) => s.taken.includes(c) && gunIn(s, c) === g));
export const ownedGuns = (s: SaveData) => GUN_IDS.filter((g) => ownsGun(s, g));
/** 這趟旅程每個寶箱裡放哪把槍。只補還沒分配的寶箱，已經分配過的不動 */
export function rollChests(s: SaveData, rnd: () => number = Math.random): boolean {
  const free = CHEST_IDS.filter((c) => !s.chests?.[c]); if (!free.length) return false;
  const used = new Set(CHEST_IDS.filter((c) => s.chests?.[c]).map((c) => gunIn(s, c))), l = Object.values(CHESTS).filter((g) => !used.has(g)) as GunId[];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  s.chests = { ...s.chests, ...Object.fromEntries(free.map((c, i) => [c, l[i]])) }; return true;
}
