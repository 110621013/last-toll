"""每個鐘火坐下讓小怪重生後，在火邊站 15 秒：不能有小怪醒來，也不能扣血。離開火邊仍會被發現。"""
from h import *
JS = """(lv)=>{const g=game,P=g.player,o=[];g.save.level=lv;g.save.bosses=[];g.load(lv);g.mode='play';const C=g.world.b.camps;C.forEach((c,n)=>{(g.save.fire??=[])[lv]=n;g.respawn();g.mode='play';let hurt=0;const near=Math.min(...g.enemies.filter(e=>!e.isBoss).map(e=>e.pos.distanceTo(P.pos)));for(let t=0;t<15;t+=1/60){P.invuln=0;const h=P.hp;g.tick(1/60);if(P.hp<h)hurt+=h-P.hp}o.push([n+1,g.enemies.filter(e=>!e.isBoss&&e.awake).map(e=>e.def.name),hurt,Math.round(near)])});return o}"""
SEE = "()=>{const g=game,P=g.player;g.save.level=1;g.load(1);g.mode='play';const e=g.enemies.find(e=>e.spawn.type==='spear'&&!((x,z)=>g.world.b.camps.some(c=>Math.hypot(c.x-x,c.z-z)<9))(e.pos.x,e.pos.z+4)&&g.world.grid.walkable(e.pos.x,e.pos.z,e.pos.x+Math.sin(e.yaw)*4,e.pos.z+Math.cos(e.yaw)*4));P.pos.set(e.pos.x+Math.sin(e.yaw)*4,e.pos.y,e.pos.z+Math.cos(e.yaw)*4);adv(1);return e.awake}"
def f(pg):
    for m in ['', '&fps']:
        pg.goto(URL + '?debug' + m); pg.evaluate(SETUP); pg.click('[data-a=new]' if not pg.locator('[data-a=cont]').count() else '[data-a=cont]')
        for l in range(6):
            r = pg.evaluate(JS, l); print('PASS' if len(r) == 3 and all(not q[1] and q[2] == 0 for q in r) else 'FAIL', m[1:] or '魂系', l + 1, r)
        print('PASS' if pg.evaluate(SEE) else 'FAIL', m[1:] or '魂系', '離開鐘火仍會被發現')
run(f, 400, 300)
