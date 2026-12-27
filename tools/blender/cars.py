"""Pojazdy (bpy + numpy): nadwozie = loft z krzywych, wspolny atlas (gora: bok/dach, dol: przod | tyl). Wlasne, fikcyjne modele."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import PchipInterpolator as P
from PIL import Image
OUT=sys.argv[1]; ONLY=sys.argv[2:]; os.makedirs(OUT,exist_ok=True)
# x: przod dodatni [m]; wszystkie profile jako listy (x, wartosc)
C={
'sport':dict(L=4.5,wr=.34,wb=1.32,wbr=-1.33,top=[(-2.25,.86),(-1.9,.93),(-1.2,1.0),(-.55,1.14),(-.1,1.17),(.3,1.12),(1.12,.82),(1.7,.71),(2.1,.57),(2.25,.47)],
  sh=[(-2.25,.84),(-1.6,.9),(-.9,.84),(.2,.76),(1.25,.81),(1.8,.70),(2.25,.46)],bot=[(-2.25,.34),(-1.9,.17),(1.9,.13),(2.25,.17)],w=[(-2.25,.80),(-2.05,.94),(-1.3,1.0),(-.2,.955),(1.2,.98),(1.9,.92),(2.15,.78),(2.25,.62)],roof=.62,
  ws=(.34,1.10),rg=(-1.45,-.5),win=(-.95,.92),bp=None,doors=[-.62,.72],hl='slim',tl='bar',vent=True),
'muscle':dict(L=4.8,wr=.35,wb=1.45,wbr=-1.4,top=[(-2.4,.94),(-2.2,1.0),(-1.75,1.03),(-.95,1.30),(-.5,1.37),(0,1.36),(.72,1.0),(1.3,.96),(2.2,.86),(2.4,.74)],
  sh=[(-2.4,.92),(-1.6,.98),(-.6,.9),(.6,.9),(1.6,.88),(2.2,.8),(2.4,.7)],bot=[(-2.4,.36),(-2.1,.22),(2.1,.19),(2.4,.24)],w=[(-2.4,.86),(-2.25,.93),(-1.4,.98),(-.2,.945),(1.4,.96),(2.15,.92),(2.32,.85),(2.4,.76)],roof=.63,
  ws=(-.02,.70),rg=(-1.72,-.95),win=(-1.35,.55),bp=-.55,doors=[-.62,.66],hl='quad',tl='triple',vent=False),
'sedan':dict(L=4.85,wr=.345,wb=1.45,wbr=-1.42,top=[(-2.42,.98),(-2.25,1.05),(-1.8,1.09),(-1.0,1.39),(-.4,1.47),(.2,1.45),(1.0,1.05),(1.5,.98),(2.25,.8),(2.42,.68)],
  sh=[(-2.42,.94),(-1.6,1.0),(-.4,.95),(.9,.93),(1.7,.86),(2.25,.74),(2.42,.62)],bot=[(-2.42,.36),(-2.15,.22),(2.15,.19),(2.42,.24)],w=[(-2.42,.82),(-2.25,.90),(-1.4,.935),(0,.93),(1.4,.93),(2.1,.87),(2.32,.76),(2.42,.62)],roof=.62,
  ws=(.24,.98),rg=(-1.75,-1.0),win=(-1.5,.82),bp=-.22,doors=[-1.12,-.2,.86],hl='sweep',tl='wide',vent=False),
'suv':dict(L=4.75,wr=.40,wb=1.42,wbr=-1.42,top=[(-2.37,1.2),(-2.28,1.5),(-2.1,1.7),(-1.2,1.77),(0,1.76),(.35,1.7),(1.0,1.18),(1.5,1.12),(2.2,.98),(2.37,.82)],
  sh=[(-2.37,1.05),(-1.6,1.12),(0,1.08),(1.0,1.07),(1.8,1.0),(2.2,.9),(2.37,.76)],bot=[(-2.37,.46),(-2.15,.32),(2.1,.28),(2.37,.36)],w=[(-2.37,.84),(-2.25,.93),(-1.4,.975),(0,.96),(1.4,.97),(2.1,.93),(2.3,.84),(2.37,.74)],roof=.74,
  ws=(.34,.99),rg=(-2.34,-2.12),win=(-2.0,.85),bp=-.2,bp2=-1.15,doors=[-1.12,-.18,.88],hl='block',tl='vert',vent=False,clad=True),
'pickup':dict(L=5.6,wr=.41,wb=1.75,wbr=-1.75,top=[(-2.8,1.1),(-2.7,1.12),(-1.0,1.13),(-.98,1.2),(-.82,1.72),(-.5,1.82),(.3,1.81),(.6,1.72),(1.2,1.22),(1.7,1.16),(2.6,1.04),(2.8,.9)],
  sh=[(-2.8,1.06),(-1,1.09),(1.2,1.10),(2.2,1.06),(2.6,.98),(2.8,.86)],bot=[(-2.8,.52),(-2.5,.4),(2.5,.36),(2.8,.42)],w=[(-2.8,.93),(-2.7,.97),(-1.7,.99),(0,.97),(1.7,.99),(2.5,.96),(2.74,.88),(2.8,.8)],roof=.75,
  ws=(.62,1.18),rg=(-.99,-.8),win=(-.74,1.02),bp=.12,doors=[-.72,.14,1.08],hl='block',tl='vert',vent=False,clad=True,bed=True),
'hatch':dict(L=4.05,wr=.33,wb=1.27,wbr=-1.25,top=[(-2.02,1.0),(-1.95,1.18),(-1.6,1.42),(-.8,1.52),(0,1.51),(.25,1.47),(.98,1.08),(1.4,1.0),(1.9,.84),(2.02,.72)],
  sh=[(-2.02,.94),(-1.4,1.0),(-.2,.96),(.9,.95),(1.5,.88),(1.9,.76),(2.02,.64)],bot=[(-2.02,.38),(-1.8,.24),(1.8,.2),(2.02,.26)],w=[(-2.02,.78),(-1.9,.87),(-1.2,.90),(0,.89),(1.25,.90),(1.8,.84),(1.95,.74),(2.02,.62)],roof=.64,
  ws=(.27,.95),rg=(-1.93,-1.55),win=(-1.62,.80),bp=-.35,doors=[-.42,.84],hl='sweep',tl='vert',vent=False),
'van':dict(L=5.6,wr=.36,wb=1.85,wbr=-1.75,top=[(-2.8,2.2),(-2.74,2.36),(-2.5,2.42),(0,2.44),(1.15,2.40),(1.4,2.28),(2.2,1.36),(2.5,1.22),(2.74,1.06),(2.8,.94)],
  sh=[(-2.8,1.16),(-1,1.18),(1.2,1.16),(2.2,1.14),(2.5,1.06),(2.8,.84)],bot=[(-2.8,.44),(-2.5,.32),(2.5,.28),(2.8,.34)],w=[(-2.8,.96),(-2.7,.99),(-1.7,1.0),(0,1.0),(1.8,1.0),(2.5,.95),(2.74,.85),(2.8,.76)],roof=.86,
  ws=(1.40,2.18),rg=(-2.79,-2.72),win=(.95,2.0),bp=None,doors=[-.9,.85,1.95],hl='block',tl='vert',vent=False,clad=True,fy=1.1,fz=2.6),
'bus':dict(L=10.6,wr=.48,wb=3.2,wbr=-3.1,top=[(-5.3,2.75),(-5.22,2.95),(-5.0,3.02),(0,3.04),(4.9,3.02),(5.12,2.9),(5.24,2.3),(5.3,1.6)],
  sh=[(-5.3,1.22),(0,1.24),(5.0,1.22),(5.3,1.05)],bot=[(-5.3,.46),(-5.1,.34),(5.1,.32),(5.3,.38)],w=[(-5.3,1.16),(-5.2,1.22),(-4,1.25),(4,1.25),(5.1,1.22),(5.24,1.15),(5.3,1.06)],roof=.94,
  ws=(5.0,5.29),rg=(-5.295,-5.27),win=(-4.95,5.0),bp=None,bps=[-3.6,-2.2,-.8,.6,2.0,3.4],doors=[-1.0,0.4,3.55,4.85],hl='block',tl='vert',vent=False,fy=1.35,fz=3.2,bus=True),
}
SK=np.array([0,.08,.13,.22,.36,.44,.475,.70,.79,1.0])
def loft(c):
    f={k:P(*np.array(c[k]).T) for k in ('top','sh','bot','w')}
    def sec(x,s):
        """x,(n) s(n) -> y,z"""
        w,zb,sh,tp=[f[k](x) for k in ('w','bot','sh','top')]; g=np.clip((tp-sh)/.38,0,1); g=g*g*(3-2*g); h=sh-zb
        yr=w*(.74*(1-g)+c['roof']*g); d=np.maximum(tp-sh,0)
        K=[(0*w,zb),(.80*w,zb),(.945*w,zb+.055),(.985*w,zb+.34*h),(w,zb+.82*h),(.965*w,sh),(.885*w,sh+.016),(yr,sh+d*(.80+.10*g)+.012),(yr*.84,sh+d*.965+.014),(0*w,tp+.02)]
        Y=np.array([k[0]*np.ones_like(x) for k in K]); Z=np.array([k[1]*np.ones_like(x) for k in K])
        i=np.clip(np.searchsorted(SK,s,'right')-1,0,8); t=(s-SK[i])/(SK[i+1]-SK[i]); j=np.arange(len(x))
        # Catmull-like wygladzanie: pochodne ograniczone
        def interp(A):
            dl=np.diff(A,axis=0)/np.diff(SK)[:,None]; m=np.zeros_like(A); m[1:-1]=(dl[:-1]*np.diff(SK)[1:,None]+dl[1:]*np.diff(SK)[:-1,None])/(SK[2:]-SK[:-2])[:,None]; m[0]=dl[0]; m[-1]=0 if A is Z else dl[-1]
            m[5]=m[5]*.6
            a,b=A[i,j],A[i+1,j]; hh=SK[i+1]-SK[i]; ma,mb=m[i,j]*hh,m[i+1,j]*hh
            sg=b-a; lim=3*np.abs(sg)+.012; ma=np.clip(ma,-lim,lim); mb=np.clip(mb,-lim,lim)
            return (2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*ma+(-2*t**3+3*t**2)*b+(t**3-t**2)*mb
        return np.maximum(interp(Y),0),interp(Z)
    return sec,f
R=dict(sport=.345,muscle=.35,sedan=.335,suv=.385,pickup=.41,hatch=.33,van=.36,bus=.48)
def paint(name,c,sec,f):
    """zwraca albedo+maska lakieru (RGBA) oraz ORM: R=emisja(0 brak,.33 stop,.66 przod,1 kierunek) G=roughness B=metal"""
    SS=2; HG={}; W,H=1024*SS,512*SS; L=c['L']/2
    def fill(x,y,z,s,view):
        n=x.shape; A=np.zeros(n+(3,))+.07; mask=np.ones(n); ro=np.zeros(n)+.28; me=np.zeros(n); em=np.zeros(n); ay=np.abs(y); hg=np.zeros(n); HG[view]=hg
        def put(m,col,r=.4,mt=0,e=0,p=0):
            A[m]=col; mask[m]=p; ro[m]=r; me[m]=mt; em[m]=e; hg[m]=-.45 if r>.3 else -.22
        sh,tp,bt,w=f['sh'](x),f['top'](x),f['bot'](x),f['w'](x)
        def line(m): A[m]=.12; mask[m]=.0; ro[m]=.8; hg[m]=-1.
        rad=R[name]; gl=(.018,.022,.026); blk=(.035,.035,.038)
        put(z<bt+.07,blk,.75)
        if c.get('clad'):
            for wx in (c['wb'],c['wbr']): put((view=='m')&(np.hypot(x-wx,z-rad)<rad+.15)&(z<sh-.12)&(s<.44),(.05,.05,.052),.8)
            put((z<bt+.16)&(s<.5),(.05,.05,.052),.8)
        if view=='m':
            side=(s>.1)&(s<.44)
            for dx in c['doors']:
                k=dx+.10*np.clip((sh-z)/.6,-.2,1)*(1 if dx>0 else -.6); line(side&(np.abs(x-k)<.006)&(z>bt+.13))
            d0,d1=min(c['doors']),max(c['doors']); line(side&(np.abs(z-bt-.135)<.005)&(x>d0-.05)&(x<d1+.08))
            for dx in c['doors'][:-1]: put((np.abs(z-(sh-.13))<.014)&(np.abs(x-dx-.17)<.085)&side,(.03,.03,.03) if name!='muscle' else (.75,.75,.76),.25,0 if name!='muscle' else 1)
            if c['vent']: put((s>.2)&(s<.40)&(x>-1.02+.35*(z-.4))&(x<-.72+.35*(z-.4))&(z>bt+.2),(.015,.015,.017),.7)
            # maska / klapa
            hx=c['ws'][1]
            line((s>.70)&(np.abs(x-(hx+.10))<.006)&(ay<.7)); line((s>.5)&(np.abs(ay-(.72*w))<.006)&(x>hx+.1)&(x<L-.2))
            if name=='muscle':
                put((s>.9)&(ay<.30)&(ay>.10)&(x>hx+.55)&(x<hx+.95),(.02,.02,.02),.6)
            if not c.get('bed'): line((s>.55)&(np.abs(x-(c['rg'][0]-.03))<.006)&(ay<.72*w))
            # szyby: czarna ramka (ceramika) + szklo
            t=(s-.475)/(.70-.475); a0,a1=c['win']; slA=c['ws'][1]-c['ws'][0]; slC=c['rg'][1]-c['rg'][0]
            xa=a1-(slA*.86)*np.clip(t,0,1); xc=a0+(slC*.62)*np.clip(t,0,1)
            wmask=(t>.05)&(t<.95)&(x<xa)&(x>xc); put(wmask,(.012,.012,.013),.35)
            g=(t>.10)&(t<.90)&(x<xa-.035)&(x>xc+.035)
            for b in (c['bp'],c.get('bp2'),*c.get('bps',())):
                if b is not None: g&=np.abs(x-b)>.04
            put(g,gl,.03)
            if c.get('bus'):
                put(side&(np.abs(z-(sh-.22))<.05),(.93,.93,.9),.3); put(side&(np.abs(z-(sh-.36))<.02),(.95,.55,.08),.3)
            put((np.abs(t-.03)<.022)&(x<a1)&(x>a0),(.7,.7,.72) if name in('sedan','muscle') else (.03,.03,.03),.2,1 if name in('sedan','muscle') else 0)
            # szyba czolowa i tylna
            for (x0,x1) in (c['ws'],c['rg']):
                m=(s>.735)&(x>x0)&(x<x1); put(m,(.012,.012,.013),.3); put((s>.765)&(x>x0+.045)&(x<x1-.04),gl,.03)
            if c['vent']:
                for k in range(5): put((s>.85)&(np.abs(x-(-1.55-.09*k))<.022)&(ay<.5),(.015,.015,.016),.7)
            if name in('suv','sedan'): put((s>.82)&(x>c['rg'][1]+.35)&(x<c['ws'][0]-.25)&(ay<.42),gl,.05)
            if c.get('bed'): put((s>.72)&(x<-1.0),(.06,.06,.06),.85)
        fr=(view=='f')|((view=='m')&(x>L-.62)); rr=(view=='r')|((view=='m')&(x<-L+.5))
        zt=f['top'](np.array([L-.18]))[0]; ztr=f['sh'](np.array([-L+.12]))[0]; wf=f['w'](np.array([L-.2]))[0]; wr=f['w'](np.array([-L+.15]))[0]
        if fr.any():
            zb=f['bot'](np.array([L-.1]))[0]; q=(z-zb)/(zt-zb)
            white=(.92,.93,.95)
            if c['hl']=='slim': hl=(ay>.46)&(np.abs(z-(zt-.10+ .22*(ay-.7)))<.036); dr=hl
            elif c['hl']=='quad': hl=(np.hypot(ay-.70,z-(zt-.13))<.075)|(np.hypot(ay-.52,z-(zt-.13))<.075); dr=(ay>.42)&(np.abs(z-(zt-.13))<.09)
            elif c['hl']=='sweep': hl=(ay>.45)&(np.abs(z-(zt-.14+.12*(ay-.6)))<.045); dr=(ay>.42)&(np.abs(z-(zt-.14+.12*(ay-.6)))<.065)
            else: hl=(ay>.56)&(np.abs(z-(zt-.17))<.07); dr=(ay>.53)&(np.abs(z-(zt-.17))<.095)
            low=fr&(x>L-.30) if view=='m' else fr
            if c['hl'] in('slim',): gr=(q>.10)&(q<.42)&(ay<.80)&~((ay>.36)&(ay<.42)); 
            elif c['hl']=='quad': gr=(np.abs(z-(zt-.13))<.10)&(ay<.42)|((q>.12)&(q<.36)&(ay<.62))
            elif c['hl']=='sweep': gr=(q>.40)&(q<.80)&(ay<.40)|((q>.10)&(q<.30)&(ay<.66))
            else: gr=(q>.42)&(q<.86)&(ay<.52)|((q>.10)&(q<.28)&(ay<.6))
            put(low&gr,(.02,.02,.022),.55); mesh=(np.sin(z*230)>.55)|(np.sin(y*230)>.75); put(low&gr&mesh,(.09,.09,.095),.35,.6)
            put(low&dr,(.03,.03,.035),.2); put(low&hl,white,.08,0,.66)
            put(low&(ay<.26)&(np.abs(z-(zb+.20*(zt-zb)+.03))<.055),(.88,.88,.84),.5)
        if rr.any():
            zb=f['bot'](np.array([-L+.1]))[0]; red=(.55,.012,.01); low=rr&(x<-L+.30) if view=='m' else rr; up=ztr-.13
            if c['tl']=='bar': tl=np.abs(z-up)<.022; bk=(np.abs(z-up)<.055)
            elif c['tl']=='triple': tl=(np.abs(z-up)<.06)&(((ay-.40)%.15)<.115)&(ay>.40)&(ay<.85); bk=(np.abs(z-up)<.085)
            elif c['tl']=='wide': tl=(ay>.40)&(np.abs(z-up-.02*(ay))<.055); bk=(ay>.38)&(np.abs(z-up-.02*ay)<.065)
            else: tl=(ay>.70)&(np.abs(z-(ztr-.12))<.17); bk=(ay>.68)&(np.abs(z-(ztr-.12))<.185)
            put(low&bk,(.02,.02,.02),.25); put(low&tl,red,.12,0,.33)
            put(low&(z<zb+.20),(.03,.03,.032),.7); put(low&(ay<.26)&(np.abs(z-(zb+(.42 if c['tl']!='bar' else .30)*(ztr-zb)))<.06),(.88,.88,.84),.5)
            line(low&(np.abs(z-(zb+.23*(ztr-zb)+.06))<.005)); 
            if view=='r' and c['tl']=='vert' and not c.get('bed'): put((z>ztr+.06)&(z<f['top'](np.array([-L+.3]))[0]-.1)&(ay<.62),gl,.04)
            for ex in (.55,): put(low&(np.hypot(ay-ex,z-(zb+.11))<.045),(.5,.5,.52),.25,1); put(low&(np.hypot(ay-ex,z-(zb+.11))<.034),(.01,.01,.01),.9)
        return np.concatenate([A,mask[...,None]],-1),np.stack([em,ro,me],-1)
    u,v=np.meshgrid((np.arange(W)+.5)/W,(np.arange(H)+.5)/H); x=(u*2-1)*L; s=1-v
    y,z=sec(x.ravel(),s.ravel()); m1=fill(x,y.reshape(x.shape),z.reshape(x.shape),s,'m')
    yy,zz=np.meshgrid((np.arange(H)+.5)/H*c.get('fy',1.05),c.get('fz',1.85)*(1-(np.arange(H)+.5)/H))
    fx=fill(np.full(yy.shape,L-.05),yy,zz,np.full(yy.shape,.3),'f'); rx=fill(np.full(yy.shape,-L+.05),yy,zz,np.full(yy.shape,.3),'r')
    if name=='bus':   # szyba czolowa autobusu maluje sie w rzucie przednim, nad nia tablica kierunkowa
        for vw in (fx,rx):
            A,O=vw; m=(zz>1.32)&(zz<2.62)&(yy<1.10); A[m]=(.012,.012,.013,0); O[m]=(0,.3,0); m=(zz>1.38)&(zz<2.56)&(yy<1.05)&(yy>.02); A[m]=(.018,.022,.026,0); O[m]=(0,.03,0)
        A,O=fx; m=(zz>2.66)&(zz<2.88)&(yy<.75); A[m]=(.02,.02,.02,0); O[m]=(0,.4,0); m&=(np.abs(zz-2.77)<.06)&(np.sin(yy*46)>-.3); A[m]=(1,.6,.1,0); O[m]=(.66,.4,0)
    if name=='van':
        A,O=rx; m=(zz>1.36)&(zz<2.1)&(yy<.78)&(yy>.05); A[m]=(.018,.022,.026,0); O[m]=(0,.04,0); m=(yy<.012)&(zz>.5); A[m]=(.05,.05,.05,0)
    res=[]
    for k in (0,1):
        im=np.concatenate([m1[k],np.concatenate([fx[k],rx[k]],1)],0); n=im.shape[2]
        im=im.reshape(1024,SS,1024,SS,n).mean((1,3)); res.append(im)
    from scipy.ndimage import gaussian_filter as gf
    hh=np.concatenate([HG['m'],np.concatenate([HG['f'],HG['r']],1)],0); hh=gf(hh,1.6)+.35*gf(hh,5); gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*1.5; gy=(np.roll(hh,1,0)-np.roll(hh,-1,0))*1.5; ln=np.sqrt(gx**2+gy**2+1); nm=np.stack([-gx/ln,-gy/ln,1/ln],-1).reshape(1024,SS,1024,SS,3).mean((1,3)); Image.fromarray(((nm*.5+.5)*255).clip(0,255).astype('uint8')).save(f'{OUT}/{name}_n.webp',quality=88)
    res[0][-6:,-6:]=(.02,.02,.022,0); res[1][-6:,-6:]=(0,.85,0)   # czarny texel
    res[0][-6:,-14:-8]=(.62,.62,.64,0); res[1][-6:,-14:-8]=(0,.22,1)  # chrom
    a=res[0]; a[...,:3]=np.clip(a[...,:3],0,1)**(1/2.2)
    # maska w B: 0 = zwykly, .5 = metal, 1 = lakier
    res[1][...,2]=np.where(a[...,3]>res[1][...,2]*.5,.5+.5*a[...,3],res[1][...,2]*.5)*(np.maximum(a[...,3],res[1][...,2])>.02)
    Image.fromarray((a[...,:3]*255).astype('uint8')).save(f'{OUT}/{name}.webp',quality=90,method=6)
    Image.fromarray((np.clip(res[1],0,1)*255).astype('uint8')).save(f'{OUT}/{name}_m.webp',quality=92,method=6)
BLK=(1021.5/1024,1-1021.5/1024); CHR=(1013/1024,1-1021.5/1024)
def bodymesh(name,c,sec,nx,ss):
    L=c['L']/2; t=np.linspace(-1,1,nx); x=np.sign(t)*(1-(1-np.abs(t))**1.45)*L  # gesciej na koncach
    x=np.unique(np.concatenate([x,[c['ws'][0],c['ws'][1],c['rg'][0],c['rg'][1]]]))
    ns=len(ss); vs=[];fs=[]
    for xx in x:
        y,z=sec(np.full(ns,xx),ss); vs+= [(xx,a,b) for a,b in zip(y,z)]
        vs+= [(xx,-a,b) for a,b in zip(y[1:-1],z[1:-1])]
    n2=2*ns-2
    def ring(i,k): # k dookola
        return i*n2+(k if k<ns else ns+(2*ns-2-k)-1)
    for i in range(len(x)-1):
        for k in range(n2): fs.append((ring(i,k),ring(i,(k+1)%n2),ring(i+1,(k+1)%n2),ring(i+1,k)))
    fs.append(tuple(ring(0,k) for k in range(n2))[::-1]); fs.append(tuple(ring(len(x)-1,k) for k in range(n2)))
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); return ob
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def fixn(ob):
    active(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
def cut(ob,cutter):
    m=ob.modifiers.new('b','BOOLEAN'); m.operation='DIFFERENCE'; m.object=cutter; m.solver='EXACT'; active(ob); bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(cutter)
def solid(bmf,uv,name):
    bm=bmesh.new(); bmf(bm); me=bpy.data.meshes.new(name); lay=bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        f.smooth=True
        for l in f.loops: l[lay].uv=uv
    bm.to_mesh(me); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def ell(c,r,uv,seg=10): 
    from mathutils import Matrix
    return solid(lambda bm:bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=6,radius=1,matrix=Matrix.Translation(c)@Matrix.Diagonal((*r,1))),uv,'e')
def box(c,r,uv):
    from mathutils import Matrix
    return solid(lambda bm:bmesh.ops.create_cube(bm,size=2,matrix=Matrix.Translation(c)@Matrix.Diagonal((*r,1))),uv,'b')
PNT=(.5,1-.5*(1-.30))  # lakier na drzwiach: s=.30
def car(name,c,lod):
    bpy.ops.wm.read_factory_settings(use_empty=True); sec,f=loft(c)
    ss=[0,.08,.105,.13,.15,.18,.22,.26,.31,.36,.40,.425,.438,.446,.46,.475,.50,.54,.59,.64,.675,.70,.72,.74,.765,.79,.84,.89,.95,1.] if lod==0 else [0,.08,.13,.22,.36,.44,.475,.70,.79,1.]
    ob=bodymesh(name,c,sec,70 if lod==0 else 15,np.array(ss)); fixn(ob); r=R[name]; L=c['L']/2
    nb=len(ob.data.polygons)
    for wx in (c['wb'],c['wbr']):
        for sd in (1,-1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=44 if lod==0 else 10,radius=r+.055,depth=.42,location=(wx,sd*(f['w'](wx)-.10),r+.01),rotation=(math.pi/2,0,0)); cut(ob,bpy.context.object)
    if c.get('bed'):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(-1.86,0,1.12),scale=(1.62,1.62,.9)); cut(ob,bpy.context.object)
    me=ob.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    lay=me.uv_layers.new(name='UVMap'); uv=np.zeros((len(me.loops),2)); xs=np.linspace(0,1,400)
    for p in me.polygons:
        n=p.normal; ctr=p.center; vv=[me.vertices[i].co for i in p.vertices]
        arch=False
        for wx in (c['wb'],c['wbr']):
            if all(abs(math.hypot(q.x-wx,q.z-r-.01)-(r+.055))<.012 for q in vv) and abs(n.y)<.2: arch=True
            if abs(abs(ctr.y)-(f['w'](wx)-.31))<.02 and abs(n.y)>.95 and math.hypot(ctr.x-wx,ctr.z-r)<r: arch=True
        bed=c.get('bed') and -2.68<ctr.x<-1.04 and abs(ctr.y)<.82 and .6<ctr.z<1.16 and all(q.z<1.17 for q in vv) and (abs(n.z)>.9 and ctr.z<.7 or abs(n.z)<.3)
        for li in p.loop_indices:
            q=me.vertices[me.loops[li].vertex_index].co
            if arch or bed: uv[li]=BLK; continue
            if n.x>.72 and ctr.x>L-.5: uv[li]=(abs(q.y)/c.get('fy',1.05)*.5,q.z/c.get('fz',1.85)*.5); continue
            if n.x<-.72 and ctr.x<-L+.5: uv[li]=(.5+abs(q.y)/c.get('fy',1.05)*.5,q.z/c.get('fz',1.85)*.5); continue
            # odwrotnosc: s z polozenia
            yy,zz=sec(np.full(400,min(max(q.x,-L),L)),xs); k=np.argmin((yy-abs(q.y))**2+(zz-q.z)**2); uv[li]=((q.x/L+1)/2,.5+.5*min(max(xs[k],.002),.998))
    lay.data.foreach_set('uv',uv.astype('f4').ravel()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    ex=[]
    if lod==0:
        mx=c['win'][1]-.12; mz=float(f['sh'](mx))+.09; my=float(f['w'](mx))
        for sd in (1,-1):
            ex.append(ell((mx,sd*(my+.07),mz),(.075,.12,.075),PNT)); ex.append(box((mx-.055,sd*(my+.07),mz),(.012,.095,.052),CHR)); ex.append(box((mx+.02,sd*(my-.04),mz-.05),(.03,.06,.015),BLK))
        # podwozie/oski
        for wx in (c['wb'],c['wbr']): ex.append(box((wx,0,r),(.05,.62,.05),BLK))
        if name=='sport':
            ex.append(box((-L+.22,0,1.06),(.13,.80,.014),PNT)); [ex.append(box((-L+.28,sd*.55,.97),(.05,.015,.10),BLK)) for sd in (1,-1)]
            ex.append(box((L-.14,0,.15),(.16,.72,.012),BLK))
        if name=='muscle': ex.append(box((-L+.16,0,1.04),(.09,.80,.018),PNT)); ex.append(box((1.35,0,.985),(.36,.24,.025),PNT))
        if name=='suv': [ex.append(box((-.8,sd*.60,1.80),(.95,.018,.016),BLK)) for sd in (1,-1)]
        if name=='pickup': ex.append(box((L+.0,0,.52),(.05,.80,.07),CHR)); ex.append(box((-L-.0,0,.56),(.06,.82,.06),CHR))
    active(ob); [e.select_set(True) for e in ex]
    if ex: bpy.ops.object.join()
    ob.name=name+('_lod' if lod else '')
    bpy.ops.object.modifier_add(type='TRIANGULATE'); bpy.ops.object.modifier_apply(modifier=ob.modifiers[-1].name)
    # AO na wierzcholkach
    bm=bmesh.new(); bm.from_mesh(ob.data); bv=BVHTree.FromBMesh(bm); rg=np.random.RandomState(1); dirs=rg.normal(size=(40,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]
    col=ob.data.color_attributes.new('Color','BYTE_COLOR','POINT'); ob.data.color_attributes.active_color=col
    nrm=[v.normal.copy() for v in ob.data.vertices]
    for v in ob.data.vertices:
        h=0;t=0
        for d in dirs:
            d=Vector(d)
            if d.dot(nrm[v.index])<0: d=-d
            w=d.dot(nrm[v.index]); t+=w; o=v.co+nrm[v.index]*.012+d*.01; hit=bv.ray_cast(o,d,1.2)
            if hit[0] is not None: h+=w*(1-hit[3]/1.2)
            elif d.z<-.01 and o.z/-d.z<1.6: h+=w*(1-(o.z/-d.z)/1.6)*.9
        a=1-min(.92,h/max(t,1e-4)); col.data[v.index].color_srgb=(a,a,a,1)
    bm.free(); print(name,lod,'tris',len(ob.data.polygons)); return ob
def wheel(kind):
    """felga + opona, os Y, promien 1, szer 0.6; kolory przez vertex color (alfa=metalicznosc)"""
    V=[];Fc=[];Cl=[]
    def lathe(prof,col,n=40):
        b=len(V)
        for k in range(n):
            a=k/n*2*math.pi
            for (r,y) in prof: V.append((r*math.cos(a),y,r*math.sin(a))); Cl.append(col)
        m=len(prof)
        for k in range(n):
            for i in range(m-1): Fc.append((b+k*m+i,b+k*m+i+1,b+((k+1)%n)*m+i+1,b+((k+1)%n)*m+i))
    tire=(.022,.022,.024,0); rim=(.62,.63,.66,1) if kind!='dark' else (.05,.05,.055,1)
    lathe([(.70,-.30),(.93,-.30),(.985,-.24),(1.0,-.12),(1.0,.12),(.985,.24),(.93,.30),(.72,.31)],tire)
    lathe([(.72,.31),(.70,.29),(.66,.20),(.655,-.25)],rim); lathe([(.655,-.05),(.0,-.05)],(.03,.03,.03,0),20); lathe([(.46,.02),(.46,.05),(.12,.05)],(.30,.30,.31,1),24)
    n=5 if kind=='five' else 10
    for k in range(n):
        for dbl in ((-.11,.11) if kind=='five' else (0,)):
            a=k/n*2*math.pi; b=len(V); w0,w1=(.055,.05) if kind=='five' else (.05,.035)
            for (r,w,y) in ((.10,w0,.26),(.40,w0,.24),(.69,w1,.28)):
                aa=a+dbl*(r-.1)/.6*1.15
                for sw,yy in ((-1,y-.07),(-.6,y),(.6,y),(1,y-.07)):
                    V.append((r*math.cos(aa)-sw*w*math.sin(aa),yy,r*math.sin(aa)+sw*w*math.cos(aa))); Cl.append(rim)
            for i in range(2):
                for j in range(3): Fc.append((b+i*4+j,b+i*4+j+1,b+i*4+j+5,b+i*4+j+4))
    lathe([(.14,.20),(.13,.29),(.0,.30)],rim,12)
    me=bpy.data.meshes.new('wheel_'+kind); me.from_pydata(V,[],Fc); me.update(); o=bpy.data.objects.new('wheel_'+kind,me); bpy.context.collection.objects.link(o)
    ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ca
    for i,cl in enumerate(Cl): ca.data[i].color=cl
    fixn(o); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); active(o); bpy.ops.object.shade_smooth_by_angle(angle=.7) if hasattr(bpy.ops.object,'shade_smooth_by_angle') else None
    return o
def export(path):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_materials='NONE',export_animations=False,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
def preview(ob,name,c):
    s=bpy.context.scene; mt=bpy.data.materials.new('m'); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; L=nt.links.new
    i=nt.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(f'{OUT}/{name}.webp')); j=nt.nodes.new('ShaderNodeTexImage'); j.image=bpy.data.images.load(os.path.abspath(f'{OUT}/{name}_m.webp')); j.image.colorspace_settings.name='Non-Color'
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[7].default_value=dict(sport=(.85,.18,.02,1),muscle=(.5,.01,.02,1),hatch=(.75,.6,.05,1),van=(.8,.8,.78,1),bus=(.02,.32,.34,1),sedan=(.05,.12,.25,1),suv=(.7,.7,.68,1),pickup=(.02,.2,.22,1))[name]
    L(i.outputs[1],mx.inputs[0]); L(i.outputs[0],mx.inputs[6]); L(mx.outputs[2],b.inputs['Base Color']); sp=nt.nodes.new('ShaderNodeSeparateColor'); L(j.outputs[0],sp.inputs[0]); L(sp.outputs[1],b.inputs['Roughness']); L(sp.outputs[2],b.inputs['Metallic'])
    ob.data.materials.clear(); ob.data.materials.append(mt); wo=wheel('five'); wm=bpy.data.materials.new('w'); wm.use_nodes=True; vc=wm.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'; wb=wm.node_tree.nodes['Principled BSDF']; wm.node_tree.links.new(vc.outputs[0],wb.inputs['Base Color']); wm.node_tree.links.new(vc.outputs[1],wb.inputs['Metallic']); wb.inputs['Roughness'].default_value=.35; wo.data.materials.append(wm)
    sec,f=loft(c); r=R[name]
    for wx in (c['wb'],c['wbr']):
        for sd in (1,-1):
            o=wo.copy(); s.collection.objects.link(o); o.location=(wx,sd*(f['w'](wx)-.13),r); o.scale=(r,r*.72,r); o.rotation_euler=(0,0,0 if sd>0 else math.pi)
    bpy.data.objects.remove(wo)
    bpy.ops.mesh.primitive_plane_add(size=60); g=bpy.data.materials.new('g'); g.use_nodes=True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.2,.2,.2,1); bpy.context.object.data.materials.append(g)
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; e=w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(os.environ['S']+'/npm/hdri/venice.exr'); w.node_tree.links.new(e.outputs[0],w.node_tree.nodes['Background'].inputs[0])
    s.render.engine='CYCLES'; s.cycles.samples=16; s.cycles.use_denoising=False; s.render.resolution_x=560; s.render.resolution_y=330
    for k,(a,h,dst) in enumerate(((.65,1.25,7.2),(math.pi-.6,1.6,7.4))):
        cd=bpy.data.cameras.new('c'); cd.lens=45; co=bpy.data.objects.new('c',cd); s.collection.objects.link(co); co.location=(dst*c['L']/4.8*math.cos(a),-dst*c['L']/4.8*math.sin(a),h); co.rotation_euler=(Vector((0,0,.62))-co.location).to_track_quat('-Z','Y').to_euler(); s.camera=co; s.render.filepath=f'{os.environ["PREV"]}/car_{name}_{k}.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    for n,c in C.items():
        if ONLY and n not in ONLY: continue
        sec,f=loft(c); paint(n,c,sec,f)
        ob=car(n,c,1); export(f'{OUT}/{n}_lod.glb'); ob=car(n,c,0); export(f'{OUT}/{n}.glb')
        print(n,os.path.getsize(f'{OUT}/{n}.glb'),flush=True)
        if os.environ.get('PREV'): preview(ob,n,c)
    if not ONLY or 'wheels' in ONLY:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for k in ('five','ten','dark'): wheel(k)
        export(f'{OUT}/wheels.glb')
