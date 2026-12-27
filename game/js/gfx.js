// Render: wspolny shader PBR (mapa swiatel miasta, mgla, deszcz), niebo, woda, postprocess
import { THREE, G, clamp, lerp, smooth } from './util.js'; import { SSR, SSR_USE, POM, AGX } from './hd.js';
const V2 = THREE.Vector2, V3 = THREE.Vector3, C3 = THREE.Color;
export const QUAL = {
  niska: { env: 64, rooms: 0, px: .8, msaa: 0, shadow: 0, bloom: 0, tex: 256, dist: .6, lod: .6, peds: 100, rigs: 5, cars: 32, npc: 512, aniso: 2 },
  srednia: { env: 128, rooms: 1, px: 1.15, msaa: 2, shadow: 1024, bloom: 1, tex: 512, dist: .8, lod: .6, peds: 190, rigs: 7, cars: 52, npc: 768, aniso: 4 },
  wysoka: { env: 256, rooms: 1, px: 1.6, msaa: 4, shadow: 2048, bloom: 1, tex: 512, dist: 1, lod: 1.2, peds: 290, rigs: 14, cars: 72, npc: 1024, aniso: 8, ssao: 1 },
  ultra: { env: 256, rooms: 1, px: 2.2, msaa: 4, shadow: 4096, bloom: 1, tex: 512, dist: 1.3, lod: 1.8, peds: 360, rigs: 24, cars: 80, npc: 1024, aniso: 16, ssao: 1 },
};
export const LM = 1400; // zasieg mapy swiatel w metrach
Object.assign(G.u, {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uLM: { value: null }, uCl: { value: null }, uSun: { value: new V3(0, 1, 0) },
  uSunC: { value: new C3() }, uZen: { value: new C3() }, uHor: { value: new C3() }, uGlow: { value: new C3() }, uCloudC: { value: new C3() }, uCloudD: { value: new C3() },
  uFogD: { value: .0011 }, uCover: { value: .45 }, uFlash: { value: 0 }, uTL: { value: 0 }, uPv: { value: null }, uPVP: { value: new THREE.Matrix4() }, uFS: { value: null }, uFM: { value: new THREE.Matrix4() }, uFC: { value: new THREE.Vector4(0, 0, 0, 0) },
});
const SKYFN = /* glsl */`
vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.6)); float s=max(dot(normalize(vec3(d.x,max(d.y,0.)*.6,d.z)),normalize(vec3(uSun.x,max(uSun.y,0.)*.6,uSun.z))),0.); c=mix(c,uGlow,pow(s,3.5)*exp(-h*3.2)*.85); return c; }`;
const U_DECL = `uniform float uTime,uNight,uWet,uFogD,uFlash,uCover; uniform sampler2D uLM,uCl; uniform vec3 uSun,uZen,uHor,uGlow; varying vec3 vWP; uniform highp sampler2D uFS; uniform mat4 uFM; uniform vec4 uFC;
float farSh(vec3 p,vec3 n){ if(uFC.w<.5) return 1.; vec3 q=(uFM*vec4(p+n*1.1,1.)).xyz; if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.; vec2 t=vec2(1./2048.); q.z-=.0012; vec2 f=fract(q.xy*2048.-.5); vec2 b=(floor(q.xy*2048.-.5)+.5)*t; float a0=step(q.z,texture2D(uFS,b).r),a1=step(q.z,texture2D(uFS,b+vec2(t.x,0.)).r),a2=step(q.z,texture2D(uFS,b+vec2(0.,t.y)).r),a3=step(q.z,texture2D(uFS,b+t).r); float s=mix(mix(a0,a1,f.x),mix(a2,a3,f.x),f.y); return mix(1.,s,smoothstep(uFC.z*.72,uFC.z*.92+.01,distance(p.xz,uFC.xy))); }`;
let pid = 0;
/** dokleja do materialu three wspolne oswietlenie: mapa latarni/AO, mgla powietrzna, mokre powierzchnie */
export function patch(mat, o = {}) {
  const key = o.key || 'p' + (pid++);
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G.u, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${o.vDecl || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNorm || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vBegin || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvWP=(modelMatrix*wp_).xyz;\n${o.vEnd || ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${U_DECL}\n${SKYFN}\n${G.hd && o.ssr ? SSR : ''}\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n${o.fDecl || ''}`);
    if (o.map) f = f.replace('#include <map_fragment>', o.map);
    if (o.color) f = f.replace('#include <color_fragment>', o.color);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', o.rough);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', o.metal);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', o.normal);
    if (o.emis) f = f.replace('#include <emissivemap_fragment>', o.emis);
    if (!mat.isMeshBasicMaterial) f = f.replace('#include <aomap_fragment>', `
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 q=(vWP.xz+wn.xz*1.2)/${LM.toFixed(1)}+.5; vec4 lm=texture2D(uLM,q); float hh=max(vWP.y,0.);
        float ins=smoothstep(.15,.06,lm.a)*step(hh,4.2)*step(.05,vWP.y); lm.a=mix(lm.a,.9,ins); lm.rgb*=1.-ins; float ao=mix(lm.a,1.,clamp(hh*.16+abs(wn.y)*.0,0.,1.)); ao=mix(1.,ao,step(-.6,vWP.y)); ${o.noLM ? 'ao=1.;' : ''}
        reflectedLight.indirectDiffuse*=ao*mix(1.,.22,ins); reflectedLight.indirectSpecular*=mix(1.,.16,ins); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.87,.70)*ins*(.62+.34*clamp(wn.y*.7+.3,0.,1.)+.10*clamp(hh*.3,0.,1.)); reflectedLight.indirectSpecular*=mix(1.,ao,.85); reflectedLight.directDiffuse*=mix(1.,ao,.25);
        float fs_=farSh(vWP,wn); reflectedLight.directDiffuse*=fs_; reflectedLight.directSpecular*=fs_; ${G.q && G.q.rooms ? `{ vec2 cu=(vWP.xz+uSun.xz/max(uSun.y,.2)*420.)/420.; float ck=texture2D(uCl,cu*.11+uTime*.0006).r*.72+texture2D(uCl,cu*.34-uTime*.0011).g*.34; ck=1.-.42*smoothstep(1.-uCover,1.-uCover+.34,ck)*(1.-uNight); reflectedLight.directDiffuse*=ck; reflectedLight.directSpecular*=ck; }` : ''} 
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect*=fs_; clearcoatSpecularIndirect*=mix(1.,ao,.6);
#endif
 float up=.55+.45*clamp(wn.y+.3,0.,1.); vec3 ll=lm.rgb*lm.rgb*uNight*exp(-hh*.13)*up*7.5; reflectedLight.indirectDiffuse+=ll*diffuseColor.rgb*.9;
        ${o.wet ? 'if(wet>.05&&wn.y>.7){ vec2 rd=normalize(vWP.xz-cameraPosition.xz); vec3 a=vec3(0.); for(int i=1;i<5;i++){ vec3 e=texture2D(uLM,(vWP.xz+rd*(float(i)*4.5-2.)+wn.xz*9.)/1400.+.5).rgb; a+=e*e; } float fr=pow(1.-clamp(normalize(cameraPosition-vWP).y,0.,1.),2.5); reflectedLight.indirectSpecular+=a*wet*uNight*(1.-roughnessFactor)*(.08+.42*fr); }' : ''} reflectedLight.indirectDiffuse+=uFlash*diffuseColor.rgb*.8; ${G.hd && o.ssr ? SSR_USE : ''} }
      ${o.light || ''}`);
    f = f.replace('#include <fog_fragment>', `{ vec3 fd=vWP-cameraPosition; float fl=length(fd); fd/=fl; float fg=1.-exp(-pow(fl*uFogD,1.35)*exp(-max(vWP.y,0.)*.004)); gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(fd.x,abs(fd.y)*.35+.015,fd.z))),clamp(fg,0.,1.)); }`);
    s.fragmentShader = f;
  };
  return mat;
}
// ---------------------------------------------------------------- niebo
const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...G.u, uEnv: { value: 0 } },
  vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
  fragmentShader: `precision highp float; varying vec3 vD; uniform float uTime,uNight,uCover,uEnv,uFlash,uWet; uniform sampler2D uCl; uniform vec3 uSun,uSunC,uZen,uHor,uGlow,uCloudC,uCloudD; ${SKYFN}
  float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float dens(vec2 u){ float a=texture2D(uCl,u*.11+uTime*.0006).r,b=texture2D(uCl,u*.34-uTime*.0011).g; float e=texture2D(uCl,u*1.15+uTime*.002).g; return smoothstep(1.-uCover,1.-uCover+.34,a*.72+b*.34+(e-.5)*.10); }
  void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=max(dot(d,uSun),0.);
    if(uNight>.02&&d.y>0.){ vec2 g=d.xz/(d.y+.35)*90.; vec2 i=floor(g); float r=h2(i); float t=length(fract(g)-.5); c+=step(.985,r)*smoothstep(.28,.0,t)*uNight*(.4+.6*h2(i+3.))*smoothstep(.02,.25,d.y)*.9; }
    vec3 md=normalize(vec3(-uSun.x,abs(uSun.y)+.25,-uSun.z)); float mn=dot(d,md); c+=uNight*(smoothstep(.9994,.9996,mn)*vec3(1.6,1.6,1.5)+pow(max(mn,0.),300.)*.18);
    float sv=1.-uWet; c+=uSunC*(smoothstep(.99955,.9998,s)*7.*(1.-uEnv*.6)+pow(s,900.)*1.2+pow(s,90.)*.16)*sv*step(-.06,uSun.y);
    if(d.y>.005){ vec2 u=d.xz/(d.y+.12); float k=dens(u); if(k>.003){ float k2=dens(u+normalize(uSun.xz+.001)*.28); float lit=clamp(1.-k2*.75+pow(s,6.)*.5,0.,1.3); vec3 cc=mix(uCloudD,uCloudC,lit); c=mix(c,cc,k*smoothstep(.0,.16,d.y)*.92); } }
    if(d.y<0.) c=mix(c,uHor*vec3(.42,.42,.40),smoothstep(0.,-.12,d.y));
    if(uEnv>.5){ float az=atan(d.z,d.x)*7.; float hgt=.05+.16*h2(vec2(floor(az*1.7),1.))*step(.35,h2(vec2(floor(az*1.7),5.))); float w=smoothstep(hgt,hgt-.012,d.y)*step(-.02,d.y); vec2 wn=fract(vec2(az*18.,d.y*90.)); float on=step(.6,h2(floor(vec2(az*18.,d.y*90.))))*step(.25,wn.x)*step(.3,wn.y);
      c=mix(c,uHor*.38+uCloudC*.06+on*uNight*vec3(1.1,.75,.4),w*.85); if(d.y<0.) c=mix(c,vec3(.10,.10,.105)*(uSunC*.5+uHor),.6); }
    c+=uFlash*vec3(.5,.55,.7)*(d.y>0.?1.:.3);
    gl_FragColor=vec4(c,1.); }`
});
// klucze barw: [wysokosc slonca, zenit, horyzont, poswiata, slonce, chmura jasna, chmura ciemna, moc slonca, moc otoczenia]
const K = [
  [-.30, '#070e26', '#2a3154', '#2a2a4a', '#8fa8d8', '#1c2540', '#0a1020', .20, 1.7],
  [-.12, '#101c44', '#4a4470', '#b0625a', '#a58bc0', '#5b4668', '#1e1e3c', .20, 1.6],
  [-.02, '#30508a', '#e0936e', '#ff9a50', '#ff9a62', '#ff9d86', '#6a5074', 1.0, 1.5],
  [.10, '#3d6aa6', '#f6b083', '#ffb066', '#ffb277', '#ffd3b0', '#a68fa2', 4.0, 1.6],
  [.30, '#2f74bf', '#c3d5de', '#ffe0b0', '#ffe2bd', '#fff4e6', '#bcc4d0', 4.6, 1.35],
  [.75, '#2168bd', '#a9cde4', '#e8f0ee', '#fff3e0', '#ffffff', '#c6d0da', 4.6, 1.2],
];
const KC = K.map(k => k.map((v, i) => i && i < 7 ? new C3(v) : v));
export class Gfx {
  constructor(canvas, q, context) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, context, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.shadowMap.enabled = q.shadow > 0; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, .18, 2600);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.scene.add(this.sun, this.sun.target);
    if (q.shadow) { const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(q.shadow, q.shadow); const c = s.shadow.camera; this.sr = q.shadow > 1500 ? 62 : 44; c.left = c.bottom = -this.sr; c.right = c.top = this.sr; c.near = 1; c.far = 420; s.shadow.bias = -.0005; s.shadow.normalBias = .06; s.shadow.radius = 1.6; }
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f6c, .25); this.scene.add(this.hemi);
    const box = new THREE.SphereGeometry(1, 32, 20); this.sky = new THREE.Mesh(box, skyMat()); this.sky.frustumCulled = false; this.sky.renderOrder = 50; this.scene.add(this.sky);
    this.envScene = new THREE.Scene(); const em = skyMat(); em.uniforms.uEnv.value = 1; em.depthTest = false; const e = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), em); e.frustumCulled = false; this.envScene.add(e);
    this.pm = new THREE.PMREMGenerator(r); this.envT = -99; this.envH = -9; this.q = q; this.scale = 1; this.wet = 0; this.grade = { flash: 0, hurt: 0, sat: 1 };
    this.fs = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.tri = new THREE.Mesh(tri); this.tri.frustumCulled = false; this.triS = new THREE.Scene(); this.triS.add(this.tri);
    const vs = `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`, sm = (f, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'precision highp float; varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.mDown = sm(`uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1))*2.-1.; vec3 s=min(texture2D(t,v+o*p).rgb,vec3(14.)); if(k>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(k,k*2.4,l); } c+=s; } gl_FragColor=vec4(c*.25,1.); }`, { t: { value: null }, p: { value: new V2() }, k: { value: 1 } });
    this.mBlur = sm(`uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316; c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, p: { value: new V2() } });
    // SSAO w polowie rozdzielczosci: polozenie i normalna z glebi, 12 probek po spirali
    const hd = q.hd; this.mAO = sm(`uniform highp sampler2D d; uniform sampler2D tC; uniform vec2 px; uniform vec4 pr; uniform float nr,fa; float Z(vec2 u){ float z=texture2D(d,u).r*2.-1.; return 2.*nr*fa/(fa+nr-z*(fa-nr)); } vec3 P(vec2 u){ float z=Z(u); return vec3((u*2.-1.)*pr.xy*z,-z); }
      void main(){ vec3 p=P(v); if(-p.z>90.){ gl_FragColor=vec4(${hd ? '0.,0.,0.,1.' : '1.'}); return; } vec3 r=P(v+vec2(px.x,0.))-p,l=p-P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y))-p,b=p-P(v-vec2(0.,px.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)); float a0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,R=${hd ? '1.3' : '.75'},rs=clamp(R/(-p.z)/pr.y*.5,px.y*3.,.18),o=0.; vec3 gi=vec3(0.); for(int i=0;i<${hd ? 22 : 12};i++){ float f=(float(i)+.5)/${hd ? '22.' : '12.'},a=a0+float(i)*2.4; vec2 u=v+vec2(cos(a)*pr.y/pr.x,sin(a))*rs*f; vec3 q=P(u)-p; float L=length(q); float nd=dot(q/max(L,.001),n); o+=max(nd-.12,0.)*smoothstep(R*2.,R*.4,L); ${hd ? 'gi+=min(texture2D(tC,u).rgb,vec3(3.))*max(nd,0.)*smoothstep(R*3.,R*.5,L);' : ''} } float fd=smoothstep(50.,90.,-p.z); o=1.-o/${hd ? '22.' : '12.'}*2.5; ${hd ? 'gl_FragColor=vec4(gi/22.*(1.-fd),mix(clamp(o,0.,1.),1.,fd));' : 'gl_FragColor=vec4(vec3(mix(clamp(o,0.,1.),1.,fd)),1.);'} }`, { tC: { value: null }, d: { value: null }, px: { value: new V2() }, pr: { value: new THREE.Vector4() }, nr: { value: .18 }, fa: { value: 2600 } });
    this.mAOb = sm(`uniform sampler2D t; uniform highp sampler2D d; uniform vec2 p; float Z(vec2 u){ float z=texture2D(d,u).r*2.-1.; return 936./(2600.18-z*2599.82); } void main(){ float z=Z(v),w=0.; vec4 s=vec4(0.); for(int i=-3;i<4;i++){ vec2 u=v+p*float(i); float k=exp(-abs(Z(u)-z)*4./(1.+z*.08))*(1.-abs(float(i))*.2); s+=texture2D(t,u)*k; w+=k; } gl_FragColor=s/w; }`, { t: { value: null }, d: { value: null }, p: { value: new V2() } });
    this.mPrev = sm(`uniform sampler2D t; uniform highp sampler2D d; void main(){ float z=texture2D(d,v).r*2.-1.; gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(20.)),936./(2600.18-z*2599.82)); }`, { t: { value: null }, d: { value: null } });
    this.mOut = sm(`${hd ? `uniform highp sampler2D dp; uniform mat4 iV,pV; uniform float mb;` + AGX : ''} uniform sampler2D t,b1,b2,ao; uniform vec2 px; uniform float aoOn; uniform float bl,fx,hurt,sat,flash,uTime,ex; uniform vec3 sp; 
      vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(b*x,0.,1.); }
      vec3 S(vec2 u){ return texture2D(t,u).rgb; }
      void main(){ vec3 c=S(v); ${hd ? `if(mb>.001){ float z=texture2D(dp,v).r; vec4 w=iV*vec4(vec3(v,z)*2.-1.,1.); w/=w.w; vec4 o=pV*w; vec2 d=v-(o.xy/o.w*.5+.5); float zl=936./(2600.18-(z*2.-1.)*2599.82); d*=mb*smoothstep(9.,22.,zl); float L=length(d); if(L>.0012){ d*=min(1.,.035/L); float n=1.; for(int i=1;i<8;i++){ vec2 u=v-d*(float(i)/7.); float zu=936./(2600.18-(texture2D(dp,u).r*2.-1.)*2599.82); float k=step(9.,zu); c+=S(u)*k; n+=k; } c/=n; } }` : ''} if(aoOn>.5){ float o=texture2D(ao,v).${hd ? 'a' : 'r'}, lu=dot(min(c,3.),vec3(.3,.6,.1)); ${hd ? 'vec3 alb=c/(max(c.r,max(c.g,c.b))+.12);' : ''} c*=mix(mix(o,1.,.10),1.,smoothstep(.9,2.6,lu)); ${hd ? 'c+=texture2D(ao,v).rgb*alb*.55;' : ''} } if(fx>.5){ vec3 a=S(v+vec2(px.x,0.)),d=S(v-vec2(px.x,0.)),e=S(v+vec2(0.,px.y)),g=S(v-vec2(0.,px.y)); vec3 w=vec3(.3,.6,.1); float lc=dot(min(c,1.),w),la=dot(min(a,1.),w),ld=dot(min(d,1.),w),le=dot(min(e,1.),w),lg=dot(min(g,1.),w); float ct=max(max(la,ld),max(le,lg))-min(min(la,ld),min(le,lg)); vec3 av=(a+d+e+g)*.25; if(fx<1.5){ c=mix(c,av,smoothstep(.10,.45,ct)*.55);} c+=(c-av)*.16*(1.-smoothstep(.1,.4,ct)); c=max(c,0.); }
        c+=bl*(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75); if(sp.z>.01){ vec2 dl=(sp.xy-v)/14.,u=v+dl*fract(sin(dot(v,vec2(12.9,78.2)))*43758.5); vec3 g=vec3(0.); float w=1.; for(int i=0;i<14;i++){ g+=min(texture2D(b1,u).rgb,vec3(3.))*w; w*=.90; u+=dl; } c+=g*sp.z*vec3(.075,.062,.045); } c*=ex; vec2 q=v-.5; c*=1.-dot(q,q)*.55; c=${hd ? 'agx(c*1.32)' : 'aces(c)'};
        float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,sat*${hd ? '1.0' : '1.10'}); c=mix(c,c*c*(3.-2.*c),${hd ? '.42' : '.16'}); c+=vec3(.012,-.002,-.008)*smoothstep(.3,.9,l)+vec3(.004,.003,.006)*(1.-smoothstep(0.,.4,l));
        c=mix(c,vec3(.55,.03,.02),hurt*smoothstep(.12,.55,dot(q,q)*1.8)); c=mix(c,vec3(1.),flash);
        c=mix(c*12.92,1.055*pow(max(c,0.0031308),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(v+fract(uTime),vec2(12.9898,78.233)))*43758.5453)-.5)*${hd ? '.026*(1.2-l)' : '.012'}; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b1: { value: null }, b2: { value: null }, ao: { value: null }, aoOn: { value: q.ssao ? 1 : 0 }, px: { value: new V2() }, bl: { value: q.bloom ? .5 : 0 }, fx: { value: q.msaa ? 2 : 1 }, hurt: { value: 0 }, sat: { value: 1 }, flash: { value: 0 }, uTime: G.u.uTime, dp: { value: null }, iV: { value: new THREE.Matrix4() }, pV: { value: new THREE.Matrix4() }, mb: { value: 0 }, ex: { value: 1 }, sp: { value: new V3() } });
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight, cap = this.q.px * Math.min(1, 1500 / Math.max(w, h)) , p = Math.min(devicePixelRatio || 1, cap) * this.scale, W = Math.max(2, Math.round(w * p)), H = Math.max(2, Math.round(h * p));
    if (this.W === W && this.H === H) return; this.W = W; this.H = H; this.r.setSize(W, H, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of [this.rt, this.b1, this.b1b, this.b2, this.b2b]) t && t.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, mk = d => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), o);
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: this.q.msaa }); if (this.q.ssao) { this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); for (const t of [this.ao, this.aob]) t && t.dispose(); const ao = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: this.q.hd ? THREE.HalfFloatType : THREE.UnsignedByteType }; if (this.q.hd) { this.pv && this.pv.dispose(); this.pv = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); G.u.uPv.value = this.pv.texture; } this.ao = new THREE.WebGLRenderTarget(W >> 1, H >> 1, ao); this.aob = new THREE.WebGLRenderTarget(W >> 1, H >> 1, ao); }
    if (this.q.bloom) { this.b1 = mk(4); this.b1b = mk(4); this.b2 = mk(12); this.b2b = mk(12); }
    this.mOut.uniforms.px.value.set(1 / W, 1 / H);
  }
  /** kolory nieba i slonca z godziny */
  daylight(dt) {
    const h = G.hour, a = (h - 6) / 24 * Math.PI * 2, el = Math.sin(a), s = G.u.uSun.value; s.set(Math.cos(a) * .92, el * .92, .38).normalize();
    const e = s.y; let i = 0; while (i < KC.length - 2 && e > KC[i + 1][0]) i++; const A = KC[i], B = KC[i + 1], t = clamp((e - A[0]) / (B[0] - A[0])), mx = (u, k) => u.value.copy(A[k]).lerp(B[k], t), u = G.u, w = this.wet;
    mx(u.uZen, 1); mx(u.uHor, 2); mx(u.uGlow, 3); mx(u.uSunC, 4); mx(u.uCloudC, 5); mx(u.uCloudD, 6); const pw = lerp(A[7], B[7], t), am = lerp(A[8], B[8], t);
    u.uNight.value = clamp(smooth(.10, -.10, e) + w * .25);
    if (w > 0) { const g = new C3(), dk = lerp(1, .5, w); for (const k of ['uZen', 'uHor', 'uGlow', 'uCloudC', 'uCloudD']) { const c = u[k].value, l = (c.r * .3 + c.g * .5 + c.b * .2) * dk; g.setRGB(l * .92, l, l * 1.08); c.lerp(g, w * .85); } }
    u.uCover.value = lerp(.47, .95, w); u.uFogD.value = lerp(lerp(.00082, .0011, u.uNight.value), .0032, w); u.uWet.value = w;
    const L = this.sun, night = e < -.03; L.color.copy(night ? new C3('#8fb0ee') : u.uSunC.value); L.intensity = (night ? .45 : pw) * (1 - w * .82); this.sd = this.sd || new V3(); this.sd.copy(s); if (night) this.sd.set(-s.x, Math.abs(s.y) + .35, -s.z).normalize(); else this.sd.y = Math.max(this.sd.y, .13); this.sd.normalize();
    this.scene.environmentIntensity = am; this.hemi.intensity = .42 + .72 * am; this.hemi.groundColor.set('#c9ac86'); this.hemi.color.copy(u.uHor.value); this.mOut.uniforms.ex.value = lerp(1.30, 1.3, u.uNight.value);
    this.envT += dt; if (Math.abs(e - this.envH) > .03 || Math.abs(w - (this.envW || 0)) > .12 || this.envT < 0) { this.envH = e; this.envW = w; this.envT = 0; const o = this.pm.fromScene(this.envScene, 0, .1, 100, { size: this.q.env }); if (this.env) this.env.dispose(); this.env = o; this.scene.environment = o.texture; }
  }
  sunAt(p) {
    if (!this.q.shadow) { this.sun.position.copy(p).addScaledVector(this.sd, 100); this.sun.target.position.copy(p); return; }
    // srodek cienia przed kamera, przyciagniety do siatki tekseli (bez migotania)
    const f = new V3(); this.cam.getWorldDirection(f); f.y = 0; f.normalize(); const c = p.clone().addScaledVector(f, this.sr * .55), L = this.sun, t = this.sr * 2 / this.q.shadow;
    const m = new THREE.Matrix4().lookAt(this.sd, new V3(), new V3(0, 1, 0)), inv = m.clone().invert(); c.applyMatrix4(inv); c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.applyMatrix4(m);
    L.target.position.copy(c); L.position.copy(c).addScaledVector(this.sd, 210); L.updateMatrixWorld(); L.target.updateMatrixWorld();
  }
  /** cien calego miasta: rzadko odswiezana mapa glebi z kierunku slonca */
  farShadow(dt, city, px, pz) {
    if (!this.fr) { const d = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.fr = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: d }); this.fc = new THREE.OrthographicCamera(-430, 430, 430, -430, 1, 1700); this.fm = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); G.u.uFS.value = d; this.fd = new V3(); this.fp = new V2(1e9, 0); }
    G.u.uFC.value.set(this.sun.target.position.x, this.sun.target.position.z, this.q.shadow ? this.sr : 0, 1); this.ft = (this.ft || 0) - dt; if (this.fd.distanceTo(this.sd) < .012 && Math.hypot(px - this.fp.x, pz - this.fp.y) < 90) return; if (this.ft > 0 && this.fd.distanceTo(this.sd) < .1 && Math.hypot(px - this.fp.x, pz - this.fp.y) < 200) return; this.ft = 1.2; this.fd.copy(this.sd); this.fp.set(px, pz);
    const c = this.fc; c.position.set(px, 0, pz).addScaledVector(this.sd, 900); c.lookAt(px, 0, pz); c.updateMatrixWorld(); const r = this.r, au = r.shadowMap.autoUpdate, L = city.children, m = L[0].material; r.shadowMap.autoUpdate = false; for (const o of L) o.material = this.fm; r.setRenderTarget(this.fr); r.clear(); r.render(city, c); for (const o of L) o.material = m; r.shadowMap.autoUpdate = au; G.u.uFM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  pass(m, t) { this.tri.material = m; this.r.setRenderTarget(t); this.r.render(this.triS, this.fs); }
  render() {
    const r = this.r; r.info.reset(); G.u.uTime.value = G.time; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); this.drawInfo = { calls: r.info.render.calls, tris: r.info.render.triangles };
    if (this.q.ssao) { const a = this.mAO.uniforms, b = this.mAOb.uniforms, c = this.cam, h = Math.tan(c.fov * Math.PI / 360), D = this.rt.depthTexture; a.d.value = b.d.value = D; a.tC.value = this.rt.texture; a.px.value.set(1 / this.W, 1 / this.H); a.pr.value.set(h * c.aspect, h, 0, 0); a.nr.value = c.near; a.fa.value = c.far; this.pass(this.mAO, this.ao); b.t.value = this.ao.texture; b.p.value.set(2 / this.W, 0); this.pass(this.mAOb, this.aob); b.t.value = this.aob.texture; b.p.value.set(0, 2 / this.H); this.pass(this.mAOb, this.ao); this.mOut.uniforms.ao.value = this.ao.texture; }
    const o = this.mOut.uniforms; if (this.q.hd) { const c = this.cam, vp = this.vp = this.vp || new THREE.Matrix4(), u = this.mPrev.uniforms; vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); o.iV.value.copy(vp).invert(); o.pV.value.copy(G.u.uPVP.value); o.dp.value = this.rt.depthTexture; const j = this.lp = this.lp || c.position.clone(); o.mb.value = this.seen && j.distanceTo(c.position) < 6 ? .55 : 0; j.copy(c.position); this.seen = 1; u.t.value = this.rt.texture; u.d.value = this.rt.depthTexture; this.pass(this.mPrev, this.pv); G.u.uPVP.value.copy(vp); }
    if (this.q.bloom) {
      const d = this.mDown.uniforms, b = this.mBlur.uniforms, n = G.u.uNight.value; d.t.value = this.rt.texture; d.p.value.set(1 / this.W, 1 / this.H); d.k.value = lerp(1.9, .85, n); this.pass(this.mDown, this.b1);
      b.t.value = this.b1.texture; b.p.value.set(1 / this.b1.width, 0); this.pass(this.mBlur, this.b1b); b.t.value = this.b1b.texture; b.p.value.set(0, 1 / this.b1.height); this.pass(this.mBlur, this.b1);
      d.t.value = this.b1.texture; d.k.value = 0; d.p.value.set(1 / this.b1.width, 1 / this.b1.height); this.pass(this.mDown, this.b2); b.t.value = this.b2.texture; b.p.value.set(1.3 / this.b2.width, 0); this.pass(this.mBlur, this.b2b); b.t.value = this.b2b.texture; b.p.value.set(0, 1.3 / this.b2.height); this.pass(this.mBlur, this.b2);
      o.b1.value = this.b1.texture; o.b2.value = this.b2.texture; o.bl.value = lerp(.30, .62, n);
    }
    { const v = this.sv = this.sv || new V3(); v.copy(this.cam.position).addScaledVector(G.u.uSun.value, 100).project(this.cam); const f = this.cam.getWorldDirection(new V3()).dot(G.u.uSun.value); o.sp.value.set(v.x * .5 + .5, v.y * .5 + .5, this.q.bloom && f > 0 ? smooth(.45, .9, f) * smooth(-.03, .05, G.u.uSun.value.y) * smooth(.95, .35, G.u.uSun.value.y) * (1 - this.wet) : 0); }
    o.t.value = this.rt.texture; o.hurt.value = this.grade.hurt; o.sat.value = this.grade.sat; o.flash.value = this.grade.flash; this.pass(this.mOut, null);
  }
}
// ---------------------------------------------------------------- tekstury
export const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Brak pliku ' + src)); i.src = src; });
export async function tex(src, { srgb = false, wrap = true, aniso = 4, size = 0 } = {}) { let im = await loadImg(src); if (size && im.width > size) { try { im = await createImageBitmap(im, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { } } const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t; }
async function cityHD(q) {
  const N = 24, S = q.tex, HS = S >> 1, D = 1024, c = document.createElement('canvas'), A = new Uint8Array(S * S * 4 * N), B = new Uint8Array(S * S * 4 * N), H = new Uint8Array(HS * HS * N); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), hr = await fetch('assets/tex/hd.json').then(r => r.json()).catch(() => Array(24).fill(0));
  for (let f = 0; f < 4; f++) { const im = await Promise.all(['a', 'n', 'm'].map(k => loadImg(`assets/tex/hd_${k}${f}.webp`)));
    for (let k = 0; k < 6; k++) { const l = f * 6 + k, o = l * S * S * 4, g = i => { x.drawImage(im[i], (k & 1) * D, (k >> 1) * D, D, D, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; }, a = g(0), n = g(1), m = g(2);
      for (let yy = 0; yy < S; yy++) for (let xx = 0, i = yy * S * 4, j = o + (S - 1 - yy) * S * 4; xx < S; xx++, i += 4, j += 4) { A[j] = a[i]; A[j + 1] = a[i + 1]; A[j + 2] = a[i + 2]; A[j + 3] = m[i]; B[j] = n[i]; B[j + 1] = n[i + 1]; B[j + 2] = n[i + 2]; B[j + 3] = m[i + 1]; if (!(xx & 1) && !(yy & 1)) H[l * HS * HS + (HS - 1 - (yy >> 1)) * HS + (xx >> 1)] = m[i + 2]; } await new Promise(r => setTimeout(r)); } }
  const mk = (d, s, fm, srgb) => { const t = new THREE.DataArrayTexture(d, s, s, N); t.format = fm; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = q.aniso; t.unpackAlignment = 1; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; };
  return [mk(A, S, THREE.RGBAFormat, 1), mk(B, S, THREE.RGBAFormat), mk(H, HS, THREE.RedFormat), hr.map(v => Math.min(v, .34))];
}
export async function cityArrays(q) {
  if (q.hd) try { return await cityHD(q); } catch (e) { console.warn('Tekstury HD niedostepne, uzywam zwyklych', e); }
  const N = 24, S = Math.min(512, q.tex), im = await Promise.all(['a', 'n', 'm'].map(k => loadImg(`assets/tex/city_${k}.webp`))), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), A = new Uint8Array(S * S * 4 * N), B = new Uint8Array(S * S * 4 * N);
  for (let l = 0; l < N; l++) { const g = i => { x.drawImage(im[i], 0, l * 512, 512, 512, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; }; const a = g(0), n = g(1), m = g(2), o = l * S * S * 4;
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const i = (yy * S + xx) * 4, j = o + ((S - 1 - yy) * S + xx) * 4; A[j] = a[i]; A[j + 1] = a[i + 1]; A[j + 2] = a[i + 2]; A[j + 3] = m[i]; B[j] = n[i]; B[j + 1] = n[i + 1]; B[j + 2] = n[i + 2]; B[j + 3] = m[i + 1]; } }
  const mk = (d, s) => { const t = new THREE.DataArrayTexture(d, S, S, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (s) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = q.aniso; t.needsUpdate = true; return t; };
  return [mk(A, true), mk(B, false)];
}
/** jeden material na cale miasto: warstwa tekstury w alfa koloru wierzcholka */
export function cityMaterial(A, B, ROOMS, H, hr) { const P = !!H;
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 }); if (ROOMS) cm.defines = { ...cm.defines, ROOMS: 1 }; return patch(cm, {
    wet: true, ssr: 1, light: P ? 'reflectedLight.directDiffuse*=psh; reflectedLight.directSpecular*=psh;' : '', uniforms: { tA: { value: A }, tB: { value: B }, ...(P ? { tH: { value: H }, uHR: { value: hr } } : {}) },
    vDecl: 'attribute vec4 tint; attribute vec2 uv0; varying vec2 vU; varying vec3 vTi; flat varying float vL;', vEnd: 'vU=uv0; vTi=tint.rgb; vL=floor(tint.a*255.+.5);',
    fDecl: `${P ? 'uniform highp sampler2DArray tH; uniform float uHR[24]; float psh=1.;' : ''} uniform highp sampler2DArray tA,tB; varying vec2 vU; varying vec3 vTi; flat varying float vL; float wet=0.;
      vec3 room(vec2 o2,vec3 d,float r,float shop){ vec3 o=vec3(o2,0.); d=vec3(d.x,d.y,max(d.z,.04)); vec3 t3=(step(0.,d)-o)/(d+vec3(1e-4)*sign(d+1e-6)); float t=min(t3.x,min(t3.y,t3.z)); vec3 p=o+d*t; float r2=fract(r*31.7),r3=fract(r*57.3);
        vec3 wall=mix(vec3(.80,.72,.60),mix(vec3(.55,.68,.70),vec3(.78,.55,.48),r2),r3), c; if(t==t3.y) c=d.y>0.?vec3(.95,.93,.88)+smoothstep(.13,.08,abs(p.x-.5))*smoothstep(.45,.4,abs(p.z-.5))*2.2:mix(vec3(.34,.24,.16),vec3(.42,.42,.42),step(.5,r2))*(.8+.2*step(.5,fract(p.z*6.)));
        else if(t==t3.z){ c=wall; if(shop>.5){ vec2 g=vec2(p.x*9.,p.y*6.); float it=h21(floor(vec2(g.x*2.6,g.y))+r); float tp=.55+.4*fract(it*23.); vec3 gd=mix(vec3(.62,.52,.42),vec3(.2+.7*it,.25+.5*fract(it*7.),.25+.5*fract(it*13.)),.45)*(.45+.5*fract(it*5.)); c=mix(vec3(.2,.17,.14),gd,step(fract(g.y),.16+tp)*step(.16,fract(g.y))*step(.08,fract(g.x*2.6))*step(p.y,.74)); } else { vec2 q=abs(p.xy-vec2(.3+.4*r2,.62)); c=mix(c,vec3(.25+.6*r3,.35,.3+.5*r2),step(q.x,.13)*step(q.y,.12)); c=mix(c,vec3(.24,.17,.12),step(p.y,.32)*step(abs(p.x-.65+.3*r3),.24)); } }
        else { c=wall*.82; if(shop>.5) c=mix(c,vec3(.42,.36,.30)*(.6+.6*h21(floor(p.zy*vec2(7.,6.))+r)),step(p.y,.66)*step(.15,fract(p.y*6.))); }
        return c*(1.-.42*p.z)*(.72+.28*p.y); }
      float ln(float x,float w){ float f=fwidth(x)*.75; return smoothstep(w+f,w-f,abs(x)); }`,
    map: `vec3 gn=normalize(vNormal); vec3 wg=inverseTransformDirection(gn,viewMatrix); vec2 uq=vU,gx=dFdx(vU),gy=dFdy(vU); ${P ? POM : ''} vec4 ta=textureGrad(tA,vec3(uq,vL),gx,gy),tb=textureGrad(tB,vec3(uq,vL),gx,gy); bool road=vL==13.; float flatg=step(.7,wg.y), mk=0.; ${ROOMS ? 'if(flatg>.5&&(road||vL==15.||vL==16.)){ float bm=smoothstep(.44,.56,texture2D(uCl,vWP.xz*.037).g); vec2 u2=uq+vec2(.37,.59); ta=mix(ta,textureGrad(tA,vec3(u2,vL),gx,gy),bm); tb=mix(tb,textureGrad(tB,vec3(u2,vL),gx,gy),bm); }' : ''} float win=ta.a;
      vec3 al=ta.rgb; if(!road) al*=mix(vec3(1.),vTi,tb.a);
      if(flatg>.5&&vL>11.5){ float mac=texture2D(uCl,vWP.xz*.0137).r*.6+texture2D(uCl,vWP.zx*.051).g*.4; al*=.72+.52*mac; }
      if(road){ float kd=vTi.b, ac=(vTi.r-.5)*13., m; vec3 wt=vec3(.62,.61,.57); float wear=.55+.45*smoothstep(.25,.6,texture2D(uCl,vWP.xz*.09).b);
        if(kd>.15){ float al2=vU.y*6.; if(kd<.35){ m=ln(abs(ac)-.16,.06); al=mix(al,vec3(.62,.42,.08),m*wear); m=ln(abs(ac)-4.15,.06)*step(.5,fract(al2/3.)); al=mix(al,wt,m*wear); mk=m; }
          else { float g=vTi.g*7.; float fa=fwidth(ac)*.8; m=smoothstep(.24+fa,.24-fa,abs(fract(ac/1.1)-.5))*mix(1.,.5,clamp(fa*2.-.4,0.,1.))*step(1.0,g)*step(g,4.2)*step(abs(ac),6.3); m=max(m,ln(g-5.4,.2)*step(ac*(kd>.6?-1.:1.),-.2)*step(abs(ac),4.2)); al=mix(al,wt,m*wear); mk=m; } }
        al*=1.-.16*(ln(abs(abs(ac)-2.6)-.85,.45))*step(.1,kd); vec2 mc=vec2(ac-1.1,mod(vWP.x+vWP.z,37.)-18.); if(kd>.15&&kd<.35){ float md=length(mc); if(md<.44){ al=vec3(.13,.13,.14)*(.75+.5*step(.5,fract(mc.x*9.))*step(.5,fract(mc.y*9.))); if(md>.36) al=vec3(.07); } float oil=smoothstep(.62,.8,texture2D(uCl,vWP.xz*.11).g)*ln(abs(ac)-2.6,.7); al*=1.-.4*oil; } }
      diffuseColor.rgb=al;`,
    rough: `float roughnessFactor=mix(tb.b,.5,mk*.4); if(uWet>.01){ float pud=flatg*smoothstep(.40,.56,texture2D(uCl,vWP.xz*.047).r+uWet*.10); wet=uWet*mix(.72,1.,pud)*mix(.3,1.,flatg); roughnessFactor=mix(roughnessFactor,mix(.24,.05,pud),wet*.92); diffuseColor.rgb*=1.-.42*wet; }`,
    metal: `float metalnessFactor=(vL==2.||vL==22.)?win*.78:win*.42; if(vL==2.||vL==22.) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.1,win); else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.075,.085),win*.9*step(vL,10.5));`,
    normal: `{ vec3 T=abs(wg.y)>.7?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),wg)), Bt=abs(wg.y)>.7?vec3(0.,0.,-1.):cross(wg,T); vec2 nx=(tb.xy*2.-1.)*(1.-wet*mix(.75,.97,smoothstep(12.,45.,length(vWP-cameraPosition)))); float nz=sqrt(max(1.-dot(nx,nx),.05)); vec3 nw=normalize(T*nx.x+Bt*nx.y+wg*nz);
      if(wet>.3&&flatg>.5&&length(vWP-cameraPosition)<16.){ vec2 r=vWP.xz*3.; vec2 i=floor(r); float ph=fract(uTime*1.4+h21(i)); vec2 o=fract(r)-.5; float dd=length(o); nw.xz+=o/max(dd,.05)*sin((dd-ph*.5)*40.)*smoothstep(.09,.0,abs(dd-ph*.5))*(1.-ph)*.25*wet*smoothstep(16.,6.,length(vWP-cameraPosition)); nw=normalize(nw); }
      normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`,
    emis: `if(win>.05){ vec2 cl=vL==3.?vec2(4.,2.):vL==0.?vec2(2.,2.):vL==1.?vec2(4.,2.):vL==5.||vL==9.?vec2(3.,2.):vL==10.?vec2(1.,2.):vec2(4.,2.); bool sh=vL==7.||vL==8.; if(sh) cl=vL==7.?vec2(3.,1.):vec2(2.,1.); vec2 id=floor(vU*cl); float r=h21(id+floor(vTi.rg*24.+.5)*3.1+vL), on=sh?1.:step(1.-.40,r); vec2 f=fract(vU*cl); vec3 lc=mix(vec3(1.,.62,.28),vec3(.75,.85,1.),step(.78,fract(r*17.))); vec3 V_=normalize(vWP-cameraPosition), T_=normalize(cross(vec3(0.,1.,0.),wg)+vec3(1e-5)); vec3 dv=vec3(dot(V_,T_),V_.y,-dot(V_,wg)); vec2 sz=vL==7.?vec2(4.,4.5):vL==8.?vec2(5.,4.5):vec2(2.,3.4); float far_=smoothstep(130.,70.,length(vWP-cameraPosition)); vec3 rm=vec3(.62);
      #ifdef ROOMS
      if(far_>0.&&win>.35) rm=mix(rm,room(f,dv/vec3(sz,sh?6.:4.2),r,sh?1.:0.),far_);
      #endif
      vec3 lit=rm*lc*on*uNight*(sh?1.5:1.15*(.5+.7*fract(r*7.))); vec3 day=rm*(1.-uNight)*uHor*(sh?.34:.13)*far_; totalEmissiveRadiance+=(lit+day)*win; }`,
  });
}
export function propMaterial(o = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: o.side || THREE.FrontSide }), {
    rough: `float roughnessFactor=mix(vColor.a,.15,uWet*.5); if(vColor.a>.97) roughnessFactor=.5;`, color: `diffuseColor.rgb*=vColor.rgb;`,
    emis: `if(vColor.a>.97) totalEmissiveRadiance+=vColor.rgb*(${o.always ? '1.6' : 'uNight*5.'});`
  });
}
export function vegMaterial(map, sway) {
  const m = patch(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .7, metalness: 0, alphaTest: .42, alphaToCoverage: !!(G.q && G.q.msaa), side: THREE.DoubleSide }), {
    vBegin: sway ? `{ vec3 ip=vec3(instanceMatrix[3]); float k=smoothstep(1.,9.,position.y); float g=sin(G_T*1.1+ip.x*.13+ip.z*.17)*.10+sin(G_T*2.7+ip.x*.4+position.x*1.2)*.04; transformed.x+=g*k*G_W; transformed.z+=g*.6*k*G_W; float lf=smoothstep(.3,2.2,length(position.xz)); transformed.y+=sin(G_T*2.1+position.x*2.+position.z*1.7+ip.x)*.07*lf*G_W; }`.replaceAll('G_T', 'uTime').replaceAll('G_W', '(1.+uWet*2.5)') : '',
    vDecl: sway ? 'uniform float uTime,uWet;' : '', color: `diffuseColor.rgb*=vColor.rgb*1.15;`,
    light: `{ float tr=pow(max(dot(normalize(vWP-cameraPosition),uSun),0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*tr*farSh(vWP,vec3(0.))*(1.-uNight)*(1.-uWet)*.5*vec3(1.,1.02,.55); }`,
    normal: `if(!gl_FrontFacing) normal=-normal;`
  }); return m;
}
// ---------------------------------------------------------------- woda
export function water(nm, shore) {
  const m = patch(new THREE.MeshStandardMaterial({ color: 0x0a3a4a, roughness: .09, metalness: 0 }), {
    noLM: true, ssr: 1, uniforms: { tN: { value: nm }, tS: { value: shore } }, fDecl: 'uniform sampler2D tN,tS; float shd=1.;',
    map: `vec2 sq=vWP.xz/${LM.toFixed(1)}+.5; shd=all(lessThan(abs(sq-.5),vec2(.5)))?texture2D(tS,sq).r:1.; float dep=shd*60.; float fb=texture2D(uCl,vWP.xz*.021+uTime*.004).g;
      vec3 deep=vec3(.008,.10,.15), mid=vec3(.02,.36,.38), sh=vec3(.30,.62,.52); vec3 wc=mix(sh,mid,smoothstep(0.,9.,dep)); wc=mix(wc,deep,smoothstep(5.,46.,dep+fb*8.)); 
      float sw=sin(dep*1.05-uTime*.85+fb*7.)*.5+.5, fn=texture2D(uCl,vWP.xz*.16+uTime*.012).b; float foam=smoothstep(.84,.98,sw)*smoothstep(7.,1.,dep)*smoothstep(.34,.6,fn)+smoothstep(1.5,.0,dep+fn*1.0-.35); foam=clamp(foam,0.,1.); diffuseColor.rgb=mix(wc,vec3(.86,.9,.9),foam*.85);`,
    rough: `float roughnessFactor=mix(.07+.05*clamp(length(vWP-cameraPosition)*.002,0.,1.5),.8,foam);`,
    normal: `{ float ds=length(vWP-cameraPosition); vec2 p=vWP.xz; vec2 n=(texture2D(tN,p*.021+uTime*vec2(.006,.004)).xy+texture2D(tN,p*.067-uTime*vec2(.009,-.012)).xy+texture2D(tN,p*.19+uTime*vec2(.021,.016)).xy*.8)-1.4; n*=mix(.5,.09,smoothstep(10.,380.,ds))*(1.+uWet*.9)*mix(.35,1.,smoothstep(0.,8.,dep)); normal=normalize((viewMatrix*vec4(normalize(vec3(n.x,1.,n.y)),0.)).xyz); }`,
    light: `{ vec2 g=vWP.xz; float gl=pow(texture2D(tN,g*.5+uTime*.03).x,1.)*0.; reflectedLight.directDiffuse*=.55; vec4 l2=texture2D(uLM,clamp(vWP.xz/${LM.toFixed(1)}+.5,0.,1.)); reflectedLight.indirectSpecular+=l2.rgb*uNight*.12; }`
  });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 1, 1).rotateX(-Math.PI / 2), m); me.position.y = -1.2; me.receiveShadow = false; return me;
}
