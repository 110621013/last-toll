import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * 畫風。前五關共用 stone，靠 fade 讓遠處逐關褪成鉛筆線；最後一關才整個變成 sketch。
 * 褪色就是主角的記憶，見 README 的劇情說明。
 */
export type ArtStyle = 'stone' | 'sketch';

/** 調色、暗角與畫風。用深度圖描邊；高彩度的顏色（預警光、血條目標、餘燼）一律保留，不影響判讀 */
export class StylePass extends ShaderPass {
  constructor() {
    super({
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, d: { value: 0 }, s: { value: 0 }, fd: { value: 0 }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.08, 900) }, t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec2 u; uniform sampler2D tDiffuse,tDepth; uniform float d,t,fd; uniform int s; uniform vec2 px,nf;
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
        // 鉛筆素描：白紙、抖動的雙線、交叉排線。k 為遠處淡化的程度
        vec3 pencil(vec2 P,float l,float z,float k){
            float f=floor(t*3.)*step(.9,k); vec2 j=vec2(n(P*.03+f)-.5,n(P*.03+9.+f)-.5)*px*2.6;
            float e=max(edge(u+j,1.),edge(u-j*1.4+px*1.5,1.)*.6); e=max(e,smoothstep(.10,.34,ledge(u+j,1.2))*.55);
            float v=clamp(pow(l,.75)*1.18,0.,1.), g=h(P)*.5+.5; float h1=abs(fract((P.x+P.y+n(P*.05)*3.)/6.)-.5)*2., h2=abs(fract((P.x-P.y*.9+n(P*.04)*3.)/6.5)-.5)*2.;
            vec3 paper=vec3(.955,.95,.93)*(.975+.035*h(P)); float sh=smoothstep(.62,.30,v)*smoothstep(.35,.75,h1)*.55+smoothstep(.40,.12,v)*smoothstep(.35,.75,h2)*.55+smoothstep(.22,.04,v)*.35;
            float far=smoothstep(20.,85.,z); vec3 o=mix(paper,vec3(.17,.18,.21),clamp(sh*g*1.15*mix(1.,1.-far*.9,k),0.,.92)); o=mix(o,vec3(.10,.11,.14),e*g*mix(1.,1.-far*.75,k));
            return o; }
        void main(){
          vec4 T=texture2D(tDiffuse,u); vec3 c=T.rgb, raw=c; float sig=1.-T.a; vec2 q=u-.5, P=gl_FragCoord.xy;
          float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), sat=(mx-mn)/max(mx,.001), l=L(c), z=lz(u);
          if(s==0){
            // 全遊戲共同的調色：暗部偏冷、亮部偏金，加一層淡淡的輪廓線
            c=mix(vec3(l),c,mix(1.04,.15,d)); c=mix(c,c*c*(3.-2.*c),.3); c*=mix(vec3(.90,1.,1.10),vec3(1.06,1.,.90),smoothstep(.12,.7,l));
            c*=1.-edge(u,1.)*smoothstep(60.,6.,z)*.38;
            // 褪色：越遠越像沒畫完的鉛筆稿，近處與鮮明的顏色不受影響
            float far=smoothstep(mix(26.,9.,fd),mix(95.,46.,fd),z+(fb(P*.012)-.5)*14.), keep=smoothstep(.55,.85,sat)*smoothstep(.3,.6,mx);
            if(fd>0.&&far>0.){ vec3 o=pencil(P,l,z,.3); float lift=mix(l*.7+.12,.60+l*.25,fd*.85); o*=mix(vec3(1.),c/max(l,.06),.42)*lift; c=mix(c,o,min(1.,fd*1.15)*far*(1.-keep)*(1.-d)); }
            c*=1.-dot(q,q)*.75; }
          else { vec3 o=pencil(P,l,z,1.);
            float keep=max(smoothstep(.45,.68,sat)*smoothstep(.16,.4,mx),smoothstep(.045,.14,c.r-max(c.g,c.b))); o=mix(o,c*1.15,keep); c=mix(o,o*vec3(.62,.62,.66),d);
          }
          if(s>0){ float ml=max(raw.r,max(raw.g,raw.b)), mn2=min(raw.r,min(raw.g,raw.b)); vec3 v=clamp(mix(vec3(L(raw)),raw,1.7),0.,1.); c=mix(c,mix(v,c,.12),clamp(sig*1.25,0.,1.)); }
          gl_FragColor=vec4(c,1.);
        }`,
    });
  }
  setStyle(s: ArtStyle, fade = 0) { this.uniforms.s.value = s === 'sketch' ? 1 : 0; this.uniforms.fd.value = fade; }
  render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    // 場景的深度在另一張緩衝裡（OutputPass 之後兩張已互換）
    this.uniforms.tDepth.value = write.depthTexture; this.uniforms.px.value.set(1 / read.width, 1 / read.height); this.uniforms.t.value = performance.now() / 1000;
    super.render(renderer, write, read, 0, false);
  }
}
