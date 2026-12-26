from h import *
def f(pg):
    print(pg.evaluate(r'''()=>{const g=game,P=g.player,I=g.input,o=[];const acts=['light','light','heavy','jump','roll','guard','heal'];let bad=0;
    for(const w of ['sword','shovel','longsword','handbell','oar','hammer']){let kills=0,dmg=0;for(let l=0;l<6;l++){g.save.level=l;g.save.bosses=['gravedigger','severin','elaine','moren','helga'].filter((_,i)=>i!==l);g.save.taken=['r-keen','r-firm','r-end'];g.save.weapon=w;g.save.runes={[w]:['r-keen','r-end']};if(l<5&&['sword','shovel','longsword','handbell','oar','hammer'].indexOf(w)===l+1)g.save.level=l;g.begin(false);P.weaponId!==w&&g.save.level>=0&&0;adv(.5);
      const d=g.world.b.bossDoor,z=(d.z-3)*2,x=(d.x+2)*2;
      for(const phase of [0,1]){if(phase){P.pos.set(x,g.world.grid.heightAt(x,z),z);P.vel.set(0,0,0);P.set('move')}else{const e=g.enemies[3];P.pos.set(e.pos.x,g.world.grid.heightAt(e.pos.x,e.pos.z+0),e.pos.z);}
       const hp0=g.boss?g.boss.hp:0;adv(35,t=>{P.hp=Math.max(P.hp,P.maxHp*.6);if(P.state==='dead')return;const e=g.enemies.filter(e=>e.alive).sort((a,b)=>a.pos.distanceTo(P.pos)-b.pos.distanceTo(P.pos))[0];if(e){g.cam.yaw=Math.atan2(e.pos.x-P.pos.x,e.pos.z-P.pos.z);g.lock=e}if(Math.random()<.12){const a=acts[Math.random()*acts.length|0];I.clear();I.sim(a,Math.random()<.4)}I.sim('forward',e&&e.pos.distanceTo(P.pos)>3);if(!isFinite(P.hp+P.pos.x+P.pos.y+P.stamina+P.heat)||g.enemies.some(e=>!isFinite(e.hp+e.posture)))bad++;});if(phase&&g.boss)dmg+=hp0-Math.max(0,g.boss.hp);}
      kills+=g.enemies.filter(e=>!e.alive).length;I.clear()}
     o.push(`${w}→${P.weaponId} 擊殺 ${kills} 頭目總傷害 ${dmg|0}`)}
    return o.join('\n')+'\nNaN '+bad}'''))
    pg.set_viewport_size({'width':844,'height':390}); pg.evaluate("()=>{game.gen++;document.documentElement.classList.add('x');game.ui.root.classList.add('is-touch');document.body.classList.add('is-touch');game.save.taken=['r-keen','r-firm','r-wall','r-lung','r-flow','r-mend','r-tide','r-leap','r-iron','r-ash','r-life','r-end'];game.save.weapon='hammer';game.save.bosses=['gravedigger','severin','elaine','moren','helga'];game.player.equip();game.panel(()=>game.ui.arms(()=>{}))}"); shot(pg,'u3')
run(f,640,360)
