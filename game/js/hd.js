// Tryb hiperrealistyczny: profil jakosci i fragmenty shaderow uzywane tylko po wlaczeniu w ustawieniach
import { G } from './util.js';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } };
export const HD = {
  want: () => get('mc-hd') === '1',
  set(v) { put('mc-hd', v ? '1' : null); put('mc-hdt', null); location.reload(); },
  /** jesli poprzednie uruchomienie w tym trybie sie nie dokonczylo (brak pamieci), wylacza go */
  begin(force) { if (!force && !this.want()) return false; if (!force && get('mc-hdt') === '1') { put('mc-hd', null); put('mc-hdt', null); this.failed = 1; return false; } put('mc-hdt', '1'); return true; },
  ok() { put('mc-hdt', null); },
  off() { put('mc-hd', null); put('mc-hdt', null); },
  /** telefony dostaja lzejszy profil: ten sam wyglad, ok. 3 razy mniej pamieci grafiki */
  profile(q) { const m = Math.max, ph = matchMedia('(pointer:coarse)').matches, low = (navigator.deviceMemory || (ph ? 4 : 8)) <= 4; return { ...q, hd: 1, env: ph ? 128 : 256, rooms: 1, msaa: ph ? 2 : 4, shadow: low || ph ? 2048 : 4096, bloom: 1, ssao: 1, tex: low ? 512 : ph ? 768 : 1024, aniso: ph ? 8 : 16, px: ph ? Math.min(m(q.px, 1.15), 1.4) : m(q.px, 1.4), dist: m(q.dist, ph ? 1 : 1.15), lod: m(q.lod, ph ? .9 : 1.5), rigs: m(q.rigs, ph ? 9 : 14), npc: m(q.npc, 768) }; }
};
/** odbicia ekranowe z poprzedniej klatki (rgb = kolor, a = glebia widoku) */
export const SSR = /* glsl */`uniform highp sampler2D uPv; uniform mat4 uPVP;
vec4 ssr(vec3 p,vec3 r,float rg){ float t=.22, pt=0.; vec4 c; vec2 u; bool hit=false;
  for(int i=0;i<24;i++){ c=uPVP*vec4(p+r*t,1.); if(c.w<.2) break; u=c.xy/c.w*.5+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; float dz=c.w-textureLod(uPv,u,0.).a; if(dz>.015+c.w*.004&&dz<.5+t*.4){ hit=true; break; } pt=t; t*=1.27; }
  if(!hit) return vec4(0.);
  for(int i=0;i<5;i++){ float m=(pt+t)*.5; c=uPVP*vec4(p+r*m,1.); vec2 w=c.xy/c.w*.5+.5; if(c.w-textureLod(uPv,w,0.).a>.015+c.w*.004){ t=m; u=w; } else pt=m; }
  vec2 e=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(1.),vec2(.91),u); return vec4(min(textureLod(uPv,u,clamp(rg*9.+t*rg*.5,0.,5.)).rgb,vec3(8.)),e.x*e.y*smoothstep(70.,35.,t)); }`;
/** uzycie w materiale: wn = normalna swiata, ins = wnetrze budynku (polerowana podloga) */
export const SSR_USE = /* glsl */`{ float rg=mix(roughnessFactor,.2,ins*step(.7,wn.y)); if(rg<.4){ vec3 vd=normalize(vWP-cameraPosition), sn=wn.y>.75?normalize(mix(wn,vec3(0.,1.,0.),.8)):wn, rr=reflect(vd,sn); if(dot(rr,vd)>-.75){ vec4 sr=ssr(vWP+wn*.06,rr,rg); float F=pow(1.-clamp(-dot(vd,wn),0.,1.),5.); vec3 sp=mix(vec3(.04),diffuseColor.rgb,metalnessFactor); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,max(sr.rgb*(sp+(1.-sp)*F),reflectedLight.indirectSpecular*.5),sr.a*smoothstep(.4,.16,rg)*(vWP.y>-.6?smoothstep(55.,28.,length(vWP-cameraPosition)):1.)); } } }`;
/** prawdziwa glebia scian: przeszukiwanie mapy wysokosci wzdluz promienia widzenia i cien wlasny od slonca */
export const POM = /* glsl */`{ float hr=uHR[int(vL)], ds=length(vWP-cameraPosition); hr*=smoothstep(48.,26.,ds); if(vL==7.&&fract(vU.y)>.765) hr=0.; if(hr>.003){ vec3 px=dFdx(vWP),py=dFdy(vWP),r1=cross(py,wg),r2=cross(wg,px); float det=dot(px,r1); if(abs(det)>1e-10){ vec3 gU=(r1*gx.x+r2*gy.x)/det,gV=(r1*gx.y+r2*gy.y)/det, vd=normalize(vWP-cameraPosition); float vn=max(-dot(vd,wg),.22); vec2 du=vec2(dot(gU,vd),dot(gV,vd))/vn*hr; float n=mix(34.,10.,vn), st=1./n, d=0., h=1.-textureGrad(tH,vec3(uq,vL),gx,gy).r, pd=0.;
  for(int i=0;i<35;i++){ if(d>=h) break; pd=d; d+=st; h=1.-textureGrad(tH,vec3(vU+du*d,vL),gx,gy).r; }
  for(int i=0;i<5;i++){ float m=(d+pd)*.5; if(m>=1.-textureGrad(tH,vec3(vU+du*m,vL),gx,gy).r) d=m; else pd=m; } uq=vU+du*d; float ln_=dot(uSun,wg); if(ln_>.06&&hr>.012){ vec2 lu=vec2(dot(gU,uSun),dot(gV,uSun))/max(ln_,.2)*hr; float oc=0.; for(int i=1;i<8;i++){ float k=float(i)/8.; oc=max(oc,(d*(1.-k)-(1.-textureGrad(tH,vec3(uq+lu*d*k,vL),gx,gy).r))*(1.-k*.5)); } psh=1.-clamp(oc*5.,0.,1.)*.9; } } } }`;
/** krzywa fotograficzna AgX (Troy Sobotka) */
export const AGX = /* glsl */`vec3 agx(vec3 c){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104),B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  vec3 x=clamp((log2(max(A*c,vec3(1e-10)))+12.47393)/16.5,0.,1.),x2=x*x,x4=x2*x2; x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232; x=pow(max(x,0.),vec3(1.38)); float l=dot(x,vec3(.2126,.7152,.0722)); x=l+1.28*(x-l); return pow(max(B*x,0.),vec3(2.2)); }`;
