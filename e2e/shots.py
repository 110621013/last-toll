from h import *
from PIL import Image
S=[]
P={0:[[22,58,3.14],[22,44,2.6]],1:[[26,55,3.14],[26,38,2.6]],2:[[26,58,3.14],[10,44,2.4]],3:[[28,54,3.14],[21,39,2.4]],4:[[28,55,3.14],[22,44,2.6]],5:[[30,58,3.14],[24,50,2.7]]}
def f(pg):
    pg.add_style_tag(content='.banner,.sub,.toast{display:none!important}')
    for i in P:
        pg.evaluate("(i)=>{game.save.level=i;game.save.bosses=[];game.begin(false);game.enemies.forEach(e=>e.def.aggro=e.isBoss?99:0);adv(.4)}",i)
        for k,p in enumerate(P[i]):
            pg.evaluate("(p)=>{const G=game.world.grid;game.player.pos.set(p[0]*2,G.heightAt(p[0]*2,p[1]*2),p[1]*2);game.cam.snap(p[2]);adv(.5)}",p); n=f'x{i}{k}'; shot(pg,n); S.append(n)
        pg.evaluate("()=>{const b=game.world.b,r=b.bossDoor;game.player.pos.set((r.x+2)*2,game.world.grid.heightAt((r.x+2)*2,(r.z-3)*2),(r.z-3)*2);game.cam.snap(Math.PI);adv(1.3)}"); n=f'x{i}b'; shot(pg,n); S.append(n)
run(f)
o=Image.new('RGB',(2100,6*394))
for k,n in enumerate(S): o.paste(Image.open(n+'.png').convert('RGB').resize((700,394)),((k%3)*700,(k//3)*394))
o.save('s.jpg',quality=88)
