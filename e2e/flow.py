from h import *
JS=r'''async()=>{
const out=[];const ok=(n,c,x='')=>out.push((c?'PASS ':'FAIL ')+n+' '+x);
const g=game,I=g.input,P=g.player;
const lv=(i)=>{g.save.level=i;g.save.bosses=[];g.save.opened=[];g.save.taken=[];g.save.embers=0;g.save.drops=Object.fromEntries(['x'].map(k=>[k,k]));g.save.seed=0;g.begin(false);g.world.b.enemies.length=g.world.b.enemies.length;adv(1.2)};
const E=()=>g.boss.constructor;
const arena=(type,d=2)=>{lv(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;P.spawnAt(52,80,Math.PI);const e=new (EC)(g,{type,x:52,z:80-d,yaw:0});g.enemies=[e];adv(1.1);P.hp=P.maxHp;return e};
lv(1);window.EC=g.boss.constructor;
// 每種攻擊都打得到站著不動的玩家
for(const t of ['husk','spear','archer','knight','acolyte','gravedigger','severin','elaine','drowned','smith','slaglet','moren','helga','nameless']){
 const e=arena(t);const names=Object.keys(e.def.attacks);const miss=[];
 for(const n of names){const a=e.def.attacks[n];P.spawnAt(52,80,Math.PI);e.phase=a.phase||1;e.hp=e.def.hp;e.posture=0;const d=a.shot?7:a.blink||a.zones?6:Math.max(a.min+.3,Math.min(2.2,a.max));e.pos.set(52,0,80-d);e.yaw=0;adv(1.05);P.hp=P.maxHp;e.pos.set(52,0,80-d);e.wait=99;e.begin(n);const h0=P.hp;let hit=false;adv(3.2,()=>{if(P.hp<h0)hit=true;P.hp=Math.max(P.hp,60);if(e.state!=='attack'){e.wait=99;}});if(!hit)miss.push(n)}
 ok('attacks hit '+t,!miss.length,miss.join());
}
// 格擋、完美格擋、背後
{const e=arena('husk');e.wait=99;P.hp=P.maxHp;P.yaw=Math.PI;I.sim('guard',true);adv(1);e.pos.set(52,0,78);P.yaw=Math.PI;const s=P.stamina;e.begin('cut');adv(.75);ok('block',P.hp===P.maxHp&&P.stamina<s,`hp${P.hp} st${P.stamina|0}/${s}`);I.release('guard');}
{const e=arena('knight');P.hp=P.maxHp;P.yaw=Math.PI;e.pos.set(52,0,77.8);e.begin('wide');const a=e.atk;adv(a.wind-.02);I.sim('guard',true);adv(.12);ok('perfect guard',P.hp===P.maxHp&&e.posture>35&&P.stamina>=99,`post${e.posture}`);I.release('guard');}
{const e=arena('knight');P.hp=P.maxHp;e.pos.set(52,0,77.8);P.yaw=0;I.sim('guard',true);adv(.3);e.begin('smash');adv(1.4);ok('back hit through guard',P.hp<P.maxHp);I.release('guard');}
// 翻滾
{const e=arena('knight');P.hp=P.maxHp;e.pos.set(52,0,77.8);e.begin('wide');adv(.66);I.sim('roll');I.sim('left',true);adv(.4);I.release('left');ok('roll iframe',P.hp===P.maxHp,`hp${P.hp}`)}
// 跳震波、站著吃震波
for(const j of [0,1]){const e=arena('elaine');g.enemies=[];e.rig.root.visible=false;P.hp=P.maxHp;g.hazards.wave(52,0,74,14,10,24,0xffffff);adv(.83);if(j)I.sim('jump');adv(1);ok(j?'jump over wave':'wave hits grounded',j?P.hp===P.maxHp:P.hp<P.maxHp,`hp${P.hp}`)}
// 掃地招可跳
{const e=arena('spear');P.hp=P.maxHp;e.pos.set(52,0,78);e.begin('low');adv(.6);I.sim('jump');adv(.6);ok('jump over sweep',P.hp===P.maxHp,`hp${P.hp}`)}
// 崩架與處決
{const e=arena('knight');e.def.hyper;e.wait=99;e.addPosture(200);adv(.5);ok('posture break',e.state==='broken');const h=e.hp;e.pos.set(52,0,78.2);I.sim('light');adv(1.2);ok('riposte',h-e.hp>80||!e.alive,`-${h-e.hp|0}`)}
// 輕攻擊連段打死空殼
{const e=arena('husk');let n=0;for(;n<12&&e.alive;n++){P.hp=P.maxHp;P.stamina=100;g.lock=e;I.sim('light');adv(.45)}ok('kill husk',!e.alive,`swings~${n}`);ok('embers',g.save.embers===12)}
// 耐力耗盡、回復、破防
{const e=arena('husk');g.enemies=[];P.stamina=5;I.sim('roll');adv(.05);const a=P.state;adv(.8);I.sim('roll');P.stamina=-5;P.stamDelay=1;adv(.05);ok('stamina gates roll',a==='roll'&&P.state!=='roll');adv(3);P.hp=20;const f=P.flasks;I.sim('heal');adv(1.2);ok('heal',P.hp===85&&P.flasks===f-1,`${P.hp}`);P.stamina=5;P.yaw=Math.PI;I.sim('guard',true);adv(.4);P.stamina=3;P.receive({dmg:30,posture:30,stamina:40,x:52,z:75,knock:3});ok('guard break',P.state==='broken');I.release('guard')}
// 走圖：沿 BFS 走到拉桿、霧門（關門狀態）
const walk=(tx,tz,max=500)=>{ // 玩家流程用物理移動
 const G=g.world.grid,C=2;let t=0;const D=[[1,0],[-1,0],[0,1],[0,-1]];
 // 反向找路：正向 flow 後回溯
 const path=()=>{const f=G.flow(P.pos.x,P.pos.z,'player');let c=[Math.floor(tx/C),Math.floor(tz/C)],r=[c];if(f[G.idx(...c)]<0)return null;while(f[G.idx(...c)]>0){const v=f[G.idx(...c)];let nx=null;for(const[dx,dz]of D){const q=[c[0]+dx,c[1]+dz];if(!G.cell(...q))continue;if(f[G.idx(...q)]===v-1){const a=G.heightAt((q[0]+.5-dx*.49)*C,(q[1]+.5-dz*.49)*C),b=G.heightAt((c[0]+.5+dx*.49)*C,(c[1]+.5+dz*.49)*C);if(b-a<=1.1){nx=q;break}}}if(!nx)return null;c=nx;r.unshift(c)}return r};
 const r=path();if(!r)return 'nopath';let k=1,stuck=0,lp=P.pos.clone(),pk=0,tk=0;
 while(k<=r.length&&t<max){const q=k<r.length?[(r[k][0]+.5)*C,(r[k][1]+.5)*C]:[tx,tz];const dx=q[0]-P.pos.x,dz=q[1]-P.pos.z,d=Math.hypot(dx,dz);if(d<.7){k++;continue}if(k!==pk){pk=k;tk=0}else if((tk+=1/60)>3&&k<r.length){k++;continue}else if(tk>1&&tk%.5<1/60){const w=Math.random()<.5?1:-1;G.move(P.pos,-dz/d*w*.9,dx/d*w*.9,.36,false)}g.cam.yaw=Math.atan2(dx,dz);I.sim('forward',true);if(G.heightAt(P.pos.x+dx/d*.9,P.pos.z+dz/d*.9)>P.pos.y+.45&&P.grounded&&G.heightAt(P.pos.x+dx/d*.9,P.pos.z+dz/d*.9)<900)I.sim('jump');P.hp=P.maxHp;g.tick(1/60);t+=1/60;if(P.dead)return 'dead@'+r[k];if(P.pos.distanceTo(lp)<.01){if(++stuck>25){I.sim('jump');P.pos.x+=(Math.random()-.5)*.5;P.pos.z+=(Math.random()-.5)*.5}if(stuck>200)return 'stuck@'+(P.pos.x/2).toFixed(1)+','+(P.pos.z/2).toFixed(1)}else stuck=0;lp.copy(P.pos)}
 I.release('forward');adv(.4);return t<max?'ok '+t.toFixed(0)+'s':'timeout'};
window.walk=walk;
const names=[];
for(let i=0;i<6;i++){lv(i);g.traps.dispose();g.enemies.forEach(e=>{if(!e.isBoss){e.dispose()}});g.enemies=g.enemies.filter(e=>e.isBoss);P.hp=P.maxHp;const b=g.world.b;
 for(const it of [...b.items].sort((p,q)=>q.z-p.z)){const r=walk(it.x,it.z);I.sim('interact');adv(.2);ok(`L${i+1} item ${it.id}`,g.save.taken.includes(it.id),r)}
 lv(i);g.traps.dispose();g.enemies.forEach(e=>{if(!e.isBoss)e.dispose()});g.enemies=g.enemies.filter(e=>e.isBoss);P.hp=P.maxHp;const b2=g.world.b;for(const gt of [...b2.gates].sort((p,q)=>q.lz-p.lz)){const r=walk(gt.lx,gt.lz);I.sim('interact');adv(.2);ok(`L${i+1} lever ${gt.id}`,g.world.gates.find(q=>q.def.id===gt.id).open,r)}adv(2);
 const r2=walk((b.bossDoor.x+2)*2,(b.bossDoor.z-1.5)*2);adv(.3);ok(`L${i+1} boss start`,g.boss.awake&&g.lock===g.boss,r2);
 // 頭目自己打 25 秒，確認不會卡死且玩家會受傷
 let dmg=0,st=new Set();adv(25,()=>{if(P.hp<P.maxHp-1){dmg+=P.maxHp-P.hp;P.hp=P.maxHp}if(P.state==='broken')P.posture=0;st.add(g.boss.state)});ok(`L${i+1} boss fights`,dmg>60,`${dmg|0} ${[...st]}`);
 g.boss.receive(g.boss.hp*.6,0,0,0,0,true);adv(2.2);ok(`L${i+1} phase2`,g.boss.phase===2);const st2=new Set();adv(20,()=>{P.hp=P.maxHp;st2.add(g.boss.atkName)});names.push([...st2].join());
 ok(`L${i+1} boss in arena`,g.world.inArena(g.boss.pos.x,g.boss.pos.z));
 P.state='move';g.boss.receive(9999,0,0,0,0,true);adv(1.5);ok(`L${i+1} boss dead`,g.save.bosses.length===1&&g.world.exit.visible);
 const r3=walk(b.exit.x,b.exit.z+1);I.sim('interact');adv(.1);ok(`L${i+1} exit`,g.mode==='busy',r3);await new Promise(r=>setTimeout(r,1700));ok(`L${i+1} next`,i<5?g.save.level===i+1&&g.mode==='play':g.mode==='panel');
}
out.push(names.join(' | '));
// 墜崖、死亡、重生、餘燼
g.gen++;lv(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.save.embers=77;P.pos.set(49.5,0,94);adv(.1);g.cam.yaw=-Math.PI/2;I.sim('forward',true);adv(2.5);I.release('forward');ok('pit death',P.dead);
await new Promise(r=>setTimeout(r,4200));adv(.5);ok('respawn',!P.dead&&P.hp===P.maxHp&&g.save.embers===0);const s=g.stain;ok('stain on safe ground',s&&s.y>-1,s&&`${s.x.toFixed(1)},${s.y},${s.z.toFixed(1)}`);P.pos.set(s.x,s.y,s.z);adv(.2);I.sim('interact');adv(.1);ok('recover embers',g.save.embers===77);
// 鐘火
g.save.embers=500;const bf=g.world.b.bonfire;P.pos.set(bf.x,0,bf.z+1.4);adv(.4);I.sim('interact');adv(.05);ok('rest panel',g.mode==='panel');const m=P.maxHp;document.querySelector('[data-a=vig]').click();ok('level up',P.maxHp===m+14&&g.save.embers<500);document.querySelector('[data-a=ok]').click();ok('stand',g.mode==='play'&&P.state==='move');
// 追逐：敵人會繞路
lv(0);{const e=g.enemies.find(e=>e.spawn.type==='knight');g.enemies.forEach(x=>{if(x!==e)x.dispose()});g.enemies=[e];g.boss=undefined;P.spawnAt(60,82,0);e.def.aggro=99;e.wake();let md=99;adv(9,()=>{P.hp=P.maxHp;md=Math.min(md,e.pos.distanceTo(P.pos))});ok('chase over ramp',md<4,md.toFixed(1))}
return out}'''
def f(pg):
    pg.set_default_timeout(280000)
    
    for l in pg.evaluate(JS): print(l)
run(f,640,360)
