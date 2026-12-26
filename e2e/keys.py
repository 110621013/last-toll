from h import *
def f(pg):
    ev=pg.evaluate; ev("adv(.2)"); 
    # ── 按鍵設定（全用真實事件）
    pg.click('text=設定'); pg.click('text=按鍵設定'); shot(pg,'keys')
    print('guard slots',ev("game.input.keys.guard"),'roll',ev("game.input.keys.roll"))
    def cell(a,i): return pg.locator(f'[data-b={a}][data-i="{i}"]')
    cell('roll',1).click(); pg.wait_for_timeout(50); print(cell('roll',1).inner_text()); pg.keyboard.press('KeyG'); pg.wait_for_timeout(120); print('roll+G',ev("game.input.keys.roll"))
    cell('heal',0).click(); pg.wait_for_timeout(50); pg.keyboard.press('KeyE'); pg.wait_for_timeout(120); print('steal E',ev("[game.input.keys.heal,game.input.keys.guard]"))
    cell('jump',1).click(); pg.wait_for_timeout(50); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(150); print('jump+LMB',ev("[game.input.keys.jump,game.input.keys.light,!!game.input.capture]"))
    cell('lock',0).click(); pg.wait_for_timeout(50); pg.keyboard.press('Escape'); pg.wait_for_timeout(120); print('cancel',ev("game.input.keys.lock"),pg.locator('h2').first.inner_text())
    cell('jump',1).click(); pg.wait_for_timeout(50); pg.keyboard.press('Delete'); pg.wait_for_timeout(120); print('delete',ev("game.input.keys.jump"))
    print('saved',ev("JSON.parse(localStorage.getItem('last-toll-settings')).keys.heal")); pg.reload(); ev("()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"); print('reload',ev("game.input.keys.heal"))
    pg.click('text=設定'); pg.click('text=按鍵設定'); pg.click('text=恢復預設'); print('reset',ev("[game.input.keys.heal,game.input.keys.guard]"))
    pg.keyboard.press('Escape'); print(pg.locator('h2').first.inner_text()); pg.keyboard.press('Escape'); print('title?',pg.locator('.title').count())
    # ── 側鍵
    ev("()=>{game.begin(true);adv(1.2)}")
    cd=pg.context.new_cdp_session(pg); u=pg.url
    cd.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':500,'y':300,'button':'back','buttons':8,'clickCount':1}); ev("adv(.3)"); print('side guard',ev("game.player.guarding")); cd.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':500,'y':300,'button':'back','clickCount':1}); ev("adv(.1)"); pg.wait_for_timeout(300); print('released',ev("game.player.guarding"),pg.url==u)
    # ── 鐘火
    ev("()=>{const g=game,b=g.world.b.bonfire;g.enemies[0].receive(9999,0,0,0,0);g.save.embers=400;g.player.pos.set(b.x,0,b.z+1.4);g.player.hp=50;g.player.flasks=1;adv(.4)}")
    alive="game.enemies.filter(e=>e.alive).length"; a0=ev(alive); pg.wait_for_timeout(300); pg.keyboard.press('KeyF'); ev("adv(.1)"); print('sit',ev("[game.mode,game.player.hp,game.player.flasks]"),ev(alive)==a0); shot(pg,'fire')
    pg.locator('[data-a=vig]').click(); print('levelup',ev("[game.player.hp,game.player.maxHp,game.save.vig]"),ev(alive)==a0)
    pg.wait_for_timeout(300); pg.keyboard.press('Escape'); ev("adv(.1)"); print('esc leave',ev("[game.mode,game.player.state]"),ev(alive)==a0)
    pg.wait_for_timeout(300); pg.keyboard.press('KeyF'); ev("adv(.1)"); pg.locator('[data-a=rest]').click(); ev("adv(.1)"); print('rested',ev("[game.mode,game.player.hp,game.player.flasks,game.player.state]"),ev(alive),a0); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); print(ev("game.mode")); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); print('pause',ev("game.mode")); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); print('resume',ev("game.mode"))
    # ── 重攻擊打斷
    print(ev("""()=>{const g=game,P=g.player,I=g.input,out=[];const E=g.enemies[0].constructor;
    for(const type of ['husk','spear','archer','acolyte','knight'])for(const [act,lab] of [['light','輕'],['heavy','重']])for(const lead of [.05,.3]){g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.spawnAt(44,86,Math.PI);const e=new E(g,{type,x:44,z:84,yaw:0});g.enemies=[e];e.state='strafe';e.wait=99;adv(1.1);e.pos.set(44,0,84);P.pos.set(44,0,86);P.yaw=Math.PI;P.hp=P.maxHp;P.stamina=100;const n=Object.keys(e.def.attacks)[0];e.begin(n);e.chained=true;adv(lead);I.sim(act);let cut=false,again=99,t=0,swung=false;adv(2.2,()=>{t+=1/60;if(e.state==='stagger'&&!cut)cut=t;if(cut&&e.state==='attack'&&again===99)again=t-cut;});out.push(`${type} ${lab} 晚${lead}: 打斷=${!!cut} 扣血=${(P.maxHp-P.hp)|0} 再出手=${again.toFixed(1)} 敵血${Math.max(0,e.hp)|0}/${e.def.hp}`)}
    return out.join('\\n')}"""))
run(f)
