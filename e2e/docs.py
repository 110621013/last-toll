from h import *
from PIL import Image
def f(pg):
    pg.add_style_tag(content='.banner,.sub,.toast{display:none!important}')
    def go(n,js):
        pg.evaluate("()=>{const g=game,P=g.player,EC=game.enemies[0].constructor;"+js+"}"); shot(pg,n); Image.open(n+'.png').convert('RGB').save(str(ROOT/'docs'/f'{n}.jpg'),quality=86)
    go('4',"g.save.level=3;g.begin(false);adv(.4);g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.pos.set(54,0,77);g.enemies=[['crab',52.4,71.5],['jelly',58.6,71],['drowned',48,69]].map(q=>new EC(g,{type:q[0],x:q[1],z:q[2],yaw:0}));g.cam.snap(Math.PI);g.enemies.forEach(e=>{e.set('chase');e.wait=9});adv(.35);g.enemies[0].begin('pinch');adv(.5);")
    go('5',"g.save.level=4;g.begin(false);adv(.4);g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.pos.set(56,8,87);g.enemies=[['slag',52.6,80.8],['pourer',62.4,79.8],['smith',57.4,80.6]].map(q=>new EC(g,{type:q[0],x:q[1],z:q[2],yaw:0}));g.cam.snap(Math.PI);g.enemies.forEach(e=>{e.set('chase');e.wait=9});adv(.3);g.enemies[1].yaw=Math.atan2(P.pos.x-62.4,P.pos.z-79.8);g.enemies[1].begin('jet');adv(1.75);")
    go('6',"g.save.level=5;g.begin(false);adv(.4);g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.pos.set(61,0,97.5);g.enemies=[['echo',58,91.4],['faceless',64.4,90.6],['chime',61.6,86]].map(q=>new EC(g,{type:q[0],x:q[1],z:q[2],yaw:0}));g.cam.snap(Math.PI);g.enemies.forEach(e=>{e.set('chase');e.wait=9});adv(.5);")
run(f)
