"""射擊模式的配件：撿取、更換、滾輪、倍鏡、消音，以及每種配件的外觀截圖（out/parts.jpg，要用眼睛看）。"""
from h import *
from PIL import Image
import io
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
def f(pg):
    ev = pg.evaluate; pg.goto(URL + '?debug&fps'); ev(SETUP); pg.click('[data-a=new]'); ev("adv(1)")
    ev("()=>{const g=game;g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;const i=g.world.b.items.find(i=>i.id==='r-keen');g.player.pos.set(i.x,g.world.grid.heightAt(i.x,i.z),i.z);adv(.4);g.input.sim('interact');adv(.1)}")
    ok('撿到配件自動裝上兩把槍', ev("Object.values(game.fps.kit).length===1&&Object.values(game.save.parts.m4).length===1"), pg.locator('.toast').inner_text())
    ok('符文加成不會生效', ev("()=>{game.save.runes={sword:['r-keen']};game.player.applyStats();return game.player.atkMul}") == .9)
    a = ev("game.fps.id"); pg.mouse.move(300, 200); pg.mouse.wheel(0, 100); pg.wait_for_timeout(150); ev("adv(.1)"); b = ev("game.fps.id"); ok('滾輪不會換槍', a == b, f'{a}->{b}')
    pg.goto(URL + '?debug&fps&cheat'); ev(SETUP); pg.click('[data-a=cont]'); ev("adv(1.5)"); ev("()=>game.fps.swap('ak')"); pg.keyboard.press('Tab')
    before = ev("[game.fps.adsTime,game.fps.mod.up,game.fps.mod.side,game.fps.mod.mag]")
    for s, p in [('sight', 'scope'), ('grip', 'vertical'), ('muzzle', 'silencer'), ('mag', 'mag60'), ('laser', 'blue')]: pg.click(f'[data-p={s}][data-id={p}]')
    shot(pg, 'parts_menu'); ok('五個槽都裝上', ev("Object.values(game.fps.kit).sort().join()") == 'blue,mag60,scope,silencer,vertical', f"{before} -> {ev('[game.fps.adsTime,game.fps.mod.up,game.fps.mod.side,game.fps.mod.mag]')}")
    pg.click('[data-p=laser]:not([data-id])'); ok('可以拆掉', ev("game.fps.kit.laser") is None); pg.click('[data-p=laser][data-id=blue]'); pg.keyboard.press('Tab')
    ev("()=>{game.input.sim('heavy',true);adv(1)}"); f1 = ev("game.cam.cam.fov"); ev("()=>{for(let k=0;k<6;k++){game.input.wheel=-1;adv(.05)}adv(.6)}"); f4 = ev("game.cam.cam.fov"); shot(pg, 'parts_scope'); ok('倍鏡滾輪到 4 倍', ev("game.fps.zoom") == 4 and f4 < f1 / 3, f'{f1:.1f}° -> {f4:.1f}°')
    pg.keyboard.press('KeyV'); ok('V 切回 1 倍', ev("game.fps.zoom") == 1); ok('開鏡時滾輪不換槍', ev("game.fps.id") == 'ak'); ev("()=>{game.input.clear();adv(1)}")
    print(ev(r'''()=>{const g=game,P=g.player,F=g.fps,I=g.input,o=[];const set=(k)=>{g.save.parts={ak:k};F.refit();F.refill()};
      // 槍聲：60 公尺內有幾隻小怪被驚動
      const heard=(k)=>{g.load(1);set(k);P.spawnAt(52,70,0);adv(1.2);const n0=g.enemies.filter(e=>e.awake).length;g.cam.pitch=-1.3;I.sim('light');adv(.1);const n=g.enemies.filter(e=>e.awake).length-n0;I.clear();return n};
      const a=heard({}),b=heard({muzzle:'silencer'});o.push((a>b?'PASS':'FAIL')+` 槍聲驚動 裸槍${a} 消音${b}`);
      // 後座、開鏡時間、擴散
      const row=(n,k)=>{g.load(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;set(k);P.spawnAt(52,82,Math.PI);adv(1.3);const hip=F.spread;I.sim('heavy',true);let t=0;while(F.ads<.93&&t<3){g.tick(1/60);t+=1/60}I.sim('light',true);let u=0,s=0,q=0;while(q++<180&&F.mod.mag-F.ammo.ak<30){g.tick(1/60);u=Math.max(u,F.rx*57.3);s=Math.max(s,Math.abs(F.ry*57.3))}I.clear();o.push(`${n}: 開鏡 ${t.toFixed(2)}s 30發上飄 ${u.toFixed(1)}° 左右 ${s.toFixed(1)}° 腰射 ${hip.toFixed(2)}°`)};
      row('裸槍',{});row('紅點',{sight:'reddot'});row('全息',{sight:'holo'});row('垂直握把',{grip:'vertical'});row('三角握把',{grip:'triangle'});row('補償器',{muzzle:'comp'});row('紅點雷射',{laser:'red'});row('60發',{mag:'mag60'});row('全裝',{sight:'reddot',grip:'vertical',muzzle:'comp',mag:'mag45',laser:'red'});return o.join('\n')}'''))
    # 外觀
    pg.add_style_tag(content='.banner,.sub,.toast,.boss{display:none!important}'); S = []
    ev("()=>{const g=game;g.load(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.player.spawnAt(52,82,Math.PI);adv(1.5)}")
    for gun in ['ak', 'm4']:
        for kit, ads in [('{}', 0), ('{}', 1), ("{sight:'reddot',grip:'vertical',muzzle:'silencer',mag:'mag45',laser:'red'}", 0), ("{sight:'reddot'}", 1), ("{sight:'holo',grip:'triangle',muzzle:'comp',mag:'mag60',laser:'blue'}", 0), ("{sight:'holo'}", 1), ("{sight:'scope',muzzle:'hider'}", 0)]:
            ev(f"()=>{{const g=game,F=g.fps;g.save.parts={{{gun}:{kit}}};F.id='{gun}';F.refit();F.drawT=0;F.reloadT=0;g.cam.yaw=Math.PI;g.cam.pitch=0;g.input.clear();adv(.4);if({ads})g.input.sim('heavy',true);adv(1)}}")
            ev("()=>{game.renderer.shadowMap.needsUpdate=true;game.render()}"); S.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((320, 150, 1280, 720)).resize((480, 285)))
    o = Image.new('RGB', (480 * 4, 285 * 4))
    for k, i in enumerate(S): o.paste(i, ((k % 7 % 4) * 480, (k // 7 * 2 + k % 7 // 4) * 285))
    o.save('parts.jpg', quality=90)
run(f)
