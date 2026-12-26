from h import *
from PIL import Image
S=[]
JS=r'''()=>{const g=game,P=g.player,I=g.input,out=[];const ok=(n,c,x='')=>out.push((c?'PASS ':'FAIL ')+n+' '+x);
g.save.level=1;g.save.bosses=[];g.begin(false);adv(.5);const EC=g.enemies[0].constructor;
const setup=(list)=>{g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.hazards.clear();I.clear();P.spawnAt(52,82,Math.PI);P.hp=P.maxHp;g.lock=undefined;g.cam.snap(Math.PI);g.enemies=list.map(([type,x,z,yaw=0])=>new EC(g,{type,x,z,yaw}));adv(1.05);P.hp=P.maxHp;P.pos.set(52,0,82)};
// 溺者
setup([['drowned',52,72]]);let e=g.enemies[0];ok('drowned hidden',e.hidden&&e.sink>1);P.pos.set(52,0,75.6);adv(.2);ok('ambush emerges',e.state==='roar',e.state);adv(1);let soaked=false;adv(6,()=>{P.hp=P.maxHp;if(P.soaked>0)soaked=true});ok('soaks',soaked);P.set('move');P.soaked=2;P.stamina=100;I.sim('roll');adv(.05);ok('no roll while soaked',P.state!=='roll',P.state);
// 蟹
setup([['crab',52,79.6]]);e=g.enemies[0];e.wake();e.wait=99;e.yaw=0;P.yaw=Math.PI;let h=e.hp;I.sim('light');adv(.4);ok('crab front blocked',e.hp===h,`${h-e.hp}`);e.yaw=Math.PI;e.t=0;h=e.hp;e.receive(20,15,52,82,1);ok('crab back hit',e.hp<h);e.yaw=0;e.receive(38,38,52,82,1,false,true);e.receive(38,38,52,82,1,false,true);ok('crab flips by 2 heavies',e.state==='broken');
// 水母
setup([['jelly',52,79.8],['spear',52,73]]);e=g.enemies[0];const sp=g.enemies[1],sh=sp.hp;e.wake();P.yaw=Math.PI;I.sim('light');adv(.35);ok('jelly lit',e.fuse>=0,e.fuse);const z0=e.pos.z;adv(1.6);ok('jelly batted',z0<79.5,z0.toFixed(1));ok('jelly bombs ally',sp.hp<sh,`${sp.hp|0}/${sh}`);
setup([['jelly',52,77]]);e=g.enemies[0];e.wake();adv(4.5);ok('jelly hurts idle player',P.hp<P.maxHp&&!e.alive);
// 熔渣
setup([['slag',52,76]]);e=g.enemies[0];e.wake();adv(2);e.receive(999,0,52,82,1);adv(.1);ok('slag splits',g.enemies.length===3);adv(3);ok('slaglets act',g.enemies.slice(1).every(x=>x.alive));
// 澆鑄臂
setup([['pourer',52,76]]);e=g.enemies[0];e.wake();e.wait=99;adv(.6);e.yaw=0;e.begin('jet');let hit=false;adv(3.2,()=>{if(P.hp<P.maxHp)hit=true});ok('jet hits idle',hit);
setup([['pourer',52,76]]);e=g.enemies[0];e.set('chase');e.wait=99;g.hazards.clear();adv(.6);P.hp=P.maxHp;e.yaw=0;e.begin('jet');adv(e.windTime+.85-.34);I.sim('jump');adv(1.6);ok('jet jumpable',P.hp===P.maxHp,`${P.hp}`);const px=e.pos.x;ok('turret static',e.pos.x===52);
// 鑄工
setup([['smith',52,68]]);e=g.enemies[0];e.wake();let hot=false,vent=false;adv(26,()=>{P.hp=P.maxHp;P.posture=0;if(e.hotT>0)hot=true;if(hot&&e.state==='broken')vent=true});ok('smith overheats then vents',hot&&vent);
// 回聲
for(const [act,want] of [['light','light'],['heavy','heavy'],['roll','roll'],['jump','jump']]){setup([['echo',52,74]]);e=g.enemies[0];e.set('strafe');e.wait=99;adv(.1);P.stamina=100;I.sim(act);let did='';adv(1.3,()=>{if(e.state==='attack')did=e.atkName});ok('echo mimics '+act,did===want,did)}
// 無面人
setup([['faceless',52,68]]);e=g.enemies[0];e.wake();adv(1.5);const z1=e.pos.z;ok('faceless frozen when seen',z1<68.6,z1.toFixed(1));h=e.hp;e.receive(30,5,52,82,1);ok('faceless immune frozen',e.hp===h);g.cam.yaw=0;adv(1.6,()=>{g.cam.yaw=0});ok('faceless rushes unseen',e.pos.z>73,e.pos.z.toFixed(1));let v=false;adv(3,()=>{P.hp=P.maxHp;if(e.state==='attack'){const q=e.hp;e.receive(5,1,52,82,0);if(e.hp<q)v=true}});ok('faceless vulnerable on attack',v);
// 守聲鐘
setup([['chime',52,70],['spear',52,76]]);e=g.enemies[1];g.enemies[0].wake();e.wake();adv(.2);h=e.hp;e.receive(30,5,52,82,1,false,true);ok('warded',e.hp===h);g.enemies[0].receive(999,0,52,82,1);adv(.1);e.receive(30,5,52,82,1,false,true);ok('ward gone',e.hp<h);
// 法術球
setup([]);{let back=0,n=0;for(let k=0;k<12;k++){g.hazards.clear();P.pos.set(52,0,82);P.hp=P.maxHp;P.invuln=0;const dummy={alive:true};g.hazards.shoot('orb',P.pos.clone().set(52,1.3,72),0,0,8.5,1.7,17,10,10,dummy);let life=0,passed=false;adv(4,(t)=>{I.stick.x=k%2?1:-1;g.cam.yaw=Math.PI;const s=g.hazards.shots[0];if(s){life=t;if(s.o.position.z>P.pos.z+1){passed=true}if(passed&&s.v.z<0)back=1}});I.stick.x=0;n=Math.max(n,life)}ok('orb never returns',!back,`max life ${n.toFixed(1)}s`)}
return out.join('\n')}'''
def f(pg):
    print(pg.evaluate(JS))
    pg.add_style_tag(content='.banner,.sub{display:none!important}')
    for lv,pos,mobs in [(3,(28,38,0),['drowned','crab','jelly']),(4,(28,43.5,8),['slag','pourer','smith']),(5,(30,50,0),['echo','faceless','chime'])]:
        pg.evaluate("""([lv,p,m])=>{const g=game;g.save.level=lv;g.begin(false);adv(.3);const EC=g.enemies[0].constructor;g.enemies.forEach(e=>e.dispose());g.boss=undefined;g.player.pos.set(p[0]*2,p[2],p[1]*2);g.cam.snap(Math.PI);g.enemies=m.map((t,i)=>new EC(g,{type:t,x:p[0]*2-3.4+i*3.2,z:p[1]*2-5.2,yaw:0}));adv(.9,()=>{g.enemies.forEach(e=>{if(e.state==='idle')e.wake();e.wait=9;e.pos.z=p[1]*2-5.2})});g.enemies.forEach(e=>{e.sink=0});g.tick(1/60)}""",[lv,pos,mobs]); n=f'mb{lv}'; shot(pg,n); S.append(n)
run(f,1200,675)
o=Image.new('RGB',(2100,394))
for k,n in enumerate(S): o.paste(Image.open(n+'.png').convert('RGB').resize((700,394)),(k*700,0))
o.save('s.jpg',quality=88)
