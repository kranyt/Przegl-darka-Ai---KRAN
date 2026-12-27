"""Bron (bpy): fikcyjne modele z wytloczonych profili + ikony sylwetek. +X = lufa, uchwyt w (0,0,0). Alfa koloru = chropowatosc."""
import sys, os, math, runpy
import numpy as np, bpy, bmesh
from mathutils import Vector
from PIL import Image
OUT=sys.argv[1]; T=math.tau; bpy.ops.wm.read_factory_settings(use_empty=True)
def hx(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in (1,3,5))
BK,GR,DK,WD,BR,TN,ST=('#1d2024','#3a3e44','#101215','#7a4a28','#b98b3e','#6d6a52','#7c828a')
class W:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.sm=[]
    def add(s,v,f,col,r,sm=False): b=len(s.v); s.v+=v; s.f+=[tuple(b+i for i in q) for q in f]; s.c+=[(*hx(col),r)]*len(v); s.sm+=[sm]*len(f)
    def ex(s,p,w,col,r=.4,y=0,ch=.35):
        """profil (x,z) wytloczony na szerokosc 2w, z fazowana krawedzia"""
        p=np.array(p,float); c=p.mean(0); n=len(p); k=min(w*ch,.006); q=[]
        for i in range(n):
            a=p[i]-p[i-1]; b=p[(i+1)%n]-p[i]; na=np.array([-a[1],a[0]])/(np.hypot(*a)+1e-9); nb=np.array([-b[1],b[0]])/(np.hypot(*b)+1e-9); m=na+nb; m/=max(np.hypot(*m),.3); q.append(m)
        q=np.array(q); ar=sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(n)); q*=1 if ar>0 else -1; inn=p+q*k
        v=[(x,y-w,z) for x,z in inn]+[(x,y-w+k,z) for x,z in p]+[(x,y+w-k,z) for x,z in p]+[(x,y+w,z) for x,z in inn]
        f=[tuple(range(n)),tuple(3*n+i for i in range(n))[::-1]]+[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(3) for i in range(n)]; s.add(v,f,col,r)
    def bx(s,x0,x1,z0,z1,w,col,r=.4,y=0): s.ex([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],w,col,r,y)
    def cy(s,x0,x1,z,R,col,r=.35,n=10,y=0,hole=0):
        pr=[(x0,0),(x0,R),(x1,R)]+([(x1,hole),(x1-.02,hole*.9),(x1-.02,0)] if hole else [(x1,0)]); m=len(pr)
        s.add([(x,y+q*math.cos(k/n*T),z+q*math.sin(k/n*T)) for k in range(n) for x,q in pr],[(k*m+i,k*m+i+1,((k+1)%n)*m+i+1,((k+1)%n)*m+i) for k in range(n) for i in range(m-1)],col,r,True)
    def lathe(s,pr,col,r,n=12): m=len(pr); s.add([(q*math.cos(k/n*T),q*math.sin(k/n*T),z) for k in range(n) for q,z in pr],[(k*m+i,((k+1)%n)*m+i,((k+1)%n)*m+i+1,k*m+i+1) for k in range(n) for i in range(m-1)],col,r,True)
    def make(s,name):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.polygons.foreach_set('use_smooth',s.sm)
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ca
        for i,c in enumerate(s.c): ca.data[i].color=c
        return o
def grip(g,x=0,col=BK,l=.105,a=.30): g.ex([(x-.024,.022),(x+.026,.022),(x+.026-l*a,-l),(x-.030-l*a,-l+.006),(x-.034-l*a*.5,-l*.45)],.015,col,.75); [g.bx(x-.028-l*a*q,x+.018-l*a*q,.0-l*q,.004-l*q,.0162,DK,.8) for q in(.2,.36,.52,.68,.84)]
def guard(g,x0,x1,z=-.036): g.bx(x0,x1,z,z+.005,.005,DK,.4); g.bx(x1-.005,x1,z,.02,.005,DK,.4); g.ex([(x0+.024,.02),(x0+.032,.02),(x0+.028,-.02),(x0+.020,-.022)],.004,GR,.3)
def pistol():
    g=W(); grip(g); g.ex([(-.045,.022),(.135,.022),(.135,.040),(-.045,.040)],.0135,BK,.6); g.ex([(-.052,.040),(.150,.040),(.150,.066),(.143,.072),(-.046,.072),(-.052,.064)],.0145,GR,.25); g.cy(.145,.158,.055,.0075,DK,.3,10,0,.0045)
    for k in range(6): g.bx(-.044+k*.007,-.041+k*.007,.044,.070,.0152,DK,.5)
    g.bx(.045,.080,.058,.0725,.0150,DK,.3); g.bx(.136,.143,.072,.078,.002,DK,.4); [g.bx(-.046,-.040,.072,.078,.003,DK,.4,y) for y in(-.007,.007)]; guard(g,.018,.066); g.ex([(-.052,.052),(-.066,.062),(-.062,.070),(-.050,.066)],.004,GR,.3); g.bx(-.070,-.018,-.110,-.103,.016,DK,.5); return g.make('pistol')
def smg():
    g=W(); grip(g,0); g.ex([(-.15,.022),(.17,.022),(.17,.075),(.15,.088),(-.14,.088),(-.15,.078)],.021,BK,.5); g.cy(.17,.30,.058,.014,GR,.3,10); g.cy(.30,.345,.058,.018,DK,.35,10,0,.008); guard(g,.02,.07); g.ex([(.085,.025),(.118,.025),(.108,-.15),(.070,-.15)],.0115,GR,.4); [g.bx(.074+q*.003,.110+q*.002,-.12+q*.035,-.117+q*.035,.0125,DK,.5) for q in range(4)]
    g.bx(-.10,.14,.088,.095,.008,DK,.4); [g.bx(-.10+k*.022,-.09+k*.022,.095,.099,.009,DK,.4) for k in range(11)]; g.bx(.12,.128,.095,.118,.003,DK,.4); g.bx(-.09,-.082,.095,.116,.007,DK,.4); g.bx(-.30,-.15,.066,.074,.005,GR,.3); g.bx(-.30,-.15,.034,.042,.005,GR,.3); g.ex([(-.312,-.015),(-.298,-.015),(-.292,.085),(-.312,.085)],.013,BK,.8); g.bx(.02,.09,.052,.070,.0222,DK,.3); g.cy(.10,.125,.078,.007,GR,.3,8,.022); return g.make('smg')
def shotgun():
    g=W(); g.ex([(-.055,.020),(.012,.020),(-.012,-.032),(-.060,-.030),(-.075,.0)],.016,WD,.5); g.ex([(-.060,.030),(-.060,-.028),(-.30,-.095),(-.36,-.085),(-.365,.022),(-.20,.034)],.018,WD,.45); g.bx(-.372,-.362,-.088,.024,.018,DK,.85); g.ex([(-.075,.018),(.15,.018),(.15,.074),(-.05,.074),(-.075,.055)],.019,GR,.28); guard(g,-.006,.050,-.03)
    g.cy(.15,.66,.064,.0125,GR,.22,12,0,.009); g.cy(.15,.56,.036,.0125,BK,.3,12); g.ex([(.21,.018),(.40,.018),(.41,.03),(.40,.052),(.21,.052),(.20,.03)],.021,WD,.5); [g.bx(.225+k*.02,.232+k*.02,.016,.054,.0222,'#5a341a',.6) for k in range(9)]; g.bx(.55,.57,.024,.076,.007,BK,.3); g.cy(.645,.652,.080,.004,BR,.25,8); g.bx(.02,.10,.048,.068,.0200,DK,.3); return g.make('shotgun')
def rifle():
    g=W(); grip(g,-.005); g.ex([(-.13,.024),(.17,.024),(.17,.080),(.15,.092),(-.12,.092),(-.13,.08)],.0195,BK,.5); g.ex([(.17,.030),(.42,.036),(.42,.084),(.17,.090)],.021,TN,.6); [g.bx(.20+k*.034,.220+k*.034,.052,.066,.0220,DK,.6) for k in range(6)]; g.cy(.42,.60,.060,.0085,GR,.28,10); g.cy(.60,.655,.060,.0125,DK,.35,10,0,.006); guard(g,.012,.062)
    g.ex([(.075,.028),(.125,.028),(.122,-.05),(.150,-.135),(.100,-.150),(.072,-.06)],.012,GR,.42); g.cy(-.20,-.13,.060,.013,GR,.35,10); g.ex([(-.36,-.045),(-.345,-.050),(-.24,.026),(-.18,.030),(-.18,.082),(-.36,.086)],.017,TN,.6); g.bx(-.368,-.358,-.046,.086,.017,DK,.85); g.bx(-.10,.40,.092,.099,.008,DK,.4); [g.bx(-.10+k*.026,-.088+k*.026,.099,.103,.009,DK,.4) for k in range(19)]
    g.bx(-.02,.045,.103,.108,.010,DK,.4); g.cy(-.035,.055,.128,.0185,DK,.35,12,0,.015); g.cy(-.034,.050,.128,.0150,'#5a2030',.05,12); g.bx(.392,.400,.1,.128,.003,DK,.4); g.bx(.0,.065,.056,.074,.0202,DK,.3); return g.make('rifle')
def launcher():
    g=W(); grip(g,.02); g.cy(-.42,.44,.085,.044,TN,.55,16,0,.036); g.cy(.40,.47,.085,.052,BK,.5,16,0,.036); g.cy(-.50,-.42,.085,.054,BK,.5,16,0,.038); g.bx(-.02,.07,.018,.048,.016,BK,.5); guard(g,.035,.085); grip(g,.22,BK,.09,.1); g.bx(.04,.16,.128,.145,.012,DK,.4,.02); g.cy(.03,.17,.158,.017,BK,.35,12,.02,.013); [g.cy(x,x+.012,.085,.0455,'#c8a43a',.5,16) for x in(-.30,.30)]; g.bx(-.18,-.02,.03,.044,.020,DK,.9); g.cy(.30,.455,.085,.034,'#7d2f24',.4,12); return g.make('launcher')
def bat():
    g=W(); pr=[(-.10,0),(-.10,.020),(-.085,.021),(-.078,.013),(.18,.0135),(.36,.020),(.52,.030),(.68,.0335),(.735,.029),(.75,0)]; n=14; m=len(pr); g.add([(x,q*math.cos(k/n*T),q*math.sin(k/n*T)) for k in range(n) for x,q in pr],[(k*m+i,k*m+i+1,((k+1)%n)*m+i+1,((k+1)%n)*m+i) for k in range(n) for i in range(m-1)],'#c49a62',.45,True); [g.cy(-.075+k*.024,-.055+k*.024,0,.0152,DK,.85,10) for k in range(9)]; g.cy(.44,.47,0,.0275,'#b3322a',.5,14); return g.make('bat')
def grenade():
    g=W(); g.lathe([(0,-.045),(.020,-.043),(.031,-.026),(.033,0),(.030,.022),(.018,.036),(.013,.040),(.013,.056),(0,.056)],'#4c5a37',.6,12); [g.lathe([(.0335,z-.002),(.0350,z),(.0335,z+.002)],'#2f3a22',.6,12) for z in(-.018,-.004,.010)]; g.ex([(-.004,.052),(.018,.056),(.040,.030),(.042,-.012),(.036,-.012),(.034,.026),(.016,.046),(-.004,.044)],.006,ST,.3); g.lathe([(.010,.056),(.016,.060),(.010,.064)],BR,.3,10); return g.make('grenade')
def rocket():
    g=W(); g.cy(-.16,.10,0,.030,TN,.5,12); n=12; g.add([(.10,.030*math.cos(k/n*T),.030*math.sin(k/n*T)) for k in range(n)]+[(.20,0,0)],[(k,(k+1)%n,n) for k in range(n)],'#7d2f24',.4,True); [g.ex([(-.16,.028),(-.08,.028),(-.15,.075),(-.17,.075)],.003,DK,.5) for _ in(0,)]; g.ex([(-.16,-.028),(-.08,-.028),(-.15,-.075),(-.17,-.075)],.003,DK,.5); return g.make('rocket')
O=[f() for f in (pistol,smg,shotgun,rifle,launcher,bat,grenade,rocket)]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=OUT+'/weapons.glb',export_format='GLB',use_selection=True,export_materials='NONE',export_animations=False,export_yup=True,export_texcoords=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
print({o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in O},os.path.getsize(OUT+'/weapons.glb'))
# ikony HUD (biale sylwetki) + podglad
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=8; s.cycles.use_denoising=False; s.render.film_transparent=True; s.render.resolution_x=256; s.render.resolution_y=128; s.view_settings.view_transform='Standard'
em=bpy.data.materials.new('e'); em.use_nodes=True; b=em.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,1,1,1); b.inputs['Emission Strength'].default_value=1
pm=bpy.data.materials.new('p'); pm.use_nodes=True; vc=pm.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'; q=pm.node_tree.nodes['Principled BSDF']; pm.node_tree.links.new(vc.outputs[0],q.inputs['Base Color']); pm.node_tree.links.new(vc.outputs[1],q.inputs['Roughness']); q.inputs['Metallic'].default_value=.5
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.85,.9,1); l=bpy.data.lights.new('l','SUN'); l.energy=4; lo=bpy.data.objects.new('l',l); lo.rotation_euler=(.9,.3,.2); s.collection.objects.link(lo)
sheet=Image.new('RGBA',(256*7,128),(0,0,0,0)); prev=Image.new('RGB',(512*3,256*3),(150,160,170)); cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; co=bpy.data.objects.new('c',cd); s.collection.objects.link(co); s.camera=co
for i,o in enumerate(O):
    for p in O: p.hide_render=p!=o; p.data.materials.clear(); p.data.materials.append(em)
    bb=[Vector(c) for c in o.bound_box]; mn=[min(c[k] for c in bb) for k in range(3)]; mx=[max(c[k] for c in bb) for k in range(3)]; cx,cz=(mn[0]+mx[0])/2,(mn[2]+mx[2])/2; cd.ortho_scale=max(mx[0]-mn[0],(mx[2]-mn[2])*2)*1.12; co.location=(cx,-3,cz); co.rotation_euler=(math.pi/2,0,0)
    if i<7: s.render.filepath=OUT+'/_i.png'; bpy.ops.render.render(write_still=True); a=Image.open(OUT+'/_i.png').convert('RGBA').split()[3]; t=Image.merge('RGBA',[Image.new('L',a.size,255)]*3+[a]); sheet.paste(t,(i*256,0))
    if os.environ.get('PREV'):
        o.data.materials.clear(); o.data.materials.append(pm); s.render.resolution_x,s.render.resolution_y=512,256; co.location=(cx+1.2,-3,cz+1.1); co.rotation_euler=(Vector((cx,0,cz))-co.location).to_track_quat('-Z','Y').to_euler(); s.cycles.samples=24; s.render.filepath=OUT+'/_i.png'; bpy.ops.render.render(write_still=True); t=Image.open(OUT+'/_i.png').convert('RGBA'); prev.paste(t,(i%3*512,i//3*256),t); s.render.resolution_x,s.render.resolution_y=256,128; s.cycles.samples=8
sheet.save(OUT+'/guns.png'); os.remove(OUT+'/_i.png')
if os.environ.get('PREV'): prev.save(os.environ['PREV']+'/guns.jpg')
