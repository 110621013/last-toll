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
  w: 60, h: 64, wallTop: 0, wallMat: 'blank', rough: 0, root: 32.7, exitText: '裝上鐘舌，敲最後一聲',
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

    b.spawn = { x: 30 * CELL, z: 60.5 * CELL, yaw: Math.PI };
    b.bonfire = { x: 30 * CELL, z: 58.5 * CELL };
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
  },
};
