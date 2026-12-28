"""多周目：解鎖、選周目與倍率、頭目重生、倍率真的作用在傷害上；以及射擊模式的膛內有彈換彈。截圖 out/cycle_menu.png 要看。"""
from h import *
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
SAVE = '{"level":5,"embers":900,"lv":20,"vig":7,"end":6,"str":6,"shards":3,"stones":3,"opened":["g1","b1"],"taken":["r-keen","g-emb","g-shard","b-stone"],"bosses":["gravedigger","severin","elaine","moren","helga","nameless"],"weapon":"sword","runes":{}}'
DUEL = """()=>{const g=game,P=g.player,B=g.world.b.bossDoor;P.pos.set((B.x+2)*2,g.world.grid.heightAt((B.x+2)*2,(B.z-3)*2),(B.z-3)*2);adv(2.5);const e=g.boss;e.state='chase';e.guarding=false;e.stanceUp=false;const h=e.hp;e.receive(100,20,0,0,0,true);const d=h-e.hp;e.posture=0;e.addPosture(30);const po=e.posture;P.stand?.();P.invuln=0;P.state='move';P.hp=P.maxHp;P.guarding=false;P.receive({dmg:20,posture:0,stamina:0,x:0,z:0});return [d,po,P.maxHp-P.hp]}"""
def f(pg):
    ev = pg.evaluate
    ev("()=>localStorage.clear()"); pg.goto(URL + '?debug'); ev(SETUP); pg.click('[data-a=new]'); ev("()=>{game.toTitle()}"); ok('沒破關看不到多周目', pg.locator('[data-a=cyc]').count() == 0)
    for q, key in [('?debug', 'last-toll-save'), ('?debug&fps', 'last-toll-save-fps')]:
        ev("([k,v])=>localStorage.setItem(k,v)", [key, SAVE]); pg.goto(URL + q); ev(SETUP); pg.click('[data-a=cyc]'); ok(q + ' 預設帶入二周目', '從頭開始 2 周目' in pg.locator('[data-a=go]').inner_text())
        ok(q + ' 最多到二周目', pg.locator('[data-s="n+"]').is_disabled()); pg.click('[data-s="hp+"]'); pg.click('[data-s="dmg+"]'); shot(pg, 'cycle_menu' + ('_fps' if 'fps' in q else '')); pg.click('[data-a=go]'); ev("adv(1)")
        ok(q + ' 二周目從第一關開始', ev("JSON.stringify([game.save.level,game.save.cycle,game.save.foe,game.save.bosses,game.save.opened,game.save.taken,game.save.lv,game.mode,game.boss?.alive])"), ev("JSON.stringify([game.save.level,game.save.cycle,game.save.foe,game.save.bosses,game.save.opened,game.save.taken.length,game.save.lv,game.mode,game.boss?.alive])"))
        ok(q + ' 頭目與閘門重來、配件保留', ev("game.save.bosses.length===0&&game.boss.alive&&!game.world.gates.some(g=>g.open)&&(game.fps?game.save.shop.parts.includes('reddot')&&!game.save.taken.includes('r-keen')&&game.save.taken.includes('b-stone'):game.save.taken.includes('r-keen'))&&!game.save.taken.includes('g-emb')&&game.save.lv===20"))
        ok(q + ' 人在第一段的起點，新區域在前面', ev("Math.abs(game.player.pos.z-game.world.b.camps[0].z)<5&&game.world.b.camps[2].z<game.player.pos.z-200"), ev('game.player.pos.z'))
        d = ev(DUEL); ok(q + ' 生命 ×3、架式 ×√3、傷害 ×1.5', abs(d[0] - 100 / 3) < .1 and abs(d[1] - 30 / 3 ** .5) < .1 and abs(d[2] - 30) < .1, d)
        ev("()=>{game.tune({hp:1,dmg:1})}"); pg.goto(URL + q); ev(SETUP); ok(q + ' 重新整理後記得周目與強度', ev("[game.save.cycle,game.foe.hp,game.save.cleared]") == [2, 1, 1])
        # 鐘火旁只改強度，不重來
        pg.click('[data-a=cont]'); ev("()=>{const g=game,c=g.world.b.camps[0];g.player.spawnAt(c.x,c.z+1.5,Math.PI);adv(1.2);g.input.sim('interact');adv(.1)}"); pg.click('[data-a=cyc]'); pg.click('[data-s="hp+"]'); pg.click('[data-a=set]'); ok(q + ' 鐘火改強度立即生效', ev("[game.foe.hp,game.save.cycle,game.mode]") == [1.5, 2, 'panel']); ev("()=>game.resume()")
        # 破過關之後，去別關頭目一定在
        ev("()=>{game.save.bosses=['gravedigger','severin']}"); ev("()=>game.travel(1,false)"); pg.wait_for_timeout(1300); ok(q + ' 前往別關時頭目重生', ev("game.save.level===1&&!!game.boss?.alive"))
        ok(q + ' 前往＝從起點走', ev('Math.abs(game.player.pos.z-game.world.b.camps[0].z)<5'))
        ev('()=>game.travel(2,true)'); pg.wait_for_timeout(1300); ok(q + ' 直達頭目＝王房門口', ev('game.save.level===2&&game.boss.alive&&Math.hypot(game.player.pos.z-(game.world.b.bossDoor.z+game.world.b.bossDoor.d)*2,game.player.pos.x-(game.world.b.bossDoor.x+game.world.b.bossDoor.w/2)*2)<4'))
        ev("()=>{game.save.bosses=['nameless'];game.toTitle()}"); pg.click('[data-a=cyc]'); ok(q + ' 二周目破關後可選三周目', '從頭開始 3 周目' in pg.locator('[data-a=go]').inner_text())
    pg.goto(URL + '?debug&fps&cheat'); ev(SETUP); pg.click('[data-a=cont]'); print(ev(r'''()=>{const g=game,F=g.fps,I=g.input,o=[],T=(n,c,x='')=>o.push((c?'PASS ':'FAIL ')+n+' '+x);const heard=[];const play=g.audio.play.bind(g.audio);g.audio.play=(s,v)=>{heard.push(s);play(s,v)};g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;
      for(const id of ['ak','m4','ak12','spear','val','m870','mp7','m249','m110','m700']){F.swap(id);const run=(left)=>{I.clear();adv(1.6);F.ammo[id]=left;heard.length=0;let t=0;I.sim('guard');g.tick(1/60);while(F.reloadT>0&&t<9){g.tick(1/60);t+=1/60}return [t,heard.includes('bolt')||heard.includes('pump'),F.ammo[id]-F.mod.mag]};const m=F.mod.mag,a=run(F.def.shell?m-2:1),b=run(0);T(`${id} 膛內有彈不拉槍機、多一發`,!a[1]&&b[1]&&a[2]===(id==='m249'?0:1)&&b[2]===0&&a[0]<b[0]*.8,`${a[0].toFixed(2)}s / 空倉 ${b[0].toFixed(2)}s`)}return o.join('\n')}'''))
run(f)
