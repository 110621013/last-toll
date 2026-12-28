import type { SaveData } from '../core/save';
import { CHEST_IDS, GUN_IDS, START, gunIn, ownsGun, type GunId } from './guns';
import { PARTS, PART_IDS, autoFit, dress, fit, fits, ownsPart, type PartId } from './parts';
import { picked } from '../weapons';

/** 餘燼價目。六把中價位的槍加全部配件，約等於打到最終頭目前撿得到的寶箱與大堆餘燼，打怪賺的可以全部拿去升級。改價要跑 tests/shop.test.ts */
export const GUN_PRICE: Record<GunId, number> = { ak: 0, m4: 0, mp7: 1200, m870: 1400, ak12: 1800, val: 2000, m110: 2400, spear: 2700, m249: 3000, m700: 3200 };
export const PART_PRICE: Record<PartId, number> = { reddot: 300, red: 300, hider: 350, triangle: 400, blue: 450, holo: 500, mag45: 500, vertical: 550, silencer: 600, comp: 650, scope: 800, mag60: 900 };
/** 各關的寶箱與大堆餘燼（原本的配件點）給多少 */
export const CHEST_EMBERS = [900, 1200, 1400, 1500, 2200, 2400], PILE_EMBERS = [250, 400, 550, 750, 950, 1200];

/** 改成用買的之前，槍開寶箱拿、配件在地上撿：把當時已經有的抄進 shop，之後寶箱與配件點只給餘燼。回傳有沒有改動 */
export function openShop(s: SaveData): boolean {
  if (s.shop) return false;
  s.shop = { guns: GUN_IDS.filter((g) => !START.includes(g) && CHEST_IDS.some((c) => s.taken.includes(c) && gunIn(s, c) === g)), parts: PART_IDS.filter((p) => picked(s, PARTS[p].rune)) };
  return true;
}
export type Buy = 'ok' | 'owned' | 'poor';
export function buyGun(s: SaveData, g: GunId): Buy {
  if (ownsGun(s, g)) return 'owned'; if (s.embers < GUN_PRICE[g]) return 'poor';
  openShop(s); s.embers -= GUN_PRICE[g]; s.shop!.guns.push(g); dress(s, g); return 'ok';
}
/** 買配件：手上這把直接裝上，其他槍只補空的槽 */
export function buyPart(s: SaveData, p: PartId, now: GunId): Buy {
  if (ownsPart(s, p)) return 'owned'; if (s.embers < PART_PRICE[p]) return 'poor';
  openShop(s); s.embers -= PART_PRICE[p]; s.shop!.parts.push(p); autoFit(s, p); if (fits(now, p)) fit(s, now, PARTS[p].slot, p); return 'ok';
}
export const gunsLeft = (s: SaveData) => GUN_IDS.filter((g) => !ownsGun(s, g)).length;
