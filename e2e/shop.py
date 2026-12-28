"""射擊模式的商店：寶箱與大堆餘燼、購買流程、新周目重置、手機版面、栓動槍後座。截圖 out/shop_*.png 要看。"""
from h import *
from playwright.sync_api import sync_playwright
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
S = "document.querySelector('.panel')"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"])
    for name, o in [('pc', dict(viewport={'width': 1280, 'height': 720})), ('phone', dict(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)), ('short', dict(viewport={'width': 773, 'height': 249}, is_mobile=True, has_touch=True, device_scale_factor=2))]:
        c = b.new_context(**o); pg = c.new_page(); pg.on('pageerror', lambda e: print('ERR', e)); ev = pg.evaluate; hit = pg.click if name == 'pc' else pg.tap
        pg.goto(URL + '?debug&fps'); ev(SETUP); hit('[data-a=new]')
        ok(name + ' 新遊戲沒有買過東西', ev("JSON.stringify(game.save.shop)") == '{"guns":[],"parts":[]}')
        got = ev("""()=>{const g=game,P=g.player,o=[];for(let l=0;l<6;l++){g.save.level=l;g.load(l);g.mode='play';g.traps.dispose();g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;for(const i of [...g.world.b.chests,...g.world.b.items.filter(i=>i.kind==='rune')]){const e=g.save.embers;const ch=!i.kind;P.spawnAt(i.x+(ch?Math.sin(i.yaw)*1.5:0),i.z+(ch?Math.cos(i.yaw)*1.5:0),0);adv(.6);const t=document.querySelector('.prompt').innerText;g.input.sim('interact');adv(.1);o.push([l,ch?'箱':'堆',g.save.embers-e,t])}}return o}""")
        ok(name + ' 每個寶箱與大堆都給餘燼、不給槍', len(got) == 20 and all(q[2] >= 250 for q in got) and ev("JSON.stringify(game.save.shop)") == '{"guns":[],"parts":[]}', sum(q[2] for q in got))
        ev("()=>{game.save.embers=1500;game.panel(()=>game.ui.arms(()=>game.resume(),true))}"); a = ev("game.save.embers"); hit('[data-lg=m700]')
        ok(name + ' 點貴的槍只看介紹、買不起', ev("game.save.embers") == a and pg.locator('[data-a=buy]').count() == 0 and '還差 1700' in pg.inner_text('.info'))
        hit('[data-lg=m870]'); shot(pg, f'shop_{name}_gun'); ok(name + ' 點一下還沒扣款', ev("game.save.embers") == 1500); hit('[data-a=buy]')
        ok(name + ' 購買後扣款並換上', ev("[game.save.embers,game.fps.id,game.fps.ammo.m870,game.save.shop.guns.join()]") == [100, 'm870', 6, 'm870'], ev("[game.save.embers,game.fps.id,game.fps.ammo.m870]"))
        ev("()=>{game.save.embers=2000;game.ui.arms(()=>game.resume(),true)}"); hit('[data-g=m4]'); hit('[data-lp=scope]'); shot(pg, f'shop_{name}_part'); hit('[data-a=buy]')
        ok(name + ' 買配件直接裝上', ev("[game.save.embers,game.fps.kit.sight,JSON.parse(localStorage.getItem('last-toll-save-fps')).shop.parts.join()]") == [1200, 'scope', 'scope'])
        ev("()=>game.ui.arms(()=>game.resume(),false)"); hit('[data-lg=mp7]'); ok(name + ' 路上不能買槍', pg.locator('[data-a=buy]').count() == 0 and '鐘火' in pg.inner_text('.paybar')); hit('[data-g].sel'); hit('[data-lp=reddot]'); ok(name + ' 路上可以買配件', pg.locator('[data-a=buy]').count() == 1)
        c.close()
    c = b.new_context(); pg = c.new_page(); pg.goto(URL + '?debug&fps'); ev = pg.evaluate; ev(SETUP); pg.click('[data-a=new]')
    # 舊存檔
    ev("()=>{const s=game.save;delete s.shop;s.chests={'gun-1':'m249','gun-2':'ak12','gun-3':'val','gun-4':'m110','gun-5':'mp7','gun-6':'m870','gun-7':'spear','gun-8':'m700'};s.taken=['gun-1','gun-3','r-keen'];s.drops={'r-keen':'r-ash'};localStorage.setItem('last-toll-save-fps',JSON.stringify(s))}"); pg.goto(URL + '?debug&fps'); ev(SETUP); pg.click('[data-a=cont]')
    ok('舊存檔的槍與配件保留', ev("[game.save.shop.guns.slice().sort().join(),game.save.shop.parts.join()]") == ['m249,val', 'comp'], ev("JSON.stringify(game.save.shop)"))
    ev("()=>{game.save.cleared=1;game.newCycle(2,{hp:1,dmg:1})}"); pg.wait_for_timeout(1500); ok('新周目寶箱重置、買過的保留', ev("[game.save.taken.length,game.save.shop.guns.length]") == [0, 2], ev("[game.save.taken.join(),game.save.level]"))
    # 栓動與泵動後座
    r = ev("""()=>{const g=game,F=g.fps,P=g.player,o={};g.save.cheat=true;g.mode='play';g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;for(const id of ['m700','m870','ak']){F.swap(id);F.refill();adv(2);g.input.clear();g.input.sim('light',true);adv(.02);g.input.release('light');let pk=0,t=0,half=0;for(;t<3;t+=1/60){g.tick(1/60);pk=Math.max(pk,F.rx);if(!half&&t>.05&&F.rx<pk*.35)half=t}o[id]=[+pk.toFixed(3),+half.toFixed(2)]}return o}""")
    ok('M700、M870 開槍後很快回正', r['m700'][0] > .02 and 0 < r['m700'][1] < .6 and 0 < r['m870'][1] < .6, r)
