import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
              渡口（頭目場，四面環水）
                 霧門
   屋頂 ══木板══ 鐘匠屋頂 ↓跳下
     ↑              碼頭平台（拉桿）
   西巷                ↓ 閘門
     └──── 廣場 ───── 東碼頭（支線）→ 倉庫二樓
              |
           淹水的街
              |
          出生點／鐘火
*/
export const town: LevelDef = {
  id: 'town', name: '溺鐘鎮', sub: '午夜。等船的人忘了自己已經死了',
  intro: ['大鐘沒有聲音，代價卻照樣收走了。', '你忘了老師的名字。只記得塔頂有一個人，手很冷。', '鐘舌沉在塔下的湖裡。湖邊的鎮，七年前就淹了。'],
  outro: ['墨倫的船槳漂走了。水面第一次平靜下來。', '「她付了船錢，要我把鐘舌沉到最深的地方。」', '「可是當年鑄它的人來過，又把它撈走了。她說，那東西不能丟。」'],
  w: 56, h: 178, core: 60, wallTop: 6.5, wallMat: 'slate', rough: 0, root: 46.2, exitText: '敲響渡口的鐘，登船',
  theme: {
    fade: 0.68, trim: 'roof',
    skyTop: 0x0e1a26, skyLow: 0x5f7f86, sun: 0xd8ecf0, sunPower: 3.3, sunDir: [-0.6, 0.6, 0.35],
    fog: 0x44585e, fogDensity: 0.015, hemiSky: 0x98b0b8, hemiGround: 0x38403e, hemiPower: 2.2,
    mote: 0xa8e0d8, grass: 0x5a6a54, exposure: 1.18, backdrop: 'lake',
  },
  liquid: { y: -1.3, color: 0x1a3a44, glow: 0 },
  build(b) {
    b.pit(12, 0, 32, 17); b.pit(38, 38, 14, 6); b.pit(0, 0, 4, 60);
    b.floor(24, 52, 8, 6, 0, 'paving');
    b.floor(25, 40, 6, 12, -0.4, 'shallow');      // 淹水的街
    b.floor(18, 28, 20, 12, 0, 'paving');         // 廣場
    b.floor(22, 31, 5, 5, -0.4, 'shallow');
    b.floor(16, 32, 2, 3, 0, 'paving');
    b.floor(8, 30, 8, 8, 0, 'paving');            // 西巷
    b.ramp(8, 24, 3, 6, 'z', 3, 0, 'plank');
    b.floor(4, 14, 10, 10, 3, 'plank');           // 屋頂
    b.floor(14, 18, 6, 2, 3, 'plank');
    b.floor(20, 17, 3, 5, 3, 'plank');            // 從這裡跳下碼頭
    b.floor(23, 18, 10, 8, 0, 'plank');           // 碼頭平台
    b.floor(26, 26, 4, 2, 0, 'paving');           // 捷徑
    b.floor(26, 15, 4, 3, 0, 'plank');            // 霧門
    b.floor(16, 2, 24, 13, 0, 'shallow');         // 渡口
    b.parapet({ x: 16, z: 2, w: 24, d: 13 }, 0.7, 'plank');
    b.wall(25, 15, 1, 3, 3.5, 'slate'); b.wall(30, 15, 1, 3, 3.5, 'slate');
    b.floor(38, 32, 2, 3, 0, 'paving');
    b.floor(40, 28, 12, 10, 0, 'plank');          // 東碼頭
    b.pit(44, 31, 4, 3);
    b.ramp(48, 22, 3, 6, 'z', 2.5, 0, 'plank');
    b.floor(44, 14, 8, 8, 2.5, 'plank');          // 倉庫二樓

    b.gate('t1', 26, 27, 4, 1, 25, 24.8);
    b.bossDoor = { x: 26, z: 15, w: 4, d: 3 };
    b.arena = { x: 16, z: 2, w: 24, d: 13 };
    b.boss = { type: 'moren', x: 28 * CELL, z: 5 * CELL, yaw: 0 };
    b.exit = { x: 28 * CELL, z: 3.2 * CELL };

    // 溺者藏在淺水裡；鐘蟹守路口；水母飄在人多的地方，可以打過去炸
    b.enemy('drowned', 28, 47, 0); b.enemy('drowned', 26.5, 43, 0); b.enemy('drowned', 23.2, 32, 0); b.enemy('drowned', 25.6, 34.4, 0.5);
    b.enemy('crab', 33, 31.5, -0.4); b.enemy('jelly', 31, 36, 0); b.enemy('jelly', 20.5, 38, 0.8); b.enemy('spear', 20, 36.6, 0.8);
    b.enemy('crab', 10.6, 33.4, 1.4); b.enemy('jelly', 12.6, 36, 0); b.enemy('jelly', 7, 18, 0.8); b.enemy('spear', 10, 20, 0); b.enemy('archer', 7.6, 16.4, 0.8); b.enemy('jelly', 17, 19, -1.6);
    b.enemy('crab', 29, 22, -1.6); b.enemy('jelly', 32, 24, 0);
    b.enemy('crab', 50, 36, -2); b.enemy('jelly', 42.6, 35.4, 0); b.enemy('jelly', 42.4, 29.4, 0); b.enemy('knight', 47, 17, 0);

    b.chest('gun-5', 20, 21); b.chest('gun-6', 40, 28);
    b.rune('r-tide', 41.4, 32.6); b.rune('r-leap', 12.4, 16.8);
    b.item('t-shard', 'shard', 50.5, 15.2); b.item('t-emb', 'embers', 5.4, 22.6, 420); b.item('t-emb2', 'embers', 50.8, 29, 300); b.item('t-emb3', 'embers', 36.6, 38.6, 220);
    b.note(30.8, 55.8, '船票背面', '「船在鐘響後開。\n請耐心等候。」\n\n底下有人一天刻一筆，刻了兩千多筆。');
    b.note(12.4, 31, '鎮長的告示', '水漲上來那天，沒有人逃。\n大家說，鐘會響的，船會來的。\n於是我們排好隊，站在水裡等。');
    b.note(31.6, 24.8, '撈屍人的筆記', '水底下冒泡的地方，別踩。\n燈籠飄過來，就把它打回去。\n螃蟹的正面是鐘，砍不動的。\n\n擺渡人會沉下去，看腳邊的圈，圈一停就滾開。');

    [[19.5, 29.5], [36.5, 29.5], [19.5, 36], [36.5, 36], [6, 15.2], [12.5, 15.2]].forEach(([x, z], i) => b.prop(i % 3 === 2 ? 'stump' : 'pillar', x, z, i));
    [[33, 34], [51, 33.6], [9.5, 36.6], [22, 9]].forEach(([x, z], i) => b.prop('boat', x, z, i * 1.3 + 0.4));
    [[25.4, 41], [30.6, 45], [25.4, 49], [24, 19], [32, 19], [43.4, 30.4], [48.6, 34.6], [17, 14], [39, 14], [17, 3], [39, 3], [22, 14.2], [34, 14.2]].forEach(([x, z]) => b.prop('post', x, z));
    [[25.6, 47], [30.4, 42], [19, 33], [37, 33.4], [9, 31], [15, 34], [23.6, 24.6], [32.4, 21], [41, 36.8], [5, 18.6], [18, 8], [38, 8]].forEach(([x, z], i) => b.prop('lantern', x, z, i % 2 ? Math.PI : 0, 1));
    [[25, 57.2], [31.2, 57.2], [36, 38], [8.8, 37]].forEach(([x, z], i) => b.prop('willow', x, z, i * 1.9, 1.1));
    [[46, 15], [45, 20.6], [51, 20], [14.8, 36.8], [40.8, 34.8], [12.8, 22.6]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.95));
    b.prop('statue', 34.5, 37.8, -0.5, 1.1); b.prop('arch', 28, 27.5, 0, 1); b.prop('arch', 28, 40, 0, 1.2);
    [[24.6, 52.6], [31.4, 52.6], [25.4, 28.6], [30.6, 28.6], [25.6, 18.6], [30.6, 18.6], [15.4, 31], [38.6, 31.4 + 0.8], [16.7, 2.7], [39.3, 2.7], [16.7, 14.3], [39.3, 14.3], [47.6, 28.6]].forEach(([x, z]) => b.torch(x, z));
    // ───── 新區域二：沉街。街上的淺水每隔一陣就變成毒水 ─────
    b.oz = 58; b.camp(28, 55.5);
    b.floor(22, 46, 12, 14, 0, 'paving'); b.floor(34, 48, 10, 4, 0, 'plank'); b.floor(44, 24, 8, 28, 0, 'plank');   // 東堤
    b.floor(14, 27, 30, 6, -0.4, 'shallow'); b.floor(6, 9, 8, 24, -0.4, 'shallow'); b.floor(14, 7, 6, 5, -0.4, 'shallow'); // 沉街
    b.floor(20, 5, 16, 9, 0, 'paving'); b.floor(26, 0, 4, 5, 0, 'paving');
    b.floor(36, 27, 4, 2, 0, 'plank'); b.floor(28, 31, 4, 2, 0, 'plank'); b.floor(20, 27, 4, 2, 0, 'plank'); b.floor(6, 28, 3, 4, 0, 'plank'); b.floor(11, 20, 3, 3, 0, 'plank'); b.floor(6, 13, 3, 3, 0, 'plank');  // 門廊
    b.floor(26, 33, 4, 13, 0, 'paving'); b.gate('t2', 26, 38, 4, 1, 27, 35);
    b.floor(38, 10, 12, 8, 0, 'plank'); b.floor(36, 11, 2, 3, 0, 'plank'); b.pit(42, 13, 4, 3);
    b.trap('tide', 14, 27, 30, 6, 0); b.trap('tide', 6, 9, 8, 24, 0.12); b.trap('tide', 14, 7, 6, 5, 0.2);
    b.enemy('drowned', 38, 31, 0); b.enemy('drowned', 25, 29.6, 0); b.enemy('drowned', 17, 31, 0); b.enemy('drowned', 10, 25, 0); b.enemy('drowned', 9, 18, 0); b.enemy('drowned', 12, 11, 0);
    b.enemy('crab', 48, 36, 0); b.enemy('jelly', 47, 44, 0); b.enemy('jelly', 46, 29, 0); b.enemy('spear', 39, 50, 1.4); b.enemy('jelly', 33, 30, 0); b.enemy('crab', 28, 9, -1.4); b.enemy('jelly', 23, 7, 0); b.enemy('archer', 34, 12, -1); b.enemy('knight', 47, 12, -1.4); b.enemy('jelly', 12, 29, 0);
    b.item('t2-emb', 'embers', 50.6, 25.4, 320); b.item('t2-emb2', 'embers', 48.6, 16.6, 360); b.item('t2-emb3', 'embers', 7.2, 10.2, 300);
    b.note(32.6, 57.6, '潮汐表', '「水發綠之前，會先冒泡。\n門廊比街面高一階，站上去就沾不到。」\n\n最後一行被塗掉，改成：\n「站上去也沒有用。」');
    b.note(21.4, 12.6, '裁縫的門牌', '水漲到膝蓋，我還在縫。\n水漲到腰，我把針舉高。\n客人說不急。\n\n七年了，客人還坐在店裡。');
    [[23, 47], [33, 47], [45, 25], [51, 39], [7, 27], [21, 6], [35, 6]].forEach(([x, z], i) => b.prop(i % 3 === 2 ? 'stump' : 'pillar', x, z, i)); [[40, 31.6], [13, 14], [49, 48], [22, 31.4]].forEach(([x, z], i) => b.prop('boat', x, z, i * 1.4));
    [[24, 53], [32.6, 50], [45, 33], [51, 30], [43, 28], [31, 28], [15, 28], [13, 24], [7, 17.6], [19, 8], [30, 13], [39, 17], [38.6, 48.6]].forEach(([x, z], i) => b.prop('lantern', x, z, i % 2 ? Math.PI : 0)); [[23.2, 58.6], [32.4, 55], [22, 12.4]].forEach(([x, z], i) => b.prop('willow', x, z, i * 2, 1.1)); [[50.6, 51], [45, 40], [41, 17], [49, 11]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.95));
    b.prop('arch', 28, 46.4, 0, 1); b.prop('arch', 28, 5, 0, 1); b.torch(22.6, 50); b.torch(33.4, 46.6); b.torch(44.6, 47.4); b.torch(44.6, 26.4); b.torch(25.4, 27.6); b.torch(9.4, 27.4); b.torch(20.6, 8.4); b.torch(25.4, 5.6); b.torch(30.6, 5.6);
    // ───── 新區域一：蘆葦渡 ─────
    b.oz = 118; b.start(28, 56.6);
    b.floor(24, 50, 8, 9, 0, 'paving'); b.floor(26, 44, 4, 6, 0, 'plank'); b.floor(9, 33, 38, 11, -0.4, 'shallow');
    b.floor(26, 40, 4, 4, 0, 'plank'); b.floor(15, 36, 5, 4, 0, 'plank'); b.floor(37, 35, 5, 4, 0, 'plank'); b.floor(9, 40, 3, 4, 0, 'plank');
    b.ramp(10, 27, 3, 6, 'z', 2.5, -0.4, 'plank'); b.floor(8, 15, 10, 12, 2.5, 'plank'); b.floor(18, 19, 13, 2, 2.5, 'plank'); b.floor(31, 14, 11, 10, 2.5, 'plank');
    b.ramp(34, 8, 4, 6, 'z', 0, 2.5, 'plank'); b.floor(20, 4, 20, 4, 0, 'paving'); b.floor(26, 0, 4, 4, 0, 'paving');
    b.ramp(36, 24, 3, 9, 'z', 2.5, -0.4, 'plank'); b.gate('t3', 36, 25, 3, 1, 37.5, 22.6);
    b.trap('tide', 9, 33, 38, 11, 0.4);
    b.enemy('drowned', 27, 37, 0); b.enemy('drowned', 34, 41, 0); b.enemy('drowned', 22, 41.6, 0); b.enemy('drowned', 13, 36, 0); b.enemy('drowned', 43, 41, 0); b.enemy('jelly', 31, 35, 0); b.enemy('crab', 18, 34.4, 0.4); b.enemy('jelly', 45, 36, 0);
    b.enemy('spear', 14, 24, 0); b.enemy('archer', 9.4, 16.6, 0.8); b.enemy('jelly', 16, 18, 0); b.enemy('knight', 34, 20, -1.5); b.enemy('jelly', 40, 16, 0); b.enemy('crab', 28, 6, 1.4); b.enemy('husk', 22.6, 5, 1.4);
    b.item('t3-emb', 'embers', 45.6, 34.4, 260); b.item('t3-emb2', 'embers', 9.4, 25.6, 280); b.item('t3-emb3', 'embers', 40.8, 22.8, 300);
    b.note(30.8, 52.6, '渡口的規矩', '「水漲時上木板，水退時再走。\n別跟水搶路。」\n\n旁邊有人加了一句：\n「也別跟水裡的人說話。」');
    b.note(17, 25.6, '屋頂上的便當盒', '裡面有兩人份的飯，早就硬了。\n蓋子上寫：\n「船來了叫我。我睡一下。」');
    [[14, 35], [43.6, 38.6], [30, 42.6]].forEach(([x, z], i) => b.prop('boat', x, z, i * 1.7 + 0.5)); [[25, 51], [31, 57.6], [27, 49], [16, 37], [41, 36], [10, 41], [17, 16], [32, 23], [41, 15], [21, 7.4], [39, 5]].forEach(([x, z], i) => b.prop('lantern', x, z, i % 2 ? Math.PI : 0));
    [[25, 58], [11, 34.4], [45.6, 42.6], [38.4, 7.2]].forEach(([x, z], i) => b.prop('willow', x, z, i * 2, 1.1)); [[9, 21], [17, 22.6], [32, 15], [41, 20], [24, 34], [34.6, 36.4]].forEach(([x, z], i) => b.prop(i < 4 ? 'crate' : 'post', x, z, i, 0.95));
    b.prop('arch', 28, 50, 0, 1); b.torch(24.6, 54); b.torch(31.4, 50.6); b.torch(26.4, 40.6); b.torch(13.6, 26.4); b.torch(31.6, 18.4); b.torch(38.6, 14.6); b.torch(25.4, 4.6); b.torch(30.6, 4.6);
    b.oz = 0; b.camp(28, 54.5);
  },
};
