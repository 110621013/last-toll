"""選關：破關存檔從標題和鐘火回到前面的關卡、再戰頭目，一般與射擊模式都測。"""
from h import *
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
SAVE = '{"level":5,"embers":900,"lv":20,"vig":7,"end":6,"str":6,"shards":3,"stones":3,"opened":["g1","b1"],"taken":["r-keen"],"bosses":["gravedigger","severin","elaine","moren","helga","nameless"],"weapon":"oar","runes":{}}'
def f(pg):
    ev = pg.evaluate
    for q, key in [('?debug', 'last-toll-save'), ('?debug&fps', 'last-toll-save-fps')]:
        ev("([k,v])=>localStorage.setItem(k,v)", [key, SAVE]); pg.goto(URL + q); ev(SETUP)
        pg.click('[data-a=map]'); shot(pg, 'map'); pg.click('[data-go="0"]:not([data-re])'); ev("adv(.5)")
        ok(q + ' 標題選第一關', ev("game.save.level===0&&game.world.def.id==='graveyard'&&game.mode==='play'&&!!game.boss"), ev("[game.save.lv,game.save.embers]")); ok(q + ' 破關後頭目重生', ev("game.boss.alive&&!game.world.exit.visible"))
        ev("()=>{const b=game.world.b.bonfire;game.player.pos.set(b.x,0,b.z+1.4);adv(.4)}"); pg.wait_for_timeout(300); pg.keyboard.press('KeyF'); ev("adv(.1)"); pg.click('[data-a=map]'); ok(q + ' 目前這關可以從頭走', pg.locator('[data-go="0"]:not([data-re])').inner_text() == '從頭走'); shot(pg, 'map')
        pg.click('[data-go="1"][data-re]'); pg.wait_for_timeout(1200); ev("adv(.5)"); ok(q + ' 鐘火再戰第二關', ev("game.save.level===1&&game.boss?.alive&&game.mode==='play'&&game.world.fog.visible"))
        ev("()=>{const r=game.world.b.bossDoor;game.player.pos.set((r.x+2)*2,3,(r.z-3)*2);adv(2.5);game.boss.state='chase';game.boss.guarding=false;game.boss.receive(99999,0,0,0,0,true);adv(1)}"); ok(q + ' 打贏後紀錄恢復、沒有重複', ev("game.save.bosses.filter(b=>b==='severin').length") == 1)
        pg.reload(); ev(SETUP); ok(q + ' 重新整理後還能去第六關', ev("game.save.level") == 1); pg.click('[data-a=map]'); pg.click('[data-go="5"]:not([data-re])'); ev("adv(.3)"); ok(q + ' 回第六關', ev("game.world.def.id") == 'origin')
run(f)
