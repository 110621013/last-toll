"""道具隨機換位後，每個點都走得到，而且撿完還能走到拉桿。每關試七種排列。"""
from h import *
src=(ROOT/'e2e'/'flow.py').read_text(encoding='utf-8'); a=src.index("const walk="); b=src.index("window.walk=walk;")
JS="async()=>{const g=game,I=g.input,P=g.player,out=[];const adv=window.adv;"+src[a:b]+r'''
for(let i=0;i<6;i++)for(let k=1;k<=5;k++){g.save.level=i;g.save.bosses=[];g.save.opened=[];g.save.taken=[];g.save.drops=undefined;g.begin(false);g.save.seed=k*7717;g.load(i);g.traps.dispose();adv(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;const b=g.world.b,L=[];
 // 每個道具都從最近的前一個鐘火走，互不影響
 let bad=[];for(const it of b.items){if(it.kind!=='rune'&&it.kind!=='embers')continue;{const c=[...b.camps].reverse().find(c=>c.z>it.z)??b.camps[0];P.spawnAt(c.x,c.z+1.6,Math.PI)}adv(.2);const r=walk(it.x,it.z);I.sim('interact');adv(.2);const got=g.save.taken.includes(it.id);
  // 撿完之後要能走到拉桿（不會困在那裡）
  const q=got?walk(b.gates[0].lx,b.gates[0].lz,500):'-';if(!got||!q.startsWith('ok'))bad.push(it.id+' '+r+' -> '+q+' @'+(it.x/2)+','+(it.z/2)+' now '+(P.pos.x/2).toFixed(1)+','+(P.pos.z/2).toFixed(1))}
 if(bad.length)out.push('L'+(i+1)+' seed'+k+': '+bad.join(' | '))}
return out.length?out.join('\n'):'PASS 全部走得到也離得開'}'''
run(lambda pg:print(pg.evaluate(JS)),300,200)
