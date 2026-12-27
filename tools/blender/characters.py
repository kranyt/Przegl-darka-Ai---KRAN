"""Postacie dla gry Mango Coast (bpy). Baza: MakeHuman (CC0) -> morph, ubrania, atlas, rig, decimate -> GLB.
Uzycie: python characters.py OUT_DIR [nazwa...]   (env: MHDATA = paczka makehuman-data/public/data, MPFB = repo mpfb2)"""
import bpy, json, gzip, os, sys, math, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D=os.environ['MHDATA']; M=os.environ['MPFB']+'/src/mpfb/data'
OUT=sys.argv[1]; ONLY=sys.argv[2:]
# ---------- baza
V=[];UV=[];F=[];FT=[];FG=[];groups={};g=None
for l in open(M+'/3dobjs/base.obj'):
    p=l.split()
    if not p: continue
    if p[0]=='v': V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt': UV.append([float(x) for x in p[1:3]])
    elif p[0]=='g': g=p[1]; groups[g]=set()
    elif p[0]=='f':
        a=[q.split('/') for q in p[1:]]; idx=[int(q[0])-1 for q in a]
        F.append(idx); FT.append([int(q[1])-1 for q in a]); FG.append(g); groups[g].update(idx)
V=np.array(V);UV=np.array(UV)
def target(name,w):
    d=np.zeros_like(V)
    for l in gzip.open(f'{M}/targets/{name}.target.gz','rt'):
        if l[0]=='#': continue
        p=l.split()
        if len(p)==4: d[int(p[0])]=[float(x) for x in p[1:]]
    return d*w
RIG=json.load(open(M+'/rigs/standard/rig.game_engine.json')); RIG=RIG.get('bones',RIG)
WJ=json.load(open(M+'/rigs/standard/weights.game_engine.json'))['weights']
KEEP=['Root','pelvis','spine_01','spine_02','spine_03','neck_01','head']+[f'{b}_{s}' for s in 'lr' for b in ('clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball')]
FING=[b for b in RIG if b not in KEEP]
def joint(B,j):
    if j['strategy']=='CUBE': return B[list(groups[j['cube_name']])].mean(0)
    if 'vertex_indices' in j: return B[j['vertex_indices']].mean(0)
    return B[j['vertex_index']]
def rot(axis,a):
    x,y,z=axis/np.linalg.norm(axis); c,s=math.cos(a),math.sin(a); C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
W={b:np.zeros(len(V)) for b in RIG}
for b,l in WJ.items():
    for i,w in l: W[b][i]=w
def curl(B):
    """lekko zgiete palce wtopione w bind pose, zeby palce nie kosztowaly kosci"""
    B=B.copy()
    for s in 'lr':
        h=joint(B,RIG['hand_'+s]['head']); i1=joint(B,RIG['index_01_'+s]['head']); p1=joint(B,RIG['pinky_01_'+s]['head'])
        n=np.cross(i1-h,p1-h); n/=np.linalg.norm(n)
        if s=='r': n=-n
        ref=B.copy()
        for f in ('index','middle','ring','pinky','thumb'):
            for k in (1,2,3):
                bone=f'{f}_0{k}_{s}'; hd=joint(B,RIG[bone]['head']); tl=joint(B,RIG[bone]['tail'])
                ax=np.cross(n,tl-hd); a=(.56 if f!='thumb' else .26)
                R=rot(ax,-a); w=sum(W[f'{f}_0{q}_{s}'] for q in range(k,4))
                w=np.clip(w,0,1)[:,None]
                nb=(B-hd)@R.T+hd; B=B*(1-w)+nb*w
                # przesun kostki stawow
                for q in range(k,4):
                    for e in ('head','tail'):
                        j=RIG[f'{f}_0{q}_{s}'][e]
                        if j['strategy']=='CUBE' and not (q==k and e=='head'):
                            ii=list(groups[j['cube_name']]); 
                            if W[bone][ii].sum()==0 and w[ii].sum()==0: B[ii]=(ref[ii]-hd)@R.T+hd
                ref=B.copy()
    return B
WK=np.stack([W[b]+(sum(W[f] for f in FING if f.endswith(b[-2:])) if b.startswith('hand') else 0) for b in KEEP],1)
WK/=np.maximum(WK.sum(1,keepdims=True),1e-6)
def human(sex,eth,mus,wei,h=0,extra=(),age='young'):
    B=V.copy()
    for e,w in eth.items(): B+=target(f'macrodetails/{e}-{sex}-{age}',w)
    ms={-1:'minmuscle',0:'averagemuscle',1:'maxmuscle'}; ws={-1:'minweight',0:'averageweight',1:'maxweight'}
    def ax(v): return {0:1-abs(v),int(np.sign(v)) or 1:abs(v)}
    for m,a in ax(mus).items():
        for w,b in ax(wei).items():
            if a*b>0:
                B+=target(f'macrodetails/universal-{sex}-{age}-{ms[m]}-{ws[w]}',a*b)
                if h: B+=target(f'macrodetails/height/{sex}-{age}-{ms[m]}-{ws[w]}-{"max" if h>0 else "min"}height',a*b*abs(h))
    for t,w in extra: B+=target(t,w)
    return curl(B)
def proxy(kind,name):
    d=json.load(open(f'{D}/proxies/{kind}/{name}/{name}.json')); a=d['faces'];i=0;f=[];t=[]
    while i<len(a):
        ty=a[i]; n=4 if ty&1 else 3; i+=1; f.append(a[i:i+n]); i+=n
        if ty&2: i+=1
        if ty&8: t.append(a[i:i+n]); i+=n
    return dict(f=f,t=t,uv=np.array(d['uvs'][0]).reshape(-1,2),r=np.array(d['ref_vIdxs']),w=np.array(d['weights']),o=np.array(d['offsets']),dele=np.array(d['metadata']['deleteVerts'],bool))
def fit(P,B): return (B[P['r']]*P['w'][:,:,None]).sum(1)+P['o']
def fitw(P):
    w=np.clip((WK[P['r']]*P['w'][:,:,None]).sum(1),0,None); return w/np.maximum(w.sum(1,keepdims=True),1e-6)
# ---------- tekstury
def tex(p,mode='RGBA',s=512): return Image.open(p).convert(mode).resize((s,s),Image.LANCZOS)
def ctex(kind,name,suf='diffuse',mode='RGBA'):
    p=f'{D}/proxies/{kind}/{name}/textures/{name}_{suf}.png'
    return tex(p,mode) if os.path.exists(p) else None
rng=np.random.RandomState(4)
def fabric(n=512):
    y,x=np.mgrid[0:n,0:n]; return .93+.05*rng.rand(n,n)+.02*np.sin(x*2.1)*np.sin(y*2.1)
def leaf(d,cx,cy,r,a,col):
    for k in range(-4,5):
        b=a+k*.27; L=r*(1-.07*abs(k)); x,y=cx+L*math.cos(b),cy+L*math.sin(b); nx,ny=-math.sin(b)*r*.075,math.cos(b)*r*.075
        mx,my=cx+L*.55*math.cos(b),cy+L*.55*math.sin(b); d.polygon([(cx,cy),(mx+nx,my+ny),(x,y),(mx-nx,my-ny)],fill=col)
def tropical(base,c1,c2,fl,n=512):
    im=Image.new('RGB',(n*2,n*2),base); d=ImageDraw.Draw(im); r=np.random.RandomState(9)
    for i in range(210): leaf(d,r.randint(n*2),r.randint(n*2),r.randint(46,90),r.rand()*6.28,[c1,c2][i%2])
    for i in range(80):
        x,y=r.randint(n*2),r.randint(n*2); q=r.randint(12,20)
        for k in range(5): a=k*1.257+i; px,py=x+q*.8*math.cos(a),y+q*.8*math.sin(a); d.ellipse([px-q*.6,py-q*.6,px+q*.6,py+q*.6],fill=fl)
        d.ellipse([x-q*.3,y-q*.3,x+q*.3,y+q*.3],fill='#f6d36b')
    return np.asarray(im.resize((n,n),Image.LANCZOS))/255.
def flat(hexc): 
    c=np.array([int(hexc[i:i+2],16)/255 for i in (1,3,5)]); return np.ones((512,512,3))*c
def stripes(a,b,p=26):
    y=np.mgrid[0:512,0:512][0]; m=((y//(p//2))%2)[...,None]; return flat(a)*(1-m)+flat(b)*m
def cloth(name,regions=(),tint=None,gray=0):
    im=np.asarray(ctex('clothes',name))[...,:3]/255.
    im=im.copy()
    if tint is not None:
        l=im.mean(2,keepdims=True); im=np.clip((im*(1-gray)+l*gray)*np.array(tint),0,1)
    fb=fabric()[...,None]
    for (x0,y0,x1,y1),pat in regions:
        s=np.s_[int(y0*512):int(y1*512),int(x0*512):int(x1*512)]; im[s]=(pat*fb)[s]
    ao=ctex('clothes',name,'ao','L')
    if ao is not None: im*= (.35+.65*np.asarray(ao)/255.)[...,None]
    return Image.fromarray((im*255).clip(0,255).astype('uint8')).convert('RGBA')
def bleed(im):
    """kolor pod przezroczystym -> brak jasnych obwodek przy mipmapach"""
    a=np.asarray(im).astype(float); al=a[...,3:]/255; c=a[...,:3]*al; acc=c.copy(); wa=al.copy()
    for r in (2,6,18,50):
        bc=np.stack([np.asarray(Image.fromarray(c[...,i].astype('uint8')).filter(ImageFilter.GaussianBlur(r))) for i in range(3)],2).astype(float)
        bw=np.asarray(Image.fromarray((al[...,0]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))[...,None]/255.
        m=(wa<.05)&(bw>.01); m=m[...,0]; acc[m]=(bc/np.maximum(bw,.01))[m]; wa[m]=1
    out=np.where(al>.05,a[...,:3],np.where(wa>0,acc,a[...,:3]*0+30)); return Image.fromarray(np.concatenate([out.clip(0,255),a[...,3:]],2).astype('uint8'),'RGBA')
def tintim(im,t):
    a=np.asarray(im).astype(float); a[...,:3]=(a[...,:3].mean(2,keepdims=True)*.6+a[...,:3]*.4)*np.array(t); return Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA')
S='skins/'
SK=dict(wf=S+'young_caucasian_female/textures/young_lightskinned_female_diffuse.png',wf2=S+'young_caucasian_female/textures/young_lightskinned_female_diffuse2.png',
 af=S+'young_african_female/textures/young_darkskinned_female_diffuse.png',asf=S+'young_asian_female/textures/young_lightskinned_female_diffuse3.png',
 wm=S+'young_caucasian_male/textures/young_lightskinned_male_diffuse.png',wm2=S+'young_caucasian_male/textures/young_lightskinned_male_diffuse2.png',
 am=S+'young_african_male/textures/young_darkskinned_male_diffuse.png',asm=S+'young_asian_male/textures/young_lightskinned_male_diffuse3.png',
 om=S+'old_caucasian_male/textures/old_lightskinned_male_diffuse.png',oaf=S+'old_african_female/textures/old_darkskinned_female_diffuse.png',
 mm=S+'middleage_caucasian_male/textures/middleage_lightskinned_male_diffuse.png',mam=S+'middleage_african_male/textures/middleage_darkskinned_male_diffuse.png')
TEE=[(0,0,1,.415),(.73,.55,1,.87)]
def tee(p): return [(r,p) for r in TEE]
top=(0,0,1,.41)
C={
'hero_f':dict(sex='female',eth={'caucasian':.5,'african':.5},mus=.35,wei=-.3,h=.1,skin='wf2',stint=(.86,.74,.66),suit='female_casualsuit02',tex=lambda:cloth('female_casualsuit02',tee(tropical('#e8543f','#f4a259','#c93a3a','#fff1dc'))),shoes='shoes05',hair='ponytail01',htint=(.55,.42,.4),eye='brown',brow='eyebrow001',tri=(9000,5000,4500,1300),size=1024),
'hero_m':dict(sex='male',eth={'african':.75,'caucasian':.25},mus=.45,wei=-.1,h=.15,skin='am',stint=(1.12,1.08,1.05),suit='male_casualsuit06',tex=lambda:cloth('male_casualsuit06',[((0,0,1,.425),tropical('#10343c','#1f8a83','#0d5d66','#f2a65a'))]),shoes='shoes05',hair='short04',eye='brown',brow='eyebrow002',tri=(9000,5000,2600,1300),size=1024),
'cop':dict(sex='male',eth={'caucasian':1},mus=.6,wei=.2,h=.2,skin='wm',suit='male_casualsuit01',tex=lambda:cop(),shoes='shoes03',hair='short04',eye='blue',brow='eyebrow002'),
'm_suit':dict(sex='male',eth={'asian':1},mus=0,wei=0,skin='asm',suit='male_elegantsuit01',tex=lambda:cloth('male_elegantsuit01',tint=(1.7,1.75,2.2)),shoes='shoes03',hair='short03',htint=(.4,.38,.4),eye='brown',brow='eyebrow002'),
'm_tour':dict(sex='male',eth={'caucasian':1},mus=-.2,wei=.75,skin='mm',suit='male_casualsuit06',tex=lambda:cloth('male_casualsuit06',[((0,0,1,.425),tropical('#f3e3c0','#3f9d8a','#7cc3a2','#e2574c'))]),shoes='shoes01',hair='short02',eye='blue',brow='eyebrow002'),
'm_street':dict(sex='male',eth={'african':1},mus=.3,wei=-.2,h=0,skin='am',suit='male_casualsuit04',tex=lambda:cloth('male_casualsuit04',[(top,flat('#e9e6df'))]),shoes='shoes05',hair='afro01',eye='brown',brow='eyebrow001'),
'm_work':dict(sex='male',eth={'african':.5,'caucasian':.5},mus=.4,wei=.3,h=-.2,skin='mam',stint=(1.25,1.2,1.15),suit='male_worksuit01',tex=lambda:cloth('male_worksuit01'),shoes='shoes02',hair='short01',eye='brown',brow='eyebrow002'),
'f_city':dict(sex='female',eth={'caucasian':1},mus=0,wei=-.1,skin='wf',suit='female_elegantsuit01',tex=lambda:cloth('female_elegantsuit01',tint=(1.5,1.6,1.75),gray=.75),shoes='shoes03',hair='bob01',htint=(.7,.6,.6),eye='blue',brow='eyebrow001'),
'f_jog':dict(sex='female',eth={'asian':1},mus=.5,wei=-.4,h=.35,skin='asf',suit='female_sportsuit01',tex=lambda:cloth('female_sportsuit01',tee(flat('#20c4b0'))),shoes='shoes05',hair='ponytail01',htint=(.3,.28,.3),eye='brown',brow='eyebrow001'),
'f_beach':dict(sex='female',eth={'caucasian':1},mus=0,wei=0,h=-.1,skin='wf2',suit='female_casualsuit02',tex=lambda:cloth('female_casualsuit02',tee(stripes('#f7f3ea','#2e6fa7'))),shoes='shoes02',hair='bob02',eye='blue',brow='eyebrow001'),
'f_town':dict(sex='female',eth={'african':1},mus=.1,wei=.3,skin='af',suit='female_casualsuit01',tex=lambda:cloth('female_casualsuit01',tee(tropical('#f6c445','#ef8b3a','#f7dc83','#d64550'))),shoes='shoes05',hair='Braid01',eye='brown',brow='eyebrow001'),
'm_old':dict(sex='male',age='old',eth={'caucasian':1},mus=-.2,wei=.35,skin='om',suit='male_casualsuit03',tex=lambda:cloth('male_casualsuit03',tint=(1.25,1.15,1.0),gray=.8),shoes='shoes01',hair='short02',htint=(1.9,1.9,1.95),eye='blue',brow='eyebrow002'),
'f_old':dict(sex='female',age='old',eth={'african':1},mus=-.1,wei=.5,skin='oaf',suit='female_elegantsuit01',tex=lambda:cloth('female_elegantsuit01',tint=(1.7,.9,1.25),gray=.6),shoes='shoes01',hair='afro01',htint=(3.2,3.2,3.2),eye='brown',brow='eyebrow001'),
'm_jacket':dict(sex='male',eth={'asian':.6,'caucasian':.4},mus=.2,wei=-.2,h=.1,skin='asm',suit='male_casualsuit05',tex=lambda:cloth('male_casualsuit05',tint=(1.5,1.15,.85),gray=.5),shoes='shoes02',hair='short01',eye='brown',brow='eyebrow001'),
'f_run':dict(sex='female',eth={'african':.7,'caucasian':.3},mus=.5,wei=-.3,h=.2,skin='af',stint=(1.2,1.12,1.05),suit='female_sportsuit01',tex=lambda:cloth('female_sportsuit01',tee(flat('#ff7a59'))),shoes='shoes05',hair='afro01',eye='brown',brow='eyebrow001'),
}
FACE={'hero_f': ('eyebrow010', [('nose/nose-scale-horiz-decr', 0.35), ('mouth/mouth-lowerlip-volume-incr', 0.5), ('head/head-oval', 0.5), ('eyes/l-eye-scale-incr', 0.25), ('eyes/r-eye-scale-incr', 0.25), ('eyebrows/eyebrows-angle-up', 0.35), ('mouth/mouth-angles-up', 0.25)], None), 'hero_m': ('eyebrow012', [('chin/chin-width-incr', 0.35), ('nose/nose-scale-horiz-incr', 0.25), ('head/head-rectangular', 0.4), ('eyebrows/eyebrows-angle-up', 0.3), ('mouth/mouth-angles-up', 0.2)], None), 'cop': ('eyebrow012', [('head/head-square', 0.6), ('chin/chin-prominent-incr', 0.4), ('nose/nose-hump-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.3)], "('policja','mundur')"), 'm_suit': ('eyebrow010', [('head/head-oval', 0.4), ('nose/nose-volume-incr', 0.3), ('eyebrows/eyebrows-angle-up', 0.3)], None), 'm_tour': ('eyebrow012', [('head/head-round', 0.7), ('head/head-fat-incr', 0.6), ('nose/nose-volume-incr', 0.6), ('eyebrows/eyebrows-angle-up', 0.4), ('mouth/mouth-angles-up', 0.4)], "('okulary','kapelusz')"), 'm_street': ('eyebrow010', [('head/head-triangular', 0.3), ('nose/nose-scale-horiz-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.35)], "('sluchawki',)"), 'm_work': ('eyebrow012', [('head/head-square', 0.4), ('chin/chin-jaw-drop-incr', 0.3), ('nose/nose-scale-horiz-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.35)], "('czapka',)"), 'f_city': ('eyebrow010', [('nose/nose-point-up', 0.4), ('head/head-oval', 0.6), ('mouth/mouth-lowerlip-volume-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.4)], None), 'f_jog': ('eyebrow010', [('head/head-round', 0.4), ('nose/nose-scale-depth-decr', 0.3), ('eyebrows/eyebrows-angle-up', 0.4), ('mouth/mouth-angles-up', 0.3)], "('okulary',)"), 'f_beach': ('eyebrow010', [('head/head-invertedtriangular', 0.4), ('nose/nose-point-up', 0.3), ('eyebrows/eyebrows-angle-up', 0.4), ('mouth/mouth-angles-up', 0.4)], "('okulary','kapelusz')"), 'f_town': ('eyebrow010', [('head/head-round', 0.5), ('mouth/mouth-lowerlip-volume-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.4), ('mouth/mouth-angles-up', 0.4)], None), 'm_old': ('eyebrow009', [('nose/nose-hump-incr', 0.6), ('nose/nose-scale-vert-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.4)], "('kapelusz',)"), 'f_old': ('eyebrow010', [('head/head-round', 0.5), ('nose/nose-volume-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.4), ('mouth/mouth-angles-up', 0.4)], None), 'm_jacket': ('eyebrow012', [('head/head-diamond', 0.5), ('nose/nose-greek-incr', 0.4), ('eyebrows/eyebrows-angle-up', 0.3)], "('okulary',)"), 'f_run': ('eyebrow010', [('head/head-oval', 0.4), ('nose/nose-scale-horiz-incr', 0.2), ('eyebrows/eyebrows-angle-up', 0.4)], "('sluchawki',)")}
for k,(b,e,a) in FACE.items():
    C[k]['brow']=b; C[k]['extra']=e; C[k]['acc']=eval(a) if a else ()
C['cop']['tex']=lambda:cop()
def cop():
    im=cloth('male_casualsuit01',tint=(.55,.62,.85),gray=.85); d=ImageDraw.Draw(im)
    return im
# atlas: skin(0,0,.5,.5) suit(.5,0) hair(0,.5) shoes(.5,.5,.25) eyes(.75,.5,.25) brow(.5,.75,.25)
SLOT=dict(skin=(0,0,.5),suit=(.5,0,.5),hair=(0,.5,.5),shoes=(.5,.5,.25),eyes=(.75,.5,.25),brow=(.5,.75,.25),lash=(.75,.875,.125),acc=(.75,.75,.125))
PAL=['#121316','#0b0d10','#d9a93a','#d8bd84','#16233f','#e2574c','#f1efe9','#8b9098']   # paleta dodatkow: 4x2 pola po 64 px
class Acc:
    """dodatki (dm, y w gore, twarz +z) przypisane do kosci"""
    def __init__(s): s.v=[];s.f=[];s.c=[];s.b=[]
    def add(s,v,f,c,b='head'): k=len(s.v); s.v+=[tuple(q) for q in v]; s.f+=[tuple(k+i for i in q) for q in f]; s.c+=[c]*len(v); s.b+=[b]*len(v)
    def grid(s,P,c,b='head',loop=False):
        n,m=len(P),len(P[0]); s.add([q for r in P for q in r],[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(n-1) for j in range(m if loop else m-1)],c,b)
    def box(s,o,h,c,b): v=[(o[0]+x*h[0],o[1]+y*h[1],o[2]+z*h[2]) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; s.add(v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c,b)
    def data(s): uv=np.array([((c%4+.5)*.25,1-(c//4+.5)*.5) for c in s.c]); w=np.zeros((len(s.v),len(KEEP))); w[range(len(s.v)),[KEEP.index(b) for b in s.b]]=1; return np.array(s.v),[list(f) for f in s.f],[list(f) for f in s.f],uv,w
HAT=[]
def accessories(L,B,hv,sv):
    A=Acc(); el,er=B[list(groups['joint-l-eye'])].mean(0),B[list(groups['joint-r-eye'])].mean(0); E=(el+er)/2; ed=abs(el[0]-er[0])/2; T2=math.tau
    hd=np.concatenate([hv,B[:13380][WK[:13380,KEEP.index('head')]>.9]]); top=hd[hd[:,1]>E[1]+.35]; cx,cz=0,(top[:,2].max()+top[:,2].min())/2; rx=np.percentile(np.abs(top[:,0]),99)*1.05; rz=(top[:,2].max()-top[:,2].min())/2*1.04; ty=np.percentile(top[:,1],99.6)
    def ring(y,k=1,dz=0,n=20,kz=None): return [(cx+rx*k*math.cos(a),y,cz+dz+rz*(kz or k)*math.sin(a)) for a in (i/n*T2 for i in range(n))]
    def dome(y0,c,h,flat=.0,n=7): A.grid([ring(y0+h*math.sin(t/n*math.pi/2),max(.02,math.cos(t/n*math.pi/2)**(.62-flat))) for t in range(n+1)],c,loop=True)
    for k in L:
        if k=='okulary':
            z=np.sort(B[:13380][(np.abs(B[:13380,1]-E[1])<.35)&(np.abs(B[:13380,0])<ed*1.7)][:,2])[-1]
            for sg in(1,-1):
                c=(sg*ed*1.04,E[1]-.02,z-.17); n=16; R=[]
                for q in(1.0,.86,0.): R.append([(c[0]+sg*.30*q*abs(math.cos(a))**.75*np.sign(math.cos(a)),c[1]+.215*q*abs(math.sin(a))**.8*np.sign(math.sin(a)),c[2]-.10*(abs(c[0]+.3*q*math.cos(a))/(ed*2))**2+(.03 if q<.95 else 0)) for a in(i/n*T2 for i in range(n))])
                A.grid(R[:2],0,loop=True); A.grid(R[1:],1,loop=True); x=c[0]+sg*.29; A.grid([[(x,c[1]+.10,c[2]-.09),(x,c[1]+.03,c[2]-.09)],[(x+sg*.10,c[1]+.10,c[2]-.45),(x+sg*.10,c[1]+.03,c[2]-.45)],[(x+sg*.12,c[1]+.08,c[2]-1.25),(x+sg*.12,c[1]+.0,c[2]-1.25)]],0)
            A.box((0,E[1]+.05,z-.12),(ed*.42,.03,.03),0,'head')
        if k in('czapka','policja','kapelusz'):
            y0=E[1]+(.62 if k!='kapelusz' else .60)
            if k=='kapelusz': dome(y0,3,ty-y0+.22,.22); A.grid([ring(y0+.0,1.03),ring(y0+.20,1.02)],4,loop=True); A.grid([ring(y0+.02,1.0),ring(y0-.03,1.35),ring(y0+.02,1.68),ring(y0-.02,1.68),ring(y0-.06,1.35),ring(y0-.03,1.0)],3,loop=True)
            if k=='czapka': HAT.append((rx,rz,cz,y0,ty-y0+.12)); dome(y0,5,ty-y0+.12); A.box((0,ty+.12,cz),(.06,.04,.06),6,'head')
            if k=='policja': A.grid([ring(y0,1.02),ring(y0+.32,1.05)],0,loop=True); A.grid([ring(y0+.32,1.05),ring(y0+.62,1.30,-.02),ring(y0+.72,1.27,-.02),ring(y0+.74,.6),ring(y0+.74,.02)],4,loop=True); f=cz+rz*1.12; A.add([(-.16,y0+.52,f+.05),(.16,y0+.52,f+.05),(.13,y0+.24,f),(0,y0+.12,f),(-.13,y0+.24,f)],[(4,3,2,1,0)],2)
            if k!='kapelusz':
                n=12; o=[];i2=[]
                for i in range(n+1): a=math.pi*(.14+.72*i/n); x,z=rx*1.0*math.cos(a),cz+rz*1.0*math.sin(a); o.append((x*1.02,y0-.16-.10*abs(math.cos(a)),z+(.78 if k=='czapka' else .46)*math.sin(a)**.7)); i2.append((x,y0+.02,z))
                c=5 if k=='czapka' else 0; A.grid([i2,[((p[0]+q[0])/2,(p[1]+q[1])/2+.05,(p[2]+q[2])/2) for p,q in zip(i2,o)],o,[(p[0],p[1]-.03,p[2]) for p in o],[(p[0],p[1]-.04,p[2]) for p in i2]],c)
        if k=='sluchawki':
            y0=E[1]+.05; R=[]; n=14
            for i in range(n+1): a=math.pi*i/n; x=(rx*1.05)*math.cos(a); y=y0+(ty+.10-y0)*math.sin(a)**.8; R.append([(x,y,cz-.13),(x*1.05,y+.05,cz-.10),(x*1.05,y+.05,cz+.10),(x,y,cz+.13)])
            A.grid(R,0); [A.grid([[(sg*(rx*x),y0+r*math.sin(a),cz+r*math.cos(a)) for a in(i/12*T2 for i in range(12))] for x,r in((.92,.30),(1.10,.34),(1.18,.26),(1.18,.01))],5,loop=True) for sg in(1,-1)]
        if k=='mundur':
            sh=B[list(groups['joint-l-shoulder'])].mean(0); hp=B[list(groups['joint-pelvis'])].mean(0)
            def front(x,y): q=sv[(np.abs(sv[:,0]-x)<.22)&(np.abs(sv[:,1]-y)<.22)]; return q[:,2].max()+.035
            x,y=sh[0]*.56,sh[1]-1.15; z=front(x,y); A.add([(x-.17,y+.20,z),(x,y+.25,z+.02),(x+.17,y+.20,z),(x+.15,y-.06,z),(x,y-.24,z),(x-.15,y-.06,z)],[(5,4,3,2,1,0)],2,'spine_03'); A.box((-x,y+.10,front(-x,y+.1)),(.26,.07,.02),6,'spine_03'); A.box((-sh[0]*.92,sh[1]-.32,front(-sh[0]*.8,sh[1]-.5)-.1),(.13,.24,.10),0,'spine_03')
            w=sv[np.abs(sv[:,1]-hp[1]-.25)<.25]; rw,z0,z1=np.abs(w[:,0]).max(),w[:,2].min(),w[:,2].max(); zc=(z0+z1)/2; Y=hp[1]+.25; A.grid([[((rw+.05)*math.cos(a),yy,zc+((z1-z0)/2+.05)*math.sin(a)) for a in(i/20*T2 for i in range(20))] for yy in(Y-.13,Y+.13)],0,'pelvis',True); A.box((0,Y,z1+.07),(.17,.13,.03),2,'pelvis'); A.box((-rw-.10,Y-.42,zc),(.11,.52,.22),0,'pelvis'); [A.box((sx*rw*.72,Y-.08,zc+(z1-z0)/2*.78),(.16,.20,.12),0,'pelvis') for sx in(1,-1)]; A.box((rw+.08,Y-.1,zc),(.09,.26,.16),0,'pelvis')
    return A.data() if A.v else None
def slotuv(uv,s):
    x,y,z=SLOT[s]; u=np.clip(uv,.003,.997); return np.stack([x+u[:,0]*z,1-(y+(1-u[:,1])*z)],1)
def yup(v): return np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1   # dm y-up -> m z-up, twarz w -Y
def build(name,c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B=human(c['sex'],c['eth'],c['mus'],c['wei'],c.get('h',0),c.get('extra',()),c.get('age','young'))
    LOD=os.environ.get('LOD'); tri=(520,560,300,70) if LOD else c.get('tri',(3900,3000,1800,600))
    suit=proxy('clothes',c['suit']); shoes=proxy('clothes',c['shoes']); hair=proxy('hair',c['hair']); eyes=proxy('eyes','Low-Poly'); lash=proxy('eyelashes','eyelashes03' if c['sex']=='female' else 'Eyelashes01'); brow=proxy('eyebrows',c['brow'])
    dele=suit['dele']|shoes['dele']
    gy=min(fit(shoes,B)[:,1].min(),B[:13380,1].min())
    parts=[]
    fb=[i for i,f in enumerate(F) if FG[i]=='body' and not dele[f].any()]
    parts.append(('skin',B,[F[i] for i in fb],[FT[i] for i in fb],UV,WK,tri[0]))
    for s,P,t in (('suit',suit,tri[1]),('hair',hair,tri[2]),('shoes',shoes,tri[3]*2),('acc',None,0),('eyes',eyes,9999),('brow',brow,260),('lash',lash,360)):
        if s=='acc':
            d=accessories(c.get('acc',()),B,fit(hair,B),fit(suit,B))
            if HAT:   # wlosy pod czapka schowane w obrysie kopuly, zeby nie przebijaly
                rx,rz,cz,y0,h=HAT.pop(); hi=[p[0] for p in parts].index('hair'); q=parts[hi]; v=q[1].copy(); m=v[:,1]>y0-.22; v[m,1]=np.minimum(v[m,1],y0+h*.86); mr=.88*np.cos(np.arcsin(np.clip((v[:,1]-y0)/h,0,.97)))**.62; r=np.hypot(v[:,0]/rx,(v[:,2]-cz)/rz); k=np.where(m,np.minimum(1,mr/np.maximum(r,1e-6)),1); v[:,0]*=k; v[:,2]=cz+(v[:,2]-cz)*k; parts[hi]=(q[0],v,*q[2:])
            if d: parts.append((s,*d,1e9))
            else: na=1
            continue
        parts.append((s,fit(P,B),P['f'],P['t'],P['uv'],fitw(P),t))
    # skora tuz pod ubraniem cofnieta, zeby nie przebijala po redukcji siatki
    from scipy.spatial import cKDTree
    sk=parts[0][1].copy(); sv=parts[1][1]; n0=np.zeros_like(sk)
    for q in parts[0][2]: e=np.cross(sk[q[2]]-sk[q[0]],sk[q[-1]]-sk[q[1]]); n0[q]+=e
    n0/=np.maximum(np.linalg.norm(n0,axis=1,keepdims=True),1e-9); dd,_=cKDTree(sv).query(sk); sk-=n0*(.09*np.clip(1-dd/.28,0,1)*(WK[:,KEEP.index('head')]<.3))[:,None]; parts[0]=(parts[0][0],sk,*parts[0][2:])
    if LOD: parts=[q for q in parts if q[0] in('skin','suit','hair','shoes','acc')]
    obs=[]
    for s,v,f,t,uv,w,tr in parts:
        used=np.unique(np.concatenate([np.array(q) for q in f])); mp=-np.ones(len(v),int); mp[used]=range(len(used))
        v2=v.copy(); v2[:,1]-=gy
        me=bpy.data.meshes.new(s); me.from_pydata(yup(v2[used]).tolist(),[],[[int(mp[i]) for i in q] for q in f]); 
        if s=='brow': pass
        lay=me.uv_layers.new(name='UVMap'); suv=slotuv(uv,s); lay.data.foreach_set('uv',suv[np.concatenate([np.array(q) for q in t])].astype('f4').ravel())
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); ob=bpy.data.objects.new(s,me); bpy.context.collection.objects.link(ob)
        for k,b in enumerate(KEEP):
            vg=ob.vertex_groups.new(name=b); ww=w[used,k]
            for i in np.nonzero(ww>.01)[0]: vg.add([int(i)],float(ww[i]),'REPLACE')
        n=sum(len(p.vertices)-2 for p in me.polygons)
        bpy.context.view_layer.objects.active=ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
        if n>tr:
            if s=='skin':   # glowa i dlonie dostaja wiecej trojkatow
                pv=ob.vertex_groups.new(name='prot'); hw=w[used][:,[KEEP.index('head'),KEEP.index('neck_01')]].sum(1)
                for i in range(len(used)): pv.add([i],float(1-.65*min(1,hw[i])),'REPLACE')
            m=ob.modifiers.new('d','DECIMATE'); m.ratio=tr/n
            if s=='skin': m.vertex_group='prot'; m.vertex_group_factor=1
            bpy.ops.object.modifier_apply(modifier='d')
            if s=='skin': ob.vertex_groups.remove(ob.vertex_groups['prot'])
        obs.append(ob)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); ob=obs[0]; ob.name=name
    # rig
    arm=bpy.data.armatures.new('rig'); ao=bpy.data.objects.new('rig',arm); bpy.context.collection.objects.link(ao)
    bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
    B2=B.copy(); B2[:,1]-=gy
    for b in KEEP:
        e=arm.edit_bones.new(b); h,t=[yup(joint(B2,RIG[b][q])[None])[0] for q in ('head','tail')]
        if b=='Root': h=np.zeros(3); t=np.array([0,-.2,0])
        e.head=h; e.tail=t; p=RIG[b]['parent']; e.parent=arm.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.parent=ao; m=ob.modifiers.new('a','ARMATURE'); m.object=ao
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob
    bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    ob.data.materials.clear()
    if LOD:
        bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}_lod.glb',export_format='GLB',export_materials='NONE',export_animations=False,use_selection=True,export_yup=True); print('LOD',name,sum(len(p.vertices)-2 for p in ob.data.polygons)); return ob,ao
    # atlas
    skin=np.asarray(tex(D+'/'+SK[c['skin']],'RGB'))/255.; skin=np.clip(skin*np.array(c.get('stint',(1,1,1))),0,1)
    skin=np.clip(skin*(1+(rng.rand(512,512,1)-.5)*.035),0,1)
    A=Image.new('RGBA',(1024,1024),(60,50,45,255)); A.paste(Image.fromarray((skin*255).astype('uint8')).convert('RGBA'),(0,0))
    A.paste(c['tex'](),(512,0))
    h=ctex('hair',c['hair']) or Image.open(f'{D}/proxies/hair/{c["hair"]}/textures/'+os.listdir(f'{D}/proxies/hair/{c["hair"]}/textures')[0]).convert('RGBA').resize((512,512))
    if 'htint' in c: h=tintim(h,c['htint'])
    A.paste(bleed(h),(0,512)); sh=ctex('clothes',c['shoes']).convert('RGB').convert('RGBA'); A.paste(sh.resize((256,256),Image.LANCZOS),(512,512))
    A.paste(tex(f'{D}/proxies/eyes/Low-Poly/textures/{c["eye"]}_eye.png',s=256).convert('RGB').convert('RGBA'),(768,512))
    br=Image.open(f'{D}/proxies/eyebrows/{c["brow"]}/textures/{c["brow"]}.png').convert('RGBA').resize((256,256),Image.LANCZOS); ba=np.asarray(br).astype(float); ht=np.asarray(h)[...,:3][np.asarray(h)[...,3]>200].mean(0); ba[...,:3]=ht*.55; ba[...,3]=np.clip(ba[...,3]*1.05,0,255); br=Image.fromarray(ba.astype('uint8'),'RGBA'); A.paste(br,(512,768))
    la='eyelashes03' if c['sex']=='female' else 'Eyelashes01'; lf=[f for f in os.listdir(f'{D}/proxies/eyelashes/{la}/textures') if f.endswith('.png')][0]; li=np.asarray(Image.open(f'{D}/proxies/eyelashes/{la}/textures/{lf}').convert('RGBA').resize((128,128),Image.LANCZOS)).copy(); li[...,:3]=(24,17,14); A.paste(Image.fromarray(li,'RGBA'),(768,896))
    for i,q in enumerate(PAL): A.paste(tuple(int(q[j:j+2],16) for j in(1,3,5))+(255,),(768+i%4*32,768+i//4*64,800+i%4*32,832+i//4*64))
    A.save(f'{OUT}/{name}.webp',quality=86,exact=True,method=6)
    N=Image.new('RGB',(1024,1024),(128,128,255)); nm=ctex('clothes',c['suit'],'normal','RGB')
    if nm: N.paste(nm,(512,0))
    nm=ctex('clothes',c['shoes'],'normal','RGB')
    if nm: N.paste(nm.resize((256,256)),(512,512))
    N.resize((512,512),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=80)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb',export_format='GLB',export_materials='NONE',export_animations=False,use_selection=True,export_yup=True,export_tangents=False)
    print('OK',name,'tris',sum(len(p.vertices)-2 for p in ob.data.polygons),'h',ob.dimensions.z, os.path.getsize(f'{OUT}/{name}.glb'),flush=True)
    return ob,ao
def preview(ob,name):
    s=bpy.context.scene; mt=bpy.data.materials.new('m'); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; i=nt.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(f'{OUT}/{name}.webp')); nt.links.new(i.outputs[0],b.inputs['Base Color']); nt.links.new(i.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.6
    ob.data.materials.append(mt); w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.7,.8,1)
    l=bpy.data.lights.new('l','SUN'); l.energy=3; lo=bpy.data.objects.new('l',l); lo.rotation_euler=(.8,.2,.5); s.collection.objects.link(lo)
    s.render.engine='CYCLES'; s.cycles.samples=12; s.cycles.use_denoising=False; s.render.film_transparent=False
    for k,(loc,lens) in enumerate((((.35,-3.4,1.0),50),((.18,-.95,1.62),62))):
        c=bpy.data.cameras.new('c'); c.lens=lens; co=bpy.data.objects.new('c',c); s.collection.objects.link(co); co.location=loc
        co.rotation_euler=(math.pi/2-(0 if k==0 else .02),0,math.atan2(loc[0],-loc[1])); s.camera=co; s.render.resolution_x=260; s.render.resolution_y=420; s.render.filepath=f'{os.environ["PREV"]}/{name}_{k}.png'; bpy.ops.render.render(write_still=True)
os.makedirs(OUT,exist_ok=True)
for n,c in C.items():
    if ONLY and n not in ONLY: continue
    ob,ao=build(n,c)
    if os.environ.get('PREV'): preview(ob,n)
