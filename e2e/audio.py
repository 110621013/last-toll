"""聲音：每種模式都量得到輸出；被瀏覽器暫停或卡死後，按任意鍵會恢復。"""
from h import *
LV = '''async(p)=>{const a=game.audio,c=a.ctx,n=c.createAnalyser(),b=new Float32Array(2048);n.fftSize=2048;a.out.connect(n);if(p)a.play(p);let m=0;for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,15));n.getFloatTimeDomainData(b);for(const x of b)m=Math.max(m,Math.abs(x))}return +m.toFixed(3)}'''
def f(pg):
    for q in ['?debug', '?debug&fps']:
        pg.goto(URL + q); pg.evaluate(SETUP); pg.click('[data-a=new]'); pg.wait_for_timeout(300)
        lv = {s: pg.evaluate(LV, s) for s in ['hit', 'bell', 'slam', 'ak']}; print('PASS' if min(lv.values()) > 0.1 else 'FAIL', q, '有聲音', lv)
        pg.evaluate("()=>game.audio.ctx.suspend()"); pg.keyboard.press('KeyW'); pg.wait_for_timeout(300); v = pg.evaluate(LV, 'hit'); print('PASS' if v > 0.1 else 'FAIL', q, '暫停後恢復', pg.evaluate("game.audio.ctx.state"), v)
        # 時間停住但仍回報播放中：蓋掉 currentTime 來模擬
        pg.evaluate("()=>{window.old=game.audio.ctx;const t=old.currentTime;Object.defineProperty(old,'currentTime',{value:t});game.audio.seen=-1}"); pg.keyboard.press('KeyW'); pg.wait_for_timeout(1700); pg.keyboard.press('KeyW'); pg.wait_for_timeout(300)
        v = pg.evaluate(LV, 'hit'); print('PASS' if pg.evaluate("game.audio.ctx!==old") and v > 0.1 else 'FAIL', q, '卡死後重建', v, pg.evaluate("old.state"))
        # 正常時不會誤判重建
        pg.evaluate("()=>{window.cur=game.audio.ctx}"); [(pg.keyboard.press('KeyW'), pg.wait_for_timeout(800)) for _ in range(5)]; print('PASS' if pg.evaluate("game.audio.ctx===cur") else 'FAIL', q, '正常時不重建')
run(f, 500, 300)
