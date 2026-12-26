import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
            頭目場
             霧門
   平台(拉桿) ←跳下─ 塔樓
      ↓閘門            ↑
   營房 ─ 中庭 ──→ 東城牆
             |
           斷橋（兩側深淵）
             |
          出生點／鐘火
*/
export const bastion: LevelDef = {
  id: 'bastion', name: '斷旗城砦', sub: '日落。他們守著一道不會來的命令',
  intro: ['你敲了第一聲。墓園安靜下來。', '你忘了自己是從哪條路來的。遠處的山，顏色好像淡了一點。', '城砦的人還醒著。他們在等撤退的鐘。'],
  outro: ['賽維爾單膝跪下，把劍插進石縫。', '「那天晚上，她要我守住這道門，別讓任何人上去敲鐘。」', '「我問她要守多久。她說，守到鐘響。」'],
  w: 52, h: 178, core: 60, wallTop: 7, wallMat: 'brick', rough: 0,
  theme: {
    fade: 0.3,
    skyTop: 0x39404c, skyLow: 0xd9b184, sun: 0xffd09a, sunPower: 4.0, sunDir: [0.78, 0.5, 0.25],
    fog: 0x9b8c7c, fogDensity: 0.013, hemiSky: 0xaab2bc, hemiGround: 0x4a443c, hemiPower: 2.1,
    mote: 0xff9a50, grass: 0x8a6a3c, exposure: 1.1, backdrop: 'spires',
  },
  exitText: '敲響城砦的鐘',
  root: 49,
  build(b) {
    b.pit(12, 43, 28, 9); b.pit(48, 12, 4, 28);
    b.floor(22, 52, 8, 6, 0, 'paving');
    b.floor(24, 42, 4, 10, 0, 'paving');         // 斷橋
    b.floor(14, 28, 24, 14, 0, 'paving');        // 中庭
    b.floor(12, 33, 2, 3, 0, 'paving');
    b.floor(4, 28, 8, 13, 0, 'dirt');            // 營房
    b.ramp(38, 36, 6, 3, 'x', 0, 3, 'paving');   // 上東城牆
    b.floor(44, 14, 4, 25, 3, 'paving');
    b.ramp(38, 16, 6, 3, 'x', 5, 3, 'paving');   // 上塔樓
    b.floor(33, 15, 5, 6, 5, 'paving');
    b.floor(20, 16, 13, 6, 3, 'paving');         // 平台：從塔樓跳下
    b.ramp(24, 22, 4, 6, 'z', 3, 0, 'paving');   // 捷徑階梯
    b.floor(24, 14, 4, 2, 3, 'paving');          // 霧門
    b.floor(15, 1, 22, 13, 3, 'paving');         // 頭目場
    b.wall(20, 34, 3, 1, 2.2, 'brick'); b.wall(30, 31, 1, 4, 2.6, 'brick'); b.wall(33, 38, 2, 1, 1.4, 'brick');
    b.wall(22, 42, 2, 1, 4, 'brick'); b.wall(28, 42, 2, 1, 4, 'brick');

    b.gate('b1', 24, 27, 4, 1, 23, 21);
    b.bossDoor = { x: 24, z: 14, w: 4, d: 2 };
    b.arena = { x: 15, z: 1, w: 22, d: 13 };
    b.boss = { type: 'severin', x: 26 * CELL, z: 4.5 * CELL, yaw: 0 };
    b.exit = { x: 26 * CELL, z: 2.2 * CELL };

    b.enemy('spear', 26, 45, 0); b.enemy('husk', 19, 38, 0.6); b.enemy('spear', 31.5, 36.5, -1);
    b.enemy('archer', 17, 30, 0.6); b.enemy('husk', 34, 31, 0); b.enemy('knight', 26, 32, 0);
    b.enemy('knight', 7, 34, 1.5); b.enemy('husk', 6, 30, 0.8); b.enemy('husk', 9, 39.5, 1.6);
    b.enemy('archer', 46, 30, 0); b.enemy('spear', 46, 24, 0); b.enemy('husk', 45.2, 17, 0);
    b.enemy('archer', 35, 17, 1.5); b.enemy('knight', 28, 18.5, 1.5);

    b.chest('gun-3', 37, 20);
    b.rune('r-wall', 10.6, 36); b.rune('r-lung', 21.4, 20.6);
    b.item('b-stone', 'stone', 5.2, 29.2); b.item('b-shard', 'shard', 34, 19.8); b.item('b-emb', 'embers', 46, 14.8, 260); b.item('b-emb2', 'embers', 36.8, 29, 150);
    b.note(28.6, 53.5, '釘在城門上的命令', '「鐘響三聲，全軍撤退。\n鐘未響，任何人不得離崗。」');
    b.note(15.2, 40.6, '炭筆字', '橫掃過來的時候別往後退，跳起來。\n騎士抬盾時別硬砍。逼他出手，再打他的空檔。');
    b.note(31.8, 17, '賽維爾的家書（未寄出）', '「旗子是我親手折斷的。\n沒有旗，就沒有人需要為它而死了。\n可是他們還是不肯走。\n\n上面那位，是為了一個孩子才停鐘的。\n我想，這理由比軍令好一點。」');

    [[16, 30], [20, 30], [32, 30], [36, 34], [16, 36], [36, 40]].forEach(([x, z], i) => b.prop(i % 2 ? 'stump' : 'pillar', x, z, i));
    [[22, 29], [30, 29], [15, 33], [36.7, 33], [19, 2.2], [23, 2.2], [29, 2.2], [33, 2.2]].forEach(([x, z]) => b.prop('banner', x, z, 0, 1));
    [[5, 33], [5.2, 38], [10, 29], [10.5, 30], [34, 40.5], [18, 40.7], [45, 21], [46.8, 34]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9));
    b.prop('statue', 17, 7, 1.2, 1.3); b.prop('statue', 35, 7, -1.2, 1.3);
    b.prop('arch', 26, 27.5, 0, 1); b.prop('arch', 26, 15.5, 0, 1); b.prop('arch', 26, 42.4, 0, 1);
    b.torch(23.5, 28.5); b.torch(28.5, 28.5); b.torch(23.5, 16.4); b.torch(28.5, 16.4); b.torch(22.6, 52.6); b.torch(29.4, 52.6);
    b.torch(37.5, 35.6); b.torch(44.4, 27); b.torch(5, 40.4); b.torch(15.6, 1.6); b.torch(36.4, 1.6); b.torch(15.6, 13.4); b.torch(36.4, 13.4);
    // ───── 新區域二：外郭。城頭的人照著軍令，按時放箭 ─────
    b.oz = 58; b.camp(26, 55.5);
    b.floor(20, 51, 12, 9, 0, 'paving'); b.floor(8, 30, 36, 21, 0, 'dirt');         // 校場
    b.floor(4, 32, 4, 4, 0, 'dirt'); b.ramp(4, 24, 3, 8, 'z', 3, 0, 'paving'); b.floor(4, 8, 8, 16, 3, 'paving'); // 西角樓
    b.floor(12, 14, 28, 3, 3, 'paving'); b.floor(40, 6, 8, 16, 3, 'paving');        // 城牆走道、東角樓
    b.ramp(32, 6, 8, 3, 'x', 0, 3, 'paving'); b.floor(20, 4, 12, 8, 0, 'paving'); b.floor(24, 0, 4, 4, 0, 'paving');
    b.ramp(24, 17, 4, 13, 'z', 3, 0, 'paving'); b.gate('b2', 24, 18, 4, 1, 22.4, 15.4);
    b.wall(14, 40, 4, 1, 1.5, 'brick'); b.wall(33, 36, 4, 1, 1.5, 'brick'); b.wall(24, 43, 4, 1, 1.5, 'brick');
    b.trap('volley', 8, 45, 36, 4, 0); b.trap('volley', 8, 38, 14, 4, 0.33); b.trap('volley', 28, 38, 16, 4, 0.5); b.trap('volley', 8, 31, 16, 4, 0.66); b.trap('volley', 16, 14, 7, 3, 0.2); b.trap('volley', 29, 14, 7, 3, 0.7);
    b.enemy('husk', 14, 43.4, 0); b.enemy('spear', 26, 41, 0); b.enemy('spear', 37, 43, -0.5); b.enemy('knight', 11, 35, 1); b.enemy('husk', 38, 33, -1); b.enemy('archer', 42, 31.4, -1);
    b.enemy('knight', 8, 20, 0); b.enemy('archer', 6, 10, 0.4); b.enemy('spear', 26, 15.5, -1.5); b.enemy('knight', 44, 18, -1.6); b.enemy('archer', 46, 8, -1.2); b.enemy('husk', 41.5, 9, -1); b.enemy('spear', 28, 8, 1.4);
    b.item('b2-emb', 'embers', 42.8, 49.6, 180); b.item('b2-emb2', 'embers', 5.2, 9.2, 220); b.item('b2-emb3', 'embers', 46.8, 20.6, 240);
    b.note(30.6, 57.8, '校場告示', '「箭落之處，地上先見紅。\n紅了就走，別站著看。\n\n城頭弓手每輪放箭，不論敵我，直到鐘響。」');
    b.note(10.6, 12.8, '弓手的刻痕', '每放一輪，刻一道。\n這面牆刻滿了，換下一面。\n\n底下已經沒有人了。可是沒有人說可以停。');
    [[20.8, 52], [31.2, 52], [9, 50], [43, 37], [20.8, 5], [31, 11]].forEach(([x, z]) => b.prop('banner', x, z, 0, 1));
    [[12, 47.6], [30, 49.6], [40, 40.6], [22, 35.6], [41, 35.6], [9.4, 43], [10.6, 22], [47, 12], [21, 10.6]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9));
    [[17, 50], [35, 50], [13, 31.4], [43, 45], [30.6, 31.6]].forEach(([x, z], i) => b.prop(i % 2 ? 'stump' : 'pillar', x, z, i)); b.prop('arch', 26, 51, 0, 1.1); b.prop('statue', 6.6, 14, 1.4, 1.1);
    b.torch(20.6, 58.6); b.torch(31.4, 58.6); b.torch(23.4, 31); b.torch(28.6, 31); b.torch(4.6, 35.4); b.torch(11.4, 9); b.torch(40.6, 21.4); b.torch(23.4, 4.6); b.torch(28.6, 4.6);
    // ───── 新區域一：攻城道 ─────
    b.oz = 118; b.start(26, 56.6);
    b.pit(14, 16, 20, 12);
    b.floor(22, 50, 8, 9, 0, 'paving'); b.floor(24, 44, 4, 6, 0, 'paving'); b.floor(6, 34, 40, 10, 0, 'dirt');     // 壕溝
    b.ramp(41, 28, 4, 6, 'z', 2, 0, 'dirt'); b.floor(34, 17, 14, 11, 2, 'paving'); b.floor(16, 21, 18, 3, 2, 'plank'); b.floor(5, 15, 11, 13, 2, 'paving');
    b.ramp(7, 9, 4, 6, 'z', 0, 2, 'paving'); b.floor(6, 4, 22, 5, 0, 'paving'); b.floor(24, 0, 4, 4, 0, 'paving');
    b.ramp(9, 28, 4, 6, 'z', 2, 0, 'dirt'); b.gate('b3', 9, 28, 4, 1, 8, 26.6);
    b.wall(18, 37, 1, 4, 2, 'brick'); b.wall(33, 38, 1, 4, 2, 'brick');
    b.trap('volley', 20, 34, 12, 5, 0); b.trap('volley', 20, 39, 12, 5, 0.5); b.trap('volley', 20, 21, 5, 3, 0.25); b.trap('volley', 27, 21, 5, 3, 0.75);
    b.enemy('husk', 26, 45.6, 0); b.enemy('spear', 12, 40, 1.4); b.enemy('husk', 9, 37, 1); b.enemy('knight', 38, 38, -1.4); b.enemy('husk', 43, 41, -1.6); b.enemy('archer', 46, 19, -0.6); b.enemy('spear', 38, 24, 0); b.enemy('husk', 42, 20, 0);
    b.enemy('spear', 18, 22.5, 1.5); b.enemy('archer', 7, 17, 0.8); b.enemy('knight', 11, 21, 1.4); b.enemy('husk', 18, 6, -1.4);
    b.item('b3-emb', 'embers', 7.2, 42.6, 140); b.item('b3-emb2', 'embers', 46.8, 26.6, 160); b.item('b3-emb3', 'embers', 6.4, 26.8, 170);
    b.note(28.8, 52.4, '逃兵的紙條', '「我數過了。箭落下前，地上會先紅一下。\n大約是喘一口氣的時間。\n夠一個人跑過去，不夠兩個人。」');
    b.note(35.4, 26.8, '工兵的遺言', '橋我們沒炸。\n上面說，撤退的時候要用。\n\n我們每天都來看一次橋還在不在。');
    [[8, 35], [15, 43], [36, 35], [44, 36], [23, 52], [35, 18.4], [47, 23], [14.6, 26.6], [6.4, 20], [26, 5]].forEach(([x, z], i) => b.prop('crate', x, z, i, 0.9));
    [[24.6, 49.4], [27.4, 49.4], [34.8, 22.6 - 3], [34.8, 25.6], [15.2, 19.6], [15.2, 25]].forEach(([x, z]) => b.prop('banner', x, z, 0, 1)); b.prop('arch', 26, 44.4, 0, 1); b.prop('rock', 12, 35, 1, 0.9); b.prop('rock', 40, 42.6, 2, 0.9);
    b.torch(22.6, 50.6); b.torch(29.4, 50.6); b.torch(40.4, 34.6); b.torch(34.6, 20.4); b.torch(15.4, 20.4); b.torch(11.6, 14.4 + 1); b.torch(23.4, 4.6);
    b.oz = 0; b.camp(26, 54.5);
  },
};
