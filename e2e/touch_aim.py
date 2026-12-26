"""手機射擊模式的開鏡切換。截圖 out/touch_aim.png 要看。"""
from h import *
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
def f(pg):
    ev = pg.evaluate; pg.goto(URL + '?debug&fps&cheat'); ev(SETUP); pg.click('[data-a=new]'); ev("()=>{const g=game;g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.mode='play';window.tap=(c,up=true)=>{const e=document.querySelector('.tb.'+c),o={pointerType:'touch',pointerId:5,bubbles:true};e.setPointerCapture=()=>{};e.dispatchEvent(new PointerEvent('pointerdown',o));if(up){adv(.05);e.dispatchEvent(new PointerEvent('pointerup',o))}};dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))}")
    st = "()=>{adv(.8);game.touch.update();return [document.querySelector('.tb.heavy').textContent,+game.fps.ads.toFixed(1),+game.fps.zoom.toFixed(2)]}"
    def cycle(gun, sight, n):
        ev(f"()=>{{game.save.parts={{{gun}:{sight}}};game.fps.id='{gun}';game.fps.zoom=1;game.fps.refit()}}"); r = [ev(st)]
        for _ in range(n): ev("tap('heavy')"); r.append(ev(st))
        return r
    r = cycle('m4', "{sight:'scope'}", 4); ok('1–4 倍鏡：腰射→1→2.5→4→腰射', [x[0] for x in r] == ['開鏡', '1×', '2.5×', '4×', '開鏡'] and [x[1] for x in r] == [0, 1, 1, 1, 0], r)
    r = cycle('m4', "{sight:'reddot'}", 2); ok('紅點只有開關', [x[1] for x in r] == [0, 1, 0], r)
    cycle('m4', "{sight:'scope'}", 2); top = ev("['light','heavy','guard','roll','slide','heal','jump'].filter(c=>{const r=document.querySelector('.tb.'+c).getBoundingClientRect();return !document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).classList.contains(c)})"); order = ev("!!(document.querySelector('.scope').compareDocumentPosition(document.querySelector('.touch'))&4)"); shot(pg, 'touch_scope'); ok('倍鏡黑框不蓋住按鈕', top == [] and order, top)
    r = cycle('m700', '{}', 4); ok('M700 自帶倍鏡', len({x[2] for x in r[1:4]}) == 3 and r[4][1] == 0, r)
    cycle('m4', "{sight:'reddot'}", 1); a = ev("()=>{const F=game.fps,a=F.ammo.m4;tap('light',false);adv(.4);const e=document.querySelector('.tb.light');e.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:5}));return [a-F.ammo.m4,+F.ads.toFixed(1)]}"); ok('開著鏡單指射擊', a[0] >= 3 and a[1] == 1, a)
    shot(pg, 'touch_aim'); gap = ev("(()=>{const q=[...document.querySelectorAll('.tb:not(.menu)')].map(e=>e.getBoundingClientRect()).map(r=>[r.x+r.width/2,r.y+r.height/2,r.width/2]);let m=99;q.forEach((a,i)=>q.slice(i+1).forEach(b=>m=Math.min(m,Math.hypot(a[0]-b[0],a[1]-b[1])-a[2]-b[2])));return m})()"); ok('按鈕互不重疊', gap > 3, gap); ok('沒有倍率按鈕、有滑鏟', pg.locator('.tb.lock').count() == 0 and pg.locator('.tb.slide').count() == 1)
    a = ev("()=>{game.input.stick.y=1;tap('roll',false);adv(.4);return [game.player.sprinting,+game.fps.ads.toFixed(1)]}"); ok('按衝刺會收鏡並起跑', a[0] and a[1] < .2, a)
    a = ev("()=>{const g=game,e=document.querySelector('.tb.light'),P=(t,x,y)=>e.dispatchEvent(new PointerEvent(t,{pointerType:'touch',pointerId:7,clientX:x,clientY:y,bubbles:true}));g.input.clear();adv(.5);const y0=g.cam.yaw,p0=g.cam.pitch;P('pointerdown',700,300);P('pointermove',720,340);const am=g.fps.ammo.m4;adv(.3);const r=[g.cam.pitch-p0,g.cam.yaw-y0,am-g.fps.ammo.m4];P('pointerup',720,340);const p1=g.cam.pitch;P('pointermove',720,390);adv(.05);r.push(g.cam.pitch-p1);return r}"); ok('按著射擊拖曳：視角往下往右、持續開火，放開就停', abs(a[0] - .0023 * 40 * 1.8 * .8) < .01 and a[1] < -.02 and a[2] >= 2 and a[3] == 0, a)
    a = ev("()=>{const g=game,P=g.player;g.input.clear();P.spawnAt(P.pos.x,P.pos.z,Math.PI);g.cam.yaw=Math.PI;adv(1.2);tap('slide');const still=P.sliding;adv(.4);g.input.stick.y=1;adv(.5);tap('slide');const r=[still,P.sliding];adv(1);g.input.stick.y=0;return r}"); ok('移動中點滑鏟就會滑，站著不會', a == [False, True], a)
    ev("()=>{game.input.clear();dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse'}));game.input.sim('heavy',true);adv(.8)}"); a = ev("game.fps.ads"); ev("()=>{game.input.release('heavy');adv(.8)}"); ok('滑鼠仍是按住', a > .9 and ev("game.fps.ads") < .1)
    pg.goto(URL + '?debug'); ok('魂系保留鎖定鍵', pg.locator('.tb.lock').count() == 1 and pg.locator('.tb.slide').count() == 0)
run(f, 844, 390)
