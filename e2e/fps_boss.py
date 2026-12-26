from h import *
SET="()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"
def f(pg):
    pg.goto(URL+'?debug&fps'); pg.evaluate(SET)
    print(pg.evaluate(r'''()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[];g.begin(true);
    // 衝刺、沒有翻滾、開槍會停止衝刺
    adv(1.2);P.pos.set(44,0,84);I.sim('forward',true);I.sim('roll',true);adv(.6);o.push('衝刺 '+P.state+' '+P.sprinting+' 速度'+Math.hypot(P.vel.x,P.vel.z).toFixed(1));I.sim('light',true);adv(.3);o.push('衝刺中開槍 '+P.sprinting+' 子彈'+F.ammo[F.id]);I.clear();
    // 玩家在遠處繞圈跑：各頭目出招分布與受傷
    for(let l=0;l<6;l++){for(const mode of ['站','跑']){g.save.level=l;g.save.bosses=[];g.load(l);const A=g.world.b.arena,r=g.world.b.bossDoor,x=(r.x+2)*2,z=(r.z-3)*2;P.pos.set(x,g.world.grid.heightAt(x,z),z);adv(2.2);const n={};let pv='',dmg=0,maxE=0,dir=1;const cx=(A.x+A.w/2)*2,cz=(A.z+A.d/2)*2;
      adv(75,t=>{if(P.hp<P.maxHp){dmg+=P.maxHp-P.hp;P.hp=P.maxHp}P.posture=0;if(P.state==='broken')P.set('move');P.stamina=100;const b=g.boss;if(b.hp<b.def.hp*.45)b.hp=b.def.hp*.45;if(t>37&&b.phase===1&&!['roar','broken'].includes(b.state)){b.hp=b.def.hp*.51;b.receive(b.def.hp*.03,0,P.pos.x,P.pos.z,0)}
        const k=b.state==='attack'?b.atkName:'';if(k&&k!==pv)n[k]=(n[k]||0)+1;pv=k;maxE=Math.max(maxE,g.enemies.filter(e=>e.alive).length-1);g.enemies.forEach(e=>{if(!e.isBoss&&e.alive&&e.t>9)e.die()});
        if(mode==='跑'){const a=Math.atan2(P.pos.x-b.pos.x,P.pos.z-b.pos.z)+dir*.9;const px=b.pos.x+Math.sin(a)*13,pz=b.pos.z+Math.cos(a)*13;if(!g.world.inArena(px,pz,1.5)&&Math.random()<.02)dir=-dir;const qx=Math.max(A.x*2+2,Math.min((A.x+A.w)*2-2,px)),qz=Math.max(A.z*2+2,Math.min((A.z+A.d)*2-2,pz));g.cam.yaw=Math.atan2(qx-P.pos.x,qz-P.pos.z);I.sim('forward',true);I.sim('roll',true);if(g.hazards.warning==='jump')I.sim('jump')}});I.clear();
      o.push(`${g.boss.def.name} ${mode}: 每分鐘受傷${(dmg/75*60)|0} 小怪${maxE} ${Object.entries(n).map(([k,v])=>k+v).join(' ')}`)}}
    // 打掉飛行物
    g.save.level=0;g.load(0);const r=g.world.b.bossDoor;P.pos.set((r.x+2)*2,3,(r.z-3)*2);adv(2);const b=g.boss;let down=0,tot=0;for(let k=0;k<6;k++){b.set('chase');b.pos.set(38,3,10);b.begin('toss');b.wait=99;let seen=new Set();adv(3,()=>{P.hp=P.maxHp;F.refill();const s=g.hazards.shots[0];g.hazards.shots.forEach(q=>seen.add(q));if(s){const c=g.cam.cam.position,q=s.o.position;g.cam.yaw=Math.atan2(q.x-c.x,q.z-c.z)+F.ry;g.cam.pitch=-Math.atan2(q.y-c.y,Math.hypot(q.x-c.x,q.z-c.z))+F.rx;const n=g.hazards.shots.length;I.sim('light',true)}else I.clear();});tot+=seen.size}o.push('石塊總數 '+tot);
    // 頭目死亡時小怪一起倒
    b.set('chase');b.begin('wake');adv(2.2);const m=g.enemies.filter(e=>e.alive&&!e.isBoss&&g.world.inArena(e.pos.x,e.pos.z)).length;b.receive(99999,0,0,0,0);adv(.2);o.push('召喚 '+m+' 頭目死後剩 '+g.enemies.filter(e=>e.alive&&g.world.inArena(e.pos.x,e.pos.z)).length+' 出口'+g.world.exit.visible);
    o.push('程式數 '+g.renderer.info.programs.length);return o.join('\n')}'''))
run(f,640,360)
