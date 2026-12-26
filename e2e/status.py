from h import *
import json
SET="()=>{game.renderer.setAnimationLoop(null);game.noLock=true;window.adv=(s,f)=>{for(let t=0;t<s;t+=1/60){f&&f(t);game.tick(1/60)}}}"
SAVE='{"level":3,"embers":812,"lv":14,"vig":5,"end":4,"str":4,"shards":2,"stones":2,"opened":["g1","b1","c1"],"taken":["g-shard"],"bosses":["gravedigger","severin","elaine"],"weapon":"shovel","runes":{"shovel":[]}}'
def f(pg):
    ev=pg.evaluate; ev("o=>localStorage.setItem('last-toll-save',o)",SAVE); ev("()=>localStorage.setItem('last-toll-settings','{\"sens\":1,\"volume\":0.7,\"hints\":true,\"quality\":\"high\"}')"); pg.reload(); ev(SET)
    print('old settings difficulty',ev("game.settings.difficulty"))
    pg.click('text=繼續'); ev("adv(.6)"); hp=ev("[...game.enemies.map(e=>e.pos.x)]")
    pg.keyboard.press('Tab'); print('tab',ev("[game.mode,document.activeElement.dataset.w]")); ev("adv(1)"); shot(pg,'t1'); print('paused',ev("[...game.enemies.map(e=>e.pos.x)]")==hp)
    pg.click('[data-w=longsword]'); pg.keyboard.press('Tab'); print('closed',ev("[game.mode,game.player.weaponId]"))
    ev("()=>{adv(.4);game.input.sim('light');adv(.1)}"); print(ev("game.player.state")); pg.wait_for_timeout(300); pg.keyboard.press('Tab'); pg.click('[data-w=sword]'); print('mid-swing',ev("game.player.state")); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); ev("adv(1)"); print(ev("game.mode")); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.click('text=設定'); pg.click('[data-a=d]'); print('diff',ev("[game.settings.difficulty,JSON.parse(localStorage.getItem('last-toll-settings')).difficulty,game.diff.dmg]")); shot(pg,'t2')
    main=ev("localStorage.getItem('last-toll-save')")
    pg.goto(URL+'?debug&cheat'); ev(SET); shot(pg,'t0'); pg.click('text=繼續'); ev("adv(.5)"); pg.keyboard.press('Tab')
    for _ in range(3): pg.click('[data-c=vig][data-n="10"]')
    pg.click('[data-c=str][data-n="1"]'); pg.click('[data-c=end][data-n="-1"]'); pg.click('[data-w=hammer]'); 
    for r in ['r-keen','r-firm','r-iron','r-life']: pg.click(f'[data-r={r}]')
    shot(pg,'t3'); print('cheat',ev("[game.save.vig,game.save.str,game.save.end,game.player.maxHp,game.player.hp,game.player.weaponId,game.save.runes.hammer,game.save.level]")); print('main untouched',ev("localStorage.getItem('last-toll-save')")==main)
    pg.goto(URL+'?debug'); ev(SET); print('normal back',ev("[game.save.vig,game.save.cheat,game.player.weaponId]"))
    print(ev(r'''()=>{const g=game,P=g.player,o=[];
    // 每關合理等級：前面關卡的餘燼全拿、全用來升級，三圍平均
    const cost=l=>Math.round(90+l*55+l*l*6);let bank=0,lv=1,shard=0,stone=0;const rec=[];
    for(let i=0;i<6;i++){g.save.level=i;g.save.bosses=[];g.save.taken=[];g.save.stones=g.save.str=g.save.vig=g.save.end=0;g.save.weapon='sword';g.save.runes={};g.settings.difficulty='normal';g.begin(false);
      const b=g.boss,D=b.def;const mob=g.enemies.filter(e=>!e.isBoss).reduce((s,e)=>s+e.def.embers,0),it=g.world.b.items.filter(x=>x.kind==='embers').reduce((s,x)=>s+x.amount,0);bank+=mob+it;while(bank>=cost(lv)){bank-=cost(lv);lv++}
      shard+=g.world.b.items.filter(x=>x.kind==='shard').length;stone+=g.world.b.items.filter(x=>x.kind==='stone').length;const n=Math.floor((lv-1)/3),atk=1+n*.08+stone*.15,hp=120+n*14;
      const ds=Object.values(D.attacks).map(a=>Math.max(a.dmg,a.wave?.dmg||0,a.zones?.dmg||0)).filter(Boolean),mx=Math.max(...ds),av=ds.reduce((a,c)=>a+c)/ds.length;
      const w=Object.values(D.attacks).map(a=>a.wind);
      o.push([D.name,'等級',lv,'生命',D.hp,'架式',D.posture,'平均/最重傷害',av.toFixed(0)+'/'+mx,'玩家生命',hp,'倍率',atk.toFixed(2),'輕擊下數',Math.ceil(D.hp/(23.7*atk)),'最重招挨幾下',Math.ceil(hp/mx),'平均招挨幾下',Math.ceil(hp/av),'招數',Object.keys(D.attacks).length,'前搖',Math.min(...w)+'~'+Math.max(...w)].join(' '));bank+=D.embers}
    // 難度實測：頭目對站著不動的玩家 40 秒
    for(const k of ['easy','normal','hard']){g.settings.difficulty=k;let r=[];for(const i of [0,2,4]){g.save.level=i;g.save.bosses=[];g.begin(false);const d=g.world.b.bossDoor,x=(d.x+2)*2,z=(d.z-3)*2;P.pos.set(x,g.world.grid.heightAt(x,z),z);adv(2);let n=0,ld=0,pv='';adv(40,()=>{if(P.hp<P.maxHp){ld+=P.maxHp-P.hp;P.hp=P.maxHp}P.posture=0;if(g.boss.state==='attack'&&pv!=='attack')n++;pv=g.boss.state});const h=g.boss.hp;g.boss.state='strafe';g.boss.receive(100,0,0,0,0);r.push(`出手${n} 傷害${ld|0} 百傷實扣${(h-g.boss.hp).toFixed(0)}`)}o.push(k+' '+r.join(' | '))}
    return o.join('\n')}'''))
run(f)
