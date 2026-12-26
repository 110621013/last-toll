# 端對端測試

用無頭瀏覽器跑真正打包好的遊戲，快轉時間來驗證。單元測試（`npm test`）不需要這些。

```bash
pip install playwright pillow && playwright install chromium
npm run build
python e2e/flow.py
```

| 腳本 | 驗證什麼 | 什麼時候跑 |
|---|---|---|
| `flow.py` | 六關從頭走到尾：道具、拉桿、頭目、死亡、撿回餘燼 | 改關卡、流程、戰鬥之後 |
| `travel.py` | 選關、再戰頭目 | 改流程或存檔之後 |
| `shuffle.py` | 道具隨機換位後都撿得到、也離得開 | 改關卡或道具位置之後 |
| `mobs.py` | 各種小怪的特殊機制 | 改 `enemy.ts` 之後 |
| `boss_bot.py` | 0.2 秒反應的機器人照提示躲每一招 | 改頭目招式之後 |
| `weapons.py`、`heavy.py` | 舊存檔升級、六把武器的特性與每秒傷害 | 改武器數值之後 |
| `fuzz.py`、`fps_fuzz.py` | 亂按一輪，抓錯誤和 NaN | 大改之後 |
| `audio.py` | 音效有輸出，被瀏覽器暫停後會恢復 | 改 `audio.ts` 之後 |
| `keys.py`、`status.py` | 按鍵設定、鐘火、角色頁、難度、作弊存檔隔離 | 改介面之後 |
| `parts.py` | 配件撿取、更換、滾輪、倍鏡、消音，並輸出外觀截圖 | 改配件之後 |
| `cycle.py` | 多周目、倍率、頭目重生、膛內有彈的換彈 | 改 `cycle.ts`、流程或換彈之後 |
| `traps.py` | 各關機關、三個鐘火、伏兵、休眠、載入時間，並輸出各區截圖 | 改關卡或 `traps.ts` 之後 |
| `drink.py` | 喝鐘火瓶的動作、時機、被打斷時的收尾 | 改 `rig.ts`、`flask.ts` 或回復之後 |
| `guns.py` | 寶箱、十把槍的特性、每把槍的外觀與紅點截圖 | 改槍或寶箱之後 |
| `fps.py`、`fps_boss.py` | 射擊命中、後座、頭目遠距離出招分布 | 改 `src/fps/` 之後 |
| `shots.py`、`docs.py` | 各關截圖；`docs.py` 會覆蓋 `docs/4～6.jpg` | 改美術之後，要用眼睛看 |

`flow.py` 有四個已知的 FAIL，是測試走法造成的，不是遊戲壞掉：伊蓮的 blink、無名的 mirror（反擊架勢，本來就沒傷害），以及第二關兩個道具（機器人先跳下單向平台撿符文，又不拉那裡的拉桿）。

- `move.py`：衝刺耗盡、滑鏟、毒水、擺設擋投射物、箭雨貼地。
- `deaths.py`：用會失誤的機器人量一般模式每關死幾次才到頭目，調難度時跑。
- `touch_aim.py`：手機射擊模式的開鏡切換、拖曳壓槍、滑鏟。
- `items.py`：射擊模式的道具有沒有真的畫出來。
- `mobile.py`：手機各尺寸下介面互不重疊。
