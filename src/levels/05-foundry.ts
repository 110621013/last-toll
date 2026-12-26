import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
  一路往下走的關卡：高 8 → 5 → 2
              鎔爐心（頭目場）
                 霧門
     爐底平台（拉桿）←斜坡─ 澆鑄廳
          ↑ 長階＋閘門        ↑ 斜坡
     環形工坊（中央是熔池）── 東側吊臂間
          |      └── 西側：渣庫（支線，往下）
        石橋（兩側熔岩）
          |
       出生點／鐘火
*/
export const foundry: LevelDef = {
  id: 'foundry', name: '鑄鐘坑', sub: '天快亮了。每一口鐘裡都熔著一個名字',
  intro: ['第四聲。船載著他們走了，沒有人回頭。', '你忘了自己為什麼要敲鐘。手還記得。', '鑄鐘的人住在山腹裡。她的爐子，七年沒有熄過。'],
  outro: ['赫爾嘉鬆開手，鐘舌落在你腳邊，還燙著。', '「鐘要會響，得熔進一個人的名字。第一口鐘用的，是第一個守鐘人的。」', '「名字刻在上面。拿去還他吧，他等得最久。」'],
  w: 56, h: 180, core: 62, wallTop: 13, wallMat: 'soot', rough: 0, root: 36.7, exitText: '敲響爐邊的鐘，帶走鐘舌',
  theme: {
    fade: 0.85, trim: 'forge',
    skyTop: 0x1c1a24, skyLow: 0x9a6448, sun: 0xffd4a4, sunPower: 3.3, sunDir: [0.5, 0.7, 0.3],
    fog: 0x5c4640, fogDensity: 0.012, hemiSky: 0xb0a8ac, hemiGround: 0x54423a, hemiPower: 2.2,
    mote: 0xff8a40, grass: 0x4a3a30, exposure: 1.14, backdrop: 'forge',
  },
  liquid: { y: 0.6, color: 0xff5a14, glow: 1 },
  build(b) {
    b.floor(24, 54, 8, 6, 8, 'basalt');
    b.pit(18, 46, 20, 8); b.floor(26, 46, 4, 8, 8, 'basalt');   // 石橋
    b.floor(18, 34, 20, 12, 8, 'basalt');                       // 環形工坊
    b.pit(26, 38, 4, 4);
    b.ramp(26, 25, 4, 8, 'z', 2, 8, 'basalt'); b.floor(26, 33, 4, 1, 8, 'basalt');
    b.floor(22, 19, 12, 6, 2, 'basalt');                        // 爐底平台
    b.floor(38, 38, 2, 3, 8, 'basalt'); b.floor(40, 34, 10, 10, 8, 'basalt');
    b.ramp(44, 26, 3, 8, 'z', 5, 8, 'basalt');
    b.floor(40, 18, 12, 8, 5, 'basalt'); b.pit(46, 20, 3, 3);   // 澆鑄廳
    b.ramp(34, 20, 6, 3, 'x', 2, 5, 'basalt');
    b.floor(16, 38, 2, 3, 8, 'basalt'); b.floor(6, 34, 10, 10, 8, 'basalt');
    b.ramp(8, 26, 3, 8, 'z', 4, 8, 'basalt'); b.floor(4, 14, 9, 12, 4, 'basalt'); // 渣庫
    b.floor(26, 17, 4, 2, 2, 'basalt');
    b.floor(15, 2, 24, 15, 2, 'basalt');                        // 鎔爐心
    b.wall(15, 2, 2, 2, 9, 'soot'); b.wall(37, 2, 2, 2, 9, 'soot'); b.wall(15, 15, 2, 2, 9, 'soot'); b.wall(37, 15, 2, 2, 9, 'soot');

    b.gate('f1', 26, 33, 4, 1, 25, 23.6);
    b.bossDoor = { x: 26, z: 17, w: 4, d: 2 };
    b.arena = { x: 15, z: 2, w: 24, d: 15 };
    b.boss = { type: 'helga', x: 27 * CELL, z: 6 * CELL, yaw: 0 };
    b.exit = { x: 27 * CELL, z: 3.4 * CELL };

    // 熔渣會燒出路障；澆鑄臂控制走道；鑄工過熱後會當機，撐過去就贏了
    b.enemy('slag', 28, 48, 0); b.enemy('smith', 21, 36.6, 0.6); b.enemy('pourer', 35.4, 36.4, -0.8); b.enemy('slag', 23, 43, 0.8); b.enemy('slag', 34, 43, -0.8);
    b.enemy('smith', 44, 36.4, -0.6); b.enemy('pourer', 48.4, 41.6, -2.2); b.enemy('slag', 45.5, 39, -1); b.enemy('pourer', 50.4, 19.6, -0.8); b.enemy('slag', 44, 23.6, 0); b.enemy('smith', 42.4, 20.8, 0);
    b.enemy('pourer', 24, 20.6, 0.8); b.enemy('smith', 31, 21.8, 0.4);
    b.enemy('slag', 12, 41, 1.4); b.enemy('slag', 8, 37, 0.6); b.enemy('pourer', 5.6, 20, 0.6); b.enemy('smith', 9, 18.4, 0);

    b.chest('gun-7', 40, 25);
    b.rune('r-iron', 6, 22.6); b.rune('r-ash', 48, 42.6);
    b.item('f-stone', 'stone', 5.4, 15.4); b.item('f-shard', 'shard', 50.6, 24.6); b.item('f-emb', 'embers', 48.8, 35.2, 500); b.item('f-emb2', 'embers', 7.2, 42.6, 380); b.item('f-emb3', 'embers', 36.6, 35.2, 260);
    b.note(30.8, 57.6, '學徒的守則', '別問爐裡熔的是誰。\n別記住他們的名字。\n記住了，鐘就不會響。');
    b.note(14.6, 35.4, '鑄造紀錄 · 第一口', '銅，四千斤。錫，九百斤。\n名字，一個。自願。\n\n備註：他問我會不會痛。我說不會。\n我說謊了。');
    b.note(32.8, 20.4, '赫爾嘉的抱怨', '那個敲鐘的把鐘舌沉進湖裡，倒是乾脆。\n她不知道，裡面還關著一個人。\n\n渣塊別急著打，打碎了會變兩塊。\n澆鑄臂的火是貼著地走的，跳過去。\n工人燒紅了就別硬拼，等它自己停。\n師父衝過來停不下來，往旁邊閃。');

    [[20, 36], [36, 44], [20, 44.5], [42, 42.6], [48.6, 18.8], [23, 24], [33, 24]].forEach(([x, z], i) => b.prop('anvil', x, z, i * 0.9));
    [[24.6, 36], [31.4, 36], [24.6, 43.6], [31.4, 43.6], [41, 19.2], [12, 15.4], [14.6, 41], [18.4, 5], [35.6, 5], [18.4, 13.6], [35.6, 13.6]].forEach(([x, z], i) => b.prop('crucible', x, z, i));
    [[19.4, 40], [36.6, 41.8], [48.6, 36.4], [11.4, 24.8], [33, 20.2], [18, 9], [36, 9]].forEach(([x, z], i) => b.prop('gear', x, z, i % 2 ? 1.57 : 0.2, 1));
    [[19.2, 34.8], [36.8, 44.8], [41, 42.8], [51.2, 19], [5, 14.8], [7, 43], [24.8, 58.6], [31.2, 55.2]].forEach(([x, z], i) => b.prop('pipe', x, z, i * 0.8, 1));
    [[44, 42.8], [49, 38], [5.2, 24.4], [11.8, 22], [36.4, 39.4]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9));
    b.prop('bellshard', 11.4, 15.6, 0.7, 0.9); b.prop('bellshard', 44, 40, 2.2, 0.8); b.prop('arch', 28, 33.5, 0, 1); b.prop('arch', 28, 18.4, 0, 1); b.prop('arch', 28, 46, 0, 1.1);
    [[24.6, 54.6], [31.4, 54.6], [25.4, 34.7], [30.6, 34.7], [25.6, 19.5], [30.6, 19.5], [40.6, 37.4], [15.4, 37.2], [43.4, 33.4 + 0.8], [4.6, 25.4]].forEach(([x, z]) => b.torch(x, z));
    // ───── 新區域二：鑄道。地上的火口照著風箱的節奏噴 ─────
    b.oz = 60; b.camp(28, 55.5);
    b.pit(16, 28, 22, 16);
    b.floor(24, 50, 8, 10, 8, 'basalt'); b.floor(20, 53, 4, 3, 8, 'basalt'); b.floor(6, 51, 14, 7, 8, 'basalt');
    b.ramp(8, 43, 3, 8, 'z', 5, 8, 'basalt'); b.floor(6, 29, 12, 14, 5, 'basalt'); b.floor(18, 34, 20, 4, 5, 'basalt');       // 渣橋
    b.floor(38, 30, 13, 12, 5, 'basalt'); b.ramp(46, 22, 3, 8, 'z', 8, 5, 'basalt'); b.floor(42, 5, 9, 17, 8, 'basalt');
    b.floor(36, 8, 6, 3, 8, 'basalt'); b.floor(20, 5, 16, 11, 8, 'basalt'); b.pit(26, 9, 4, 3); b.floor(26, 0, 4, 5, 8, 'basalt');
    b.floor(32, 53, 8, 3, 8, 'basalt'); b.floor(40, 50, 9, 8, 8, 'basalt'); b.ramp(42, 42, 3, 8, 'z', 5, 8, 'basalt'); b.gate('f2', 42, 42, 3, 1, 41, 40.6);
    b.trap('vent', 19, 34, 3, 4, 0); b.trap('vent', 24, 34, 3, 4, 0.33); b.trap('vent', 29, 34, 3, 4, 0.66); b.trap('vent', 34, 34, 3, 4, 0); b.trap('vent', 8, 33, 8, 3, 0.4); b.trap('vent', 43, 12, 7, 3, 0); b.trap('vent', 43, 17, 7, 3, 0.5); b.trap('vent', 38, 8, 2, 3, 0.25);
    b.enemy('slag', 11, 54, 1.4); b.enemy('smith', 16, 55, 1.4); b.enemy('pourer', 16.4, 30.6, 0.6); b.enemy('slag', 10, 40, 0); b.enemy('smith', 9, 31.4, 0.4); b.enemy('slag', 28, 36, -1.5);
    b.enemy('pourer', 49.4, 31.6, -1); b.enemy('smith', 42, 34, -1.5); b.enemy('slag', 48, 39, -1); b.enemy('pourer', 49.4, 6.6, -0.8); b.enemy('slag', 45, 10, 0); b.enemy('smith', 23, 8, 1.4); b.enemy('slag', 32, 14, 1);
    b.item('f2-emb', 'embers', 7.2, 57, 380); b.item('f2-emb2', 'embers', 47.8, 56.8, 420); b.item('f2-emb3', 'embers', 21.4, 14.6, 400);
    b.note(30.8, 58.6, '風箱邊的粉筆字', '「地上先紅，再噴火。\n風箱一下、兩下，過。\n風箱三下，等。」');
    b.note(39.4, 40.6, '鑄造紀錄 · 第十九口', '裂了。重熔。\n名字沒有放進去，師父說再等等。\n\n等到最後，師父把自己的名字寫上去。\n大家都假裝沒有看見。');
    [[7, 52], [18.6, 57], [17, 41.6], [39.4, 31.4], [50, 41], [34.8, 6.4], [21, 10]].forEach(([x, z], i) => b.prop('anvil', x, z, i * 0.9)); [[25, 51], [7.2, 41.6], [44.6, 31.2], [43, 20.6], [34.6, 14.6], [47.6, 51.4]].forEach(([x, z], i) => b.prop('crucible', x, z, i));
    [[7, 36.4], [49.6, 35.4], [50, 14.6 + 1.4]].forEach(([x, z], i) => b.prop('gear', x, z, i % 2 ? 1.57 : 0.2)); [[31, 51], [17, 52], [43, 6], [21, 6.2], [41.4, 56.8], [16.8, 36.4 - 5]].forEach(([x, z], i) => b.prop('pipe', x, z, i * 0.8)); b.prop('bellshard', 12, 40, 0.8, 0.8); b.prop('arch', 28, 5, 0, 1); b.prop('arch', 28, 50.4, 0, 1);
    b.torch(24.6, 58.6); b.torch(20.6, 52.4); b.torch(17.4, 33.2); b.torch(38.6, 33.2); b.torch(45.4, 29.4 + 1); b.torch(42.6, 11.8); b.torch(35.4, 7.2); b.torch(25.4, 5.6); b.torch(30.6, 5.6);
    // ───── 新區域一：礦道 ─────
    b.oz = 120; b.start(28, 56.6);
    b.floor(24, 50, 8, 9, 8, 'basalt'); b.floor(26, 44, 4, 6, 8, 'basalt'); b.floor(20, 32, 16, 12, 8, 'basalt'); b.pit(26, 36, 4, 4);
    b.floor(36, 36, 6, 3, 8, 'basalt'); b.floor(42, 20, 9, 22, 8, 'basalt'); b.floor(34, 20, 8, 3, 8, 'basalt'); b.floor(18, 14, 16, 12, 8, 'basalt');
    b.floor(12, 18, 6, 3, 8, 'basalt'); b.floor(4, 6, 8, 18, 8, 'basalt'); b.floor(12, 7, 10, 3, 8, 'basalt'); b.floor(22, 4, 12, 7, 8, 'basalt'); b.floor(26, 0, 4, 4, 8, 'basalt');
    b.floor(26, 26, 4, 6, 8, 'basalt'); b.gate('f3', 26, 29, 4, 1, 27, 27);
    b.trap('vent', 38, 36, 2, 3, 0); b.trap('vent', 43, 32, 7, 3, 0.3); b.trap('vent', 43, 26, 7, 3, 0.8); b.trap('vent', 24, 18, 4, 4, 0.5); b.trap('vent', 14, 7, 3, 3, 0); b.trap('vent', 18, 7, 3, 3, 0.5);
    b.enemy('slag', 28, 45.4, 0); b.enemy('smith', 23, 38, 0.6); b.enemy('slag', 34, 34, -0.6); b.enemy('slag', 47, 39, -1.4); b.enemy('pourer', 49.4, 22, -0.8); b.enemy('smith', 46, 29.8, 0);
    b.enemy('smith', 30, 23, 1.4); b.enemy('slag', 21, 17, 0.8); b.enemy('pourer', 5.6, 8, 0.6); b.enemy('slag', 8, 19, 1.4); b.enemy('smith', 9, 12, 0); b.enemy('slag', 30, 8, -1.4);
    b.item('f3-emb', 'embers', 21.4, 42.6, 320); b.item('f3-emb2', 'embers', 49.6, 40.6, 360); b.item('f3-emb3', 'embers', 5.2, 22.6, 360);
    b.note(30.8, 52.6, '礦工的牌子', '「進坑前把名牌掛在這裡。\n出坑時記得拿走。」\n\n牆上還掛著四十幾塊。');
    b.note(19.6, 24.6, '沒寄出的工錢', '一袋銅錢，和一張字條：\n「等這口鐘鑄好就回家。」\n\n字條的邊緣燒焦了，錢還是新的。');
    [[25, 51], [21, 33.4], [35, 42.6], [43, 40.8], [33, 15.4], [11, 22.8]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9)); [[24.4, 34.4], [31.6, 41.4], [43.2, 23.6], [19.2, 20], [11, 7], [33, 5]].forEach(([x, z], i) => b.prop('crucible', x, z, i));
    [[35, 33], [50, 35.6], [6, 15]].forEach(([x, z], i) => b.prop('gear', x, z, i % 2 ? 1.57 : 0.2)); [[31, 57.6], [20.8, 39], [50, 30.6], [32.8, 24.6], [5, 11.4]].forEach(([x, z], i) => b.prop('pipe', x, z, i * 0.8)); b.prop('arch', 28, 50, 0, 1); b.prop('arch', 28, 32.4, 0, 1);
    b.torch(24.6, 54); b.torch(31.4, 50.6); b.torch(25.4, 43.4); b.torch(30.6, 43.4); b.torch(42.6, 35.4); b.torch(42.6, 23.6 + 1); b.torch(18.6, 21.6); b.torch(11.4, 17.2); b.torch(22.6, 6.4); b.torch(25.4, 14.6);
    b.oz = 0; b.camp(28, 56.5);
  },
};
