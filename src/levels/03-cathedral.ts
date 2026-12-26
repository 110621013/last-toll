import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
              鐘頂（頭目場，四周深淵）
                 ↑ 長階
   西廊上層 ═橋═ 十字廳（拉桿）═橋═ 東塔（支線）
      ↑            ↓ 閘門（捷徑）
   西迴廊 ←──── 中殿
                   |
              出生點／鐘火
*/
export const cathedral: LevelDef = {
  id: 'cathedral', name: '無聲聖堂', sub: '入夜。敲鐘的人在上面等你',
  intro: ['第二聲。士兵們放下了矛。', '你忘了家裡有幾個人。樹影的邊緣，看起來像用筆畫的。', '停鐘的人就在塔頂。她是教你敲鐘的老師。'],
  outro: ['伊蓮放開鐘繩。她看著你，像是第一次見到你。', '「那年輪到你了。你才八歲，敲一聲，就要忘掉一個人。」', '「所以我把鐘停了。你敲不響它的，鐘舌不在這裡。」'],
  exitText: '拉下鐘繩',
  w: 52, h: 182, core: 64, wallTop: 9, wallMat: 'marble', rough: 0,
  theme: {
    fade: 0.5,
    skyTop: 0x0c1220, skyLow: 0x66748a, sun: 0xdbe4f4, sunPower: 3.4, sunDir: [0.35, 0.7, 0.45],
    fog: 0x465064, fogDensity: 0.014, hemiSky: 0x9ea9bc, hemiGround: 0x3a3a40, hemiPower: 2.2,
    mote: 0x9fc4ff, grass: 0x4d5a62, exposure: 1.2, backdrop: 'void',
  },
  root: 41.2,
  build(b) {
    b.pit(0, 0, 52, 33);
    b.floor(22, 56, 8, 6, 0, 'tile');
    b.floor(18, 36, 16, 20, 0, 'tile');          // 中殿
    b.floor(16, 48, 2, 3, 0, 'tile');
    b.floor(6, 40, 10, 14, 0, 'paving');         // 西迴廊
    b.ramp(8, 34, 3, 6, 'z', 4, 0, 'tile');
    b.floor(6, 24, 8, 10, 4, 'tile');            // 西廊上層
    b.floor(14, 27, 8, 2, 4, 'tile');            // 西橋
    b.floor(22, 22, 8, 10, 4, 'tile');           // 十字廳
    b.floor(30, 27, 8, 2, 4, 'tile');            // 東橋
    b.floor(38, 22, 8, 12, 4, 'tile');           // 東塔
    b.ramp(24, 32, 4, 3, 'z', 4, 0, 'tile');
    b.floor(24, 35, 4, 1, 0, 'tile');
    b.ramp(24, 16, 4, 6, 'z', 7, 4, 'tile');     // 長階
    b.floor(24, 14, 4, 2, 7, 'tile');            // 霧門
    b.floor(15, 1, 22, 13, 7, 'tile');           // 鐘頂
    b.wall(18, 32, 6, 1, 9, 'marble'); b.wall(28, 32, 6, 1, 9, 'marble');
    b.parapet({ x: 15, z: 1, w: 22, d: 13 }, 7.9, 'marble');
    b.wall(23, 15, 1, 8, 7.9, 'marble'); b.wall(28, 15, 1, 7, 7.9, 'marble');

    b.gate('c1', 24, 35, 4, 1, 23.2, 30.6);
    b.bossDoor = { x: 24, z: 14, w: 4, d: 2 };
    b.arena = { x: 15, z: 1, w: 22, d: 13 };
    b.boss = { type: 'elaine', x: 26 * CELL, z: 4.5 * CELL, yaw: 0 };
    b.exit = { x: 26 * CELL, z: 2.4 * CELL };

    b.enemy('spear', 26, 51, 0); b.enemy('acolyte', 26, 39, 0); b.enemy('knight', 22, 43, 0.4); b.enemy('husk', 31, 46, -0.5);
    b.enemy('husk', 13, 46, 1.4); b.enemy('knight', 9.5, 43.5, 0.8); b.enemy('archer', 7, 52, 1.5);
    b.enemy('acolyte', 10, 27, 0); b.enemy('spear', 12, 31, -0.8); b.enemy('spear', 18, 28, -1.6);
    b.enemy('knight', 27.5, 25, -1.6); b.enemy('archer', 24, 23, -0.6);
    b.enemy('knight', 41, 27, -1.6); b.enemy('acolyte', 44, 31, -2);

    b.chest('gun-4', 15, 40);
    b.rune('r-flow', 14.6, 50.6); b.rune('r-mend', 40, 24.6);
    b.item('c-stone', 'stone', 44.5, 23.5); b.item('c-shard', 'shard', 7, 41.5); b.item('c-emb', 'embers', 33, 54.6, 300); b.item('c-emb2', 'embers', 7, 25, 350);
    b.note(28.8, 57.4, '獻鐘的銘文', '「鐘為死者而鳴。\n代價由生者支付。」');
    b.note(33, 38, '伊蓮的筆記 · 其一', '第四十一聲。我忘了母親的臉。\n第九十聲。我忘了自己是哪裡人。\n今天早上，有個孩子叫我老師。\n我對他笑了笑，什麼也想不起來。');
    b.note(39.4, 32.6, '伊蓮的筆記 · 其二', '明天就輪到那孩子了。\n掘墓的來求我別敲，我答應他了。\n我請城砦的人守住路，請渡口的人把鐘舌沉到湖裡。\n讓死者等一等吧。讓那孩子多記得一點。\n\n鐘波貼著地面過來時，要跳。');

    for (let z = 38; z <= 54; z += 4) { b.prop('pillar', 20, z, 0, 1.25); b.prop('pillar', 32, z, 0, 1.25); }
    for (let z = 40; z <= 52; z += 3) { b.prop('pew', 23, z, 0, 1); b.prop('pew', 29, z, 0, 1); }
    [[8, 42], [14, 42], [8, 50], [14, 52.8]].forEach(([x, z], i) => b.prop(i === 1 ? 'stump' : 'pillar', x, z, i));
    [[23, 23], [29, 23], [23, 31], [29, 31], [39, 23], [45, 33], [7, 32.8], [13, 25]].forEach(([x, z]) => b.prop('pillar', x, z, 0, 0.9));
    [[19, 36.8], [33, 36.8], [22.8, 57], [29.2, 61], [42, 23], [12, 40.7], [25, 21.5], [17, 2.5], [35, 2.5], [17, 12.5], [35, 12.5]].forEach(([x, z]) => b.prop('candle', x, z, 0, 1));
    b.prop('statue', 11, 47, 1.6, 1.2); b.prop('statue', 42, 28.5, -1.6, 1.4);
    b.prop('arch', 26, 35.5, 0, 1); b.prop('arch', 26, 15.5, 0, 1); b.prop('arch', 26, 55.6, 0, 1.2);
    b.torch(23.5, 36.5); b.torch(28.5, 36.5); b.torch(16.5, 47.5); b.torch(22.5, 26.4); b.torch(29.5, 26.4); b.torch(38.5, 26.4);
    b.torch(15.7, 1.7); b.torch(36.3, 1.7); b.torch(15.7, 13.3); b.torch(36.3, 13.3); b.torch(11.6, 39.6 + 0.8); b.torch(18.6, 55.4);
    // ───── 新區域二：空中迴廊。鐘沒有聲音，但還在擺 ─────
    b.oz = 62; b.camp(26, 55.5);
    b.pit(0, 0, 52, 50);
    b.floor(22, 50, 8, 10, 0, 'tile'); b.floor(16, 51, 6, 3, 0, 'tile'); b.floor(4, 48, 12, 9, 0, 'paving');
    b.ramp(6, 40, 3, 8, 'z', 3, 0, 'tile'); b.floor(4, 28, 12, 12, 3, 'tile'); b.floor(16, 32, 24, 3, 3, 'tile');  // 長橋
    b.floor(40, 28, 10, 12, 3, 'tile'); b.ramp(45, 20, 3, 8, 'z', 0, 3, 'tile'); b.floor(42, 5, 8, 15, 0, 'tile');
    b.floor(34, 8, 8, 3, 0, 'tile'); b.floor(18, 5, 16, 11, 0, 'tile'); b.floor(24, 0, 4, 5, 0, 'tile');
    b.floor(30, 52, 12, 3, 0, 'tile'); b.floor(42, 48, 7, 8, 0, 'paving'); b.ramp(44, 40, 3, 8, 'z', 3, 0, 'tile'); b.gate('c2', 44, 40, 3, 1, 43, 38.6);
    b.trap('bell', 20, 32.5, 3, 2, 0); b.trap('bell', 27, 32.5, 3, 2, 0.33); b.trap('bell', 34, 32.5, 3, 2, 0.66); b.trap('bell', 36.5, 8.5, 3, 2, 0.2);
    b.enemy('husk', 13, 54, 1.4); b.enemy('spear', 7, 51, 0.8); b.enemy('acolyte', 14, 30, 0); b.enemy('knight', 9, 34, 0); b.enemy('archer', 5.4, 29.4, 0.6);
    b.enemy('acolyte', 47, 30, -1.6); b.enemy('knight', 42.6, 34, -1.6); b.enemy('spear', 46, 17, 0); b.enemy('archer', 48, 7, -0.6); b.enemy('husk', 44, 11, -1); b.enemy('acolyte', 21, 7, 0.6); b.enemy('knight', 27, 12, 1.4); b.enemy('spear', 31, 7, 1.4);
    b.item('c2-emb', 'embers', 5.2, 55.6, 260); b.item('c2-emb2', 'embers', 48.6, 38.6, 280); b.item('c2-emb3', 'embers', 48.6, 54.6, 300);
    b.note(28.6, 51.6, '調鐘人的手記', '鐘不響了，擺倒是沒停。\n左、右、左、右。跟著數就過得去。\n\n千萬別在橋中間想事情。');
    b.note(19.4, 14.6, '唱詩班的樂譜', '第七年，我們改用唱的。\n唱到第三段，沒有人記得詞。\n於是大家一起安靜下來。\n\n安靜也很好聽。');
    [[5, 49], [15, 56], [23, 59], [29, 59], [5, 39], [15, 39], [15, 29], [41, 29], [49, 29], [41, 39], [43, 19], [49, 19], [19, 6], [33, 6], [19, 15], [33, 15]].forEach(([x, z], i) => b.prop(i % 5 === 4 ? 'stump' : 'pillar', x, z, i, 0.9));
    [[22.8, 51], [10, 49], [10, 38.6], [47, 38.6 - 9], [46, 6], [26, 14.6], [43, 49]].forEach(([x, z]) => b.prop('candle', x, z)); b.prop('statue', 10, 30, 0, 1.2); b.prop('statue', 46, 50, 0, 1.2); b.prop('arch', 26, 5, 0, 1);
    b.torch(22.5, 54.4); b.torch(29.5, 50.6); b.torch(15.6, 31.2); b.torch(15.6, 35.8); b.torch(40.4, 31.2); b.torch(40.4, 35.8); b.torch(42.5, 7.2); b.torch(33.5, 11.8); b.torch(23.4, 5.6);
    // ───── 新區域一：前殿 ─────
    b.oz = 122; b.start(26, 56.6);
    b.floor(22, 50, 8, 9, 0, 'tile'); b.floor(24, 44, 4, 6, 0, 'tile'); b.floor(14, 26, 24, 18, 0, 'tile');
    b.floor(10, 34, 4, 3, 0, 'tile'); b.floor(3, 10, 7, 28, 0, 'paving'); b.floor(10, 11, 7, 3, 0, 'tile'); b.floor(17, 7, 18, 11, 0, 'tile'); b.floor(24, 0, 4, 7, 0, 'tile');
    b.floor(38, 32, 3, 3, 0, 'tile'); b.floor(41, 27, 8, 13, 0, 'paving');
    b.floor(24, 18, 4, 8, 0, 'tile'); b.gate('c3', 24, 21, 4, 1, 25.2, 19);
    b.trap('bell', 5.5, 28, 2, 3, 0); b.trap('bell', 5.5, 18, 2, 3, 0.5); b.trap('bell', 25, 1.5, 2, 3, 0.3);
    b.enemy('husk', 26, 45.4, 0); b.enemy('husk', 18, 40, 0.6); b.enemy('spear', 33, 36, -0.8); b.enemy('acolyte', 26, 28.6, 0); b.enemy('knight', 20, 30, 0.4); b.enemy('acolyte', 46, 29, -1); b.enemy('knight', 44, 37, -1.6);
    b.enemy('spear', 6.5, 33, 0); b.enemy('archer', 5, 12, 0.6); b.enemy('husk', 8, 23, 0); b.enemy('acolyte', 31, 9, -0.6); b.enemy('knight', 22, 14, -1.4); b.enemy('spear', 28, 11, -1.4);
    b.item('c3-emb', 'embers', 47.6, 38.6, 240); b.item('c3-emb2', 'embers', 36.6, 42.4, 200); b.item('c3-emb3', 'embers', 4.4, 36.4, 220);
    b.note(28.8, 52.6, '門房的簿子', '「入夜後不迎客。\n若聽見鐘聲，請為死者讓路。\n若沒有聽見，也請讓路。」');
    b.note(42.4, 28.4, '孩子的塗鴉', '一個大人牽著一個小孩，站在一口鐘底下。\n旁邊歪歪扭扭寫著：\n「老師說，等我長大再敲。」\n\n畫得很用力，紙都破了。');
    for (const z of [28, 32, 36, 40]) { b.prop('pillar', 16.4, z, 0, 1.2); b.prop('pillar', 35.6, z, 0, 1.2); } for (const z of [33, 36, 39]) { b.prop('pew', 22, z); b.prop('pew', 30, z); }
    [[23, 51], [29, 58], [15, 27], [37, 27], [42, 39], [48, 33], [18, 8], [34, 17]].forEach(([x, z]) => b.prop('candle', x, z)); b.prop('statue', 45, 33, -1.6, 1.3); b.prop('statue', 18.6, 16.4, 0.8, 1.2); b.prop('arch', 26, 44, 0, 1.2); b.prop('arch', 26, 7, 0, 1);
    b.torch(23.4, 43.4); b.torch(28.6, 43.4); b.torch(14.6, 33.2); b.torch(37.4, 31.2); b.torch(9.6, 14.8); b.torch(17.6, 10.2); b.torch(23.4, 26.6); b.torch(28.6, 26.6); b.torch(22.6, 58.4);
    b.oz = 0; b.camp(26, 58.5);
  },
};
