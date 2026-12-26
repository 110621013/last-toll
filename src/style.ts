import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** 畫風。每關指定一種，在最後一道後製套用 */
export type ArtStyle = 'stone' | 'ink' | 'woodcut' | 'sketch';
const ID: Record<ArtStyle, number> = { stone: 0, ink: 1, woodcut: 2, sketch: 3 };

/** 調色、暗角與畫風。用深度圖描邊；高彩度的顏色（預警光、血條目標、餘燼）一律保留，不影響判讀 */
export class StylePass extends ShaderPass {
  constructor() {
    super({
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, d: { value: 0 }, s: { value: 0 }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.08, 900) }, t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec2 u; uniform sampler2D tDiffuse,tDepth; uniform float d,t; uniform int s; uniform vec2 px,nf;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),k=fract(p);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),k.x),k.y);}
        float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.3+n(p*4.3+7.)*.2;}
        float lz(vec2 p){float z=texture2D(tDepth,p).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
        float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
        // 深度二階差分：平面不會有線，只有輪廓和轉折有
        float edge(vec2 p,float w){ vec2 o=px*w; float c=lz(p); if(c>300.) return 0.;
          float a=abs(lz(p+vec2(o.x,0.))+lz(p-vec2(o.x,0.))-2.*c)+abs(lz(p+vec2(0.,o.y))+lz(p-vec2(0.,o.y))-2.*c);
          return smoothstep(.012,.05,a/c); }
        float ledge(vec2 p,float w){ vec2 o=px*w; float a=L(texture2D(tDiffuse,p+vec2(o.x,0.)).rgb)-L(texture2D(tDiffuse,p-vec2(o.x,0.)).rgb),b=L(texture2D(tDiffuse,p+vec2(0.,o.y)).rgb)-L(texture2D(tDiffuse,p-vec2(0.,o.y)).rgb); return length(vec2(a,b)); }
        void main(){
          vec4 T=texture2D(tDiffuse,u); vec3 c=T.rgb, raw=c; float sig=1.-T.a; vec2 q=u-.5, P=gl_FragCoord.xy;
          float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), sat=(mx-mn)/max(mx,.001), l=L(c), z=lz(u);
          if(s==0){ c=mix(vec3(l),c,mix(1.08,.15,d)); c=mix(c,c*c*(3.-2.*c),.3); c*=1.-dot(q,q)*.75; }
          else if(s==1){
            // 水墨：墨分五色、筆觸粗細不一、遠山化入留白
            float w=1.1+fb(P*.012)*1.6, e=max(edge(u,w),edge(u+px*vec2(1.2,-.8),w*.6)*.6), blot=fb(P*.006+3.)*.22+fb(P*.03)*.10-.16;
            float v=clamp(pow(l,.72)*1.25+blot,0.,1.); float a=v*5., st=(floor(a)+smoothstep(.25,.75,fract(a)))/5.;
            vec3 paper=vec3(.925,.905,.845)*(.965+.05*h(P)), ink=vec3(.075,.095,.115); float far=smoothstep(16.,75.,z)*.62;
            vec3 o=mix(ink,paper,mix(st,1.,far)); o=mix(o,o*mix(vec3(1.),c/max(l,.05),.42),.55*(1.-far));
            float dry=smoothstep(.2,.55,fb(P*vec2(.05,.35))); o=mix(o,ink,e*(1.-far*.9)*mix(.55,1.,dry));
            float keep=max(smoothstep(.55,.78,sat)*smoothstep(.22,.5,mx),smoothstep(.07,.18,c.r-max(c.g,c.b))*.8); o=mix(o,c*1.05,keep);
            o=mix(o,paper,smoothstep(.30,.62,dot(q,q)+fb(P*.008)*.18)*.85); c=mix(o,vec3(L(o)),d*.8);
          } else if(s==2){
            // 木刻版畫：黑、赭、米三色，陰影用刻痕排線
            float a=fb(P*.02)*.5, k=(P.x*.8+P.y*.6+a*6.)/3.1; float g=abs(fract(k)-.5)*2.; float v=clamp(pow(l,.66)*1.32,0.,1.);
            float big=step(g*.55+.08,v), hi=step(.50+(1.-abs(fract((P.x*.6-P.y*.8)/3.7)-.5)*2.)*.30,v);
            vec3 blk=vec3(.055,.04,.04), och=vec3(.50,.29,.17), crm=vec3(.93,.83,.66); vec3 o=mix(blk,och,big); o=mix(o,crm,hi);
            float e=edge(u,1.5); o=mix(o,z<26.?blk:och*.35,e); o=mix(o,och*.45,smoothstep(30.,110.,z)*.55);
            float keep=smoothstep(.72,.9,sat)*smoothstep(.42,.72,mx); o=mix(o,c*1.12,keep); o*=.96+.06*h(floor(P*.5));
            o=mix(o,blk,smoothstep(.34,.52,dot(q,q)+a*.12)); c=mix(o,vec3(L(o)),d*.8);
          } else {
            // 鉛筆素描：白紙、抖動的雙線、交叉排線；只有鮮明的顏色留得下來
            float f=floor(t*3.); vec2 j=vec2(n(P*.03+f)-.5,n(P*.03+9.+f)-.5)*px*2.6;
            float e=max(edge(u+j,1.),edge(u-j*1.4+px*1.5,1.)*.6); e=max(e,smoothstep(.10,.34,ledge(u+j,1.2))*.55);
            float v=clamp(pow(l,.75)*1.18,0.,1.), g=h(P)*.5+.5; float h1=abs(fract((P.x+P.y+n(P*.05)*3.)/6.)-.5)*2., h2=abs(fract((P.x-P.y*.9+n(P*.04)*3.)/6.5)-.5)*2.;
            vec3 paper=vec3(.955,.95,.93)*(.975+.035*h(P)); float sh=smoothstep(.62,.30,v)*smoothstep(.35,.75,h1)*.55+smoothstep(.40,.12,v)*smoothstep(.35,.75,h2)*.55+smoothstep(.22,.04,v)*.35;
            float far=smoothstep(20.,85.,z); vec3 o=mix(paper,vec3(.17,.18,.21),clamp(sh*g*1.15*(1.-far*.9),0.,.92)); o=mix(o,vec3(.10,.11,.14),e*g*(1.-far*.75));
            float keep=max(smoothstep(.45,.68,sat)*smoothstep(.16,.4,mx),smoothstep(.045,.14,c.r-max(c.g,c.b))); o=mix(o,c*1.15,keep); c=mix(o,o*vec3(.62,.62,.66),d);
          }
          if(s>0){ float ml=max(raw.r,max(raw.g,raw.b)), mn2=min(raw.r,min(raw.g,raw.b)); vec3 v=clamp(mix(vec3(L(raw)),raw,1.7),0.,1.); c=mix(c,mix(v,c,.12),clamp(sig*1.25,0.,1.)); }
          gl_FragColor=vec4(c,1.);
        }`,
    });
  }
  setStyle(s: ArtStyle) { this.uniforms.s.value = ID[s]; }
  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    // 場景的深度在另一張緩衝裡（OutputPass 之後兩張已互換）
    this.uniforms.tDepth.value = write.depthTexture; this.uniforms.px.value.set(1 / read.width, 1 / read.height); this.uniforms.t.value = performance.now() / 1000;
    super.render(renderer, write, read, 0, false);
  }
}
