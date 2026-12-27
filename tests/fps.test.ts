import { describe, expect, it } from 'vitest';
import { loadSettings, modeOf, newSave, swapHeal } from '../src/core/save';
import { ENEMIES } from '../src/actors/defs';
import { crowd } from '../src/fps/crowd';
import { Input } from '../src/core/input';
import { FPS_MOVES } from '../src/fps/bosses';
import { CHESTS, CHEST_IDS, GUNS, GUN_IDS, gunIn, ownedGuns, ownsGun, rollChests, type GunId } from '../src/fps/guns';
import { PARTS, PART_IDS, SLOT_IDS, autoFit, dress, fit, fits, loadout, mods, partOf, variedDrops, type PartId } from '../src/fps/parts';
import { RUNES, RUNE_IDS, rollDrops } from '../src/weapons';
import { LEVELS } from '../src/levels';
import { LevelBuilder, type EnemyType } from '../src/levels/builder';

it('每把槍的後座循環點在清單內，前段一定往上', () => {
  for (const g of Object.values(GUNS)) { expect(g.loop).toBeLessThan(g.recoil.length); for (const [up] of g.recoil.slice(0, 6)) expect(up).toBeGreaterThan(0.3); }
});
it('兩把槍有取捨：AK 單發痛、後座大；M4 射速快', () => {
  const { ak, m4 } = GUNS, sum = (r: [number, number][]) => r.slice(0, 10).reduce((a, [u]) => a + u, 0);
  expect(ak.dmg).toBeGreaterThan(m4.dmg); expect(m4.rpm).toBeGreaterThan(ak.rpm); expect(sum(ak.recoil)).toBeGreaterThan(sum(m4.recoil) * 1.4);
});
it('招式預警預設關閉，舊版的 hints 不沿用', () => {
  const mem: Record<string, string> = { 'last-toll-settings': JSON.stringify({ hints: true }) };
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem[k] ?? null }, matchMedia: () => ({ matches: false }) });
  expect(loadSettings().tells).toBe(false);
});
describe.each(Object.entries(FPS_MOVES))('射擊版 %s', (type, moves) => {
  const all = Object.entries(moves), starters = all.filter(([, a]) => a.weight > 0);
  it('自成一套：連段和反擊都接得到自己的招', () => {
    for (const [n, a] of all) if (a.next) expect(moves[a.next[0]], n).toBeDefined();
    if (all.some(([, a]) => a.stance)) expect(moves.riposte).toBeDefined();
  });
  it('遠近都有招，遠距離第一階段至少三種', () => {
    expect(starters.some(([, a]) => a.min === 0 && !a.phase)).toBe(true); expect(starters.filter(([, a]) => a.max > 20 && !a.phase).length).toBeGreaterThanOrEqual(3);
  });
  it('起手姿勢都不同，前搖夠長，連發在硬直內打完', () => {
    const plain = starters.filter(([, a]) => !a.blink).map(([, a]) => a.swing); expect(new Set(plain).size).toBe(plain.length);
    for (const [n, a] of all) { expect(a.wind, n).toBeGreaterThanOrEqual(a.weight > 0 ? 0.7 : 0.55); if (a.volley) expect(a.recover, n).toBeGreaterThan(a.volley.count * a.volley.gap); }
  });
  it('和魂系版不共用任何一筆招式資料', () => { const souls = new Set(Object.values(ENEMIES[type as EnemyType].attacks)); for (const [n, a] of all) expect(souls.has(a), n).toBe(false); });
});
it('射擊版獨有的機制不會跑進魂系版', () => {
  for (const [t, d] of Object.entries(ENEMIES)) for (const [n, a] of Object.entries(d.attacks)) { expect(a.volley ?? a.summon, `${t} ${n}`).toBeUndefined(); if (a.shot) expect(['arrow', 'orb', 'blade', 'tide']).toContain(a.shot.kind); }
});
it('每個頭目都有射擊版', () => { expect(Object.keys(FPS_MOVES).sort()).toEqual(Object.entries(ENEMIES).filter(([, d]) => d.boss).map(([t]) => t).sort()); });
it('滑鼠假訊號會被濾掉，真的快速甩動不會', () => {
  const i = Object.assign(Object.create(Input.prototype), { mx: 0, my: 0, quiet: 0, pace: 0, odd: false }) as Input;
  for (const x of [6, 8, 7, 620, 8, 6]) i.move(x, 0); expect(i.mx).toBe(35);
  i.mx = 0; for (const x of [10, 60, 140, 190, 210, 160]) i.move(x, 0); expect(i.mx).toBeGreaterThanOrEqual(630);
});
describe('槍械配件', () => {
  it('十二種配件一對一對應地圖上的符文，每個槽至少兩種', () => {
    expect(PART_IDS.map((p) => PARTS[p].rune).sort()).toEqual([...RUNE_IDS].sort()); for (const k of SLOT_IDS) expect(PART_IDS.filter((p) => PARTS[p].slot === k).length).toBeGreaterThanOrEqual(2);
  });
  it('沒撿到不能裝，撿到時空槽自動裝上、不蓋掉原本的', () => {
    const s = newSave(); fit(s, 'ak', 'sight', 'reddot'); expect(loadout(s, 'ak')).toEqual({});
    s.taken.push(PARTS.holo.rune); autoFit(s, 'holo'); s.taken.push(PARTS.reddot.rune); autoFit(s, 'reddot'); expect(loadout(s, 'ak').sight).toBe('holo'); expect(loadout(s, 'm4').sight).toBe('holo');
    fit(s, 'ak', 'sight', 'reddot'); expect(loadout(s, 'ak').sight).toBe('reddot'); expect(loadout(s, 'm4').sight).toBe('holo'); fit(s, 'ak', 'sight'); expect(loadout(s, 'ak')).toEqual({});
  });
  it('效果照說明走，可以疊加', () => {
    const s = { ...newSave(), cheat: true }, one = (p: keyof typeof PARTS) => { s.parts = {}; fit(s, 'ak', PARTS[p].slot, p); return mods(s, 'ak'); }, bare = mods({ ...s, parts: {} }, 'ak');
    expect(one('reddot').ads).toBeGreaterThan(one('holo').ads); expect(one('holo').ads).toBeGreaterThan(1.2); expect(one('scope').zoom).toBe(4);
    expect(one('vertical').up).toBeLessThan(0.8); expect(one('vertical').side).toBe(1); expect(one('triangle').side).toBeLessThan(0.8); expect(one('triangle').up).toBe(1);
    expect(one('silencer').noise).toBeLessThan(bare.noise / 3); expect(one('hider').flash).toBeLessThan(0.2); expect(one('comp').up).toBeLessThan(1);
    expect([bare.mag, one('mag45').mag, one('mag60').mag]).toEqual([30, 45, 60]); expect(one('mag60').ads).toBeLessThan(one('mag45').ads); expect(one('red').hip).toBeLessThan(one('blue').hip); expect(one('blue').move).toBeLessThan(1);
    s.parts = {}; fit(s, 'ak', 'grip', 'vertical'); fit(s, 'ak', 'muzzle', 'comp'); expect(mods(s, 'ak').up).toBeCloseTo(0.576);
  });
});
it('配件隨機分配時，同一關不會拿到同一種槽', () => {
  for (let k = 0; k < 50; k++) { const s = newSave(); rollDrops(s, Math.random, variedDrops); for (let l = 0; l < 6; l++) expect(new Set(RUNE_IDS.filter((r) => RUNES[r].level === l).map((r) => PARTS[partOf(s.drops![r]!)!].slot)).size).toBe(2); }
});
describe('寶箱與新槍', () => {
  it('每個寶箱一把不同的槍，涵蓋所有不是開局就有的槍', () => { expect([...Object.values(CHESTS), 'ak', 'm4'].sort()).toEqual([...GUN_IDS].sort()); expect(LEVELS.flatMap((d) => new LevelBuilder(d).chests.map((c) => c.id)).sort()).toEqual([...CHEST_IDS].sort()); });
  it('沒開寶箱不能用，開了才有；舊存檔照樣能分配', () => {
    const s = newSave(); expect(ownedGuns(s)).toEqual(['ak', 'm4']); for (let k = 0; k < 30; k++) { const q = newSave(); q.taken = ['r-keen']; expect(rollChests(q)).toBe(true); expect(new Set(CHEST_IDS.map((c) => gunIn(q, c))).size).toBe(8); expect(rollChests(q)).toBe(false); }
    s.chests = { 'gun-1': 'm249' }; rollChests(s); expect(gunIn(s, 'gun-1')).toBe('m249'); expect(new Set(CHEST_IDS.map((c) => gunIn(s, c))).size).toBe(8); s.taken.push('gun-1'); expect(ownsGun(s, 'm249')).toBe(true); expect(ownsGun({ ...newSave(), cheat: true }, 'm870')).toBe(true);
  });
  it('MP5 換成 M870：已經分配或開過的寶箱直接換成新槍，其他槍不變', () => { const s = newSave(); s.chests = JSON.parse('{"gun-1":"mp5","gun-2":"m700","gun-3":"ak12","gun-4":"val","gun-5":"m110","gun-6":"mp7","gun-7":"m249","gun-8":"spear"}'); s.taken.push('gun-1'); s.parts = JSON.parse('{"mp5":{"sight":"reddot"}}'); expect(ownedGuns(s)).toEqual(['ak', 'm4', 'm870']); expect(new Set(CHEST_IDS.map((c) => gunIn(s, c))).size).toBe(8); expect(ownsGun({ ...s, cheat: true }, 'mp5' as GunId)).toBe(false); });
  it('配件照各槍的規格限制', () => {
    const s = { ...newSave(), cheat: true }, m = (g: GunId, ...p: PartId[]) => { s.parts = {}; for (const q of p) fit(s, g, PARTS[q].slot, q); return mods(s, g); };
    expect(fits('val', 'silencer')).toBe(false); expect(fits('mp7', 'vertical')).toBe(false); expect(fits('m700', 'triangle')).toBe(false); expect(fits('m870', 'vertical')).toBe(false); expect(fits('spear', 'mag60')).toBe(false); expect(fits('m249', 'mag45')).toBe(false);
    for (const g of GUN_IDS) { expect(m(g).mag).toBe(GUNS[g].mags[0]); if (GUNS[g].mags[1]) expect(m(g, 'mag45').mag).toBe(GUNS[g].mags[1]); if (GUNS[g].mags[2]) expect(m(g, 'mag60').mag).toBe(GUNS[g].mags[2]); if (GUNS[g].no) for (const q of PART_IDS) if (GUNS[g].no![PARTS[q].slot]) expect(fits(g, q)).toBe(false); }
    expect(m('m700').zoom).toBe(9); expect(m('m110').zoom).toBe(10); expect(m('m110', 'reddot').zoom).toBe(1); expect(m('m110', 'scope').zoom).toBe(4); expect(m('val').quiet).toBe(true); expect(m('ak').zoom).toBe(1);
  });
  it('拿到新槍會裝上已有的配件，狙擊槍的原廠倍鏡不會被換掉', () => { const s = newSave(); s.chests = { ...CHESTS }; s.taken.push(PARTS.reddot.rune, PARTS.red.rune, 'gun-1', 'gun-4'); dress(s, 'm870'); dress(s, 'm110'); expect(loadout(s, 'm870')).toEqual({ sight: 'reddot', laser: 'red' }); expect(loadout(s, 'm110')).toEqual({ laser: 'red' }); });
  it('沒有一把槍全面勝過另一把：每彈匣循環的每秒傷害落在合理範圍', () => { for (const g of GUN_IDS) { const G = GUNS[g], n = G.mags[0], v = (G.dmg * (G.pellets ?? 1) * n) / ((n * 60) / G.rpm + G.reload); expect(v, `${g} ${v.toFixed(1)}`).toBeGreaterThan(38); expect(v, `${g} ${v.toFixed(1)}`).toBeLessThan(68); } });
  it('寶箱走得到、不擋路、不卡東西', () => {
    for (const d of LEVELS) { const b = new LevelBuilder(d), g = b.grid; for (const k of b.gates) for (let z = k.z; z < k.z + k.d; z++) for (let x = k.x; x < k.x + k.w; x++) g.blocked.add(g.idx(x, z)); const at = (o: { x: number; z: number }) => g.idx(Math.floor(o.x / 2), Math.floor(o.z / 2)), f = g.flow(b.spawn.x, b.spawn.z, 'player');
      for (const c of b.chests) { expect(f[at(c)], c.id).toBeGreaterThan(0); for (const o of [...b.items, ...b.notes, ...b.enemies, b.bonfire, ...b.gates.map((k) => ({ x: k.lx, z: k.lz }))]) expect(Math.hypot(o.x - c.x, o.z - c.z), c.id).toBeGreaterThan(1.3); for (const s of g.solids) expect(Math.hypot(s.x - c.x, s.z - c.z), c.id).toBeGreaterThan(s.r + 0.6); g.blocked.add(at(c)); }
      const h = g.flow(b.spawn.x, b.spawn.z, 'player'); for (const o of [...b.items, ...b.notes, b.boss, ...b.gates.map((k) => ({ x: k.lx, z: k.lz }))]) expect(h[at(o)], d.id).toBeGreaterThanOrEqual(0); }
  });
});

it.each([0, 1, 2, 3, 4, 5])('第 %i 關射擊模式小怪剛好兩倍、散開、站在走得到的平地', (i) => {
  const b = new LevelBuilder(LEVELS[i]), n = b.enemies.length, all = crowd(b), more = all.slice(n), reach = b.grid.flow(b.spawn.x, b.spawn.z, 'player'); expect(all.length).toBe(n * 2);
  const gap = more.map((s) => Math.min(...all.filter((e) => e !== s).map((e) => Math.hypot(e.x - s.x, e.z - s.z))));
  expect(Math.min(...gap)).toBeGreaterThan(3); expect(gap.reduce((p, q) => p + q, 0) / n).toBeGreaterThan(5.5);
  more.forEach((s, k) => { expect(s.type).toBe(b.enemies[k].type); expect(reach[b.grid.idx(Math.floor(s.x / 2), Math.floor(s.z / 2))]).toBeGreaterThanOrEqual(0); });
  for (const s of more) for (const c of b.camps) expect(Math.hypot(c.x - s.x, c.z - s.z), `${s.type} 離鐘火太近`).toBeGreaterThan(ENEMIES[s.type].aggro + 7.9);
  const D = b.bossDoor, x = (D.x + D.w / 2) * 2, z = (D.z + D.d + 1.2) * 2; expect(b.grid.heightAt(x, z), '王房門口可站').toBeLessThan(900); expect(b.grid.solids.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.36)).toBe(true);
});
it('回復鍵改 E：只換舊預設，而且只換一次', () => {
  const s = { keys: { heal: ['KeyR'], guard: ['KeyE', 'Mouse3'] } } as unknown as Parameters<typeof swapHeal>[0];
  expect(swapHeal(s).keys).toEqual({ heal: ['KeyE'], guard: ['KeyR', 'Mouse3'] }); s.keys = { heal: ['KeyR'], guard: ['KeyE'] }; expect(swapHeal(s).keys!.heal).toEqual(['KeyR']);
  expect(swapHeal({ keys: { heal: ['KeyH'], guard: ['KeyE'] } } as never).keys!.heal).toEqual(['KeyH']);
});
it('從網址路徑判斷模式', () => {
  for (const p of ['/last-toll/fps', '/last-toll/fps/', '/last-toll/FPS/index.html']) expect(modeOf(p)).toBe('fps');
  expect(modeOf('/last-toll/Soulslike/')).toBe('soulslike'); for (const p of ['/last-toll/', '/last-toll/index.html', '/fps/last-toll/dist/index.html']) expect(modeOf(p)).toBe('');
});
