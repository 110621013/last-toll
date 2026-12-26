"""喝鐘火瓶的動作：六把武器與射擊模式的連續截圖（out/drink.jpg，要用眼睛看），以及被打斷時瓶子會收好、回復時機不變。"""
from h import *
from PIL import Image
import io
ok = lambda n, c, x='': print('PASS' if c else 'FAIL', n, x)
def f(pg):
    ev = pg.evaluate; S = []; T = [.12, .35, .55, .8]
    grab = lambda box: S.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop(box).resize((480, 270)))
    for q in ['?debug&cheat', '?debug&fps&cheat']:
        pg.goto(URL + q); ev(SETUP); pg.click('[data-a=cont]' if pg.locator('[data-a=cont]').count() else '[data-a=new]'); pg.add_style_tag(content='.banner,.sub,.toast,.boss,.rack{display:none!important}'); fps = 'fps' in q
        ev("()=>{const g=game;g.load(1);g.enemies.forEach(e=>e.dispose());g.enemies=[];g.boss=undefined;g.player.spawnAt(52,82,Math.PI);adv(1.5);window.sipAt=(t)=>{const P=g.player;g.input.clear();adv(1.4);P.hp=20;P.flasks=3;g.input.sim('heal');for(let k=0;k<t;k+=1/60)g.tick(1/60)}}")
        for w in ['ak', 'm870'] if fps else ['sword', 'oar', 'handbell']:
            ev(f"()=>{{{'game.fps.swap' if fps else 'game.equip'}('{w}');adv(1.5)}}")
            for t in T:
                ev("(t)=>sipAt(t)", t)
                if not fps: ev("()=>{const c=game.cam.cam,p=game.player.pos,y=game.player.yaw+.9;c.position.set(p.x+Math.sin(y)*1.5,p.y+1.6,p.z+Math.cos(y)*1.5);c.lookAt(p.x,p.y+1.4,p.z);c.updateMatrixWorld()}")
                ev("()=>{game.renderer.shadowMap.needsUpdate=true;game.render()}"); grab((0, 0, 1280, 720) if fps else (240, 90, 1040, 540))
        r = ev("()=>{sipAt(.5);const a=game.player.hp;adv(.1);const b=game.player.hp,s=game.player.state;adv(.6);return [a,b>a,s,game.player.state,game.player.flasks,game.player.sip]}"); ok(q + ' 0.55 秒回復、1.05 秒結束', r[0] == 20 and r[1] and r[2] == 'heal' and r[3] == 'move' and r[4] == 2 and r[5] == -1, r)
        r = ev("()=>{const P=game.player;sipAt(.3);P.invuln=0;P.receive({dmg:5,posture:5,stamina:0,x:P.pos.x,z:P.pos.z+2,knock:1});adv(.1);return [P.state,P.flasks,P.sip,!!P.rig.flask?.group.visible,P.rig.mount.parent===P.rig.j.wrL]}"); ok(q + ' 被打斷時收起瓶子、不消耗', r[0] != 'heal' and r[1:] == [3, -1, False, True], r)
    o = Image.new('RGB', (1920, 270 * 5)); [o.paste(i, (k % 4 * 480, k // 4 * 270)) for k, i in enumerate(S)]; o.save('drink.jpg', quality=90)
run(f)
