"""端對端測試共用工具。先 npm run build，再執行 python e2e/<腳本>.py。截圖放在 e2e/out/（不進 git）。"""
import os, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
OUT = ROOT / 'e2e' / 'out'; OUT.mkdir(exist_ok=True); os.chdir(OUT)
SETUP = "()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"

def run(fn, w=1280, h=720):
    """開無頭瀏覽器載入打包好的遊戲。頁面裡的 adv(秒, 每幀回呼) 會快轉遊戲，不必等真實時間"""
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('console', lambda m: print('C', m.type, m.text[:300]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
        pg.on('pageerror', lambda e: print('ERR', str(e)[:800]))
        pg.goto(URL + '?debug'); pg.evaluate(SETUP); fn(pg); b.close()

def shot(pg, n):
    pg.evaluate("()=>{game.renderer.shadowMap.needsUpdate=true;game.render()}"); pg.screenshot(path=str(OUT / f'{n}.png'))
