"""矮螢幕（手機瀏覽器帶網址列）：每個選單的每顆按鈕都點得到、點擊會進全螢幕。用法：python short.py 寬 高"""
import sys
from h import *
from playwright.sync_api import sync_playwright
W, H = (int(x) for x in (sys.argv[1:3] or (773, 249)))
# 每個畫面的按鈕：能不能捲到、捲到後是否整顆在畫面內
CHK="""()=>{const bad=[],all=[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetParent&&!e.closest('.touch'));for(const e of all){e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(r.top<-1||r.bottom>innerHeight+1||r.left<-1||r.right>innerWidth+1||!(t&&(t===e||e.contains(t)||t.contains(e))))bad.push(e.textContent.trim().slice(0,10)+' '+[r.top,r.bottom,r.left,r.right].map(Math.round))}document.querySelectorAll('*').forEach(e=>{if(e.scrollTop)e.scrollTop=0});return [all.length,bad]}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--allow-file-access-from-files"])
    for m in ['&fps','']:
        c=b.new_context(viewport={'width':W,'height':H},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); pg.on('pageerror',lambda e:print('ERR',e)); n=m[1:] or 'soul'
        pg.goto(URL+'?debug&cheat'+m); pg.evaluate(SETUP); pg.tap('[data-a=new]'); pass
        pg.evaluate("()=>{const g=game;g.save.cleared=true;g.save.reached=5;g.toTitle();}"); pg.wait_for_timeout(300)
        S=[('title',"()=>game.ui.title(true)"),('pause',"()=>{game.begin(false);game.mode='play';game.pause()}"),('status',"()=>{game.resume();game.player.state='move';game.status()}"),('fire',"()=>{game.resume();game.panel(()=>game.ui.bonfire())}"),('set',"()=>game.ui.settings(()=>{})"),('map',"()=>game.ui.map(()=>{})"),('cycle',"()=>game.ui.cycles(()=>{})"),('note',"()=>game.ui.note('潮汐表','水發綠之前，會先冒泡。門廊比街面高一階，站上去就沾不到。')")]
        for k,js in S:
            try: pg.evaluate(js); pg.wait_for_timeout(120); r=pg.evaluate(CHK); print('PASS' if r[0] and not r[1] else 'FAIL',n,k,r[0],r[1][:6]); pg.screenshot(path=f's_{n}_{k}.png')
            except Exception as e: print('FAIL',n,k,'EXC',str(e)[:160])
        pg.evaluate("async()=>{if(document.fullscreenElement)await document.exitFullscreen()}"); pg.evaluate("()=>{window.fs=0;Element.prototype.requestFullscreen=async()=>{fs++};game.toTitle()}"); pg.touchscreen.tap(W*.3,H*.9); pg.wait_for_timeout(100); a=pg.evaluate("fs"); pg.evaluate("()=>{game.begin(false);window.fs=0}"); pg.touchscreen.tap(W*.6,H*.5); pg.wait_for_timeout(100); print('PASS' if a and not pg.evaluate("fs") else 'FAIL',n,'標題點一下進全螢幕，遊戲中不會',a)
        c.close()
