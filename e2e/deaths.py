"""一般模式的難度量測：讓會失誤的機器人從每關第一個鐘火打到頭目門前，數死幾次。
看到閃光有 REACT 的機率正確應對，否則繼續按輕攻擊；殘血會喝藥；被圍會後退；每死一次反應率加 3%；死了回到最後坐過的鐘火，小怪重生。
機關先關掉（機器人不會看機關），所以真人會再多死一點。用法：python deaths.py [反應率,…] [每關次數] [關卡,…] [倍率,…六個]"""
import sys
from h import *
REACT = [float(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '.4,.6,.8').split(',')]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 6
LV = [int(x) - 1 for x in (sys.argv[3] if len(sys.argv) > 3 else '1,2,3,4,5,6').split(',')]
MUL = [float(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None
BOT = r'''([lvl,react0,mul])=>{let react=react0;const g=game,P=g.player,I=g.input,C=2,S=g.save;if(mul)g.mobDmg=mul;
 const IN=[1,7,10,14,16,19],OUT=[6,10,13,16,18,22],ST=[0,0,1,2,2,3];const lv0=(p)=>{const n=IN[lvl]-1+Math.round((OUT[lvl]-IN[lvl])*p);Object.assign(S,{lv:n+1,vig:Math.ceil(n/3),str:Math.ceil((n-1)/3),end:Math.floor(n/3)})};
 Object.assign(S,{level:lvl,bosses:[],opened:[],taken:[],fire:[],runes:{},shards:Math.min(5,lvl),stones:ST[lvl]});lv0(0);g.load(lvl);g.mode='play';g.traps.dispose();adv(.3);
 const G=g.world.grid,b=g.world.b,D4=[[1,0],[-1,0],[0,1],[0,-1]];
 const path=(tx,tz)=>{const f=G.flow(P.pos.x,P.pos.z,'player');let c=[Math.floor(tx/C),Math.floor(tz/C)],r=[c];if(f[G.idx(...c)]<0)return null;while(f[G.idx(...c)]>0){const v=f[G.idx(...c)];let nx=null;for(const[dx,dz]of D4){const q=[c[0]+dx,c[1]+dz];if(!G.cell(...q))continue;if(f[G.idx(...q)]===v-1){const a=G.heightAt((q[0]+.5-dx*.49)*C,(q[1]+.5-dz*.49)*C),e=G.heightAt((c[0]+.5+dx*.49)*C,(c[1]+.5+dz*.49)*C);if(e-a<=1.1){nx=q;break}}}if(!nx)return null;c=nx;r.unshift(c)}return r};
 let T=0,deaths=[],killer={},seen=new Map(),act=null,cd=0,last='';
 const near=()=>g.enemies.filter(e=>e.alive&&!e.isBoss&&e.awake&&!e.hidden&&e.pos.distanceTo(P.pos)<(e.def.ranged?15:8)&&G.sight(P.pos.x,P.pos.y+1.3,P.pos.z,e.pos.x,e.pos.y+1.3,e.pos.z)).sort((a,b)=>a.pos.distanceTo(P.pos)-b.pos.distanceTo(P.pos));
 const tick=()=>{const h=P.hp;g.tick(1/60);T+=1/60;if(P.hp<h){const a=near()[0];if(a)last=a.def.name}};
 const fight=(es)=>{const e=es[0];g.lock=e;const d=e.pos.distanceTo(P.pos);
  // 每次閃光擲一次骰子：反應過來就用對的方式應對
  for(const q of es)if(q.state==='attack'&&q.committed&&!seen.has(q)){seen.set(q,1);if(Math.random()<react&&(q.pos.distanceTo(P.pos)<6||q.atk.shot)){const a=q.atk,k=a.unblockable||a.zones?'roll':a.low||a.jet||a.shot&&a.shot.kind==='tide'||a.wave&&!a.range?'jump':'guard';act={k,at:T+(k==='guard'?.12:k==='roll'?.2:.17),end:T+(k==='guard'?.6+(a.shot?.25+d/15:0):.7),done:0,e:q}}}
  for(const q of [...seen.keys()])if(!q.alive||!q.committed)seen.delete(q);
  I.release('guard');I.release('forward');I.release('left');I.release('back');
  if(act){if(T>act.end||!act.e.alive)act=null;else{if(T>=act.at){if(act.k==='guard'){g.lock=act.e;I.sim('guard',true)}else if(!act.done){act.done=1;if(act.k==='roll')I.sim('left',true);I.sim(act.k)}}return}}
  cd-=1/60;const threat=es.some(q=>q.state==='attack'&&q.pos.distanceTo(P.pos)<4.5);
  if(P.hp<P.maxHp*.42&&P.flasks>0&&!threat&&P.state==='move'){I.sim('heal');cd=1;return}
  if(es.filter(q=>q.pos.distanceTo(P.pos)<4.5).length>1&&(threat||P.stamina<35)&&Math.random()<.9){I.sim('back',true);return}
  const fz=g.hazards.zones.find(z=>z.done&&z.linger>0&&Math.hypot(z.x-P.pos.x,z.z-P.pos.z)<z.r+.2);if(fz&&!threat){I.sim('left',true);I.sim('back',true);return}
  if(cd>0)return;I.sim('forward',d>2);if(d<2.7&&P.stamina>22&&P.state!=='stagger'){I.sim('light');cd=.22}};
 const go=(tx,tz)=>{let r=path(tx,tz);if(!r)return 'nopath';let k=1,tk=0,pk=0,was=false,t0=T;while(T-t0<420){if(P.dead)return 'dead';const es=near().filter(e=>G.walkable(P.pos.x,P.pos.z,e.pos.x,e.pos.z));
   if(es.length&&T-t0<400&&(es[0].stuckT=(es[0].stuckT||0)+1/60)<40){was=true;fight(es);tick();continue}
   if(was){was=false;I.clear();g.lock=undefined;act=null;for(let i=0;i<90&&!P.grounded;i++)tick();if(P.hp<P.maxHp*.5&&P.flasks>0){I.sim('heal');for(let i=0;i<75;i++)tick();continue}r=path(tx,tz);if(!r){r=null;for(let i=0;i<30;i++)tick();r=path(tx,tz);if(!r)return 'nopath'}k=1;pk=0}
   if(k>r.length)return 'ok';const q=k<r.length?[(r[k][0]+.5)*C,(r[k][1]+.5)*C]:[tx,tz],dx=q[0]-P.pos.x,dz=q[1]-P.pos.z,d=Math.hypot(dx,dz);if(d<.7){k++;continue}
   if(k!==pk){pk=k;tk=0}else if((tk+=1/60)>3&&k<r.length){k++;continue}else if(tk>1&&tk%.5<1/60){const w=Math.random()<.5?1:-1;G.move(P.pos,-dz/d*w*.9,dx/d*w*.9,.36,false)}
   g.cam.yaw=Math.atan2(dx,dz);I.sim('forward',true);const ah=G.heightAt(P.pos.x+dx/d*.9,P.pos.z+dz/d*.9);if(ah>P.pos.y+.45&&P.grounded&&ah<900)I.sim('jump');tick()}return 'timeout'};
 const goals=[...b.gates.map(q=>({x:q.lx,z:q.lz,g:q})),...b.camps.map((c,n)=>({x:c.x,z:c.z+1.4,n})).slice(1)].sort((p,q)=>q.z-p.z);goals.push({x:(b.bossDoor.x+2)*2,z:(b.bossDoor.z+b.bossDoor.d+.5)*2,end:1});
 let sect=0,log=[],per=[0,0,0];S.fire[lvl]=0;P.hp=P.maxHp;P.flasks=P.maxFlasks;
 for(let i=0,retry=0;i<goals.length;){const q=goals[i];if(q.g&&g.world.gates.find(w=>w.def.id===q.g.id).open){i++;continue}const r=go(q.x,q.z);I.clear();
  if(r==='dead'){per[sect]++;deaths.push((P.pos.y<P.safe.y-1.5?"摔落":last)+"@"+Math.round(P.pos.x/2)+","+Math.round(P.pos.z/2));react=Math.min(.92,react0+deaths.length*.03);if(deaths.length>=20)break;g.respawn();g.mode='play';g.traps.dispose();P.hp=P.maxHp;P.flasks=P.maxFlasks;seen.clear();act=null;tick();
   // 有捷徑就走捷徑：已完成的目標不用重來
   continue}
  if(r!=='ok'){if(retry++<6){const c=b.camps[S.fire[lvl]||0];P.spawnAt(c.x,c.z+1.6,Math.PI);g.fx.clear();tick();continue}log.push(r+'@'+(q.end?'end':q.g?q.g.id:'camp'+q.n));retry=0;i++;continue}retry=0;
  if(q.g){I.sim('interact');adv(.2)}
  if(q.n!==undefined){sect=q.n;S.fire[lvl]=q.n;lv0(q.n/2);const p=P.pos.clone();g.respawn();g.mode='play';g.traps.dispose();P.hp=P.maxHp;P.flasks=P.maxFlasks;tick()}i++}
 return {n:deaths.length,per,min:T/60,log,deaths}}'''
def f(pg):
    from collections import Counter
    for r in REACT:
        for l in LV:
            rs = []
            for _ in range(N):
                pg.goto(URL + '?debug'); pg.evaluate(SETUP); pg.click('[data-a=new]' if not pg.locator('[data-a=cont]').count() else '[data-a=cont]'); rs.append(pg.evaluate(BOT, [l, r, MUL]))
            c = Counter(x for q in rs for x in q['deaths'])
            print(f"反應{r} 第{l+1}關 死 {sum(q['n'] for q in rs)/N:.1f} 次 {sorted(q['n'] for q in rs)} 分段 {[round(sum(q['per'][i] for q in rs)/N,1) for i in range(3)]} {sum(q['min'] for q in rs)/N:.0f} 分鐘 {c.most_common(7)} {[q['log'] for q in rs if q['log']] or ''}", flush=True)
if __name__ == '__main__': run(f, 400, 300)
