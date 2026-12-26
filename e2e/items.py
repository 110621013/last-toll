"""兩個模式的道具有沒有真的畫出來：六關、兩種畫質、開槍後、死亡重生。"""
from h import *
JS="""()=>{const cv=document.createElement('canvas');cv.width=120;cv.height=120;const cx=cv.getContext('2d',{willReadFrequently:true});const src=()=>game.renderer.domElement;
 const grab=()=>{game.render();const s=src();cx.drawImage(s,s.width/2-s.height*.35,s.height/2-s.height*.35,s.height*.7,s.height*.7,0,0,120,120);return cx.getImageData(0,0,120,120).data};
 window.seen=()=>{const g=game,P=g.player,G=g.world.grid,r=[];for(const it of g.world.b.items){if(g.save.taken.includes(it.id))continue;const o=g.world.items.get(it.id),q=o.children[0].position;let ok=null;for(let a=0;a<8;a++){const x=it.x+Math.sin(a*.785)*3,z=it.z+Math.cos(a*.785)*3;if(G.walkable(x,z,it.x,it.z)&&Math.abs(G.heightAt(x,z)-G.heightAt(it.x,it.z))<.1&&G.sight(x,G.heightAt(x,z)+1.6,z,it.x,q.y,it.z)){ok=[x,z];break}}if(!ok)continue;
  P.pos.set(ok[0],G.heightAt(...ok),ok[1]);const c=g.cam.cam;const vm=g.fps&&g.fps.vm;c.position.set(ok[0],P.pos.y+1.6,ok[1]);c.lookAt(q);c.updateMatrixWorld();g.world.update(0,g.time,P.pos,c.position);const v=o.visible;const A=grab().slice();o.visible=false;const B=grab();o.visible=v;let d=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>25)d++;r.push([it.id,v,d])}return r}}"""
def f(pg):
    ev=pg.evaluate
    for mode in ['','&fps']:
     for q in ['low','high']:
        ev("(q)=>{localStorage.clear();localStorage.setItem('last-toll-settings',JSON.stringify({sens:1,volume:.7,quality:q,difficulty:'normal'}))}",q); pg.goto(URL+'?debug'+mode); ev(SETUP); pg.click('[data-a=new]'); ev(JS)
        def chk(n):
            r=ev("seen()"); bad=[x for x in r if x[2]<20]; print('PASS' if r and not bad else 'FAIL',mode[1:] or '魂系',q,n,len(r),bad[:6],flush=True)
        for lv in range(6): ev("(l)=>{const g=game;g.save.level=l;g.load(l);g.mode='play';g.player.invuln=99}",lv); chk(f'L{lv+1}')
        ev("()=>{const g=game;g.save.level=0;g.load(0);g.mode='play';g.input.sim('light',true);g.input.sim('heavy',true);adv(1)}"); chk('開鏡開槍後')
        ev("()=>{const g=game;g.input.clear();g.player.invuln=0;g.save.embers=50;g.player.hurt(9999);}"); pg.wait_for_timeout(5200); chk('死亡重生'); print(ev("[!!game.stain,game.stain&&game.stain.o.visible,game.mode]"))
run(f,500,500)
