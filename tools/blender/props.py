"""Rekwizyty, roslinnosc, lodz, helikopter, bron (bpy). RGB koloru wierzcholka = albedo*AO, A = chropowatosc (1.0 = swieci)."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); rng=np.random.RandomState(7); T=math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
def hx(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in (1,3,5))
class G:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.uv=[];s.sm=[]
    def add(s,v,f,col,r=.6,uv=None,sm=False,m=None):
        b=len(s.v); col=hx(col) if isinstance(col,str) else col
        s.v+=[tuple((m@Vector(p)) if m else p) for p in v]; s.f+=[tuple(b+i for i in q) for q in f]; s.c+=[(*col,r)]*len(v); s.uv+=(uv or [(0,0)]*len(v)); s.sm+=[sm]*len(f)
    def box(s,c,h,col,r=.6,m=None):
        v=[(c[0]+x*h[0],c[1]+y*h[1],c[2]+z*h[2]) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
        s.add([v[i] for q in ((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)) for i in q],[(i*4,i*4+1,i*4+2,i*4+3) for i in range(6)],col,r,m=m)
    def lathe(s,prof,col,r=.6,n=10,m=None,sm=True,cx=0,cy=0):
        v=[(cx+R*math.cos(k/n*T),cy+R*math.sin(k/n*T),z) for k in range(n) for R,z in prof]; q=len(prof)
        f=[(k*q+i,((k+1)%n)*q+i,((k+1)%n)*q+i+1,k*q+i+1) for k in range(n) for i in range(q-1)]
        s.add(v,f,col,r,sm=sm,m=m)
    def tube(s,pts,rad,col,r=.6,n=8,uvr=None):
        P=[Vector(p) for p in pts]; v=[];uv=[]; rad=rad if hasattr(rad,'__len__') else [rad]*len(P); L=0
        for i,p in enumerate(P):
            d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); a=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized(); b=d.cross(a)
            if i: L+=(p-P[i-1]).length
            for k in range(n+1): v.append(tuple(p+(a*math.cos(k/n*T)+b*math.sin(k/n*T))*rad[i])); uv.append((k/n,L))
        if uvr: uv=[(uvr[0]+u*(uvr[2]-uvr[0]),uvr[1]+(w/L)*(uvr[3]-uvr[1])) for u,w in uv]
        f=[(i*(n+1)+k,i*(n+1)+k+1,(i+1)*(n+1)+k+1,(i+1)*(n+1)+k) for i in range(len(P)-1) for k in range(n)]
        f+=[tuple(range(n))[::-1],tuple((len(P)-1)*(n+1)+k for k in range(n))]; s.add(v,f,col,r,uv=uv,sm=True)
    def quad(s,p,col,r=.6,uv=None): s.add(p,[tuple(range(len(p)))],col,r,uv=uv)
    def loft(s,rings,col,r=.4,cols=None):
        n=len(rings[0]); b=len(s.v); s.add([p for R in rings for p in R],[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(len(rings)-1) for k in range(n)]+[tuple(range(n))[::-1],tuple((len(rings)-1)*n+k for k in range(n))],col,r,sm=True)
        if cols:
            for i,R in enumerate(rings):
                for k in range(n):
                    c=cols(i,k); 
                    if c: s.c[b+i*n+k]=(*hx(c[0]),c[1])
    def make(s,name,ao=.9,ground=True,uv=False,fix=True):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
        me.polygons.foreach_set('use_smooth',s.sm)
        if uv:
            l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.array([s.uv[k.vertex_index] for k in me.loops],'f4').ravel())
        if fix:
            bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
        me.update(); bv=BVHTree.FromPolygons([Vector(p) for p in s.v],s.f); D=[Vector(d).normalized() for d in np.random.RandomState(3).normal(size=(28,3))]
        ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ca
        for v in me.vertices:
            c=s.c[v.index]; h=t=0
            if c[3]<.99 and ao:
                for d in D:
                    w=d.dot(v.normal); d=d if w>0 else -d; w=abs(w); t+=w; q=bv.ray_cast(v.co+v.normal*.02+d*.02,d,1.5)
                    if q[0] is not None: h+=w*(1-q[3]/1.5)
                    elif ground and d.z<0 and v.co.z/-d.z<1.5: h+=w*(1-v.co.z/-d.z/1.5)
            a=1-ao*min(1,h/max(t,1e-4)); ca.data[v.index].color=(c[0]*a,c[1]*a,c[2]*a,c[3])
        return o
# ---------- atlas roslin 1024x1024: lisc palmy (0,0)-(1024,320) | galaz liscie (0,320)-(512,832) | impostor (512,320)-(1024,832) | kora palmy (0,832)-(256,1024) | kora (256..512)
A=Image.new('RGBA',(2048,2048),(0,0,0,0)); d=ImageDraw.Draw(A)
def leafcol(k): 
    g=.75+.5*k; return (int(62*g+10*rng.rand()),int(92*g+14*rng.rand()),int(30*g),255)
for sd in (1,-1):   # listki
    for i in range(158):
        x=60+i*12.25; L=(290*math.sin(min(1,(i+12)/70)*math.pi/2)*(1-max(0,(i-94)/83)**2*.80)); a=.62-.22*i/158+rng.normal()*.03; w=6.4
        ex,ey=x+L*math.sin(a),320+sd*L*math.cos(a)*(.98+.05*rng.rand()); mx,my=x+(ex-x)*.45+6,320+(ey-320)*.45
        d.polygon([(x-w*.6,320),(mx-w,my),(ex,ey),(mx+w,my),(x+w*.6,320)],fill=leafcol(rng.rand())); d.line([(x,320),(mx,my),(ex,ey)],fill=(118,132,62,255),width=2)
d.polygon([(0,308),(2040,317),(2040,323),(0,332)],fill=(150,142,82,255))
for i in range(520):   # galaz drzewa lisciastego
    r=np.sqrt(rng.rand())*430; a=rng.rand()*T; x,y=512+r*math.cos(a),1152+r*math.sin(a)*.95; q=rng.uniform(34,60); b=rng.rand()*T; dx,dy=math.cos(b)*q,math.sin(b)*q; k=rng.rand()*(.55+.45*(1-(y-700)/950))+.12
    c=leafcol(k); d.polygon([(x-dx,y-dy),(x-dy*.38,y+dx*.38),(x+dx,y+dy),(x+dy*.38,y-dx*.38)],fill=c); d.line([(x-dx,y-dy),(x+dx,y+dy)],fill=(104,126,58,255),width=2)
yy,xx=np.mgrid[0:384,0:512]; n=rng.rand(384,512); ring=(np.sin(yy/384*T*7+np.sin(xx*.02)*.5)>.86)*.13
b=np.clip(.52+.10*np.asarray(Image.fromarray((n*255).astype('uint8')).filter(ImageFilter.GaussianBlur(2)))/255.+.1*n-ring,0,1)
A.paste(Image.fromarray((np.stack([b*225,b*208,b*184],-1)).astype('uint8')),(0,1664))
b=np.clip(.35+.25*np.abs(np.sin(xx*.09+3*np.sin(yy*.013+xx*.01)))+.15*n,0,1); A.paste(Image.fromarray((np.stack([b*190,b*158,b*128],-1)).astype('uint8')),(512,1664))
FR=(0,1-320/1024,1,1); BR=(0,1-832/1024,.5,1-320/1024); PB=(.02,.01,.24,.18); TB=(.27,.01,.48,.18)
def frond(g,o,az,el,L,droop,wd,seg=7):
    p=Vector(o); dr=Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el))); side=Vector((-math.sin(az),math.cos(az),0)); V=[];U=[];F=[]; roll=rng.normal()*.25
    for i in range(seg+1):
        t=i/seg; up=side.cross(dr)*-1; s2=(side*math.cos(roll)+up*math.sin(roll)); u2=s2.cross(dr)*-1; w=wd*(.55+.45*math.sin(min(1,t*2)*math.pi/2))
        dn=-.32*w*(1+t)
        for k,(a,z) in enumerate(((-1,dn),(0,0),(1,dn))): V.append(tuple(p+s2*a*w+u2*z)); U.append((FR[0]+.005+t*.985,(FR[1]+FR[3])/2+a*(FR[3]-FR[1])*.495))
        p=p+dr*(L/seg); el-=droop/seg*(1+t); dr=Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el)))
    for i in range(seg):
        for k in range(2): F.append((i*3+k,i*3+k+1,i*3+k+4,i*3+k+3))
    g.add(V,F,(1,1,1),.55,uv=U,sm=True)
def palm(name,h,lean,rad,nf,L,trunkc):
    g=G(); pts=[(lean*(t**2)*h,0,h*t) for t in np.linspace(0,1,7)]; rr=[rad*(1.5 if i==0 else 1.05-.35*i/6) for i in range(7)]; g.tube(pts,rr,trunkc,.85,8,uvr=(PB[0],PB[1],PB[2],PB[3])); top=pts[-1]
    # gestsza powtarzalnosc kory
    if name=='palm_a': g.tube([top,(top[0],0,h+1.0)],[rad*.72,rad*.5],(.32,.48,.16),.5,8,uvr=PB)
    c=(top[0],0,h+(.95 if name=='palm_a' else .1))
    for i in range(nf):
        t=i/nf; az=i*2.39996+rng.normal()*.12; el=1.25-1.95*t; frond(g,c,az,el,L*(.8+.25*rng.rand()),1.25+.5*rng.rand()-.35*t,L*.19)
    if name=='palm_b':
        for k in range(5): g.lathe([(0,-.13),(.11,-.05),(.11,.05),(0,.13)],'#6b7a34',.5,6,m=Matrix.Translation((c[0]+.24*math.cos(k*1.26),.24*math.sin(k*1.26),h-.22)))
    # normalne liczone z kuli = miekkie, naturalne oswietlenie
    o=g.make(name,ao=.55,uv=True,fix=False); return o
pa=palm('palm_a',8.6,.0,.19,30,3.0,(1.25,1.2,1.12)); pb=palm('palm_b',6.4,.16,.14,32,3.1,(1.1,1.0,.88))
def tree():
    g=G(); g.tube([(0,0,0),(.05,.02,1.3),(-.05,0,2.4)],[.22,.15,.12],(1,1,1),.9,7,uvr=TB)
    for a in range(4): b=a*T/4+.3; g.tube([(-.05,0,2.1),(.9*math.cos(b),.9*math.sin(b),3.3)],[.09,.04],(1,1,1),.9,5,uvr=TB)
    for i in range(34):
        a=i*2.4; z=1-2*(i+.5)/34; r=math.sqrt(1-z*z); c=Vector((2.0*r*math.cos(a),2.0*r*math.sin(a),4.0+1.25*z)); n=(c-Vector((0,0,3.2))).normalized(); s=n.cross(Vector((0,0,1)) if abs(n.z)<.9 else Vector((1,0,0))).normalized(); u=n.cross(s); q=1.25; w=rng.rand()*6; s,u=s*math.cos(w)+u*math.sin(w),u*math.cos(w)-s*math.sin(w)
        s=(s+n*.35*rng.normal()).normalized(); lit=.62+.38*(z*.5+.5)
        g.quad([tuple(c+s*q*x+u*q*y) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))],(lit,lit,lit),.6,uv=[(BR[0]+.01+(BR[2]-.02)*(x*.5+.5),BR[1]+(BR[3]-BR[1])*(y*.5+.5)) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))])
    return g.make('tree',ao=0,uv=True,fix=False)
def bush():
    g=G()
    for i in range(9):
        a=i*2.4; c=Vector((.35*math.cos(a)*(i>2),.35*math.sin(a)*(i>2),.38+.12*(i%3))); b=a+.6; s=Vector((math.cos(b),math.sin(b),.1)); u=Vector((-.35*math.sin(b),.35*math.cos(b),.9)); q=.55
        g.quad([tuple(c+s*q*x+u*q*y) for x,y in((-1,-.8),(1,-.8),(1,.8),(-1,.8))],(.95,1,.85),.6,uv=[(BR[0]+.01+(BR[2]-.02)*(x*.5+.5),BR[1]+(BR[3]-BR[1])*(y*.5+.5)) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))])
    return g.make('bush',ao=0,uv=True,fix=False)
tr=tree(); bu=bush()
def soften(o,c,k):
    me=o.data; N=[]
    for v in me.vertices:
        q=(v.co-Vector(c)); q=q.normalized() if q.length>.01 else Vector((0,0,1)); n=(v.normal*(1-k)+q*k+Vector((0,0,.35*k))) if v.co.z>c[2]-2.2 else v.normal; N.append(n.normalized())
    me.normals_split_custom_set_from_vertices(N)
soften(pa,(0,0,9.0),.75); soften(pb,(1,0,6.2),.75); soften(tr,(0,0,3.6),.9); soften(bu,(0,0,0),.9)
# ---------- impostor palmy: render Cycles z Blendera do atlasu
def impostor():
    s=bpy.context.scene; A.resize((1024,1024),Image.LANCZOS).save(OUT+'/_veg.png'); im=bpy.data.images.load(os.path.abspath(OUT+'/_veg.png'))
    mt=bpy.data.materials.new('veg'); mt.use_nodes=True; nt=mt.node_tree; b=nt.nodes['Principled BSDF']; i=nt.nodes.new('ShaderNodeTexImage'); i.image=im; vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L=nt.links.new
    L(i.outputs[0],mx.inputs[6]); L(vc.outputs[0],mx.inputs[7]); L(mx.outputs[2],b.inputs['Base Color']); L(i.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    for o in (pa,pb,tr,bu): o.data.materials.clear(); o.data.materials.append(mt)
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
    s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=False; s.render.film_transparent=True; s.render.resolution_x=256; s.render.resolution_y=512; s.view_settings.view_transform='Standard'
    for k,(o,h) in enumerate(((pa,12.6),(pb,10.4))):
        for q in (pa,pb,tr,bu): q.hide_render=q!=o
        cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=h; co=bpy.data.objects.new('c',cd); s.collection.objects.link(co); co.location=(.4 if k else 0,-30,h/2-.05); co.rotation_euler=(math.pi/2,0,0); s.camera=co
        s.render.filepath=f'{OUT}/_imp{k}.png'; bpy.ops.render.render(write_still=True); t=Image.open(f'{OUT}/_imp{k}.png').convert('RGBA').resize((512,1024),Image.LANCZOS); t=Image.merge('RGBA',[c.point(lambda v:int(min(255,(v/255)**.62*255))) for c in t.split()[:3]]+[t.split()[3]]); A.paste(t,(1024+k*512,640)); os.remove(f'{OUT}/_imp{k}.png'); bpy.data.objects.remove(co)
    for q in (pa,pb,tr,bu): q.hide_render=False
    for q in (pa,pb,tr,bu): q.data.materials.clear()
    os.remove(OUT+'/_veg.png')
impostor()
for k,(nm,h) in enumerate((('palm_a_lod',12.6),('palm_b_lod',10.4))):
    g=G(); u0,u1=.5+k*.25,.75+k*.25; v0,v1=1-832/1024,1-320/1024; ox=.4 if k else 0
    for a in (0,1): 
        q=h/4; P=[(-q+ox,0),(q+ox,0)] if a==0 else [(0,-q),(0,q)]
        g.quad([(P[0][0],P[0][1],-.05),(P[1][0],P[1][1],-.05),(P[1][0],P[1][1],h-.05),(P[0][0],P[0][1],h-.05)],(1,1,1),.6,uv=[(u0+.002,v0),(u1-.002,v0),(u1-.002,v1),(u0+.002,v1)])
    o=g.make(nm,ao=0,uv=True,fix=False); o.data.normals_split_custom_set_from_vertices([Vector((0,-.3,1)).normalized()]*len(o.data.vertices))
def bleed(im):
    a=np.asarray(im).astype(float); al=a[...,3:]/255; bl=np.asarray(Image.fromarray((a[...,:3]*al).astype('uint8')).filter(ImageFilter.GaussianBlur(12))).astype(float); w=np.asarray(Image.fromarray((al[...,0]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(12)))[...,None]/255.
    fill=np.where(w>.02,bl/np.maximum(w,.02),[70,96,38]); return Image.fromarray(np.concatenate([np.where(al>.6,a[...,:3],fill),a[...,3:]],2).clip(0,255).astype('uint8'),'RGBA')
bleed(A).resize((1024,1024),Image.LANCZOS).save(OUT+'/veg.webp',quality=88,exact=True,method=6)
VEG=[o.name for o in bpy.data.objects]
def export(names,path,uv):
    bpy.ops.object.select_all(action='DESELECT'); [bpy.data.objects[n].select_set(True) for n in names]
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_materials='NONE',export_animations=False,export_yup=True,export_texcoords=uv,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
    print(path,os.path.getsize(path),{n:sum(len(p.vertices)-2 for p in bpy.data.objects[n].data.polygons) for n in names})
export(VEG,OUT+'/veg.glb',True)
# ---------- rekwizyty
ST='#4a4f55'; WH='#eceae4'; WD='#a9835b'
def P(name,ao=.85,**k):
    def w(fn): g=G(); fn(g); g.make(name,ao,**k); return fn
    return w
@P('lamp')
def _(g):
    g.lathe([(.16,0),(.16,.25),(.085,.35),(.06,7.2)],ST,.45,8); g.tube([(0,0,7.1),(.3,0,7.6),(1.8,0,7.8)],.045,ST,.45,6); g.box((2.05,0,7.8),(.36,.13,.05),ST,.4); g.box((2.08,0,7.735),(.27,.09,.015),'#ffe2ae',1.)
@P('lamp_deco')
def _(g):
    g.lathe([(.2,0),(.2,.12),(.11,.3),(.09,.5),(.055,.7),(.05,3.4)],'#2f6f6b',.45,8); g.tube([(-.5,0,3.3),(0,0,3.5),(.5,0,3.3)],.03,'#2f6f6b',.45,6)
    for x in (-.5,.5): g.lathe([(0,-.2),(.14,-.13),(.2,0),(.14,.13),(0,.2)],'#ffedcc',1.,8,m=Matrix.Translation((x,0,3.55)))
@P('tlight')
def _(g):
    g.lathe([(.17,0),(.17,.3),(.1,.4),(.08,6.2)],ST,.5,8); g.tube([(0,0,5.9),(5.2,0,6.15)],[.075,.045],ST,.5,6)
    for x in (2.6,4.9): g.box((x,0,5.62),(.17,.13,.5),'#2a2a20',.5); [g.box((x,-.14,5.62+k*.31),(.10,.01,.10),'#101010',.4) for k in (-1,0,1)]
@P('bench')
def _(g):
    for x in (-.75,.75): g.box((x,0,.22),(.04,.24,.22),ST,.5); g.box((x,.25,.62),(.04,.03,.24),ST,.5)
    for k in range(4): g.box((0,-.2+k*.13,.46),(.95,.052,.022),WD,.65)
    for k in range(3): g.box((0,.24+k*.02,.6+k*.13),(.95,.018,.052),WD,.65)
@P('bin')
def _(g): g.lathe([(.24,0),(.27,.05),(.27,.8),(.29,.82),(.29,.9),(.18,1.0),(.1,1.0),(.1,.93)],'#3b5c58',.5,10)
@P('hydrant')
def _(g):
    g.lathe([(.16,0),(.16,.06),(.10,.08),(.10,.5),(.14,.52),(.13,.62),(.05,.72),(.03,.78),(0,.78)],'#e0b52f',.45,9); g.tube([(-.2,0,.4),(.2,0,.4)],.055,'#e0b52f',.45,6)
@P('umbrella')
def _(g):
    g.lathe([(.025,0),(.025,2.35)],WH,.5,5)
    n=8; P2=lambda r,a,z:(r*math.cos(a),r*math.sin(a),z)
    for k in range(n):   # wypukly klin z tkaniny, falbana i zebro
        a0=k/n*T; cc=(1,1,1) if k%2 else (.90,.88,.84); V=[];F=[]; m=4
        for i,(r,z) in enumerate(((.03,2.47),(.42,2.41),(.82,2.27),(1.15,2.08),(1.36,1.90),(1.37,1.75))):
            for j in range(m+1): t=j/m; sg=math.sin(t*math.pi); V.append(P2(r*(1-.045*sg*(i>2)),a0+t*T/n,z+(.030*sg*min(1,r) if i<4 else -.05*sg*(i==5)+.012*sg)))
        F=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(5) for j in range(m)]; g.add(V,F,cc,.82,sm=True); g.tube([P2(.05,a0,2.43),P2(.8,a0,2.24),P2(1.34,a0,1.90)],.009,WH,.4,4)
    g.lathe([(0,2.60),(.03,2.56),(.035,2.50),(.02,2.46)],WH,.4,6)
@P('lounger')
def _(g):
    g.box((0,-.25,.3),(.3,.65,.04),WH,.6); g.box((0,.68,.5),(.3,.36,.04),WH,.6,m=Matrix.Translation((0,.4,.3))@Matrix.Rotation(.6,4,'X')@Matrix.Translation((0,-.4,-.36))); [g.box((0,-.72+k*.31,.365),(.27,.145,.030),(.92,.92,.92),.9) for k in range(4)]; g.box((0,.68,.565),(.25,.34,.025),(.92,.92,.92),.9,m=Matrix.Translation((0,.4,.3))@Matrix.Rotation(.6,4,'X')@Matrix.Translation((0,-.4,-.36))); g.tube([(-.2,.98,.80),(.2,.98,.80)],.055,(1,1,1),.9,8)
    for x in(-.25,.25): [g.box((x,y,.14),(.025,.025,.14),WH,.6) for y in(-.8,.35)]
@P('cafe')
def _(g):
    g.lathe([(.28,0),(.28,.03),(.03,.05),(.03,.72)],ST,.4,8); g.lathe([(0,.72),(.42,.72),(.42,.755),(0,.755)],WH,.3,12)
    for a in(0,T/2): 
        m=Matrix.Rotation(a,4,'Z')@Matrix.Translation((.78,0,0)); g.box((0,0,.45),(.2,.2,.02),WD,.6,m=m); g.box((.2,0,.7),(.015,.19,.2),WD,.6,m=m); [g.box((x,y,.22),(.014,.014,.22),ST,.4,m=m) for x in(-.17,.17) for y in(-.17,.17)]
@P('dumpster')
def _(g): g.box((0,0,.68),(.95,.55,.52),'#2f5d46',.65); g.box((0,0,1.24),(.98,.58,.05),'#1e2422',.6); [g.box((x,y,.08),(.07,.05,.08),'#151515',.7) for x in(-.8,.8) for y in(-.4,.4)]
@P('cone')
def _(g): g.box((0,0,.02),(.19,.19,.02),'#e8622c',.6); g.lathe([(.14,.04),(.10,.25)],'#e8622c',.6,8); g.lathe([(.10,.25),(.075,.40)],WH,.5,8); g.lathe([(.075,.40),(.03,.66),(0,.66)],'#e8622c',.6,8)
@P('barrier')
def _(g): 
    for k in range(6): g.box((-1+k*.4,0,.85),(.2,.03,.12),'#e8622c' if k%2 else WH,.5)
    for x in(-.95,.95): g.box((x,0,.45),(.03,.03,.45),WH,.5); g.box((x,0,.03),(.03,.3,.03),WH,.5)
@P('container')
def _(g):
    n=22
    for sd in(1,-1):
        V=[];F=[]
        for k in range(n*2+2): x=-3+6*(k/(n*2+1)); y=1.2-(.05 if (k//1)%4 in(1,2) else 0); V+=[(x,sd*y,.12),(x,sd*y,2.5)]
        for k in range(n*2+1): F.append((k*2,k*2+2,k*2+3,k*2+1))
        g.add(V,F,(.9,.9,.9),.55)
    g.box((0,0,.08),(3.03,1.22,.08),(.75,.75,.75),.6); g.box((0,0,2.54),(3.03,1.22,.05),(.85,.85,.85),.6); g.box((3,0,1.3),(.03,1.2,1.2),(.88,.88,.88),.55); g.box((-3,0,1.3),(.03,1.2,1.2),(.88,.88,.88),.55); [g.box((3.05,y,1.3),(.02,.02,1.1),(.6,.6,.6),.4) for y in(-.7,-.25,.25,.7)]
@P('crane',ao=.5)
def _(g):
    c='#d8743a'
    for x in(-7,7): 
        for y in(-9,9): g.box((x,y,14),(.7,.7,14),c,.55)
        g.box((x,0,27.5),(.7,9.5,.8),c,.55); g.box((x,0,10),(.45,9,.5),c,.55); g.box((x,-9,1),(1.3,2,.9),'#3a3a3a',.7); g.box((x,9,1),(1.3,2,.9),'#3a3a3a',.7)
    g.box((0,-9,27.5),(7,.6,.7),c,.55); g.box((0,9,27.5),(7,.6,.7),c,.55); g.box((0,-12,29.5),(1.6,34,1.0),c,.55); g.box((0,4,33),(3,4,2.4),WH,.5); g.box((0,8,38),(.5,.5,9),c,.55); g.tube([(0,8,46),(0,-42,30.5)],.16,c,.5,5); g.tube([(0,8,46),(0,20,30.5)],.16,c,.5,5); g.box((0,-30,27.5),(1.5,1.5,1),'#444444',.6); g.box((0,-30,20),(3,1.2,.3),'#e0b52f',.5); [g.tube([(x,-30,27),(x,-30,20)],.05,'#222222',.5,4) for x in(-1.2,1.2)]
def tower(name,a,b,c):
    @P(name)
    def _(g):
        for x in(-1.3,1.3): [g.box((x,y,.75),(.09,.09,.75),WH,.7) for y in(-1.3,1.3)]
        g.box((0,0,1.55),(1.95,1.95,.07),WD,.75)
        for k in range(9):  # deski w pasach
            g.box((0,-1.3,1.72+k*.24),(1.3,.03,.115),a if k%3 else b,.7) if k>7 or k<4 else [g.box((s*1.05,-1.3,1.72+k*.24),(.25,.03,.115),a if k%3 else b,.7) for s in(1,-1)]
            g.box((0,1.3,1.72+k*.24),(1.3,.03,.115),a if k%3 else b,.7); [g.box((s*1.3,0,1.72+k*.24),(.03,1.3,.115),a if k%3 else b,.7) for s in(1,-1)]
        g.box((0,-1.24,3.0),(.85,.02,.5),'#16242b',.1)
        g.add([(-1.9,-2.0,3.85),(1.9,-2.0,3.85),(1.9,1.75,3.85),(-1.9,1.75,3.85),(-.5,0,4.9),(.5,0,4.9),(-1.9,-2,3.95),(1.9,-2,3.95),(1.9,1.75,3.95),(-1.9,1.75,3.95)],[(0,3,2,1),(6,7,5,4),(8,9,4,5),(7,8,5),(9,6,4),(0,1,7,6),(1,2,8,7),(2,3,9,8),(3,0,6,9)],c,.6)
        for x in(-1.9,1.9): g.box((x,0,2.45),(.03,1.9,.03),b,.6); [g.box((x,y,2.0),(.025,.025,.45),b,.6) for y in(-1.85,-.9,0,.9,1.85)]
        g.box((0,1.9,2.45),(1.9,.03,.03),b,.6)
        for k in range(7): g.box((-.0,-2.15-k*.3,1.45-k*.21),(.55,.15,.03),WD,.75)
        for x in(-.6,.6): g.box((x,-3.1,1.2),(.03,1.35,.04),b,.6,m=Matrix.Translation((0,-3.1,1.2))@Matrix.Rotation(.61,4,'X')@Matrix.Translation((0,3.1,-1.2)))
        g.lathe([(.03,4.8),(.03,6.0)],WH,.5,5); g.box((.35,0,5.75),(.33,.01,.2),b,.8)
tower('tower_a','#f49ab0','#5cc6c4','#f6d25e'); tower('tower_b','#6cc7e0','#f0803c','#f3f0e6'); tower('tower_c','#f7d65a','#e2574c','#4aa8a0')
def hull(L,W,H,n=11,m=9,flat=.55):
    R=[]
    for i in range(n):
        t=i/(n-1); x=-L/2+L*t; w=W/2*(1-max(0,(t-flat)/(1-flat))**2.2*.985); k=.12*H*max(0,(t-.6)/.4)**2+(0 if t<.6 else H*.35*((t-.6)/.4)**2); top=H+(H*.28)*max(0,(t-.4)/.6)**1.6
        pts=[(x,0,k),(x,w*.55,k+H*.16),(x,w*.86,k+H*.30),(x,w*.97,(k+top)/2+.05),(x,w,top),(x,w*.90,top+.01),(x,-w*.90,top+.01),(x,-w,top),(x,-w*.97,(k+top)/2+.05),(x,-w*.86,k+H*.30),(x,-w*.55,k+H*.16)]; R.append(pts)
    return R
@P('boat',ground=False)
def _(g):
    R=hull(7.4,2.3,1.05); g.loft(R,'#f4f2ec',.18,lambda i,k:('#d9432f',.18) if k in(1,10,2,9) else (('#f4f2ec',.18)))
    g.box((-1.1,0,1.11),(2.2,.82,.03),'#c9b48d',.7); g.add([(.95,-.92,1.1),(.95,.92,1.1),(.35,.86,1.72),(.35,-.86,1.72)],[(0,1,2,3)],'#1b2b33',.05); g.box((.55,0,1.25),(.35,.78,.18),'#f4f2ec',.3)
    for y in(-.42,.42): g.box((-.4,y,1.35),(.3,.28,.12),'#f7f7f5',.6); g.box((-.72,y,1.65),(.07,.28,.28),'#f7f7f5',.6)
    g.box((-2.3,0,1.35),(.32,.8,.12),'#f7f7f5',.6)
    for y in(-.42,.42): g.box((-3.75,y,1.15),(.24,.2,.42),'#1f2226',.3); g.box((-3.8,y,.45),(.1,.06,.5),'#33363a',.4)
@P('yacht',ground=False,ao=.7)
def _(g):
    g.loft(hull(26,6.2,3.0,13),'#fbfaf6',.15,lambda i,k:('#1f3547',.15) if k in(0,1,10) else ('#fbfaf6',.15)); g.box((-3,0,3.15),(9.5,2.6,.06),'#b98e5e',.6)
    for z,l,x,w in((4.2,6.5,-2.2,2.3),(6.1,4.2,-2.6,1.9)): g.box((x,0,z),(l,w,.95),'#fbfaf6',.2); g.box((x+.15,0,z+.15),(l+.02,w+.02,.42),'#0f181e',.05); g.box((x-.4,0,z+1.0),(l+1,w+.25,.07),'#fbfaf6',.2)
    g.tube([(-4,0,7.1),(-4.6,0,9.2)],.1,'#fbfaf6',.3,6); g.lathe([(0,-.35),(.35,-.2),(.4,.1),(0,.4)],WH,.3,9,m=Matrix.Translation((-3.2,0,7.6)))
@P('heli',ground=False)
def _(g):
    R=[]; prof=[(2.6,.05,1.0,.1),(2.45,.45,1.05,.42),(1.9,.8,1.15,.72),(1.0,.95,1.25,.92),(0,.95,1.3,.95),(-.9,.75,1.4,.75),(-1.7,.38,1.62,.38),(-3,.22,1.75,.22),(-5.2,.12,1.9,.13)]
    for x,w,z,h in prof: R.append([(x,w*math.cos(a),z+h*math.sin(a)) for a in np.linspace(0,T,13)[:-1]])
    g.loft(R,'#1d2c44',.25,lambda i,k:('#10181e',.05) if i in(1,2,3) and k in(1,2,3,4,5,0,6) else (('#f1efe9',.3) if k in(7,8,9,10,11) else None))
    g.box((-5.1,0,2.4),(.35,.03,.65),'#1d2c44',.3); g.box((-4.7,0,1.9),(.2,.8,.03),'#1d2c44',.3); g.lathe([(.12,2.1),(.08,2.6)],ST,.4,6)
    for y in(-.85,.85): g.tube([(1.7,y,.12),(1.3,y,.03),(-1.4,y,.03)],.05,ST,.4,5); [g.tube([(x,y,.05),(x,y*.65,.6)],.035,ST,.4,4) for x in(.9,-.8)]
    g.lathe([(0,-.15),(.14,-.08),(.16,.05)],'#fff6df',1.,8,m=Matrix.Translation((2.0,0,.28)))
@P('rotor',ground=False,ao=0)
def _(g):
    for a in range(4): g.box((2.4,0,0),(2.4,.12,.015),'#17191c',.5,m=Matrix.Rotation(a*T/4,4,'Z'))
@P('pistol',ground=False,ao=.5)
def _(g): g.box((.07,0,.045),(.11,.014,.018),'#26282b',.35); g.box((0,0,-.02),(.022,.013,.055),'#141516',.7); g.box((.05,0,.012),(.03,.004,.012),'#141516',.5)
@P('smg',ground=False,ao=.5)
def _(g): g.box((.10,0,.05),(.2,.02,.03),'#222427',.4); g.box((.36,0,.055),(.09,.009,.009),'#222427',.35); g.box((0,0,-.02),(.02,.014,.055),'#141516',.7); g.box((.14,0,-.05),(.018,.012,.10),'#141516',.6); g.box((-.2,0,.03),(.12,.01,.015),'#141516',.6)
@P('mango',ground=False,ao=0)
def _(g): g.lathe([(0,-.36),(.17,-.31),(.27,-.12),(.25,.10),(.14,.29),(0,.34)],'#ffb01f',.12,12,m=Matrix.Rotation(.35,4,'X')); g.add([(0,-.1,.33),(.10,-.02,.44),(.28,.05,.42),(.12,-.08,.36)],[(0,1,2,3)],'#3f8f3a',.5)
@P('case',ground=False,ao=.4)
def _(g): g.box((0,0,.2),(.30,.08,.20),'#26282b',.35); g.box((0,0,.2),(.305,.012,.205),'#b9bcc0',.25); g.tube([(-.08,0,.4),(-.07,0,.47),(.07,0,.47),(.08,0,.4)],.014,'#141516',.5,5)
@P('lightbar',ground=False,ao=0)
def _(g): g.box((0,0,.02),(.12,.55,.02),'#17191c',.5)
@P('taxisign',ground=False,ao=0)
def _(g): g.box((0,0,.10),(.08,.30,.10),'#ffd36a',1.)
# ---------- wyposazenie wnetrz (przod = -Y w Blenderze, czyli +z w grze)
@P('lada')
def _(g):
    g.box((0,0,.52),(1.1,.32,.46),'#7a5236',.55); g.box((0,0,1.0),(1.18,.38,.03),'#e9e4d8',.25); g.box((0,-.33,.52),(1.06,.012,.38),'#8f6343',.5); [g.box((x,-.345,.52),(.012,.01,.38),'#5c3c26',.6) for x in(-.55,0,.55)]; g.box((0,0,.04),(1.05,.28,.04),'#1d1d1f',.8)
    g.box((.55,.02,1.10),(.19,.17,.07),'#2b2e33',.45); g.box((.55,.10,1.27),(.16,.02,.12),'#16181b',.3,m=Matrix.Translation((.55,.10,1.27))@Matrix.Rotation(-.3,4,'X')@Matrix.Translation((-.55,-.10,-1.27))); g.box((.55,.085,1.275),(.14,.006,.10),'#9fd8e8',1.,m=Matrix.Translation((.55,.10,1.27))@Matrix.Rotation(-.3,4,'X')@Matrix.Translation((-.55,-.10,-1.27))); g.box((.55,-.17,1.07),(.17,.015,.035),'#8d9298',.3); [g.lathe([(0,1.03),(.05,1.03),(.05,1.17),(.03,1.2),(0,1.2)],c,.4,8,cx=x,cy=-.1) for x,c in((-.75,'#d9a441'),(-.6,'#c8553d'),(-.45,'#5d8a4a'))]
@P('regal')
def _(g):
    g.box((0,.19,1.0),(.95,.02,1.0),'#d8d4ca',.7); [g.box((x,0,1.0),(.02,.21,1.0),'#c9c4b8',.6) for x in(-.95,.95)]; r=np.random.RandomState(5); pal=['#d94f3d','#e8a33c','#3f8f6b','#3a6ea5','#e9e2cf','#7c4d8c','#c23b5e','#58a9b8']
    for k in range(5):
        z=.10+k*.42; g.box((0,0,z),(.94,.20,.018),'#efece3',.5); x=-.86
        while x<.80:
            w=r.uniform(.035,.075); h=r.uniform(.08,.155); n=r.randint(2,5); c=pal[r.randint(8)]; cyl=r.rand()<.4
            for q in range(n):
                if x>.86: break
                if cyl: g.lathe([(w*.8,z+.018),(w*.8,z+.018+h*1.5),(w*.35,z+.018+h*1.9),(0,z+.018+h*1.9)],c,.35,6,cx=x,cy=-.08)
                else: g.box((x,-.06,z+.018+h),(w*.85,.09,h),c,.55)
                x+=w*2.05
            x+=.02
@P('gablota')
def _(g):
    g.box((0,0,.40),(.75,.30,.40),'#2a2320',.45); g.box((0,0,.82),(.78,.33,.02),'#d9b25a',.25); g.box((0,0,.845),(.72,.27,.008),'#5a1f2e',.9)
    r=np.random.RandomState(2)
    for i in range(9): x,y=-.6+(i%5)*.30,(-.12 if i<5 else .12); g.lathe([(.035,.855),(.045,.87),(.03,.885),(.02,.87)],'#f2c659' if i%2 else '#dfe6ec',.12,8,cx=x,cy=y); g.lathe([(0,.915),(.018,.90),(0,.885)],['#7fe3ff','#ff6b8b','#a6ffc4'][i%3],.05,5,cx=x,cy=y)
    [g.box((x,y,1.0),(.008,.008,.15),'#d9b25a',.25) for x in(-.74,.74) for y in(-.29,.29)]; g.box((0,0,1.155),(.76,.31,.008),'#d9b25a',.25); g.box((0,0,1.145),(.68,.02,.006),'#fff2d0',1.)
@P('sejf')
def _(g): g.box((0,0,.55),(.42,.36,.55),'#3c4248',.35); g.box((0,-.365,.55),(.36,.015,.48),'#4c535a',.3); g.tube([(0,-.385,.62),(0,-.43,.62)],.09,'#c9ced3',.2,14); [g.tube([(0,-.42,.62),(.14*math.cos(a),-.42,.62+.14*math.sin(a))],.012,'#c9ced3',.2,5) for a in(0,2.1,4.2)]; g.box((.22,-.39,.42),(.05,.015,.07),'#16181b',.4); g.box((.22,-.407,.45),(.035,.004,.012),'#66ff88',1.); [g.box((-.37,-.37,z),(.02,.03,.08),'#2a2f34',.4) for z in(.25,.85)]
@P('sofa')
def _(g):
    c='#e9e6df'; g.box((0,0,.22),(.98,.40,.12),(.9,.9,.9),.9); [g.box((x,-.04,.40),(.44,.36,.075),(1,1,1),.92) for x in(-.46,.46)]; [g.box((x,.32,.62),(.44,.10,.22),(.96,.96,.96),.92,m=Matrix.Translation((x,.32,.5))@Matrix.Rotation(-.18,4,'X')@Matrix.Translation((-x,-.32,-.5))) for x in(-.46,.46)]; [g.box((x,0,.42),(.09,.42,.22),(.92,.92,.92),.92) for x in(-1.05,1.05)]; [g.box((x,y,.05),(.03,.03,.05),'#5c3c26',.5) for x in(-.9,.9) for y in(-.32,.32)]
@P('recepcja')
def _(g):
    n=10
    for i in range(n): a0,a1=-1.15+2.3*i/n,-1.15+2.3*(i+1)/n; P0=lambda a,r,z:(r*math.sin(a),1.55-r*math.cos(a),z); g.add([P0(a0,1.9,0),P0(a1,1.9,0),P0(a1,1.9,1.08),P0(a0,1.9,1.08)],[(0,1,2,3)],'#c98f5a' if i%2 else '#b87f4c',.4); g.add([P0(a0,1.98,1.08),P0(a1,1.98,1.08),P0(a1,1.45,1.08),P0(a0,1.45,1.08),P0(a0,1.98,1.14),P0(a1,1.98,1.14),P0(a1,1.45,1.14),P0(a0,1.45,1.14)],[(4,5,6,7),(0,1,5,4),(2,3,7,6)],'#f2efe8',.15); g.add([P0(a0,1.5,0),P0(a1,1.5,0),P0(a1,1.5,1.08),P0(a0,1.5,1.08)],[(3,2,1,0)],'#7a5236',.6)
    g.box((.5,-.10,1.30),(.20,.015,.13),'#16181b',.3); g.box((.5,-.10,1.16),(.03,.05,.03),'#16181b',.4); g.lathe([(.05,1.14),(.04,1.18),(.015,1.2),(0,1.2)],'#d9b25a',.2,10,cx=-.4,cy=-.2)
@P('wieszak')
def _(g):
    [g.tube([(x,0,0),(x,0,1.5)],.018,'#c9ced3',.25,6) for x in(-.8,.8)]; [g.box((x,0,.02),(.03,.28,.02),'#c9ced3',.3) for x in(-.8,.8)]; g.tube([(-.8,0,1.5),(.8,0,1.5)],.016,'#c9ced3',.25,6); r=np.random.RandomState(9); pal=['#e2574c','#f4c14b','#2f9d9a','#f1efe9','#3a6ea5','#f08ab0','#23262b']
    for i in range(15): x=-.72+i*.102; c=pal[r.randint(7)]; L=r.uniform(.55,.95); g.add([(x-.014,-.20,1.42),(x+.014,-.20,1.42),(x+.014,.20,1.42),(x-.014,.20,1.42),(x-.03,-.23,1.42-L),(x+.03,-.23,1.42-L),(x+.03,.23,1.42-L),(x-.03,.23,1.42-L)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(3,2,1,0),(4,5,6,7)],c,.9)
@P('donica')
def _(g):
    g.lathe([(.0,0),(.17,0),(.23,.42),(.20,.42),(.19,.38),(0,.38)],'#e9e4d8',.5,12); r=np.random.RandomState(4)
    for i in range(16):
        a=i*2.4; e=r.uniform(.5,1.25); L=r.uniform(.55,.95); P1=[];
        for t in(0,.35,.7,1.): h=L*t; P1.append((h*math.cos(e)*math.cos(a)*(1+.3*t),h*math.cos(e)*math.sin(a)*(1+.3*t),.38+h*math.sin(e)-.35*t*t*math.cos(e)))
        w=[.02,.06,.05,.004]; sx,sy=-math.sin(a),math.cos(a); V=[]; [V.extend([(p[0]-sx*q,p[1]-sy*q,p[2]),(p[0]+sx*q,p[1]+sy*q,p[2])]) for p,q in zip(P1,w)]; g.add(V,[(0,1,3,2),(2,3,5,4),(4,5,7,6)]+[(2,3,1,0),(4,5,3,2),(6,7,5,4)],'#3f7a3a' if i%2 else '#558f45',.5)
@P('obraz')
def _(g): g.box((0,0,0),(.62,.025,.42),'#2a2320',.5); g.box((0,-.028,0),(.56,.006,.36),'#f4a259',.7); g.add([(.17*math.cos(i/18*T)-.12,-.036,.05+.17*math.sin(i/18*T)) for i in range(18)],[tuple(range(18))[::-1]],'#e2574c',.7); g.add([(-.56,-.037,-.36),(.56,-.037,-.36),(.56,-.037,-.10),(.2,-.037,-.03),(-.2,-.037,-.12),(-.56,-.037,-.05)],[(0,1,2,3,4,5)],'#118ab2',.7)
@P('zyrandol',ground=False,ao=0)
def _(g): g.lathe([(.012,0),(.012,-.55)],'#d9b25a',.3,5); g.lathe([(0,-.55),(.24,-.58),(.30,-.68),(.24,-.78),(0,-.80)],'#fff0d2',1.,12)
@P('torba',ground=False,ao=.3)
def _(g): g.lathe([(0,0),(.15,.01),(.19,.12),(.13,.26),(.05,.31),(.08,.36)],'#8a5a2e',.85,9); g.lathe([(.055,.30),(.06,.315),(.055,.33)],'#d9b25a',.4,9)
export([o.name for o in bpy.data.objects if o.name not in VEG],OUT+'/props.glb',False)
