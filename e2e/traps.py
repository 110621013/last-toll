"""拉長後的新區域：機關的作用與節奏、鐘火重生點、伏兵、遠處小怪休眠、載入與運算時間，並輸出各區截圖（out/zones.jpg，要用眼睛看）。"""
from h import *
from PIL import Image
import io
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
LONG = "()=>{localStorage.clear();localStorage.setItem('last-toll-save',JSON.stringify({level:0,embers:5,lv:30,vig:10,end:10,str:9,shards:0,stones:0,opened:[],taken:[],bosses:[],weapon:'sword',runes:{},reached:5,drops:{}}))}"
def f(pg):
    ev = pg.evaluate; S = []
    ev(LONG); pg.goto(URL + '?debug'); ev(SETUP); pg.click('[data-a=cont]'); pg.add_style_tag(content='.banner,.sub,.toast{display:none!important}')
    r = ev(r'''()=>{const g=game,P=g.player,out=[],T=(n,c,x='')=>out.push((c?'PASS ':'FAIL ')+n+' '+x);const V=P.pos.clone().constructor;
      const stand=(x,z)=>{P.spawnAt(x,z,Math.PI);P.hp=P.maxHp;P.invuln=0};
      for(let lv=0;lv<6;lv++){g.save.level=lv;const t0=performance.now();g.load(lv);const t1=performance.now();adv(1);const t2=performance.now();const far=g.enemies.filter(e=>e.asleep).length;out.push(`  L${lv+1} 載入 ${(t1-t0).toFixed(0)}ms 每幀 ${((t2-t1)/60).toFixed(2)}ms 小怪 ${g.enemies.length} 休眠 ${far}`);
        T(`L${lv+1} 起點在最南邊`,Math.abs(P.pos.z-g.world.b.spawn.z)<4);
        // 三個鐘火都能坐、會記住、死後從那裡醒來
        g.enemies.forEach(e=>{if(!e.isBoss)e.dispose()});g.enemies=g.enemies.filter(e=>e.isBoss);let good=true;g.world.b.camps.forEach((c,n)=>{stand(c.x,c.z+1.5);adv(.2);g.input.sim('interact');adv(.1);if(g.save.fire?.[lv]!==n)good=false;g.resume();adv(.2);g.respawn();if(Math.hypot(P.pos.x-c.x,P.pos.z-c.z-1.6)>.5)good=false;g.enemies.forEach(e=>{if(!e.isBoss)e.dispose()});g.enemies=g.enemies.filter(e=>e.isBoss)});T(`L${lv+1} 三個鐘火`,good);
        const kinds=new Set(g.world.b.traps.map(t=>t.kind));for(const k of kinds){const t=g.world.b.traps.find(t=>t.kind===k),x=(t.x+t.w/2)*2,z=(t.z+t.d/2)*2;stand(x,z);let hits=0,soak=0,died=0,lead=[],flash=-1;const h0=P.hp;adv(k==='tide'?24:14,()=>{if(P.dead){died++;return}if(k!=='fade'){if(P.hp<h0)hits++;P.hp=h0;P.pos.x=x;P.pos.z=z;P.posture=0;if(P.state==='broken'||P.state==='stagger')P.stand()}if(P.soaked>0)soak++});
          T(`L${lv+1} ${k} 站著不動會中`,k==='fade'?died>0:k==='tide'?soak>100&&hits>3:hits>0&&hits<40,`中 ${hits} 濕 ${soak} 摔 ${died>0}`);if(P.dead){g.save.fire={};g.load(lv)}}
      }
      // 伏兵：埋著時打不到也看不到血條，靠近才爬出來
      g.save.level=0;g.load(0);const e=g.enemies.find(e=>e.spawn.buried);stand(e.pos.x+9,e.pos.z);adv(1);const h=e.hidden;stand(e.pos.x+2.5,e.pos.z);adv(1.4);T('伏兵靠近才出來',h&&!e.hidden&&e.awake,e.state);
      // 沒坐過鐘火就一定從起點開始，不管身上有什麼、開過什麼門（曾經誤判成打到一半，把人放到頭目前）
      const ids=['g-shard','b-shard','b-stone','c-stone','c-shard','t-shard','f-stone','f-shard','o-stone'];for(let lv=0;lv<6;lv++){g.save.fire=undefined;g.save.camps={[lv]:2};g.save.taken=ids;g.save.opened=['g1','b1','c1','t1','f1','o1'];g.save.level=lv;g.load(lv);T(`L${lv+1} 有舊道具也從起點開始`,Math.abs(P.pos.z-g.world.b.camps[0].z)<5,P.pos.z)}
      return out.join('\n')}''')
    print(r)
    # 各區截圖：鐘火旁往北看，以及每個機關
    ev("()=>{game.save.fire={};game.save.opened=[]}")
    for lv in range(6):
        ev("(l)=>{game.save.level=l;game.load(l);game.enemies.forEach(e=>e.wait=99)}", lv)
        pts = ev("()=>{const b=game.world.b,o=[];for(const c of b.camps.slice(0,2))o.push([c.x+1.2,c.z+2,Math.PI]);const ks=b.traps.length?[b.traps[0],b.traps[Math.floor(b.traps.length*.6)]]:[{x:b.enemies.find(e=>e.buried).x/2,z:b.enemies.find(e=>e.buried).z/2+3,w:0,d:0},{x:40,z:80,w:0,d:0}];for(const t of ks){o.push([(t.x+t.w/2)*2,(t.z+t.d)*2+7,Math.PI,t])}return o}")
        for p in pts:
            ev("""(p)=>{const g=game,P=g.player,G=g.world.grid;let [x,z]=p;for(let k=0;k<30&&G.heightAt(x,z)>900||G.heightAt(x,z)<-5;k++){z-=.5;if(k>40)break}P.spawnAt(x,z,Math.PI);g.cam.snap(Math.PI);g.cam.pitch=.25;P.hp=P.maxHp;let n=0;adv(1.2);if(p[3]&&p[3].kind){const c={volley:[6.5,5.8],vent:[4.6,3.9],bell:[3.6,.35],tide:[19,13.5],fade:[6,4.2]}[p[3].kind];const T=g.traps;for(let k=0;k<1400;k++){const u=(T.time+p[3].phase*c[0])%c[0];if(Math.abs(u-c[1])<.02)break;P.invuln=1;P.hp=P.maxHp;g.tick(1/60)}}g.renderer.shadowMap.needsUpdate=true;g.render()}""", p)
            S.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((480, 270)))
        d = ev("()=>{const i=game.renderer.info.render;return [i.calls,i.triangles]}"); print(f'  L{lv+1} 繪製', d)
    o = Image.new('RGB', (1920, 270 * 6)); [o.paste(i, (k % 4 * 480, k // 4 * 270)) for k, i in enumerate(S)]; o.save('zones.jpg', quality=88)
run(f)
