"""手機限幀、降解析度、省電開關；電腦不受影響；舊存檔照常接續。用假的 120Hz 時脈直接呼叫 frame，不受測試機效能影響。"""
from h import *
from playwright.sync_api import sync_playwright
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
RUN = """([hz,s])=>{const g=game;g.renderer.setAnimationLoop(null);let n=0,sh=0;const r=g.render;g.render=()=>{n++;if(g.renderer.shadowMap.autoUpdate||g.renderer.shadowMap.needsUpdate)sh++;g.renderer.shadowMap.needsUpdate=false};let t=window.T0||1e6;for(let i=0;i<hz*s;i++){g.player.invuln=9;g.frame(t);t+=1000/hz}window.T0=t;g.render=r;return [n/s,sh/s,g.renderer.getPixelRatio()]}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"])
    for m in ['', '&fps']:
        c = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=3); pg = c.new_page(); pg.on('pageerror', lambda e: print('ERR', e)); n = m[1:] or '魂系'
        pg.goto(URL + '?debug' + m); pg.wait_for_selector('[data-a=new]'); pg.tap('[data-a=new]'); pg.evaluate("()=>{const s=game.save;s.level=2;s.lv=9;s.vig=4;s.embers=77;s.taken=['g-emb'];game.mode='play';game.saveNow?.()}")
        a = pg.evaluate(RUN, [120, 3]); ok(n + ' 120Hz 手機只畫 60 幀、陰影減半', abs(a[0] - 60) < 2 and abs(a[1] - 30) < 2, a)
        pg.evaluate("game.mode='pause'"); a = pg.evaluate(RUN, [120, 3]); ok(n + ' 暫停時 30 幀', abs(a[0] - 30) < 2, a)
        pg.evaluate("game.mode='play'"); a = pg.evaluate(RUN, [35, 8]); ok(n + ' 跟不上會降解析度', a[2] < 1.3, a)
        pg.evaluate("()=>game.ui.settings(()=>{})"); pg.evaluate("document.querySelector('[data-a=eco]').click()"); a = pg.evaluate("[game.settings.eco,JSON.parse(localStorage.getItem('last-toll-settings')).eco]"); ok(n + ' 省電開關會記住', a == [True, True], a)
        pg.evaluate("game.mode='play'"); a = pg.evaluate(RUN, [120, 3]); ok(n + ' 省電 30 幀', abs(a[0] - 30) < 2, a); pg.evaluate("game.render()"); shot(pg, 'pace_' + (m[1:] or 'soul'))
        c.close()
    c = b.new_context(viewport={'width': 844, 'height': 390}); pg = c.new_page(); pg.goto(URL + '?debug'); pg.wait_for_selector('[data-a=new]'); pg.click('[data-a=new]'); pg.evaluate("game.mode='play'"); a = pg.evaluate(RUN, [120, 2]); ok('電腦不限幀、陰影每幀', a[0] == 120 and a[1] == 120, a)
    pg.evaluate("()=>game.ui.settings(()=>{})"); ok('電腦沒有省電選項', pg.locator('[data-a=eco]').count() == 0)
