"""衝刺耗盡、滑鏟、毒水、擺設擋投射物、箭雨貼地。截圖 out/slide.png、water_*.png 要看。"""
from h import *
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
SPRINT = """()=>{const g=game,P=g.player,I=g.input;g.save.level=1;g.save.bosses=[];g.load(1);g.mode='play';g.traps.dispose();g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;I.clear();const back=()=>P.spawnAt(52,82,Math.PI);back();adv(1.2);g.cam.yaw=Math.PI;
 const r={};I.sim('roll',true);I.sim('forward',true);let t=0;while(P.stamina>0&&t<20){if(P.pos.z<66)P.pos.z=82;g.tick(1/60);t+=1/60}adv(.1);let run=0,n=0;adv(2,()=>{if(P.pos.z<66)P.pos.z=82;n++;if(P.sprinting)run++});r.run=run;r.st=P.stamina;r.v=Math.hypot(P.vel.x,P.vel.z);r.state=P.state;
 I.release('roll');adv(.1);I.sim('roll',true);let rolled=P.state==='roll';adv(.1,()=>{rolled=rolled||P.state==='roll'});r.rolled=rolled;adv(.9);r.again=P.sprinting;I.clear();return r}"""
SLIDE = """()=>{const g=game,P=g.player,I=g.input,r={};I.clear();P.spawnAt(52,84,Math.PI);g.cam.yaw=Math.PI;adv(1.2);const cy=g.cam.cam.position.y;I.sim('slide');adv(.1);r.idle=P.sliding;adv(.4);I.sim('forward',true);I.sim('left',true);I.sim('roll',true);adv(.6);r.sprint=P.sprinting;const z=P.pos.z,x=P.pos.x,a=g.fps.ammo[g.fps.id];I.sim('slide');adv(.05);r.on=P.sliding;I.sim('light',true);let top=0;adv(.45,()=>{top=Math.max(top,Math.hypot(P.vel.x,P.vel.z))});r.low=cy-g.cam.cam.position.y;r.still=P.sliding;r.shots=a-g.fps.ammo[g.fps.id];r.top=top;r.dx=Math.abs(P.pos.x-x);r.dz=z-P.pos.z;return r}"""
END = "()=>{const P=game.player,r={};adv(.6);r.off=!P.sliding;game.input.clear();adv(.5);game.input.sim('forward',true);game.input.sim('roll',true);adv(.8);game.input.sim('slide');adv(.1);r.on=P.sliding;game.input.sim('jump');adv(.1);r.air=!P.grounded;r.v=Math.hypot(P.vel.x,P.vel.z);game.input.clear();return r}"
WATER = """(q)=>{const g=game,P=g.player;g.save.level=3;g.save.bosses=[];g.load(3);g.mode='play';g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;const t=g.world.b.traps.find(t=>t.kind==='tide'&&t.w===38),x=(t.x+8)*2,z=(t.z+9)*2;P.spawnAt(x,z,Math.PI);g.cam.snap(Math.PI);g.cam.pitch=.3;const T=g.traps,u=()=>(T.time+t.phase*19)%19;for(let k=0;k<1300&&Math.abs(u()-q)>.02;k++){P.invuln=1;P.hp=P.maxHp;g.tick(1/60)}P.hp=P.maxHp;const h=P.hp;let s=0;adv(2,()=>{s=Math.max(s,P.soaked)});return [h-P.hp,P.poison>0,s]}"""
BLOCK = """()=>{const g=game,P=g.player,r=[];const V=P.pos.clone().constructor;g.save.level=1;g.save.bosses=[];g.load(1);g.mode='play';g.traps.dispose();g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;const G=g.world.grid;
 const one=(name,x,z,h=1.1)=>{P.spawnAt(x+3,z,-Math.PI/2);P.invuln=0;adv(.1);P.pos.set(x+3,G.heightAt(x+3,z),z);P.invuln=0;P.hp=P.maxHp;g.hazards.shoot('arrow',new V(x-3,P.pos.y+h,z),Math.PI/2,0,21,0,15,1,1,{alive:true});adv(.6);r.push([name,P.maxHp-P.hp])};
 const free=(x,z)=>{const h=G.heightAt(x,z);return [-3,-2,2,3].every(k=>Math.abs(G.heightAt(x+k,z)-h)<.2)&&G.solids.filter(s=>Math.abs(s.z-z)<.7&&Math.abs(s.x-x)<3.6).length===1};
 for(const t of ['pillar','crate','statue','stump']){const p=g.world.b.props.find(p=>p.type===t&&p.y<900&&free(p.x,p.z));if(p)one(t,p.x,p.z,Math.min(1.1,(G.solids.find(s=>Math.hypot(s.x-p.x,s.z-p.z)<.05)||{h:1.5}).h*.7))}
 for(const s of G.solids.filter(s=>s.h>5.1&&s.h<5.8&&s.r<.67&&free(s.x,s.z)).slice(0,2))one('拱門或柱子',s.x,s.z);
 one('空地',52,82);
 const gt=g.world.gates.find(q=>!q.open).def,gx=(gt.x+gt.w/2)*2,gz=(gt.z+gt.d/2)*2;P.spawnAt(gx,gz+3,Math.PI);adv(.1);P.pos.set(gx,G.heightAt(gx,gz+3),gz+3);P.invuln=0;P.hp=P.maxHp;g.hazards.shoot('arrow',new V(gx,P.pos.y+1.1,gz-3),0,0,21,0,15,1,1,{alive:true});adv(.6);r.push(['閘門',P.maxHp-P.hp]);
 return r}"""
VOLLEY = "()=>{const g=game;g.save.level=1;g.load(1);const G=g.world.grid;return g.traps.list.filter(l=>l.t.kind==='volley').map(l=>[l.y,Math.min(...Array.from({length:l.t.w*l.t.d},(_,i)=>G.heightAt((l.t.x+i%l.t.w+.5)*2,(l.t.z+Math.floor(i/l.t.w)+.5)*2)))])}"
def f(pg):
    ev = pg.evaluate
    for q in ['?debug', '?debug&fps']:
        pg.goto(URL + q); ev(SETUP); pg.click('[data-a=new]' if not pg.locator('[data-a=cont]').count() else '[data-a=cont]'); r = ev(SPRINT)
        ok(q + ' 耐力用光後按著不放：不衝刺、會走、會回復', r['run'] == 0 and r['st'] > 40 and r['v'] > 3 and r['state'] == 'move', r)
        ok(q + ' 放開再按就能再衝', r['again'] and r['rolled'] == ('fps' not in q), r)
    r = ev(SLIDE); shot(pg, 'slide'); ok('沒在衝刺不會滑', not r['idle']); ok('衝刺中滑鏟', r['on'] and r['still'] and r['top'] > 9 and r['low'] > .5, r); ok('滑行時可射擊', r['shots'] >= 3, r['shots']); ok('朝移動方向（斜向）', r['dx'] > 2 and r['dz'] > 2)
    r = ev(END); ok('會停下、可再滑、可接跳躍', r['off'] and r['on'] and r['air'] and r['v'] > 8, r)
    r = ev("()=>{const g=game,P=g.player,I=g.input,o=[];for(const press of [1,0]){I.clear();P.spawnAt(52,84,Math.PI);adv(1.5);g.cam.yaw=Math.PI;I.sim('forward',true);adv(.4);const x=P.pos.z;I.sim('jump');adv(.25);if(press)I.sim('slide');let s=false;adv(.9,()=>{s=s||P.sliding});o.push([s,Math.abs(P.pos.z-x)])}I.clear();return o}")
    ok('空中按 C，落地朝前進方向滑鏟；沒按不會', r[0][0] and r[0][1] > 4 and not r[1][0], r)
    pg.goto(URL + '?debug'); ev(SETUP); pg.click('[data-a=cont]')
    r = ev(BLOCK); ok('擺設與閘門會擋箭，空地不會', len(r) >= 4 and all((d > 0) == (n == '空地') for n, d in r), r)
    r = ev(VOLLEY); ok('箭雨範圍貼在地面', all(abs(a - b) < .01 for a, b in r), r)
    for n, u, hurt in [('clean', 4, 0), ('warn', 9.5, 0), ('toxic', 14, 1)]:
        r = ev(WATER, u); shot(pg, 'water_' + n); ok(f'水 {n}', (r[0] > 10) == bool(hurt) and r[1] == bool(hurt) and r[2] == 0, r)
run(f)
