import * as THREE from 'three';
import { clamp, hash, lerp, smooth } from '../core/math';

const S = 256;
/** 可無縫拼接的雜訊 */
const tn = (x: number, y: number, p: number, seed: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const h = (a: number, b: number) => hash(((a % p) + p) % p + seed * 17, ((b % p) + p) % p + seed * 31);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
};
const fbm = (x: number, y: number, p: number, s: number) => tn(x * p, y * p, p, s) * 0.5 + tn(x * p * 2, y * p * 2, p * 2, s + 1) * 0.28 + tn(x * p * 4, y * p * 4, p * 4, s + 2) * 0.22;

type Fn = (u: number, v: number) => { c: [number, number, number]; h: number };
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => lerp(x, b[i], t)) as [number, number, number];

/** 磚／石板：rows 排，每排 cols 塊，交錯 */
const masonry = (rows: number, cols: number, gap: number, off: number, base: number[], alt: number[], mortar: number[], seed: number): Fn => (u, v) => {
  const r = Math.floor(v * rows), fu = u * cols + (r % 2) * off, c = Math.floor(fu);
  const x = fu - c, y = v * rows - r, id = hash((((c % cols) + cols) % cols) + seed, r + seed * 3);
  const wob = (fbm(u, v, 8, seed) - 0.5) * 0.09;
  const ex = Math.min(x, 1 - x) / cols + wob * 0.12, ey = Math.min(y, 1 - y) / rows + wob * 0.12, e = clamp((Math.min(ex, ey) - gap) / 0.012, 0, 1);
  const n = fbm(u, v, 6, seed + 5), grain = hash(u * 911, v * 733);
  const col = mix(base, alt, id * 0.8 + n * 0.3).map((k) => k * (0.72 + n * 0.45 + grain * 0.08)) as [number, number, number];
  return { c: mix(mortar, col, e), h: e * (0.65 + id * 0.2 + n * 0.25) };
};
const ground = (a: number[], b: number[], c: number[], seed: number, p = 4): Fn => (u, v) => {
  const n = fbm(u, v, p, seed), m = fbm(u, v, p * 3, seed + 9), g = hash(u * 613, v * 977), peb = tn(u * 40, v * 40, 40, seed) > 0.8 ? 1 : 0;
  return { c: mix(mix(a, b, clamp(n * 1.7 - 0.35, 0, 1)), c, clamp(m * 2.2 - 1.05, 0, 1)).map((k) => k * (0.82 + g * 0.16 + peb * 0.25)) as [number, number, number], h: n * 0.4 + m * 0.4 + peb * 0.3 };
};
const DEFS: Record<string, { fn: Fn; scale: number; rough: number }> = {
  brick: { fn: masonry(6, 3, 0.006, 0.5, [124, 118, 108], [150, 142, 126], [82, 76, 68], 3), scale: 4, rough: 0.95 },
  marble: { fn: masonry(3, 2, 0.003, 0.5, [146, 146, 148], [172, 170, 166], [96, 96, 100], 11), scale: 4, rough: 0.7 },
  paving: { fn: masonry(4, 3, 0.007, 0.37, [124, 118, 106], [148, 140, 124], [78, 75, 62], 7), scale: 4, rough: 0.95 },
  tile: { fn: masonry(4, 4, 0.004, 0, [104, 104, 110], [146, 145, 146], [66, 66, 72], 21), scale: 4, rough: 0.45 },
  dirt: { fn: ground([92, 82, 58], [112, 104, 66], [70, 60, 46], 2), scale: 5, rough: 1 },
  mud: { fn: ground([58, 56, 44], [72, 72, 54], [40, 40, 36], 5), scale: 5, rough: 0.35 },
  // 水鄉：白灰牆，下緣受潮發黑
  plaster: { fn: (u, v) => { const n = fbm(u, v, 4, 33), m = fbm(u, v, 12, 35), crack = Math.abs(fbm(u, v, 6, 37) - 0.5) < 0.012 ? 1 : 0; const k = 0.86 + n * 0.22 - m * 0.08; return { c: mix([214, 208, 194], [150, 148, 138], clamp(n * 1.9 - 0.75, 0, 1)).map((x) => x * k * (1 - crack * 0.4)) as [number, number, number], h: 0.6 + n * 0.2 - crack * 0.5 }; }, scale: 8, rough: 1 },
  // 鑄坑：鉚釘鐵板
  iron: { fn: (u, v) => { const x = (u * 3) % 1, y = (v * 2) % 1, e = Math.min(x, 1 - x, (Math.min(y, 1 - y) * 3) / 2), n = fbm(u, v, 5, 81), seam = e < 0.03 ? 0 : 1; const rx = Math.abs(((x * 5) % 1) - 0.5), ry = Math.min(Math.abs(y - 0.09), Math.abs(y - 0.91)); const riv = Math.hypot(rx / 5, ry / 1.5) < 0.022 ? 1 : 0, rust = clamp(n * 2.4 - 1.2, 0, 1); return { c: mix(mix([20, 18, 18], [92, 88, 88], seam), [128, 74, 44], rust * seam * 0.6).map((q) => q * (0.7 + n * 0.5) + riv * 60) as [number, number, number], h: seam * 0.5 + riv * 0.5 + n * 0.08 }; }, scale: 6, rough: 0.6 },
  // 素描：幾乎空白的紙面
  blank: { fn: (u, v) => { const n = fbm(u, v, 3, 91); const k = 196 + n * 40; return { c: [k, k, k * 0.985], h: n * 0.1 }; }, scale: 9, rough: 1 },
  graph: { fn: (u, v) => { const n = fbm(u, v, 3, 91), e = Math.min(u, 1 - u, v, 1 - v), k = (196 + n * 40) * (e < 0.012 ? 0.5 : 1); return { c: [k, k, k * 0.985], h: n * 0.1 }; }, scale: 4, rough: 1 },
  slate: { fn: masonry(8, 3, 0.005, 0.5, [84, 98, 100], [108, 122, 118], [48, 58, 60], 31), scale: 4, rough: 0.8 },
  shallow: { fn: masonry(4, 3, 0.006, 0.37, [44, 78, 80], [58, 96, 94], [26, 52, 56], 41), scale: 4, rough: 0.12 },
  plank: { fn: masonry(9, 1, 0.006, 0.43, [92, 78, 60], [118, 102, 78], [38, 32, 26], 51), scale: 3, rough: 0.9 },
  basalt: { fn: masonry(3, 3, 0.006, 0.33, [84, 80, 82], [110, 102, 100], [50, 44, 44], 61), scale: 4, rough: 0.85 },
  ash: { fn: ground([112, 110, 108], [128, 124, 118], [94, 92, 92], 71), scale: 6, rough: 1 },
  rock: { fn: (u, v) => { const n = fbm(u, v, 3, 8), st = fbm(u * 1, v * 1, 5, 13), l = Math.abs(((v * 7 + n * 2.2) % 1) - 0.5) * 2; const k = 0.55 + n * 0.45 + l * 0.18; return { c: mix([92, 90, 80], [128, 122, 102], st).map((x) => x * k) as [number, number, number], h: n * 0.6 + l * 0.4 }; }, scale: 6, rough: 1 },
};
const cache = new Map<string, THREE.MeshStandardMaterial>();

/** 程式生成的石材／地面材質，貼圖與法線都在執行時算出來 */
export function surface(name: string): THREE.MeshStandardMaterial {
  const hit = cache.get(name); if (hit) return hit;
  const d = DEFS[name], px = new Uint8Array(S * S * 4), H = new Float32Array(S * S), nm = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const { c, h } = d.fn(x / S, y / S), i = y * S + x;
    px.set([clamp(c[0], 0, 255), clamp(c[1], 0, 255), clamp(c[2], 0, 255), 255], i * 4); H[i] = h;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const g = (a: number, b: number) => H[((b + S) % S) * S + ((a + S) % S)];
    const dx = (g(x - 1, y) - g(x + 1, y)) * 1.3, dy = (g(x, y - 1) - g(x, y + 1)) * 1.3, l = Math.hypot(dx, dy, 1);
    nm.set([(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * S + x) * 4);
  }
  const tex = (data: Uint8Array<ArrayBuffer>, srgb: boolean) => {
    const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const m = new THREE.MeshStandardMaterial({ map: tex(px, true), normalMap: tex(nm, false), vertexColors: true, roughness: d.rough, metalness: name === 'mud' ? 0.15 : 0 });
  cache.set(name, m); return m;
}
export const texScale = (n: string) => DEFS[n].scale;

/** 柔邊圓點，給粒子與光暈共用 */
export const glowTex = (() => {
  let t: THREE.Texture | undefined;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t;
  };
})();
