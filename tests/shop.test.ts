import { describe, expect, it } from 'vitest';
import { newSave } from '../src/core/save';
import { levelCost } from '../src/config';
import { ENEMIES } from '../src/actors/defs';
import { LEVELS } from '../src/levels';
import { LevelBuilder } from '../src/levels/builder';
import { crowd } from '../src/fps/crowd';
import { CHESTS, GUN_IDS, START, ownedGuns, ownsGun } from '../src/fps/guns';
import { PARTS, PART_IDS, loadout, ownsPart } from '../src/fps/parts';
import { CHEST_EMBERS, GUN_PRICE, PART_PRICE, PILE_EMBERS, buyGun, buyPart, openShop } from '../src/fps/shop';

const B = LEVELS.map((d) => new LevelBuilder(d));
/** 打到最終頭目之前，寶箱與大堆餘燼一共給多少 */
const caches = B.reduce((a, b, i) => a + b.chests.length * CHEST_EMBERS[i] + b.items.filter((x) => x.kind === 'rune').length * PILE_EMBERS[i], 0);
const shop = GUN_IDS.filter((g) => !START.includes(g)).map((g) => GUN_PRICE[g]).sort((a, b) => a - b), parts = PART_IDS.reduce((a, p) => a + PART_PRICE[p], 0);
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);

describe('用餘燼買槍與配件', () => {
  it('全撿的話，剛好夠買全部配件和六把槍，買不起八把', () => {
    expect(caches).toBeGreaterThanOrEqual(parts + sum(shop.slice(0, 6))); expect(caches).toBeLessThan(parts + sum(shop.slice(-6)) * 1.05); expect(caches).toBeLessThan(parts + sum(shop) * 0.9);
  });
  it('只撿七成、打七成的怪，照樣買六把加全配件，還能升到差不多的等級', () => {
    let mob = 0; B.forEach((b, i) => { mob += crowd(b).reduce((a, e) => a + ENEMIES[e.type].embers * 0.25, 0) + sum(b.items.filter((x) => x.kind === 'embers').map((x) => x.amount)); if (i < 5) mob += ENEMIES[b.boss!.type].embers; });
    let left = (mob + caches) * 0.7 - parts - sum(shop.slice(0, 6)), lv = 1; expect(left).toBeGreaterThan(0); while (left >= levelCost(lv)) left -= levelCost(lv++); expect(lv).toBeGreaterThanOrEqual(15);
  });
  it('第一關撿到的就買得起一些東西', () => expect(2 * CHEST_EMBERS[0] + 2 * PILE_EMBERS[0]).toBeGreaterThanOrEqual(shop[0] + PART_PRICE.reddot));
  it('買槍：扣錢、裝上已有的配件；錢不夠或已經有就不動', () => {
    const s = newSave(); openShop(s); s.embers = 2000; expect(buyPart(s, 'reddot', 'ak')).toBe('ok'); expect(loadout(s, 'ak').sight).toBe('reddot'); expect(s.embers).toBe(1700);
    expect(buyGun(s, 'm870')).toBe('ok'); expect(s.embers).toBe(300); expect(loadout(s, 'm870').sight).toBe('reddot'); expect(buyGun(s, 'm870')).toBe('owned'); expect(buyGun(s, 'm700')).toBe('poor'); expect(s.embers).toBe(300);
  });
  it('買配件會換到手上這把，其他槍已經裝的不動', () => { const s = newSave(); openShop(s); s.embers = 9999; buyPart(s, 'reddot', 'ak'); buyPart(s, 'holo', 'ak'); expect([loadout(s, 'ak').sight, loadout(s, 'm4').sight]).toEqual(['holo', 'reddot']); });
  it('舊存檔：開過的寶箱和撿過的配件全部保留，之後再開寶箱不會送槍', () => {
    const s = newSave(); s.chests = { ...CHESTS }; s.taken.push('gun-1', 'gun-4', PARTS.holo.rune, PARTS.comp.rune); s.parts = { ak: { sight: 'holo' } }; const g = ownedGuns(s), p = PART_IDS.filter((x) => ownsPart(s, x)); expect(g.length).toBe(4); expect(p.length).toBe(2);
    expect(openShop(s)).toBe(true); expect(openShop(s)).toBe(false); expect(ownedGuns(s)).toEqual(g); expect(PART_IDS.filter((x) => ownsPart(s, x))).toEqual(p); expect(loadout(s, 'ak').sight).toBe('holo');
    s.taken.push('gun-2', PARTS.scope.rune); expect(ownsGun(s, 'ak12')).toBe(false); expect(ownsPart(s, 'scope')).toBe(false); s.taken = []; expect(ownedGuns(s)).toEqual(g);
  });
});
