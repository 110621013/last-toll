from h import *
JS=r'''()=>{const g=game,I=g.input,P=g.player,out=[];
for(let i=window.LO||0;i<6;i++){g.save.level=i;g.save.bosses=[];g.begin(false);const A=g.world.b.arena,r=g.world.b.bossDoor;P.pos.set((r.x+2)*2,g.world.grid.heightAt((r.x+2)*2,(r.z-3)*2),(r.z-3)*2);adv(2.4);const b=g.boss,Y=P.pos.y,cx=(A.x+A.w/2)*2,cz=(A.z+A.d/2)*2;
 for(const [n,a] of Object.entries(b.def.attacks)){let hit=0,idle=0;const N=6;
  for(const smart of [1,0])for(let k=0;k<N;k++){g.hazards.clear();I.clear();P.set('move');P.hp=P.maxHp=1e4;P.posture=0;P.stamina=100;P.invuln=0;P.vel.set(0,0,0);b.phase=a.phase||1;b.posture=0;b.hp=b.def.hp;
   const d=a.burrow?8:a.pull?6:a.leap?8:a.shot?8:a.min>3?Math.min(6,a.min+1):3.2;P.pos.set(cx,Y,cz+3);P.grounded=true;P.yaw=Math.PI;b.pos.set(cx,Y,cz+3-d);b.set('strafe');b.wait=99;b.yaw=0;g.lock=b;adv(.3);b.begin(n);b.chained=true;b.hitDone=false;
   let cue=-1,acted=false,t=0,wj=-1,zd=-1;const h0=P.hp;const D=.2;
   while(t<6){t+=1/60;if(b.state!=='attack')b.wait=99;
    if(smart){if(b.state==='attack'&&b.cued&&cue<0)cue=t;const k2=a.unblockable||a.zones?'d':a.low||a.shot&&a.shot.kind==='tide'||(a.wave&&!a.range)?'j':'g';
     if(cue>0&&!acted&&t>cue+D){acted=true;if(k2==='g'&&!a.stance)I.sim('guard',true);else if(k2==='j'&&a.low)I.sim('jump');else if(k2==='d'&&!a.zones){I.sim(k%2?'left':'back',true);I.sim('roll');}}
     const gh=g.hazards.ghosts;if(gh.length){const q=gh[0];P.yaw=Math.atan2(q.x-P.pos.x,q.z-P.pos.z);g.lock=undefined;I.sim('guard',true)}else g.lock=b;if(a.pull&&b.state==='attack'&&t>.6&&b.t<b.windTime){I.sim('back',true);g.cam.yaw=Math.PI}const w=g.hazards.warning;if(w==='jump'&&wj<0&&P.grounded){wj=t}if(wj>0&&t>wj+.17){I.release('guard');I.sim('jump');wj=-1}if(w==='dodge'){if(zd<0)zd=t;if(t>zd+D){I.sim(k%2?'left':'back',true)}}else if(zd>0){zd=-1;I.release('left');I.release('back')}
    }
    g.tick(1/60)}
   const lost=h0-P.hp>1;if(smart)hit+=lost;else idle+=lost;I.clear()}
  out.push(`${b.def.name} ${n}: 照提示 ${hit}/${N} 中招，不動 ${idle}/${N}`)}}
return out}'''
run(lambda pg:print('\n'.join(pg.evaluate(JS))),640,360)
