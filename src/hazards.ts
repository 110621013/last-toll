import * as THREE from 'three';
import type { Enemy } from './actors/enemy';
import { angDiff } from './core/math';
import type { Game } from './game';

type Shot = { o: THREE.Object3D; v: THREE.Vector3; homing: number; dmg: number; post: number; stam: number; life: number; kind: string; r: number; from: Enemy; back: boolean };
type Wave = { m: THREE.Mesh; x: number; y: number; z: number; r: number; max: number; speed: number; dmg: number; hit: boolean; wait: number };
type Zone = { m: THREE.Group; x: number; z: number; r: number; t: number; delay: number; dmg: number; done: boolean; c: number };

/** 重擊落地後，震波先在原地亮這麼久才擴散，站再近也來得及跳 */
const WAVE_DELAY = 0.45;

/** 地面招式範圍。half ≥ π 是整圈；lane > 0 是直線，寬度為 lane */
export class GroundTell {
  readonly m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(scene: THREE.Scene, r: number, half: number, lane: number, color: number) {
    const s = r * 2 + 0.4;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { r: { value: r }, h: { value: half }, l: { value: lane }, k: { value: 0 }, f: { value: 0 }, c: { value: new THREE.Color(color) } },
      vertexShader: 'varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p; uniform float r,h,l,k,f; uniform vec3 c;
        void main(){ float d=length(p),e,g;
          if(l>0.){ if(p.y<0.||p.y>r||abs(p.x)>l*.5) discard; e=min(min(l*.5-abs(p.x),r-p.y),p.y+.1); g=p.y/r; }
          else { float a=abs(atan(p.x,p.y)); if(d>r||a>h) discard; e=r-d; if(h<3.1) e=min(e,(h-a)*d); g=d/r; }
          float edge=smoothstep(.09,.02,e), fill=step(g,k)*.2+.05;
          gl_FragColor=vec4(c,(edge*.75+fill)*(.55+.45*smoothstep(0.,.25,k))*(1.+f*1.4)); }`,
    }));
    this.m.renderOrder = 2; scene.add(this.m);
  }
  /** k 由 0 填滿到 1；flash 為出手前的閃爍強度 */
  set(x: number, y: number, z: number, yaw: number, k: number, flash: number) { this.m.position.set(x, y + 0.05, z); this.m.rotation.y = yaw; this.m.material.uniforms.k.value = k; this.m.material.uniforms.f.value = flash; }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

/** 會傷害玩家的場上物件：投射物、震波（要跳）、地面法陣（要離開） */
export class Hazards {
  private shots: Shot[] = []; private waves: Wave[] = []; private zones: Zone[] = [];
  constructor(private g: Game) {}
  private mat = (c: number, o = 0.8) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  shoot(kind: 'arrow' | 'orb' | 'blade', at: THREE.Vector3, yaw: number, vy: number, speed: number, homing: number, dmg: number, post: number, stam: number, from: Enemy) {
    const o = new THREE.Group(); o.position.copy(at); o.rotation.y = yaw;
    if (kind === 'arrow') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 5), new THREE.MeshStandardMaterial({ color: 0x5a4632 })); m.rotation.x = Math.PI / 2; o.add(m); const t = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), this.mat(0xffd9a0)); t.position.z = 0.45; o.add(t); }
    else if (kind === 'orb') { o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xcfe6ff })), new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), this.mat(0x5a94ff, 0.4))); }
    else { const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.13, 5, 20, 2.2), this.mat(0xff8a3c, 0.95)); m.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.1 - Math.PI / 2 + Math.PI / 2); o.add(m); o.position.y = at.y - 0.5; vy = 0; }
    this.g.scene.add(o);
    this.shots.push({ o, v: new THREE.Vector3(Math.sin(yaw), vy, Math.cos(yaw)).multiplyScalar(speed), homing, dmg, post, stam, life: 5, kind, r: kind === 'blade' ? 1.05 : kind === 'orb' ? 0.5 : 0.4, from, back: false });
  }
  wave(x: number, y: number, z: number, max: number, speed: number, dmg: number, c: number) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 5, 56), this.mat(c, 0.95)); m.rotation.x = Math.PI / 2;
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 56, 1, true), this.mat(c, 0.25)); w.rotation.x = -Math.PI / 2; m.add(w);
    m.position.set(x, y + 0.2, z); this.g.scene.add(m); this.waves.push({ m, x, y, z, r: 0.4, max, speed, dmg, hit: false, wait: WAVE_DELAY });
    this.g.fx.burst(new THREE.Vector3(x, y + 0.2, z), 34, c, 6, 0.12, 0.6);
  }
  zone(x: number, z: number, r: number, delay: number, dmg: number, c: number) {
    const y = this.g.world.grid.heightAt(x, z); if (Math.abs(y - this.g.player.pos.y) > 3) return;
    const m = new THREE.Group(); m.position.set(x, y + 0.06, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.93, r, 40), this.mat(c, 0.9)), fill = new THREE.Mesh(new THREE.CircleGeometry(r, 36), this.mat(c, 0.28)); ring.rotation.x = fill.rotation.x = -Math.PI / 2; m.add(ring, fill); this.g.scene.add(m);
    this.zones.push({ m, x, z, r, t: 0, delay, dmg, done: false, c });
  }
  /** 此刻該對場上物件做什麼：震波快到腳邊要跳，站在法陣裡要離開 */
  get warning(): 'jump' | 'dodge' | null {
    const p = this.g.player.pos;
    for (const w of this.waves) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (!w.hit && d < w.max && d > w.r - 0.3 && w.wait + (d - w.r) / w.speed < 0.45) return 'jump'; }
    for (const z of this.zones) if (!z.done && Math.hypot(p.x - z.x, p.z - z.z) < z.r + 0.3) return 'dodge';
    return null;
  }
  private kill(o: THREE.Object3D) { o.removeFromParent(); o.traverse((k) => { if (k instanceof THREE.Mesh) { k.geometry.dispose(); (k.material as THREE.Material).dispose(); } }); }

  update(dt: number) {
    const g = this.g, p = g.player, c = new THREE.Vector3();
    this.shots = this.shots.filter((s) => {
      s.life -= dt; c.set(p.pos.x, p.pos.y + 1.05, p.pos.z);
      if (s.homing && !s.back) {
        const d = c.clone().sub(s.o.position), a = Math.atan2(s.v.x, s.v.z), sp = Math.hypot(s.v.x, s.v.z), na = a + Math.max(-s.homing * dt, Math.min(s.homing * dt, angDiff(a, Math.atan2(d.x, d.z))));
        s.v.x = Math.sin(na) * sp; s.v.z = Math.cos(na) * sp; s.v.y += (d.y / Math.max(1, Math.hypot(d.x, d.z)) * sp - s.v.y) * dt * 2;
      }
      s.o.position.addScaledVector(s.v, dt); s.o.rotation.y = Math.atan2(s.v.x, s.v.z);
      const o = s.o.position; if (s.kind !== 'arrow' && Math.random() < dt * 40) g.fx.burst(o, 1, s.kind === 'orb' ? 0x7fb0ff : 0xff8a3c, 0.5, 0.12, 0.4);
      let dead = s.life <= 0 || g.world.grid.visualAt(o.x, o.z) > o.y + 0.1;
      if (s.back) { for (const e of g.enemies) if (e.alive && Math.hypot(e.pos.x - o.x, e.pos.z - o.z) < e.radius + 0.5) { e.receive(s.dmg * 1.6, 30, o.x, o.z, 2); g.audio.play('hit'); dead = true; } }
      else if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < s.r + 0.3 && Math.abs(o.y - c.y) < (s.kind === 'blade' ? 0.7 : 1)) {
        const r = p.receive({ dmg: s.dmg, posture: s.post, stamina: s.stam, x: o.x - s.v.x, z: o.z - s.v.z, knock: 3 });
        if (r === 'perfect') { s.back = true; s.v.multiplyScalar(-1.5); s.homing = 0; s.life = 3; const e = s.from; if (e.alive) { const d = e.center(new THREE.Vector3()).sub(o).normalize(); s.v.copy(d.multiplyScalar(s.v.length())); } }
        else if (r !== 'miss') dead = true;
      }
      if (dead) { g.fx.burst(o, 14, s.kind === 'orb' ? 0x8fbcff : s.kind === 'blade' ? 0xff8a3c : 0xcbb890, 3, 0.09, 0.35); this.kill(s.o); }
      return !dead;
    });
    this.waves = this.waves.filter((w) => {
      if (w.wait > 0) { w.wait -= dt; w.r = 0.4 + Math.sin(w.wait * 30) * 0.08; } else w.r += w.speed * dt; w.m.scale.set(w.r, w.r, 1); const k = 1 - w.r / w.max; (w.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 2); ((w.m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.min(0.3, k);
      const d = Math.hypot(p.pos.x - w.x, p.pos.z - w.z);
      if (!w.hit && w.wait <= 0 && Math.abs(d - w.r) < 0.45 && Math.abs(p.pos.y - w.y) < 0.45) { const r = p.receive({ dmg: w.dmg, posture: 26, stamina: 26, x: w.x, z: w.z, knock: 5 }); w.hit = true; void r; }
      if (w.r < w.max) return true; this.kill(w.m); return false;
    });
    this.zones = this.zones.filter((z) => {
      z.t += dt; const u = Math.min(1, z.t / z.delay); z.m.children[1].scale.setScalar(Math.max(0.01, u));
      if (!z.done && u >= 1) {
        z.done = true; const o = z.m.position; g.fx.burst(o, 50, z.c, 4, 0.16, 0.7, 5); g.audio.play('slam', 0.6); g.cam.shake(0.12);
        if (Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r + 0.2 && Math.abs(p.pos.y - o.y) < 2) p.receive({ dmg: z.dmg, posture: 30, stamina: 30, x: z.x, z: z.z, knock: 4, unblockable: true });
      }
      if (z.t < z.delay + 0.15) return true; this.kill(z.m); return false;
    });
  }
  clear() { [...this.shots.map((s) => s.o), ...this.waves.map((w) => w.m), ...this.zones.map((z) => z.m)].forEach((o) => this.kill(o)); this.shots = []; this.waves = []; this.zones = []; }
}
