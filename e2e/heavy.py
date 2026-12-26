from h import *
def f(pg):
    print(pg.evaluate(r'''()=>{const g=game,P=g.player,I=g.input,o=[];g.save.level=1;g.begin(false);adv(.5);const EC=g.enemies[0].constructor;
    for(const type of ['spear','echo','husk'])for(const act of ['heavy','light']){g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.spawnAt(52,82,Math.PI);const e=new EC(g,{type,x:52,z:80,yaw:0});e.hp=e.def.hp=9999;e.def.posture=9999;g.enemies=[e];adv(1.05);P.hp=P.maxHp=9999;g.lock=e;e.set('chase');let atk=0,st=0,hits=0,pa='',n=0;const h0=P.hp;adv(15,()=>{P.stamina=100;if(P.state==='move'||P.state==='attack')I.sim(act);if(e.state!==pa){if(e.state==='attack')atk++;if(e.state==='stagger')st++;pa=e.state}});o.push(`${type} 連續${act==='heavy'?'重':'輕'}擊15秒(無限耐力): 敵出手${atk} 被打斷${st} 玩家失血${h0-P.hp} 輸出${(9999-e.hp)|0}`);e.def.hp=100}
    return o.join('\n')}'''))
run(f,400,300)
