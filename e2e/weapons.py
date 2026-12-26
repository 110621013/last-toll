from h import *
OLD='''{"level":3,"embers":812,"lv":14,"vig":5,"end":4,"str":4,"shards":2,"stones":2,"opened":["g1","b1","c1"],"taken":["g-shard","b-stone","c-stone","c-shard"],"bosses":["gravedigger","severin","elaine"]}'''
SET="()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"
def f(pg):
    ev=pg.evaluate
    ev("(o)=>localStorage.setItem('last-toll-save',o)",OLD); pg.reload(); ev(SET)
    pg.click('text=繼續'); ev("adv(.3)")
    import json; o=json.loads(OLD); n=json.loads(ev("localStorage.getItem('last-toll-save')")); 
    print('old fields kept',all(n[k]==v for k,v in o.items() if k!='taken'),set(o['taken'])<=set(n['taken']),'backup same',{k:v for k,v in json.loads(ev("localStorage.getItem('last-toll-save-backup')")).items()}==o)
    print('added',[t for t in n['taken'] if t not in o['taken']],'maxhp',ev("[game.player.maxHp,game.player.maxStamina,game.player.atkMul,game.player.maxFlasks,game.world.def.name]"),ev("document.querySelector('.toast').innerText"))
    ev("()=>{const g=game,b=g.world.b.bonfire;g.player.pos.set(b.x,0,b.z+1.4);adv(.4)}"); pg.wait_for_timeout(300); pg.keyboard.press('KeyF'); ev("adv(.1)"); shot(pg,'u1')
    pg.click('[data-a=arms]'); pg.click('[data-w=shovel]'); pg.click('[data-r=r-keen]'); pg.click('[data-r=r-lung]'); ev("adv(.1)"); shot(pg,'u2')
    print('equip',ev("[game.player.weaponId,game.save.runes,game.player.maxStamina,game.player.atkMul]"),'third disabled',pg.locator('[data-r=r-wall]').is_disabled())
    pg.keyboard.press('Escape'); print('esc ->',pg.locator('h2').first.inner_text(), ev("game.mode")); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.reload(); ev(SET); pg.click('text=繼續'); print('reload',ev("[game.player.weaponId,game.save.embers,game.save.runes]"), 'toast again?',ev("document.querySelector('.toast').innerText"))
    # 撿符文
    ev("()=>{const g=game;g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;const i=g.world.b.items.find(i=>i.id==='r-tide');g.player.pos.set(i.x,g.world.grid.heightAt(i.x,i.z),i.z);adv(.4);g.input.sim('interact');adv(.1)}"); print('pickup',ev("game.save.taken.includes('r-tide')"),ev("document.querySelector('.toast').innerText"))
    print(ev(r'''()=>{const g=game,P=g.player,I=g.input,o=[];g.save.level=1;g.save.runes={};g.save.stones=g.save.str=0;g.save.end=0;g.save.bosses=['gravedigger','severin','elaine','moren','helga'];g.save.taken=[];g.begin(false);adv(.5);const EC=g.enemies[0].constructor;
    const mk=(type,z)=>{const e=new EC(g,{type,x:52,z,yaw:0});e.hp=99999;e.def={...e.def,hp:99999,posture:99999,attacks:{},hyper:true,speed:0};e.wake();return e};
    const arena=(w,d,n=1)=>{g.enemies.forEach(e=>e.dispose());g.boss=undefined;I.clear();g.save.weapon=w;P.equip();P.spawnAt(52,82,Math.PI);g.enemies=[];for(let i=0;i<n;i++){const e=mk('gravedigger',82-d);e.pos.x+=(i-(n-1)/2)*2.2;g.enemies.push(e)}adv(1.8);P.yaw=Math.PI;g.enemies.forEach(e=>e.hp=99999);g.lock=g.enemies[0];P.hp=P.maxHp};
    const run=(f,s=20)=>{const e=g.enemies[0],h=e.hp;adv(s,t=>{e.posture=0;f(t,e)});return ((h-e.hp)/s).toFixed(1)};
    for(const w of ['sword','shovel','longsword','handbell','oar','hammer']){const D=w==='oar'?3.4:w==='handbell'?5:2.4;
     arena(w,D);const L=run(()=>{if(P.state==='move'&&P.stamina>25||P.state==='attack'&&P.stamina>10)I.sim('light')});
     arena(w,D);const e0=P.hp;const H=run(()=>{if(P.state==='move'&&P.stamina>30)I.sim('heavy',w==='shovel');if(P.state==='attack'&&P.t>P.atk.wind)I.release('heavy')});
     arena(w,D);const B=run((t,e)=>{if(!(P.state==='move'&&P.stamina>22||P.state==='attack'&&P.stamina>10&&P.t>P.atk.wind))return;if(w==='handbell'&&e.marks>=5||w==='hammer'&&P.heat>85)I.sim('heavy');else I.sim('light')});
     o.push(`${w}: 每秒傷害 輕 ${L} 重 ${H} 正確用法 ${B} 失血 ${(P.maxHp-P.hp)|0}`)}
    const one=(w,d,act,pre,n=1)=>{arena(w,d,n);pre&&pre();const h=g.enemies.map(e=>e.hp);const s=P.stamina;act();return g.enemies.map((e,i)=>Math.round(h[i]-e.hp)).join('/')};
    o.push('蓄力鏟 點按/按住 '+one('shovel',2.4,()=>{I.sim('heavy');adv(2)})+' / '+one('shovel',2.4,()=>{I.sim('heavy',true);adv(2.6);I.release('heavy')}));
    o.push('鏟震波三敵 '+one('shovel',2.4,()=>{I.sim('heavy');adv(2)},null,3));
    o.push('長劍強化 前/後 '+one('longsword',2.4,()=>{I.sim('light');adv(1)})+' / '+one('longsword',2.4,()=>{I.sim('light');adv(1)},()=>{P.edge=4})+' 用完 '+P.edge);
    arena('longsword',2.4);I.sim('guard',true);adv(.2);const r=P.receive({dmg:30,posture:20,stamina:20,x:52,z:75,knock:1});o.push('長劍 0.2 秒格擋 '+r+' 強化 '+P.edge);adv(.5);const hp=P.hp;P.receive({dmg:30,posture:20,stamina:20,x:52,z:75,knock:1});o.push('長劍普通格擋漏傷 '+(hp-P.hp));I.release('guard');
    o.push('槳 遠/貼身 '+one('oar',3.6,()=>{I.sim('light');adv(1)})+' / '+one('oar',1.5,()=>{g.lock=undefined;I.sim('light');adv(1)}));
    o.push('槳跳攻 '+one('oar',3,()=>{I.sim('jump');adv(.3);I.sim('heavy');adv(1.5)}));
    arena('hammer',2.4);P.heat=95;const h0=P.hp;I.sim('light');adv(1.2);o.push('過熱自傷 '+Math.round(h0-P.hp)+' 熱度 '+P.heat);
    o.push('放熱 '+one('hammer',2.4,()=>{P.heat=70;P.heatHold=9;I.sim('heavy');adv(1.6)})+' 自傷 '+(P.maxHp-P.hp)+' 熱度 '+P.heat);
    arena('handbell',7);for(let i=0;i<5;i++){I.sim('light');adv(.9)}o.push('鐘印 '+g.enemies[0].marks);const q=g.enemies[0].hp;I.sim('heavy');adv(1.2);o.push('引爆 '+Math.round(q-g.enemies[0].hp)+' 剩 '+g.enemies[0].marks);
    return o.join('\n')}'''))
run(f)
