"""24 kafle PBR 512x512 z map wysokosci -> 3 paski webp: albedo | normal.xy+chropowatosc | okno, tint, (nic). Wynik trafia do texture2DArray."""
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter as gf
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); HD=bool(os.environ.get('HD')); N=1024 if HD else 512; S=2; M=N*S; K=M/1024
import json
from scipy.spatial import cKDTree
from multiprocessing import Pool
R=np.random.RandomState(11)
def noise(sc,seed=0,n=M):
    """okresowy szum 0..1, sc = liczba cech na kafel"""
    r=np.random.RandomState(seed); f=np.fft.fft2(r.randn(n,n)); k=np.hypot(*np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n)); a=np.real(np.fft.ifft2(f*np.exp(-(k/sc)**2))); a-=a.min(); return a/a.max()
def fbm(sc,seed,o=4): return sum(noise(sc*2**i,seed+i)*.55**i for i in range(o))/sum(.55**i for i in range(o))
def cells(n,seed,k=2):
    """okresowe komorki (Voronoi): odleglosci do k najblizszych ziaren i ich numery; jednostka = rozstaw"""
    r=np.random.RandomState(seed); g=int(np.sqrt(n)); P=(np.stack(np.meshgrid(np.arange(g),np.arange(g)),-1).reshape(-1,2)+r.rand(g*g,2)*.92)/g; q=(np.stack(np.meshgrid(np.arange(M),np.arange(M)),-1).reshape(-1,2)+.5)/M; d,i=cKDTree(P%1,boxsize=1).query(q,k=k); return d.reshape(M,M,k)*g,i.reshape(M,M,k)
def C(h): return np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
class T:
    def __init__(s,w,h,col,ro=.85,tint=1):
        s.w,s.hh=w,h; s.h=np.zeros((M,M)); s.c=np.ones((M,M,3))*C(col); s.r=np.full((M,M),ro); s.win=np.zeros((M,M)); s.t=np.full((M,M),float(tint)); s.y,s.x=[a for a in np.mgrid[0:M,0:M]]; s.x=(s.x+.5)/M*w; s.y=(1-(s.y+.5)/M)*h
    def put(s,m,h=None,col=None,ro=None,win=None,tint=0,dh=0):
        if h is not None: s.h[m]=h
        s.h[m]+=dh
        if col is not None: s.c[m]=C(col) if isinstance(col,str) else col
        if ro is not None: s.r[m]=ro
        if win is not None: s.win[m]=win
        if tint is not None: s.t[m]=tint
    def rc(s,x0,y0,x1,y1): return (s.x>=x0)&(s.x<x1)&(s.y>=y0)&(s.y<y1)
    def dirt(s,a=.12,seed=3,streak=True):
        n=fbm(6,seed); s.c*=(1-a*n)[...,None]
        if streak: k=gf(np.random.RandomState(seed).rand(M,M),(90*K,1.5*K),mode='wrap'); k=(k-k.min())/(k.max()-k.min()); s.c*=(1-a*1.1*np.clip(k-.45,0,1)*(s.win<.5))[...,None]
        s.r=np.clip(s.r+.08*(n-.5),0.02,1)
    def window(s,x0,y0,x1,y1,mull=(1,1),frame='#e9e7e0',depth=.12,curtain=0,glass='#10181d',f=.05,sill=True):
        s.put(s.rc(x0-f*1.6,y0-f*1.6,x1+f*1.6,y1+f*1.6),dh=.02,tint=None)
        s.put(s.rc(x0,y0,x1,y1),h=-depth+.03,col=frame,ro=.45)
        a,b=mull
        for i in range(a):
            for j in range(b):
                gx0,gx1=x0+f+(x1-x0-f)*i/a,x0+(x1-x0-f)*(i+1)/a; gy0,gy1=y0+f+(y1-y0-f)*j/b,y0+(y1-y0-f)*(j+1)/b; m=s.rc(gx0,gy0,gx1,gy1); s.put(m,h=-depth,col=glass,ro=.05,win=1)
        if curtain: 
            m=s.rc(x0+f,y0+f,x1-f,y1-f)&((s.x<x0+(x1-x0)*curtain)|(s.x>x1-(x1-x0)*curtain))&(s.win>.5); s.c[m]=C('#5a5a55')*(.7+.3*np.sin(s.x[m]*55))[:,None]
        if sill: s.put(s.rc(x0-.1,y0-.12,x1+.1,y0-.02),h=.07,tint=.5,col='#efece4')
    def done(s,ns=1.0,ao=.9):
        h=gf(s.h,(.8 if HD else 1.2)*K,mode='wrap'); px=M/s.w; py=M/s.hh; gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2*px*ns; gy=(np.roll(h,1,0)-np.roll(h,-1,0))/2*py*ns
        l=np.sqrt(gx**2+gy**2+1); nx,ny=-gx/l,-gy/l; occ=sum(np.clip(gf(s.h,q*K,mode='wrap')-s.h,0,.3)/.3 for q in (6,20,50))/3; c=s.c*(1-ao*np.clip(occ*1.9,0,.85))[...,None]
        A=np.clip(c,0,1); B=np.stack([nx*.5+.5,ny*.5+.5,s.r],-1); hc=np.clip(gf(s.h,1.0*K,mode='wrap'),-.6,.12); lo,hi=hc.min(),hc.max(); D=np.stack([s.win,s.t,(hc-lo)/max(hi-lo,1e-5)],-1)
        return [np.clip(q,0,1).reshape(N,S,N,S,3).mean((1,3)).astype('f4') for q in (A,B,D)]+[(float(hi-lo),s.w,s.hh)]
L=[]
def tile(f): L.append((f.__name__,f)); return f
@tile
def deco_a():
    t=T(8,7,'#f3efe6'); t.h+=.004*fbm(120,1)
    for fl in (0,3.5):
        t.put(t.rc(0,fl+3.18,8,fl+3.30),h=.10,tint=1); t.put(t.rc(0,fl+3.02,8,fl+3.08),h=.05,tint=1)
        for x in (.9,4.9): t.window(x,fl+.9,x+2.2,fl+2.5,(3,2)); t.put(t.rc(x-.35,fl+2.68,x+2.55,fl+2.84),h=.34,col='#fbf8f0',tint=.35)
    t.put(t.rc(3.72,0,4.28,7),h=.09,tint=1)
    for k in (3.86,4.0,4.14): t.put(t.rc(k-.02,0,k+.02,7),h=.03,tint=1)
    t.dirt(.13); return t.done()
@tile
def deco_b():
    t=T(8,7,'#f4f0e8'); t.h+=.004*fbm(120,2)
    for fl in (0,3.5):
        t.put(t.rc(0,fl+1.0,8,fl+2.5),h=-.02,tint=1); 
        for k in range(4): t.window(k*2+.12,fl+1.05,k*2+1.88,fl+2.45,(2,1),sill=False,depth=.16,curtain=.18 if k%2 else 0)
        for k in range(3): t.put(t.rc(0,fl+2.62+k*.14,8,fl+2.69+k*.14),h=.07,tint=.0,col='#ffffff')
        t.put(t.rc(0,fl+.82,8,fl+.96),h=.12,tint=.2,col='#fffaf0')
    t.dirt(.12,5); return t.done()
def curtain(col,spand,name):
    t=T(6,7.2,'#8f979b',.35,0)
    for fl in (0,3.6):
        for k in range(4):
            t.put(t.rc(k*1.5+.035,fl+.95,k*1.5+1.465,fl+3.55),h=-.05,col=C(col)*(.92+.16*R.rand()),ro=.04,win=1); t.put(t.rc(k*1.5+.035,fl+.05,k*1.5+1.465,fl+.90),h=-.05,col=C(spand)*(.95+.1*R.rand()),ro=.10,win=.42)
    for k in range(4): t.put(t.rc(k*1.5-.02+.0,0,k*1.5+.035,7.2),h=.08,col='#aeb5b8',ro=.3)
    t.r+=.03*noise(3,8)*(t.win>.5); return t.done(.6)
@tile
def glass_blue(): return curtain('#3d5a6b','#2c414d','b')
@tile
def condo():
    t=T(8,6.4,'#efede8',.8)
    for fl in (0,3.2):
        t.put(t.rc(.25,fl+.0,7.75,fl+2.75),h=-.55,col='#c9c6be',tint=0)
        for k in range(4): t.put(t.rc(.4+k*1.84,fl+.1,.4+k*1.84+1.72,fl+2.55),h=-.6,col='#141c21',ro=.05,win=1)
        t.put(t.rc(0,fl+2.80,8,fl+3.2),h=.12,tint=1); m=t.rc(.1,fl+.0,7.9,fl+1.05); t.c[m]=t.c[m]*.45+C('#8fb0b5')*.42; t.r[m]=.08; t.win[m]=np.minimum(t.win[m],.55); t.h[m]=.05; t.t[m]=0
        t.put(t.rc(.05,fl+1.03,7.95,fl+1.10),h=.11,col='#d8dcdc',ro=.3)
        for k in range(6): t.put(t.rc(.1+k*1.55,fl,.135+k*1.55,fl+1.05),h=.10,col='#cfd3d3',ro=.3)
    t.put(t.rc(0,0,.2,6.4)|t.rc(7.8,0,8,6.4),h=.12,tint=1); t.dirt(.07,9,False); return t.done(.5,.75)
@tile
def office():
    t=T(6,7.2,'#cfc9bd',.85); t.h+=.006*fbm(100,3)
    for fl in (0,3.6):
        for k in range(4): t.window(k*1.5+.22,fl+.8,k*1.5+1.28,fl+3.0,(1,1),'#3b3f42',.32,sill=False)
        t.put(t.rc(0,fl+3.35,6,fl+3.42),h=-.04,tint=1)
    t.dirt(.2,13); return t.done(.8)
@tile
def apartment():
    t=T(8,6.4,'#e6dccb',.9); t.h+=.012*fbm(140,4)
    for fl in (0,3.2):
        t.window(.8,fl+.9,2.3,fl+2.35,(2,1),curtain=.25); t.window(5.6,fl+.9,7.1,fl+2.35,(2,1)); t.put(t.rc(5.95,fl+.42,6.75,fl+.86),h=.28,col='#d9d9d4',ro=.5)
        for q in range(7): t.put(t.rc(6.0,fl+.47+q*.05,6.7,fl+.49+q*.05),h=.24,col='#8a8d8d')
        t.window(3.35,fl+.25,4.65,fl+2.45,(2,1),depth=.2,sill=False); t.put(t.rc(3.1,fl+.0,4.9,fl+.14),h=.35,tint=.5)
        m=t.rc(3.1,fl+.14,4.9,fl+1.15)&((np.abs((t.x*7)%1-.5)<.13)|(t.y>fl+1.08)); t.put(m,h=.3,col='#2d3335',ro=.45)
        t.put(t.rc(0,fl+3.05,8,fl+3.14),h=.06,tint=1)
    t.dirt(.24,17); return t.done()
@tile
def warehouse():
    t=T(6,6,'#c9ccc9',.55); t.h+=.045*np.clip(np.sin(t.x/6*2*np.pi*20)*2,-1,1); t.put(t.rc(0,2.96,6,3.04),dh=.03,tint=1); n=fbm(5,21); r=np.clip((n-.55)*5,0,1)*np.clip(1-t.y/3,0,1); t.c=t.c*(1-r[...,None]*.6)+C('#8a4b2a')*(r[...,None]*.6); t.r+=.3*r; t.dirt(.2,23); return t.done(.8)
def dtxt(t,box,txt,col,fs,win=0):
    im=Image.new('L',(M,M),0); d=ImageDraw.Draw(im); f=ImageFont.truetype(FN,int(fs/t.hh*M)); q=t.hh/t.w; cx=(box[0]+box[2])/2/t.w*M; cy=(1-(box[1]+box[3])/2/t.hh)*M; w=int(d.textlength(txt,font=f))+8; k=Image.new('L',(w,int(fs/t.hh*M*1.3)),0); ImageDraw.Draw(k).text((4,0),txt,font=f,fill=255); k=k.resize((int(w*q),k.size[1]),Image.LANCZOS); im.paste(k,(int(cx-k.size[0]/2),int(cy-k.size[1]*.46)))
    a=np.asarray(im)/255.; t.c=t.c*(1-a[...,None])+C(col)*a[...,None]; t.win=np.maximum(t.win*(1-a),a*win); t.t*=1-a
FN=[os.path.join(r,f) for r,_,fs in os.walk('/usr/share/fonts') for f in fs if f in('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf')][0]
@tile
def storefront():
    t=T(12,4.5,'#ddd6c8',.8); names=[('KUBANITO CAFE','#7a2f22','#fff0d0'),('SURF LAGUNA','#156a78','#ffffff'),('LODY MANGO','#e39a2c','#3b2412')]
    for k,(n,b,f) in enumerate(names):
        x=k*4; t.window(x+.25,.45,x+2.6,2.9,(2,1),'#24282a',.22,sill=False); t.window(x+2.8,.08,x+3.75,2.9,(1,1),'#24282a',.3,sill=False,f=.08); t.put(t.rc(x+3.05-.02,1.05,x+3.05+.02,1.5),h=-.1,col='#d9d9d9',ro=.2)
        t.put(t.rc(x+.12,3.45,x+3.88,4.15),h=.1,col=b,ro=.5); dtxt(t,(x,3.45,x+4,4.15),n,f,.42,.8)
        aw=t.rc(x+.12,2.85,x+3.88,3.42); st=((t.x-x)*2.5%1)<.5; t.put(aw&st,h=None,col=b,ro=.9); t.put(aw&~st,col='#f4efe4',ro=.9); t.h[aw]=.55-(t.y[aw]-2.85)*.7
        m=t.rc(x+.3,.5,x+2.55,1.4)&(t.win>.5); g=noise(26,31+k); t.c[m]=(C('#2a2520')+(g[m][:,None]-.4)*np.array([.5,.4,.3])).clip(.02,.6)
    t.dirt(.12,29); return t.done(.7)
@tile
def lobby():
    t=T(10,4.5,'#f1ece1',.7)
    for x in (.35,6.65): t.window(x,.5,x+3.0,3.0,(3,2),'#d8b46a',.2)
    t.window(3.75,.06,6.25,3.05,(4,1),'#d8b46a',.35,sill=False); t.put(t.rc(3.2,3.12,6.8,3.42),h=.7,col='#ffffff',ro=.4); t.put(t.rc(3.2,3.2,6.8,3.26),h=.72,col='#ffe9b8',win=1,ro=.3)
    for k in range(3): t.put(t.rc(0,3.6+k*.2,10,3.68+k*.2),h=.07,tint=1)
    for x in (.0,3.5,6.45,9.9): t.put(t.rc(x-.06,0,x+.14,3.5),h=.1,tint=1)
    t.put(t.rc(0,0,10,.3),h=.05,col='#8d8577',ro=.4); t.dirt(.08,33); return t.done(.7)
@tile
def villa():
    t=T(8,7,'#f5ead6',.9); t.h+=.02*fbm(70,5)
    for fl in (0,3.5):
        for x in (1.0,5.3):
            t.window(x,fl+.95,x+1.5,fl+2.55,(2,2),'#f3efe6')
            for s0 in (x-.62,x+1.6): 
                t.put(t.rc(s0,fl+.9,s0+.52,fl+2.6),h=.05,col='#2f6d6a',ro=.6); t.h[t.rc(s0+.05,fl+.95,s0+.47,fl+2.55)]+=.02*np.sin(t.y[t.rc(s0+.05,fl+.95,s0+.47,fl+2.55)]*80)
    t.dirt(.16,35); return t.done()
@tile
def parking():
    t=T(8,6,'#bdb9b0',.9); t.h+=.008*fbm(80,6)
    for fl in (0,3): t.put(t.rc(0,fl+1.1,8,fl+2.55),h=-.9,col='#15171a',ro=.9,win=.22); t.put(t.rc(.0,fl+2.42,8,fl+2.55),h=-.5,col='#2a2c2e')
    t.put(t.rc(3.7,0,4.3,6),h=.05,tint=1); t.dirt(.28,37); return t.done(.5)
@tile
def stucco(): t=T(4,4,'#efeae0',.92); t.h+=.02*fbm(60,7,5); t.dirt(.2,39); return t.done(.7)
@tile
def roof(): t=T(6,6,'#a9a69f',.95); n=noise(200,41); t.h+=.02*n; t.c*=(.75+.4*n)[...,None]; t.put((t.x%3<.04),dh=.015,tint=1); t.dirt(.25,43,False); return t.done(.7)
@tile
def asphalt():
    t=T(6,6,'#54555a',.86); n=noise(230,45); b=fbm(3,46); t.h+=.012*n; t.c*=(.72+.42*n+.22*(b-.5))[...,None]; t.r-=.16*np.clip(b-.5,0,1)
    cr=np.abs(fbm(4,51,5)-.5); m=cr<.0032; t.c[m]*=.55; t.h[m]-=.01; p=t.rc(1.1,3.2,2.9,4.6); t.c[p]*=.94; return t.done(.55,.4)
@tile
def sidewalk():
    t=T(4,4,'#bdb6a9',.88); n=noise(180,53); t.h+=.006*n; t.c*=(.88+.18*n)[...,None]
    for i in range(2):
        for j in range(2): t.c[t.rc(i*2,j*2,i*2+2,j*2+2)]*=.94+.1*R.rand()
    m=(t.x%2<.03)|(t.y%2<.03); t.put(m,h=-.02,tint=1); t.c[m]*=.6; t.dirt(.2,55,False); g=R.rand(40,2)*4
    for a,b in g: t.c[np.hypot(t.x-a,t.y-b)<.025]*=.72
    return t.done(.8)
@tile
def sand():
    t=T(5,5,'#e6d5b2',.96); w=fbm(5,57,3); n=noise(240,58); t.h+=.05*fbm(9,59,4)+.012*np.sin((t.y*7+w*9)*2*np.pi/1.0*.4)+.005*n; t.c*=(.86+.13*n+.12*(w-.5))[...,None]; return t.done(.75,.5)
@tile
def grass():
    t=T(4,4,'#5f7d35',.95); n=gf(R.rand(M,M),(5,.8),mode='wrap')+gf(R.rand(M,M),(1.2,3),mode='wrap')*.6; n=(n-n.min())/(n.max()-n.min()); b=fbm(4,61); t.h+=.05*n; t.c*=(.45+1.0*n)[...,None]; t.c=t.c*(1-.25*b[...,None])+C('#8d8a45')*.25*b[...,None]; return t.done(.45,.5)
@tile
def pavers():
    t=T(3,3,'#d3a48b',.8); br=.25; row=np.floor(t.y/br); o=(row%2)*.25; k=np.floor((t.x+o)/.5)%6+row*7; v=np.random.RandomState(3).rand(200)[k.astype(int)%200]; t.c*=(.80+.28*v+.12*(fbm(30,163,4)-.5))[...,None]; ex=np.minimum(np.minimum(t.y%br,br-t.y%br),np.minimum((t.x+o)%.5,.5-(t.x+o)%.5)); t.h+=.006*(v-.5)-.016*np.clip(1-ex/.02,0,1)**.8+.003*fbm(90,63,3); t.c*=(1-.5*np.clip(1-ex/.012,0,1))[...,None]; t.dirt(.14,65,False); return t.done(.8)
def mural(seed,pal,kind):
    im=Image.new('RGB',(M,M),pal[0]); d=ImageDraw.Draw(im); r=np.random.RandomState(seed)
    if kind==0:   # slonce, fale, ptaki - wlasny motyw
        for k in range(9): q=M*(.42-.042*k); d.ellipse([M*.5-q,M*.46-q,M*.5+q,M*.46+q],fill=pal[1+k%3])
        for k in range(8):
            y=M*(.60+.055*k); p=[(x,y+M*.022*np.sin(x/M*2*np.pi*(2+k%3)+k)) for x in range(0,M+16,16)]; d.polygon(p+[(M,M),(0,M)],fill=pal[3+k%4])
        for k in range(7): x,y,s=r.rand()*M,r.rand()*M*.35,M*(.03+.03*r.rand()); d.line([(x-s,y-s*.4),(x-s*.4,y-s*.55),(x,y),(x+s*.4,y-s*.55),(x+s,y-s*.4)],fill='#ffffff',width=9)
    else:
        for k in range(70):
            x,y,s=r.rand()*M,r.rand()*M,M*(.05+.12*r.rand()); c=pal[1+k%(len(pal)-1)]; a=r.randint(4)*90; [d.pieslice([x-s+ox,y-s,x+s+ox,y+s],a,a+180,fill=c) for ox in(-M,0,M)]
            if k%3==0: [d.ellipse([x-s*.35+ox,y-s*.35,x+s*.35+ox,y+s*.35],fill=pal[(k+3)%len(pal)]) for ox in(-M,0,M)]
    t=T(10,6,'#ffffff',.8,0); t.c=np.asarray(im)/255.; t.h+=.02*(((t.y%.4)<.02)|((t.x+(np.floor(t.y/.4)%2)*.4)%.8<.02))*-1; t.c*=(.9+.1*noise(150,seed))[...,None]; t.dirt(.18,seed); return t.done(.6)
@tile
def mural_a(): return mural(71,['#143a52','#ff8a3d','#ffd166','#ef476f','#118ab2','#06a19b','#0b4f6c'],0)
@tile
def mural_b(): return mural(73,['#f4e9d8','#e4572e','#17bebb','#ffc914','#2e282a','#f7a9b8'],1)
@tile
def deck():
    t=T(4,4,'#a98a67',.85); k=np.floor(t.y/.2); v=np.random.RandomState(5).rand(20)[k.astype(int)%20]; g=gf(R.rand(M,M),(1,60),mode='wrap'); g=(g-g.min())/(g.max()-g.min()); t.c*=(.7+.3*v+.25*(g-.5))[...,None]; t.h+=.01*g; t.put((t.y%.2)<.018,h=-.03,tint=1,col='#2f2419'); return t.done(.8)
@tile
def rooftile(): t=T(3,3,'#c0643f',.8); t.h+=.07*np.abs(np.sin(t.x/3*np.pi*12))+.05*((t.y*2.667)%1); k=(np.floor(t.x*4)+13*np.floor(t.y*2.667)).astype(int); t.c*=(.78+.35*np.random.RandomState(6).rand(400)[k%400])[...,None]; t.dirt(.2,75,False); return t.done(.7)
@tile
def glass_gold(): return curtain('#6d6248','#4a4334','g')
@tile
def concrete(): t=T(5,5,'#b7b2a7',.9); t.h+=.012*fbm(40,77,5); t.put((t.x%2.5<.025)|(t.y%2.5<.025),dh=-.02,tint=1); t.dirt(.3,79); return t.done(.7)
from textures_ground import install; install(globals())
def _go(k): np.random.seed(k); return L[k][1]()
with Pool(4) as po: res=po.map(_go,range(len(L)),1)
assert len(res)==24
def save(im,f,q): Image.fromarray((im*255+.5).astype('uint8')).save(f,quality=q,method=4)
if HD:   # 1024 px na warstwe, 4 arkusze po 6 warstw (2x3), zeby telefon zdekodowal je po kolei
    for k,(n,q) in enumerate((('a',84),('n',82),('m',80))):
        for c in range(4): save(np.concatenate([np.concatenate([res[c*6+y*2+x][k] for x in(0,1)],1) for y in range(3)],0),f'{OUT}/hd_{n}{c}.webp',q)
    json.dump([round(r[3][0],4) for r in res],open(OUT+'/hd.json','w')); print(sum(os.path.getsize(f'{OUT}/hd_{n}{c}.webp') for n in 'anm' for c in range(4))); raise SystemExit
for k,(n,q) in enumerate((('a',88),('n',88),('m',80))): save(np.concatenate([r[k] for r in res],0),f'{OUT}/city_{n}.webp',q)
print([os.path.getsize(f'{OUT}/city_{n}.webp') for n in 'anm'])
if os.environ.get('PREV'):
    im=Image.new('RGB',(6*256,4*256))
    for i,r in enumerate(res): im.paste(Image.fromarray((r[0]*255).astype('uint8')).resize((256,256)),(i%6*256,i//6*256))
    im.save(os.environ['PREV']+'/city.jpg')
# woda: okresowa mapa normalnych; chmury: okresowy szum 2-kanalowy
n=512; h=np.zeros((n,n)); y,x=np.mgrid[0:n,0:n]/n; r=np.random.RandomState(8)
for i in range(90):
    k=r.randint(2,30); a=r.normal(0,.9); kx,ky=int(round(k*np.cos(a))),int(round(k*np.sin(a))); h+=np.sin(2*np.pi*(kx*x+ky*y)+r.rand()*6.28)/(np.hypot(kx,ky)+1)**1.25
gx=(np.roll(h,-1,1)-np.roll(h,1,1))*n/60; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*n/60; l=np.sqrt(gx**2+gy**2+1); Image.fromarray(((np.stack([-gx/l,-gy/l,1/l],-1)*.5+.5)*255).astype('uint8')).save(OUT+'/water_n.webp',quality=90)
c=np.stack([sum(noise(3*2**i,90+i,512)*.55**i for i in range(6))/2.1,sum(noise(5*2**i,120+i,512)*.6**i for i in range(6))/2.3,noise(60,140,512)],-1); c=(c-c.min((0,1)))/(c.max((0,1))-c.min((0,1))); Image.fromarray((c*255).astype('uint8')).save(OUT+'/clouds.webp',quality=92)
