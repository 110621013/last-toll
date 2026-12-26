from h import *
SET="()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"
U=URL+'?debug'
def f(pg):
    ev=pg.evaluate
    # 一般模式：預警預設關、舊設定也關、死三次提醒
    ev("()=>{localStorage.setItem('last-toll-settings',JSON.stringify({sens:1,volume:.7,hints:true,quality:'low'}));localStorage.setItem('last-toll-save',JSON.stringify({level:0,embers:5,lv:1,vig:0,end:0,str:0,shards:0,stones:0,opened:[],taken:[],bosses:[],weapon:'sword',runes:{}}))}"); pg.goto(U); ev(SET)
    print('tells default',ev("[game.settings.tells,!!game.fps]")); ev("()=>game.begin(false)")
    for k in range(4):
        ev("()=>{const g=game,P=g.player,r=g.world.b.bossDoor;adv(1.2);P.pos.set((r.x+2)*2,3,(r.z-3)*2);adv(.3);P.invuln=0;P.hurt(9999)}"); b=pg.locator('.banner h2').inner_text(); ev("adv(1)"); 
        if k==0: shot(pg,'f_die')
        pg.wait_for_timeout(4000); ev("adv(.2)"); print(k+1,b,ev("[game.mode,game.save.deaths,game.player.dead]"),pg.locator('.card h2').all_inner_texts())
        if k==2: shot(pg,'f_tip'); pg.click('[data-a=yes]'); print('on',ev("[game.settings.tells,game.mode]"))
    main=ev("localStorage.getItem('last-toll-save')")
    # 射擊模式
    pg.goto(U+'&FPS'); ev(SET); print('fps',ev("[!!game.fps,game.save.level,game.save.embers]")); pg.click('[data-a=gun]'); print(pg.locator('[data-a=gun]').inner_text()); ev("()=>game.begin(true)")
    ev("()=>game.fps.swap('m4')"); pg.keyboard.press('Digit1'); print('數字鍵不換槍',ev("game.fps.id")=='m4'); ev("adv(1)"); pg.mouse.move(400,300); pg.mouse.down(); ev("adv(.4)"); pg.mouse.up(); print('mouse fire ammo',ev("game.fps.ammo")); pg.keyboard.press('KeyR'); ev("adv(.1)"); print('R',ev("game.fps.reloadT>0")); ev("adv(2.6)"); print(ev("game.fps.ammo"))
    ev("()=>{game.player.hp=30;}"); pg.keyboard.press('KeyE'); ev("adv(1.3)"); print('E heal',ev("[game.player.hp,game.player.flasks,game.player.guarding]")); pg.keyboard.press('ShiftLeft'); ev("adv(.1)"); print('roll',ev("game.player.state")); ev("adv(1)")
    pg.keyboard.press('Tab'); shot(pg,'f_tab'); print('Tab 不能換槍',pg.locator('[data-g=ak]').is_disabled()); pg.keyboard.press('Tab'); print('tab',ev("[game.fps.id,game.mode]"))
    print(ev(r'''()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[];const EC=g.enemies[0].constructor;
    const V=P.pos.clone().constructor;const aim=(e,head)=>{const h=head&&e.rig.j.head?e.rig.j.head.localToWorld(new V(0,.13,0)):e.center(new V(),.55),c=g.cam.cam.position,dx=h.x-c.x,dy=h.y-c.y,dz=h.z-c.z;g.cam.yaw=Math.atan2(dx,dz)+F.ry;g.cam.pitch=-Math.atan2(dy,Math.hypot(dx,dz))+F.rx};
    const arena=(type,d=8)=>{g.save.level=1;g.save.bosses=[];g.load(1);g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.spawnAt(52,82,Math.PI);const e=new EC(g,{type,x:52,z:82-d,yaw:0});g.enemies=[e];e.wait=99;adv(1.2);P.hp=P.maxHp=9999;return e};
    for(const id of ['ak','m4']){F.swap(id);for(const type of ['husk','spear','archer','knight','smith','echo'])for(const head of [0,1]){const e=arena(type);F.refill();let t=0,n=0;const a0=F.ammo[id];for(;t<20&&e.alive;t+=1/60){aim(e,head);I.sim('light',true);e.wait=99;g.tick(1/60)}I.clear();o.push(`${id} ${type} ${head?'頭':'身'} ${t.toFixed(2)}s`)}}
    // 固定準星連射 30 發的散布：不壓槍
    for(const id of ['ak','m4']){F.swap(id);arena('husk');g.enemies.forEach(e=>e.dispose());g.enemies=[];F.refill();adv(1);g.cam.pitch=0;I.sim('light',true);let mx=0,my=0;const s0=F.ammo[id];let t=0;while(F.ammo[id]>0&&t<6){g.tick(1/60);t+=1/60;mx=Math.max(mx,F.rx*57.3);my=Math.max(my,Math.abs(F.ry*57.3))}I.clear();adv(.6);o.push(`${id} 30發 ${t.toFixed(2)}s 上飄${mx.toFixed(1)}° 左右${my.toFixed(1)}° 0.6秒後回到${(F.rx*57.3).toFixed(2)}°`)}
    // 頭目：完美瞄準身體／真人約五成命中的估計，用該關合理倍率
    const mul=[1.08,1.31,1.54,1.54,1.77,2.0];for(let i=0;i<6;i++){const r=[];for(const id of ['ak','m4']){g.save.level=i;g.save.bosses=[];g.load(i);const b=g.world.b.bossDoor,x=(b.x+2)*2,z=(b.z-3)*2;P.pos.set(x,g.world.grid.heightAt(x,z),z);F.swap(id);adv(1.5);let t=0;const e=g.boss;while(e.alive&&t<120){P.atkMul=mul[i];P.hp=P.maxHp;P.posture=0;P.invuln=1;aim(e,0);I.sim('light',true);g.tick(1/60);t+=1/60}I.clear();r.push(id+' '+t.toFixed(0)+'s')}o.push('頭目'+(i+1)+' 全中 '+r.join(' '))}
    // 柱子擋子彈、牆擋子彈
    g.save.level=2;g.load(2);g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.spawnAt(36,84,Math.PI);const e=new EC(g,{type:'husk',x:46,z:84,yaw:0});g.enemies=[e];e.def.aggro=0;adv(1.1);let h=e.hp;for(let t=0;t<.6;t+=1/60){g.cam.yaw=Math.PI/2;aim(e,0);I.sim('light',true);g.tick(1/60)}I.clear();o.push('隔柱子射 '+(h-e.hp));e.def.aggro=10;
    return o.join('\n')}'''))
    pg.goto(U); print('main save same',ev("localStorage.getItem('last-toll-save')")==main)
run(f)
