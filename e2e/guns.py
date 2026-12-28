"""寶箱與十把槍：開箱、選槍、各槍特性、外觀截圖（out/guns.jpg、out/chests.jpg，要用眼睛看）。"""
from h import *
from PIL import Image
import io
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
IDS = ['ak', 'm4', 'ak12', 'spear', 'val', 'm870', 'mp7', 'm249', 'm110', 'm700']
def f(pg):
    ev = pg.evaluate; grab = lambda: Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); draw = "()=>{game.renderer.shadowMap.needsUpdate=true;game.render()}"
    pg.goto(URL + '?debug'); ev(SETUP); pg.click('[data-a=new]'); ok('一般模式沒有寶箱', ev("game.world.chests.size") == 0 and ev("game.save.chests") is None)
    pg.goto(URL + '?debug&fps'); ev(SETUP); pg.click('[data-a=new]'); ev("adv(1)")
    ok('一開始只有兩把', ev("()=>{game.fps.next();game.fps.next();return game.fps.id}") in ('ak', 'm4'), ''); a = ev("game.fps.id"); pg.keyboard.press('Digit2'); pg.keyboard.press('Digit1'); pg.keyboard.press('KeyQ'); ev('adv(.1)'); ok('路上按鍵不能換槍', ev('game.fps.id') == a)
    # 逐關開箱：真的走到箱子前按互動
    S = []
    for lv in range(6):
        ev(f"()=>{{const g=game;g.save.level={lv};g.load({lv});g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined}}")
        for k in range(ev("game.world.b.chests.length")):
            r = ev("""(k)=>{const g=game,c=g.world.b.chests[k],P=g.player;const x=c.x+Math.sin(c.yaw)*1.7,z=c.z+Math.cos(c.yaw)*1.7;P.spawnAt(x,z,0);g.cam.yaw=c.yaw+Math.PI;g.cam.pitch=.42;adv(1.2);window.C=c;return [document.querySelector('.prompt').innerText,Math.hypot(P.pos.x-c.x,P.pos.z-c.z)]}""", k)
            ev(draw); S.append(grab().resize((480, 270))); ev("()=>{game.input.sim('interact');adv(.05)}")
            g = ev("[game.save.taken.includes(C.id),game.save.embers,game.fps.id]"); ok(f'第{lv+1}關 {k+1} 給餘燼', '寶箱' in r[0] and g[0] and g[1] >= 900 and g[2] == a, f'{r} {g}'); ev("game.save.embers=0"); ev("adv(1)"); ev(draw); S.append(grab().resize((480, 270)))
    ok('全部收齊', ev("game.save.taken.filter(t=>t.startsWith('gun-')).length") == 8); ev("()=>{game.load(5)}"); ok('開過的箱子重進仍是開的', ev("[...game.world.chests.values()].every(c=>c.open)")); ev("adv(.1)"); ok('不能再開一次', '寶箱' not in pg.locator('.prompt').inner_text())
    o = Image.new('RGB', (1920, 270 * 4)); [o.paste(i, (k % 4 * 480, k // 4 * 270)) for k, i in enumerate(S)]; o.save('chests.jpg', quality=88)
    ev("()=>{game.save.shop.guns=['ak12','spear','val','m870','mp7','m249','m110','m700'];game.fps.refill()}")
    pg.keyboard.press('Tab'); ok('角色頁不能換槍', all(pg.locator(f'[data-g={i}]').is_disabled() for i in IDS if i != a)); shot(pg, 'gun_menu'); pg.keyboard.press('Tab')
    ev("()=>{const g=game,c=g.world.b.camps[0];g.player.spawnAt(c.x,c.z+1.5,Math.PI);adv(1.2);g.input.sim('interact');adv(.1)}"); pg.click('[data-a=arms]')
    for i in IDS: pg.click(f'[data-g={i}]') if ev('game.fps.id') != i else None; ok(f'鐘火換 {i}', ev("game.fps.id") == i)
    for i in ['val', 'm870', 'm700']: pg.click(f'[data-g={i}]'); shot(pg, f'gun_menu_{i}')
    ev("()=>{game.resume();adv(.2)}")
    # 特性
    print(ev(r'''()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[],EC=(g.load(1),g.enemies[0].constructor),V=P.pos.clone().constructor,T=(n,c,x='')=>o.push((c?'PASS ':'FAIL ')+n+' '+x);
      const aim=(e,head)=>{const h=head&&e.rig.j.head?e.rig.j.head.localToWorld(new V(0,.13,0)):e.center(new V(),.55),c=g.cam.cam.position,dx=h.x-c.x,dy=h.y-c.y,dz=h.z-c.z;g.cam.yaw=Math.atan2(dx,dz)+F.ry;g.cam.pitch=-Math.atan2(dy,Math.hypot(dx,dz))+F.rx};
      const set=(id,...ds)=>{F.swap(id);F.refill();g.enemies.forEach(e=>e.dispose());g.boss=undefined;P.spawnAt(52,82,Math.PI);g.enemies=ds.map(([t,d])=>{const e=new EC(g,{type:t,x:52,z:82-d,yaw:0});e.def={...e.def,aggro:0};e.wait=99;return e});I.clear();adv(1.3);P.hp=P.maxHp=9999;return g.enemies};
      const one=(e,s=.05)=>{I.sim('heavy',true);for(let t=0;t<1.2;t+=1/60){aim(e);g.tick(1/60)}I.sim('light');for(let t=0;t<s;t+=1/60){aim(e);e.wait=99;g.tick(1/60)}I.clear()};
      P.atkMul=1;let l=set('m870',['spear',4]);l[0].guarding=true;l[0].wake();l[0].guarding=true;const h=l[0].hp,e0=l[0];let z0=0;I.sim('heavy',true);for(let t=0;t<.6;t+=1/60){aim(e0);g.tick(1/60)}z0=e0.pos.z;I.sim('light');adv(.3);I.clear();T('M870 近距離轟開盾牌',(h-l[0].hp>=60||!l[0].alive)&&z0-l[0].pos.z>.1,(h-l[0].hp).toFixed(0)+' 後退'+(z0-l[0].pos.z).toFixed(2));
      for(const d of [4,8,14,22]){l=set('m870',['knight',d]);const v=l[0].hp;one(l[0]);o.push(`  M870 ${d} 公尺 ${(v-l[0].hp).toFixed(0)}`)}
      set('m870');F.ammo.m870=1;I.sim('guard');adv(1.5);const a1=F.ammo.m870;I.sim('light');adv(.45);const a2=F.ammo.m870;T('M870 逐顆裝、按射擊中斷並開火',a1===3&&a2===2&&F.reloadT<=0,a1+'→'+a2);F.ammo.m870=0;I.clear();adv(4.2);T('M870 打空自動裝滿',F.ammo.m870===6&&F.reloadT<=0,F.ammo.m870);
      l=set('m4',['smith',6],['smith',7.3]);let q=l[1].hp;one(l[0]);T('M4 不貫穿',l[1].hp===q);
      const hit=(id,d)=>{const e=set(id,['knight',d])[0],v=e.hp;one(e);o.push(`  ${id} 距離 ${e.pos.distanceTo(P.pos).toFixed(1)}`);return v-e.hp};const a=hit('val',8),b=hit('m4',8);T('Val 偷襲加倍',a>b*1.7,a.toFixed(1)+' vs '+b.toFixed(1));
      const n=hit('mp7',6),r=hit('mp7',40);T('MP7 遠了變弱（扣掉未被驚動的 1.5 倍）',r/1.5<n*.55,n.toFixed(1)+'→'+r.toFixed(1));
      const sh=(id)=>{const e=set(id,['spear',7])[0];e.wake?.();e.guarding=true;const v=e.hp;aim(e);const w=e.receive(10,1,P.pos.x,P.pos.z,0,false,false,id==='mp7'?.75:0);return [w,(v-e.hp).toFixed(1)]};{const e=set('spear',['spear',7])[0];e.wake();adv(.4);let sh=0;I.sim('heavy',true);for(let k=0;k<2;k++){e.guarding=true;aim(e);for(let q=0;q<14;q++){e.guarding=!e.bare;aim(e);if(q===2)I.sim('light',true);g.tick(1/60);if(q===3)I.release('light')}sh++}adv(1.2);let up=0;for(let q=0;q<240;q++){g.tick(1/60);P.hp=P.maxHp;P.invuln=9;if(e.guarding)up++}I.clear();T('MCX 兩發打碎盾牌，之後舉不起來',e.bare&&!up&&!e.rig.mount.visible,[e.bare,up,e.cracks].join())}
      T('MP7 穿盾',sh('mp7')[1]>sh('m4')[1]*4,sh('mp7')+' vs '+sh('m4'));
      set('m110');I.sim('light',true);adv(2);T('M110 按住只打一發',F.ammo.m110===9,F.ammo.m110);I.clear();
      set('m870');I.sim('light',true);adv(2.5);T('M870 按住連續拉泵',F.ammo.m870===3,F.ammo.m870);I.clear();
      l=set('m700',['smith',6],['smith',7.3],['smith',8.6]);const hh=l.map(e=>e.hp);one(l[0]);T('M700 貫穿三隻',l.every((e,k)=>e.hp<hh[k]),l.map((e,k)=>(hh[k]-e.hp).toFixed(0)).join('/'));set('m700');I.sim('light',true);adv(2.5);T('M700 每 1.2 秒一發',F.ammo.m700===2||F.ammo.m700===3,F.ammo.m700);I.clear();
      set('m249');const s0=F.spread;I.sim('light',true);adv(.5);const s1=F.spread;adv(2.5);T('M249 越打越準',F.spread<s1&&F.spread<s0,[s0,s1,F.spread].map(x=>x.toFixed(2)).join('→'));I.clear();
      const DP=[];for(const id of ['ak','m4','ak12','spear','val','m870','mp7','m249','m110','m700']){set(id);const hip=F.spread;I.sim('heavy',true);let t=0;while(F.ads<.93&&t<3){g.tick(1/60);t+=1/60}let u=0,s=0,c=0;const semi=F.def.semi,m0=F.ammo[id];while(c++<150&&F.ammo[id]>Math.max(0,m0-30)){if(semi)I.sim('light');else I.sim('light',true);g.tick(1/60);u=Math.max(u,F.rx*57.3);s=Math.max(s,Math.abs(F.ry*57.3))}I.clear();DP.push(`${id}: 開鏡${t.toFixed(2)}s 腰射${hip.toFixed(2)}° 上飄${u.toFixed(1)}° 左右${s.toFixed(1)}° 每秒${((F.def.pellets??1)*F.def.dmg*F.def.rpm/60).toFixed(0)} 含換彈${((F.def.pellets??1)*F.def.dmg*F.mod.mag/(60/F.def.rpm*F.mod.mag+F.reloadTime)).toFixed(0)}`)}
      return o.concat(DP).join('\n')}'''))
    print(ev(r'''()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[],V=P.pos.clone().constructor;const mul=[1.08,1.31,1.54,1.54,1.77,2.0];for(const i of [0,3,5]){const r=[];for(const id of ['ak','m4','ak12','spear','val','m870','mp7','m249','m110','m700']){g.save.level=i;g.save.bosses=[];g.load(i);const b=g.world.b.bossDoor,x=(b.x+2)*2,z=(b.z-3)*2;P.pos.set(x,g.world.grid.heightAt(x,z),z);F.swap(id);adv(1.5);let t=0;const e=g.boss;while(e.alive&&t<150){P.atkMul=mul[i];P.hp=P.maxHp;P.posture=0;P.invuln=1;const h=e.center(new V(),.55),c=g.cam.cam.position,dx=h.x-c.x,dy=h.y-c.y,dz=h.z-c.z;g.cam.yaw=Math.atan2(dx,dz)+F.ry;g.cam.pitch=-Math.atan2(dy,Math.hypot(dx,dz))+F.rx;I.sim('heavy',true);if(F.def.semi)I.sim('light');else I.sim('light',true);g.tick(1/60);t+=1/60}I.clear();r.push(id+' '+t.toFixed(0)+'s')}o.push('頭目'+(i+1)+' 全中 '+r.join(' '))}return o.join('\n')}'''))
    # 紅點大小：放大畫面中央
    pg.goto(URL + '?debug&fps&cheat'); ev(SETUP); pg.click('[data-a=cont]'); ev("""()=>{const g=game,F=g.fps;g.load(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.player.spawnAt(52,82,Math.PI);g.save.parts={m4:{sight:'reddot',laser:'red'}};F.id='m4';F.refit();adv(2)}"""); ev(draw); a = grab().crop((520, 240, 760, 480)).resize((720, 720)); ev("()=>{game.input.sim('heavy',true);adv(1.4)}"); ev(draw); b = grab().crop((520, 240, 760, 480)).resize((720, 720)); o = Image.new('RGB', (1440, 720)); o.paste(a, (0, 0)); o.paste(b, (720, 0)); o.save('reddot.jpg', quality=92)
    # 外觀
    pg.goto(URL + '?debug&fps&cheat'); ev(SETUP); pg.click('[data-a=cont]'); pg.add_style_tag(content='.banner,.sub,.toast,.boss,.rack{display:none!important}'); S = []
    ev("()=>{const g=game;g.load(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.player.spawnAt(52,82,Math.PI);adv(1.5)}")
    full = "{sight:'reddot',grip:'vertical',muzzle:'silencer',mag:'mag45',laser:'red'}"; big = "{sight:'holo',grip:'triangle',muzzle:'hider',mag:'mag60'}"
    for gun in IDS:
        for kit, ads, rl in [('{}', 0, 0), ('{}', 1, 0), (full, 0, 0), (big, 0, 0), (full, 1, 0), ('{}', 0, .3 if gun != 'm870' else .2)]:
            ev(f"()=>{{const g=game,F=g.fps;g.save.parts={{{gun}:{kit}}};F.id='{gun}';F.zoom=1;F.refit();F.drawT=0;F.reloadT=0;g.cam.yaw=Math.PI;g.cam.pitch=0;g.input.clear();adv(.4);if({ads})g.input.sim('heavy',true);adv(1.4);if({rl}){{F.ammo['{gun}']=1;g.input.sim('guard');adv(F.reloadTime*{rl})}}}}")
            ev(draw); S.append(grab().crop((320, 150, 1280, 720)).resize((400, 238)))
    o = Image.new('RGB', (2400, 238 * 10)); [o.paste(i, (k % 6 * 400, k // 6 * 238)) for k, i in enumerate(S)]; o.crop((0, 0, 2400, 1190)).save('guns1.jpg', quality=90); o.crop((0, 1190, 2400, 2380)).save('guns2.jpg', quality=90)
run(f)
