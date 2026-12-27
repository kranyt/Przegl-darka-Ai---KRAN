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
                ax=np.cross(n,tl-hd); a=(.42 if f!='thumb' else .16)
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
def cop():
    im=cloth('male_casualsuit01',tint=(.55,.62,.85),gray=.85); d=ImageDraw.Draw(im)
    return im
# atlas: skin(0,0,.5,.5) suit(.5,0) hair(0,.5) shoes(.5,.5,.25) eyes(.75,.5,.25) brow(.5,.75,.25)
SLOT=dict(skin=(0,0,.5),suit=(.5,0,.5),hair=(0,.5,.5),shoes=(.5,.5,.25),eyes=(.75,.5,.25),brow=(.5,.75,.25))
def slotuv(uv,s):
    x,y,z=SLOT[s]; u=np.clip(uv,.003,.997); return np.stack([x+u[:,0]*z,1-(y+(1-u[:,1])*z)],1)
def yup(v): return np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1   # dm y-up -> m z-up, twarz w -Y
def build(name,c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B=human(c['sex'],c['eth'],c['mus'],c['wei'],c.get('h',0),c.get('extra',()),c.get('age','young'))
    LOD=os.environ.get('LOD'); tri=(520,560,300,70) if LOD else c.get('tri',(3900,3000,1800,600))
    suit=proxy('clothes',c['suit']); shoes=proxy('clothes',c['shoes']); hair=proxy('hair',c['hair']); eyes=proxy('eyes','Low-Poly'); brow=proxy('eyebrows',c['brow'])
    dele=suit['dele']|shoes['dele']
    gy=min(fit(shoes,B)[:,1].min(),B[:13380,1].min())
    parts=[]
    fb=[i for i,f in enumerate(F) if FG[i]=='body' and not dele[f].any()]
    parts.append(('skin',B,[F[i] for i in fb],[FT[i] for i in fb],UV,WK,tri[0]))
    for s,P,t in (('suit',suit,tri[1]),('hair',hair,tri[2]),('shoes',shoes,tri[3]*2),('eyes',eyes,9999),('brow',brow,200)):
        parts.append((s,fit(P,B),P['f'],P['t'],P['uv'],fitw(P),t))
    if LOD: parts=parts[:4]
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
    br=Image.open(f'{D}/proxies/eyebrows/{c["brow"]}/textures/{c["brow"]}.png').convert('RGBA').resize((256,256),Image.LANCZOS); A.paste(bleed(br),(512,768))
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
