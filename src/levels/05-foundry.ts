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
  id: 'foundry', name: '鑄鐘坑', sub: '每一口鐘裡，都熔著一個名字',
  intro: ['渡船靠岸的地方，土是熱的。這裡的一切都像用刀刻出來的，又黑又硬。', '最早的鐘在這裡鑄成。鑄鐘要銅、要錫，還要一個人的名字。', '名字燒掉了，鐘才會有聲音。'],
  outro: ['赫爾嘉鬆開手，鐘舌落在你腳邊，還燙著。', '「上面刻的是第一個守鐘人的名字。」她說。「拿去還他吧。他等得最久。」'],
  w: 56, h: 62, wallTop: 13, wallMat: 'iron', rough: 0, root: 36.7, exitText: '帶著鐘舌往下走',
  theme: {
    skyTop: 0x17151a, skyLow: 0x7a4a34, sun: 0xffd8b4, sunPower: 3.0, sunDir: [0.5, 0.7, 0.3],
    fog: 0x4c3a36, fogDensity: 0.014, hemiSky: 0xb8b0b4, hemiGround: 0x5c4034, hemiPower: 2.5,
    mote: 0xff8030, grass: 0x4a3a30, exposure: 1.2, backdrop: 'forge', style: 'woodcut',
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
    b.wall(15, 2, 2, 2, 9, 'iron'); b.wall(37, 2, 2, 2, 9, 'iron'); b.wall(15, 15, 2, 2, 9, 'iron'); b.wall(37, 15, 2, 2, 9, 'iron');

    b.spawn = { x: 28 * CELL, z: 58.5 * CELL, yaw: Math.PI };
    b.bonfire = { x: 28 * CELL, z: 56.5 * CELL };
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

    b.rune('r-iron', 6, 22.6); b.rune('r-ash', 48, 42.6);
    b.item('f-stone', 'stone', 5.4, 15.4); b.item('f-shard', 'shard', 50.6, 24.6); b.item('f-emb', 'embers', 48.8, 35.2, 500); b.item('f-emb2', 'embers', 7.2, 42.6, 380); b.item('f-emb3', 'embers', 36.6, 35.2, 260);
    b.note(30.8, 57.6, '學徒的守則', '別問爐裡熔的是誰。\n別記住他們的名字。\n記住了，鐘就不會響。');
    b.note(14.6, 35.4, '鑄造紀錄 · 第一口', '銅，四千斤。錫，九百斤。\n名字，一個。自願。\n\n備註：他問我會不會痛。我說不會。\n我說謊了。');
    b.note(32.8, 20.4, '赫爾嘉的抱怨', '渣塊別急著打，打碎了會變兩塊。\n澆鑄臂的火是貼著地走的，跳過去。\n工人燒紅了就別硬拼，等它自己停。\n\n師父衝過來停不下來，往旁邊閃。');

    [[20, 36], [36, 44], [20, 44.5], [42, 42.6], [48.6, 18.8], [23, 24], [33, 24]].forEach(([x, z], i) => b.prop('anvil', x, z, i * 0.9));
    [[24.6, 36], [31.4, 36], [24.6, 43.6], [31.4, 43.6], [41, 19.2], [12, 15.4], [14.6, 41], [18.4, 5], [35.6, 5], [18.4, 13.6], [35.6, 13.6]].forEach(([x, z], i) => b.prop('crucible', x, z, i));
    [[19.4, 40], [36.6, 41.8], [48.6, 36.4], [11.4, 24.8], [33, 20.2], [18, 9], [36, 9]].forEach(([x, z], i) => b.prop('gear', x, z, i % 2 ? 1.57 : 0.2, 1));
    [[19.2, 34.8], [36.8, 44.8], [41, 42.8], [51.2, 19], [5, 14.8], [7, 43], [24.8, 58.6], [31.2, 55.2]].forEach(([x, z], i) => b.prop('pipe', x, z, i * 0.8, 1));
    [[44, 42.8], [49, 38], [5.2, 24.4], [11.8, 22], [36.4, 39.4]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9));
    b.prop('bellshard', 11.4, 15.6, 0.7, 0.9); b.prop('bellshard', 44, 40, 2.2, 0.8); b.prop('arch', 28, 33.5, 0, 1); b.prop('arch', 28, 18.4, 0, 1); b.prop('arch', 28, 46, 0, 1.1);
    [[24.6, 54.6], [31.4, 54.6], [25.4, 34.7], [30.6, 34.7], [25.6, 19.5], [30.6, 19.5], [40.6, 37.4], [15.4, 37.2], [43.4, 33.4 + 0.8], [4.6, 25.4]].forEach(([x, z]) => b.torch(x, z));
  },
};
