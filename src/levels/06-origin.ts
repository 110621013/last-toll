import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
                初鳴之地（頭目場）
                    霧門
     觀鐘臺 ↓跳下 ─ 上層平原（拉桿）
        ║橋              ↓ 閘門斜坡
      高島               |
        ↑斜坡            |
      西島 ══橋══ 灰白平原 ══橋══ 東島 → 殘響臺（支線）
                         |
                    出生點／鐘火
  四周都是虛空，沒有欄杆。
*/
export const origin: LevelDef = {
  id: 'origin', name: '初鳴之地', sub: '黎明。被拿走的記憶，都落在這裡',
  intro: ['第五聲。你忘了自己的名字。', '於是世界只剩下線條，像有人畫了一半，忘了後面是什麼。', '被鐘拿走的記憶都落在這裡。有人替大家一片一片收著，一個也不敢丟。'],
  outro: ['他終於放下了劍。你把鐘舌上的名字唸給他聽。', '他愣了很久。「……對。」他說。「那是我。」', '「那麼，這些也該還給你們了。」'],
  w: 60, h: 182, core: 64, wallTop: 0, wallMat: 'blank', rough: 0, root: 32.7, exitText: '裝上鐘舌，敲最後一聲',
  theme: {
    skyTop: 0x7c8694, skyLow: 0xe2d8c6, sun: 0xfff2d8, sunPower: 3.2, sunDir: [-0.45, 0.6, -0.4],
    fog: 0xb4afa6, fogDensity: 0.011, hemiSky: 0xe0e4ea, hemiGround: 0x9a9288, hemiPower: 1.7,
    mote: 0xfff0c8, grass: 0xcfc4a8, exposure: 1.02, backdrop: 'origin', style: 'sketch', trim: 'none',
  },
  build(b) {
    b.pit(0, 0, 60, 64);
    b.floor(26, 56, 8, 6, 0, 'graph'); b.floor(28, 52, 4, 4, 0, 'graph');
    b.floor(20, 38, 20, 14, 0, 'graph');            // 灰白平原
    b.floor(28, 37, 4, 1, 0, 'graph');
    b.ramp(28, 29, 4, 8, 'z', 4, 0, 'graph');
    b.floor(24, 22, 12, 7, 4, 'graph');             // 上層平原
    b.floor(12, 44, 8, 2, 0, 'graph');              // 西橋
    b.floor(4, 38, 8, 12, 0, 'graph');
    b.ramp(6, 30, 3, 8, 'z', 6, 0, 'graph');
    b.floor(4, 20, 9, 10, 6, 'graph');              // 高島
    b.floor(13, 24, 9, 2, 6, 'graph');
    b.floor(22, 22, 2, 5, 6, 'graph');              // 觀鐘臺：跳下上層平原
    b.floor(40, 44, 8, 2, 0, 'graph');              // 東橋
    b.floor(48, 38, 8, 12, 0, 'graph');
    b.ramp(50, 30, 3, 8, 'z', 3, 0, 'graph');
    b.floor(48, 20, 9, 10, 3, 'graph');             // 殘響臺
    b.floor(28, 20, 4, 2, 4, 'graph');
    b.floor(17, 3, 26, 17, 4, 'graph');             // 初鳴之地
    b.parapet({ x: 17, z: 3, w: 26, d: 17 }, 4.7, 'blank');
    b.wall(27, 20, 1, 2, 7.5, 'blank'); b.wall(32, 20, 1, 2, 7.5, 'blank');
    b.wall(27, 37, 1, 1, 4.4, 'blank'); b.wall(32, 37, 1, 1, 4.4, 'blank');
    b.wall(26, 41, 1, 3, 2.4, 'blank'); b.wall(33, 46, 3, 1, 2.8, 'blank'); b.wall(23, 47, 1, 2, 1.8, 'blank');

    b.gate('o1', 28, 37, 4, 1, 26.6, 27.6);
    b.bossDoor = { x: 28, z: 20, w: 4, d: 2 };
    b.arena = { x: 17, z: 3, w: 26, d: 17 };
    b.boss = { type: 'nameless', x: 30 * CELL, z: 8 * CELL, yaw: 0 };
    b.exit = { x: 30 * CELL, z: 5 * CELL };

    // 回聲學你；無面人趁你不看；守聲鐘替所有人擋刀，要先找到它
    b.enemy('echo', 30, 48, 0); b.enemy('faceless', 23, 43.6, 0.5); b.enemy('faceless', 37.4, 42.6, -0.5); b.enemy('chime', 31, 40.4, 0); b.enemy('echo', 36, 49.5, -0.6);
    b.enemy('echo', 16, 45, 1.6); b.enemy('faceless', 7, 41, 1); b.enemy('faceless', 9.6, 47, 1.6); b.enemy('chime', 5.6, 24, 0.6); b.enemy('echo', 8, 26, 0.4); b.enemy('faceless', 11, 23, 0.4); b.enemy('faceless', 18, 25, -1.6);
    b.enemy('chime', 33.6, 23.4, 0); b.enemy('echo', 32, 26, -1.6); b.enemy('echo', 28.6, 24.6, -1.6);
    b.enemy('faceless', 44, 45, -1.6); b.enemy('faceless', 52, 41, -1.4); b.enemy('chime', 53, 22.6, 0); b.enemy('echo', 50.6, 25, 0); b.enemy('echo', 54.6, 27, -0.6);

    b.chest('gun-8', 55, 39);
    b.rune('r-life', 5.2, 21.4); b.rune('r-end', 51, 48.4);
    b.item('o-stone', 'stone', 54.8, 21.4); b.item('o-emb', 'embers', 5.4, 48.6, 700); b.item('o-emb2', 'embers', 11.6, 21.2, 600); b.item('o-emb3', 'embers', 54.6, 48.8, 600);
    b.note(32.8, 59.6, '灰裡的字', '「請問，有人看見我的名字嗎？\n我記得它很短。\n我母親叫起來很好聽。」');
    b.note(38.6, 39.6, '一片記憶', '一個孩子站在鐘樓底下，仰著頭。\n有人從上面探出來，對他笑，喊了他一聲。\n\n聲音的部分，已經不見了。\n那個孩子，看起來有點像你。');
    b.note(34.8, 27.4, '不知道是誰刻的', '沒有臉的那些，別把背對著他們。\n鐘會替同伴擋刀，先打碎它。\n\n至於他。他會用你的劍法，因為那本來就是他教的。\n他停下來、劍尖垂地的時候，千萬別出手。\n他會想起所有替他敲過鐘的人。');

    [[22, 40], [38, 40], [22, 51], [38, 51], [25, 23], [35, 28], [5.4, 39.4], [11, 39.4], [49.4, 39.4], [49.4, 21.4], [5.4, 28.6]].forEach(([x, z], i) => b.prop(i % 3 === 1 ? 'stump' : 'pillar', x, z, i, 0.95));
    b.prop('bellshard', 28.5, 43.6, 0.4, 1.4); b.prop('bellshard', 53.6, 45.4, 2, 1.1); b.prop('bellshard', 8.6, 23, 1.2, 1.2); b.prop('bellshard', 20.4, 16.6, 2.6, 1.3); b.prop('bellshard', 39.6, 6.4, 5.4, 1.3);
    [[21, 45.5], [32, 54], [36, 44], [6, 46], [54, 40], [19, 6], [41, 17], [24, 27.8]].forEach(([x, z], i) => b.prop('grave', x, z, i, 1));
    [[35, 58], [21.4, 48.6], [10.6, 44], [49, 42.6], [7, 27.6], [55.6, 24], [34.8, 26]].forEach(([x, z], i) => b.prop('door', x - (i === 0 ? 1.8 : 0), z, i * 1.1, 1));
    [[37.6, 46.6], [22.6, 42.2], [11, 25.6], [53, 48.4], [20, 13.4], [40, 13.4]].forEach(([x, z], i) => b.prop('stair', x, z, i * 1.6, 1));
    [[29, 46.4], [34.6, 41], [8, 48.4], [50.4, 27.6], [25, 25.4]].forEach(([x, z], i) => b.prop('chair', x, z, i * 2.1, 1));
    b.prop('statue', 19.4, 11.5, 1.5, 1.5); b.prop('statue', 40.6, 11.5, -1.5, 1.5);
    b.prop('arch', 30, 37.5, 0, 1); b.prop('arch', 30, 21.5, 0, 1); b.prop('arch', 30, 52.4, 0, 1.2);
    [[26.8, 57], [33.2, 57], [27.3, 39], [32.7, 39], [27.3, 22.7], [32.7, 22.7], [18, 4], [42, 4], [18, 19], [42, 19]].forEach(([x, z]) => b.torch(x, z));
    // ───── 新區域二：忘川橋。有些路，畫的人不太記得了 ─────
    b.oz = 62; b.camp(30, 55.5); b.pit(0, 0, 60, 60);
    b.floor(24, 46, 12, 14, 0, 'graph'); b.floor(36, 49, 10, 3, 0, 'graph'); b.floor(46, 45, 10, 11, 0, 'graph');
    b.ramp(50, 37, 3, 8, 'z', 4, 0, 'graph'); b.floor(46, 26, 10, 11, 4, 'graph'); b.floor(14, 30, 32, 3, 4, 'graph');       // 長橋
    b.floor(4, 26, 10, 11, 4, 'graph'); b.ramp(6, 18, 3, 8, 'z', 0, 4, 'graph'); b.floor(4, 4, 10, 14, 0, 'graph'); b.floor(14, 8, 8, 3, 0, 'graph');
    b.floor(22, 5, 16, 10, 0, 'graph'); b.floor(28, 0, 4, 5, 0, 'graph');
    b.floor(14, 52, 10, 3, 0, 'graph'); b.floor(5, 46, 9, 10, 0, 'graph'); b.ramp(7, 37, 3, 9, 'z', 4, 0, 'graph'); b.gate('o2', 7, 37, 3, 1, 6, 35.6);
    b.floor(27, 26, 6, 11, 4, 'graph');
    b.trap('fade', 17, 30, 3, 3, 0); b.trap('fade', 22, 30, 3, 3, 0.5); b.trap('fade', 35, 30, 3, 3, 0.25); b.trap('fade', 40, 30, 3, 3, 0.75); b.trap('fade', 39, 49, 3, 3, 0.1); b.trap('fade', 16, 8, 4, 3, 0.4);
    b.enemy('echo', 30, 48, 0); b.enemy('faceless', 26, 47.4, 0); b.enemy('chime', 53, 47, -1); b.enemy('echo', 49, 51, -1.4); b.enemy('faceless', 53, 34, 0); b.enemy('echo', 48, 29, -1.4); b.enemy('chime', 30, 27.4, 0); b.enemy('faceless', 31.6, 35, 0);
    b.enemy('echo', 11, 31, 1.4); b.enemy('faceless', 6, 28, 0.6); b.enemy('chime', 6, 6, 0.6); b.enemy('echo', 10, 13, 0); b.enemy('faceless', 25, 12, 1.4); b.enemy('echo', 33, 8, 1.4);
    b.item('o2-emb', 'embers', 55, 27.2, 520); b.item('o2-emb2', 'embers', 6.2, 54.8, 560); b.item('o2-emb3', 'embers', 5.2, 16.8, 540);
    b.note(34.6, 57.6, '橋頭的說明', '「這座橋是憑印象畫的。\n想得起來的時候，它就在。\n想不起來的時候，請先站在原地。」');
    b.note(28.4, 35.6, '一片記憶', '有人在燈下補一件很小的衣服。\n針腳歪了，她拆掉重來。\n拆了三次。\n\n衣服的主人是誰，畫的人沒有寫。');
    [[25, 47], [35, 47], [25, 58.6], [47, 46], [55, 54.8], [47, 36], [55, 36], [5, 36], [13, 27], [13, 36], [5, 5], [13, 5], [23, 6], [37, 6], [37, 14], [27.8, 26.8], [32.2, 26.8]].forEach(([x, z], i) => b.prop(i % 4 === 1 ? 'stump' : 'pillar', x, z, i, 0.95));
    [[51, 49], [51, 31], [9, 33.6], [9, 9], [28, 9.6], [7, 49.6]].forEach(([x, z], i) => b.prop(i % 2 ? 'bellshard' : 'stair', x, z, i * 1.3, 1)); [[33.6, 50], [54, 43 + 6.6], [48.4, 34.6], [11, 16.4], [35, 12], [12.4, 48]].forEach(([x, z], i) => b.prop(i % 2 ? 'chair' : 'door', x, z, i * 1.7, 1)); b.prop('arch', 30, 5, 0, 1); b.prop('arch', 30, 46.4, 0, 1);
    b.torch(24.6, 52); b.torch(35.4, 52.6); b.torch(46.6, 48.4); b.torch(46.6, 29.4); b.torch(13.4, 29.4); b.torch(13.4, 33.6); b.torch(13.4, 7.4); b.torch(22.6, 11.6); b.torch(27.4, 5.6); b.torch(32.6, 5.6);
    // ───── 新區域一：空白的岸 ─────
    b.oz = 122; b.start(30, 56.6); b.pit(0, 0, 60, 60);
    b.floor(26, 50, 8, 9, 0, 'graph'); b.floor(28, 43, 4, 7, 0, 'graph'); b.floor(20, 31, 20, 12, 0, 'graph'); b.floor(40, 35, 8, 3, 0, 'graph'); b.floor(48, 20, 8, 20, 0, 'graph');
    b.floor(36, 22, 12, 3, 0, 'graph'); b.floor(22, 17, 14, 10, 0, 'graph'); b.floor(12, 20, 10, 3, 0, 'graph'); b.floor(4, 6, 8, 18, 0, 'graph'); b.floor(12, 8, 10, 3, 0, 'graph'); b.floor(22, 5, 14, 7, 0, 'graph'); b.floor(28, 0, 4, 5, 0, 'graph');
    b.floor(28, 27, 4, 4, 0, 'graph'); b.gate('o3', 28, 28, 4, 1, 27, 25.8);
    b.trap('fade', 42, 35, 3, 3, 0); b.trap('fade', 38, 22, 3, 3, 0.2); b.trap('fade', 43, 22, 3, 3, 0.7); b.trap('fade', 14, 20, 4, 3, 0.5); b.trap('fade', 14, 8, 3, 3, 0); b.trap('fade', 18, 8, 3, 3, 0.5);
    b.enemy('echo', 30, 36, 0); b.enemy('faceless', 23, 34, 0.6); b.enemy('faceless', 37, 40, -0.8); b.enemy('chime', 36, 32.6, 0); b.enemy('echo', 52, 33, 0); b.enemy('faceless', 54, 24, 0); b.enemy('chime', 53, 38, -1);
    b.enemy('echo', 26, 21, 1.4); b.enemy('faceless', 33, 25, 1.4); b.enemy('chime', 24, 18.4, 0.6); b.enemy('echo', 8, 18, 1.4); b.enemy('faceless', 6, 9, 0.8); b.enemy('echo', 27, 8, -1.4);
    b.item('o3-emb', 'embers', 21.2, 41.8, 460); b.item('o3-emb2', 'embers', 54.8, 21.2, 500); b.item('o3-emb3', 'embers', 5.2, 22.8, 500);
    b.note(32.8, 52.6, '岸邊的字', '「你來了。\n別急著找名字。\n先看看這裡還剩下什麼。」');
    b.note(34.8, 18.4, '一片記憶', '城砦的士兵圍著火堆，有人在笑。\n賽維爾也在，那時他的旗還沒有斷。\n\n他看起來很年輕。');
    [[21, 32], [39, 32], [21, 38], [39, 42], [49, 21], [49, 39], [55, 30], [23, 26], [35, 26], [5, 7], [11, 7], [23, 6], [35, 11]].forEach(([x, z], i) => b.prop(i % 4 === 1 ? 'stump' : 'pillar', x, z, i, 0.95));
    [[27, 40], [51, 28.6], [29, 20], [7.4, 14]].forEach(([x, z], i) => b.prop(i % 2 ? 'stair' : 'bellshard', x, z, i * 1.3, 1)); [[33, 38], [54.6, 35], [32, 23], [10.4, 12], [32, 7], [27, 53]].forEach(([x, z], i) => b.prop(i % 2 ? 'door' : 'chair', x, z, i * 1.7, 1)); b.prop('arch', 30, 43, 0, 1);
    b.torch(26.6, 54); b.torch(33.4, 50.6); b.torch(27.4, 42.4); b.torch(39.4, 34.4); b.torch(48.6, 25.6); b.torch(35.4, 21.4); b.torch(22.6, 23.6); b.torch(11.4, 19.4); b.torch(11.4, 11.6); b.torch(22.6, 7.4);
    b.oz = 0; b.camp(30, 58.5);
  },
};
