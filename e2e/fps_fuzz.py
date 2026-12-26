from h import *
SET="()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"
def f(pg):
    pg.goto(URL+'?debug&fps'); pg.evaluate(SET)
    print(pg.evaluate(r'''async()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[];g.begin(true);const acts=['light','light','light','heavy','jump','roll','guard','heal','lock'];let bad=0;
    for(let l=0;l<6;l++){g.save.level=l;g.save.bosses=[];g.load(l);adv(.3);let kills0=0;for(const ph of [0,1]){const r=g.world.b.bossDoor;const e0=g.enemies[4];const x=ph?(r.x+2)*2:e0.pos.x,z=ph?(r.z-3)*2:e0.pos.z+1;P.pos.set(x,g.world.grid.heightAt(x,z),z);P.set('move');
      adv(ph?70:30,()=>{P.hp=Math.max(P.hp,P.maxHp*.6);if(P.dead)return;const e=g.enemies.filter(e=>e.alive).sort((a,b)=>a.pos.distanceTo(P.pos)-b.pos.distanceTo(P.pos))[0];if(e){const dx=e.pos.x-P.pos.x,dz=e.pos.z-P.pos.z;g.cam.yaw=Math.atan2(dx,dz)+F.ry;g.cam.pitch=F.rx+.03}if(Math.random()<.08){I.clear();const a=acts[Math.random()*acts.length|0];I.sim(a,Math.random()<.7);if(Math.random()<.5)I.sim(['left','right','back'][Math.random()*3|0],true)}if(!isFinite(P.pos.x+P.hp+F.rx+F.ry+g.cam.cam.fov+g.cam.cam.position.y))bad++});}
      o.push(g.world.def.name+' 擊殺'+g.enemies.filter(e=>!e.alive).length+' 頭目'+(g.boss.alive?'剩'+(g.boss.hp|0):'擊敗'));I.clear();}
    return o.join(' | ')+' NaN '+bad}'''))
run(f,640,360)
