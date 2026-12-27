"""Bogatsze materialy (kamyki, spekania, ziarna, zdzbla). Dolaczane przez textures.py."""
import numpy as np
from PIL import Image, ImageDraw
def install(G):
    T,noise,fbm,cells,K,M,HD,R=[G[k] for k in('T','noise','fbm','cells','K','M','HD','R')]
    def asphalt():
        t=T(6,6,'#4b4c50',.88); d,i=cells(52000 if HD else 30000,45); v=np.random.RandomState(5).rand(60000)[i[...,0]]; st=np.clip(1.15-d[...,0]*1.9,0,1)**.6; e=np.clip((d[...,1]-d[...,0])*3,0,1); b=fbm(3,46); w=fbm(9,47,4)
        t.h+=.0075*st*(.4+.6*v)*e-.004*(1-e); t.c*=(.56+.34*st*(.55+.75*v)+.20*(b-.5)+.14*(w-.5))[...,None]; t.c+=((v>.86)*st)[...,None]*np.array([.06,.05,.035]); t.r+=.06*(1-st)-.14*np.clip(b-.45,0,1)*st
        cr=np.abs(fbm(4,51,6)-.5); ms=np.clip((fbm(3,151)-.5)*7,0,1); m=(cr<.0022*ms); t.c[m]*=.55; t.h[m]-=.010; t.c*=(1-.12*ms*np.clip(1-cr/.012,0,1))[...,None]; p=t.rc(1.1,3.2,2.9,4.6); t.c[p]*=.93; se=t.rc(1.06,3.16,2.94,4.64)&~p; t.c[se]*=.5; t.h[se]+=.004; return t.done(.8,.5)
    def sidewalk():
        t=T(4,4,'#b9b2a5',.88); d,i=cells(42000,53); v=np.random.RandomState(6).rand(60000)[i[...,0]]; g=np.clip(1-d[...,0]*1.5,0,1); b=fbm(4,56,6); t.h+=.0016*g*v+.0022*fbm(60,54,4)
        t.c*=(.84+.10*v*g+.16*(b-.5)+.05*noise(300,55))[...,None]; t.c[(v>.975)&(g>.35)]*=.8
        for a in range(2):
            for q in range(2): t.c[t.rc(a*2,q*2,a*2+2,q*2+2)]*=.93+.11*R.rand()
        ex=np.minimum(np.minimum(t.x%2,2-t.x%2),np.minimum(t.y%2,2-t.y%2)); t.h-=.018*np.clip(1-ex/.018,0,1)**.7+.003*np.clip(1-ex/.05,0,1); t.c*=(1-.55*np.clip(1-ex/.016,0,1))[...,None]*(1-.10*np.clip(1-ex/.12,0,1))[...,None]
        cr=np.abs(fbm(3,58,6)-.5); m=(cr<.0012)&(fbm(3,59)>.60); t.c[m]*=.68; t.h[m]-=.005
        for a,q,z in np.random.RandomState(9).rand(17,3)*[4,4,1]: k=np.hypot(t.x-a,t.y-q)+.008*np.sin(np.arctan2(t.y-q,t.x-a)*5+z*9); t.c*=(1-(.16+.14*z)*np.clip((.018+.014*z-k)/.006,0,1))[...,None]
        t.dirt(.2,55,False); return t.done(1.0)
    def sand():
        t=T(5,5,'#e4d2ae',.96); w=fbm(4,57,4); rp=np.sin((t.y*6.2+w*8.5+.6*fbm(9,157,3)*4)*2*np.pi*.4); rp=np.sign(rp)*np.abs(rp)**.8; big=fbm(6,59,5); d,i=cells(60000,58); v=np.random.RandomState(7).rand(70000)[i[...,0]]; g=np.clip(1-d[...,0]*1.4,0,1)
        t.h+=.055*big+.014*rp*(.4+.8*w)+.003*g*v; t.c*=(.80+.12*g*v+.10*noise(300,60)+.10*(w-.5)+.045*rp)[...,None]; sh=(v>.985)&(g>.25); t.c[sh]=np.array([.97,.94,.88]); t.r[sh]=.35; t.c[(v<.012)&(g>.2)]*=.45; return t.done(.9,.6)
    def grass():
        t=T(4,4,'#5c7a33',.93); r=np.random.RandomState(61); pil=Image.new('L',(M,M),0); pc=Image.new('L',(M,M),0); d=ImageDraw.Draw(pil); e=ImageDraw.Draw(pc); n=26000
        for k in range(n):   # pojedyncze zdzbla, coraz jasniejsze ku gorze
            x,y=r.rand()*M,r.rand()*M; a=r.normal(-1.57,.75); L=(16+26*r.rand())*K; z=int(40+215*k/n); q=int(70+150*r.rand()); w=max(1,int((1.5+1.6*r.rand())*K))
            for ox in((0,) if 60*K<x<M-60*K else (0,-M,M)):
                for oy in((0,) if 60*K<y<M-60*K else (0,-M,M)): p=[(x+ox,y+oy),(x+ox+L*np.cos(a)*.55,y+oy+L*np.sin(a)*.55),(x+ox+L*np.cos(a+.25),y+oy+L*np.sin(a+.25))]; d.line(p,fill=z,width=w); e.line(p,fill=q,width=w)
        im=np.asarray(pil)/255.; cl=np.asarray(pc)/255.; b=fbm(4,62,5); t.h+=.055*im; t.c*=(.34+.55*im+.62*cl)[...,None]; y=np.clip((b-.52)*3,0,1)[...,None]; t.c=t.c*(1-.45*y)+t.c.mean(2,keepdims=True)*np.array([1.35,1.15,.62])*.45*y; return t.done(.55,.6)
    def stucco():
        t=T(4,4,'#efeae0',.93); a=fbm(26,7,6); d,i=cells(9000,8); v=np.random.RandomState(8).rand(12000)[i[...,0]]; g=np.clip(1-d[...,0]*1.25,0,1); t.h+=.012*a+.006*g*v+.002*noise(260,9); t.c*=(.93+.07*a+.03*(v-.5)*g)[...,None]; cr=np.abs(fbm(3,10,6)-.5); m=(cr<.0010)&(fbm(3,11)>.62); t.c[m]*=.78; t.h[m]-=.006; t.dirt(.2,39); return t.done(1.0)
    def concrete():
        t=T(5,5,'#b4afa4',.9); a=fbm(14,77,6); t.h+=.007*a+.0015*noise(260,78)
        for x,y,q in np.random.RandomState(12).rand(260,3): m=np.hypot(t.x-x*5,t.y-y*5)<.006+.02*q**3; t.h[m]-=.012; t.c[m]*=.55
        t.c*=(.90+.14*a)[...,None]; ex=np.minimum(np.minimum(t.x%2.5,2.5-t.x%2.5),np.minimum(t.y%2.5,2.5-t.y%2.5)); j=np.clip(1-ex/.014,0,1); t.h-=.022*j; t.c*=(1-.45*j)[...,None]
        for x in(.35,2.15,2.85,4.65):
            for y in(.4,2.1,2.9,4.6): m=np.hypot(t.x-x,t.y-y)<.032; t.h[m]-=.03; t.c[m]*=.42
        t.dirt(.32,79); return t.done(.9)
    new=dict(asphalt=asphalt,sidewalk=sidewalk,sand=sand,grass=grass,stucco=stucco,concrete=concrete)
    G['L'][:]=[(n,new.get(n,f)) for n,f in G['L']]
