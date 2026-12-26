import * as THREE from 'three';

/**
 * 「訊號」材質：預警光、法術、粒子、道具光這類必須看得懂的東西。
 * 寫實風格用加色混合；繪畫風格下亮底會吃掉加色光，所以改成一般混合，
 * 並把畫面 alpha 挖空當遮罩，讓 StylePass 知道這裡要保留原色。
 */
let paint = false;
const all = new Set<WeakRef<THREE.Material>>();
const apply = (m: THREE.Material) => {
  if (paint) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  else m.blending = THREE.AdditiveBlending;
  m.needsUpdate = true;
};
export function signal<T extends THREE.Material>(m: T): T { apply(m); all.add(new WeakRef(m)); return m; }
export function setPainted(on: boolean) { paint = on; for (const r of all) { const m = r.deref(); if (m) apply(m); else all.delete(r); } }
export const painted = () => paint;
/** 發光中的武器：整塊保留原色 */
export function vivid(m: THREE.Material, on: boolean) {
  const want = on && paint ? THREE.CustomBlending : THREE.NormalBlending; if (m.blending === want) return;
  Object.assign(m, { blending: want, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
}
