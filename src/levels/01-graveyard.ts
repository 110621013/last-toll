import { CELL } from '../world/grid';
import type { LevelDef } from './builder';

/*
  北                頭目場
              霧門 |
  西台地 → 禮拜堂遺跡（拉桿）
     ↑         ↓ 斜坡 + 閘門（捷徑）
     └──── 中央墓園 ──── 東側沼地（支線）
                | 
             出生點／鐘火
*/
export const graveyard: LevelDef = {
  id: 'graveyard', name: '沉霧墓園', sub: '傍晚。死者還沒有躺下',
  intro: ['鐘停了七年。沒有鐘聲送行，死者就不肯躺下。', '你是最後一個守鐘人。今晚，要把鐘一口一口敲回來。', '規矩你知道：每敲一聲，鐘會拿走你的一段記憶。'],
  outro: ['歐恩倒下的地方，有一座很小的墓，擦得很乾淨。', '「鐘一響，她就真的走了。」他說。「我只是想再等一個晚上。」'],
  w: 48, h: 64, wallTop: 5, wallMat: 'rock', rough: 3,
  theme: {
    fade: 0,
    skyTop: 0x26343c, skyLow: 0xb3a98a, sun: 0xffdfa8, sunPower: 3.6, sunDir: [-0.75, 0.6, 0.22],
    fog: 0x8a8d80, fogDensity: 0.017, hemiSky: 0xa9bcc0, hemiGround: 0x3b3a2c, hemiPower: 2.3,
    mote: 0xe8d9a0, grass: 0xa8a45c, exposure: 1.12, backdrop: 'bell',
  },
  exitText: '敲響墓園的鐘',
  root: 55,
  build(b) {
    b.floor(17, 55, 10, 7, 0, 'dirt');          // 出生點
    b.floor(20, 49, 4, 6, 0, 'dirt');           // 小徑
    b.floor(10, 35, 24, 14, 0, 'dirt');         // 中央墓園
    b.ramp(6, 39, 4, 4, 'x', 2, 0, 'dirt');     // 往西台地
    b.floor(2, 30, 4, 14, 2, 'dirt');
    b.floor(2, 21, 4, 9, 2, 'dirt');
    b.ramp(6, 22, 4, 3, 'x', 2, 3, 'paving');   // 往禮拜堂
    b.floor(10, 20, 18, 7, 3, 'paving');        // 禮拜堂遺跡
    b.ramp(20, 27, 4, 6, 'z', 3, 0, 'paving');  // 捷徑斜坡
    b.floor(20, 33, 4, 2, 0, 'paving');
    b.floor(17, 18, 4, 2, 3, 'paving');         // 霧門
    b.floor(10, 2, 18, 16, 3, 'dirt');          // 頭目場
    b.ramp(34, 40, 2, 4, 'x', 0, -0.6, 'dirt'); // 沼地
    b.floor(36, 34, 10, 16, -0.6, 'mud');
    b.floor(38, 30, 5, 4, 0.45, 'paving');      // 要跳才上得去的石台
    b.wall(12, 26, 4, 1, 4.6, 'brick');
    b.wall(24, 20, 1, 2, 7, 'brick'); b.wall(13, 20, 1, 2, 6, 'brick');

    b.spawn = { x: 22 * CELL, z: 60 * CELL, yaw: Math.PI };
    b.bonfire = { x: 22 * CELL, z: 57.5 * CELL };
    b.gate('g1', 20, 34, 4, 1, 19.2, 25.6);
    b.bossDoor = { x: 17, z: 18, w: 4, d: 2 };
    b.arena = { x: 10, z: 2, w: 18, d: 16 };
    b.boss = { type: 'gravedigger', x: 19 * CELL, z: 6 * CELL, yaw: 0 };
    b.exit = { x: 19 * CELL, z: 3.5 * CELL };

    b.enemy('husk', 22, 46, 0); b.enemy('husk', 15, 41, 1); b.enemy('husk', 28, 39, 0);
    b.enemy('husk', 13, 37.5, 0.5); b.enemy('archer', 4, 34, 1.5);
    b.enemy('husk', 4, 26, 0); b.enemy('spear', 3.5, 23, 0);
    b.enemy('spear', 14, 23, -1.6); b.enemy('archer', 25.5, 24, -1.6);
    b.enemy('knight', 41, 41, -1.6); b.enemy('husk', 43, 47, -2);

    b.chest('gun-1', 26, 55); b.chest('gun-2', 42, 30);
    b.rune('r-keen', 4, 41.5); b.rune('r-firm', 41.5, 48.6);
    b.item('g-shard', 'shard', 40.5, 31.5); b.item('g-emb', 'embers', 44, 48, 180); b.item('g-emb2', 'embers', 11.5, 47.5, 80);
    b.note(24.5, 56.5, '守鐘人的規矩', '一、鐘響一聲，送走一人。代價是敲鐘人的一段記憶。\n二、舉盾的時機比盾更重要。在刀刃落下的瞬間架起，對手會先站不穩。\n三、武器亮起金光，可以擋；藍光，要跳；紅光，別擋，滾開。\n四、光最亮的一瞬之後，刀就會落下。\n五、架式崩了的敵人，就別讓他再站起來。');
    b.note(26, 36.2, '刻在墓碑背面', '「閘門從裡面鎖上了。\n要繞西邊的台地，從禮拜堂那頭下來。」');
    b.note(12, 24.5, '掘墓人的帳本', '第一天，埋了四個。鐘照常響。\n第二天，埋了一個。很小的一個。\n\n我去求敲鐘的人，今晚能不能別敲。\n她看了我很久，說好。');

    const rows = [[12, 45], [14, 45], [16, 45], [12, 43], [18, 43], [26, 45], [28, 45], [30, 45], [32, 45], [27, 42], [29.5, 42], [32, 42],
      [12, 39], [17, 38.5], [19, 40.5], [25, 37], [30, 37], [32, 38], [24.5, 41], [18, 58], [25.5, 60], [18.5, 60.5], [38, 36], [43, 37], [39, 46], [12, 5], [26, 6], [12, 14], [26, 14]];
    rows.forEach(([x, z], i) => b.prop('grave', x, z, Math.sin(i * 7) * 0.35, 0.85 + (i % 4) * 0.12));
    [[11, 36], [33, 47], [32.5, 36], [3, 31], [2.8, 43], [37, 48.5], [45, 35], [44.5, 43], [18, 56], [11, 16.5], [27, 3], [11, 3]].forEach(([x, z], i) => b.prop('tree', x, z, i * 1.7, 0.9 + (i % 3) * 0.25));
    [[12, 21], [16, 21], [22, 21], [26.5, 21], [12, 25], [26.5, 26]].forEach(([x, z], i) => b.prop(i % 3 === 1 ? 'stump' : 'pillar', x, z, i));
    [[10.5, 42], [33.4, 40], [20.4, 51], [45, 49]].forEach(([x, z], i) => b.prop('rock', x, z, i * 2, 0.9));
    b.prop('arch', 22, 34.5, 0, 1); b.prop('arch', 19, 19.5, 0, 1); b.prop('statue', 24, 10, -0.6, 1.1); b.prop('statue', 14, 10, 0.6, 1.1);
    b.torch(19.5, 35.4); b.torch(24.5, 35.4); b.torch(16.6, 20.4); b.torch(21.4, 20.4); b.torch(6.3, 38.6 + 0.6); b.torch(38.4, 33.4);
  },
};
