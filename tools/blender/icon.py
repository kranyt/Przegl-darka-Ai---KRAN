"""Ikona aplikacji: mango z lisciem na tle koralowego slonca (Cycles)."""
import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
def mat(c,r,e=0,c2=None):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=r
    if e: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e; b.inputs['Base Color'].default_value=(0,0,0,1)
    elif c2:
        t=n.nodes.new('ShaderNodeTexCoord'); g=n.nodes.new('ShaderNodeSeparateXYZ'); q=n.nodes.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].color=(*c,1); q.color_ramp.elements[1].color=(*c2,1); q.color_ramp.elements[0].position=.25; q.color_ramp.elements[1].position=.8; n.links.new(t.outputs['Generated'],g.inputs[0]); n.links.new(g.outputs[2],q.inputs[0]); n.links.new(q.outputs[0],b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value=(*c,1)
    return m
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=1); o=bpy.context.object
for v in o.data.vertices: z=v.co.z; v.co.x*=.80+.06*z*-1; v.co.x+=.16*(z*z); v.co.y*=.72; v.co.z*=1.05
bpy.ops.object.shade_smooth(); o.rotation_euler=(0,.45,0); o.data.materials.append(mat((1,.52,.02),.28,0,(.93,.12,.04)))
P=[];F=[]
for i in range(13):
    t=i/12; w=.30*math.sin(math.pi*t)**.8; x=.46+1.05*t; z=1.0+.42*math.sin(t*2.4); P+=[(x,-w,z+.09*w),(x,0,z-.05),(x,w,z+.09*w)]
    if i: a=(i-1)*3; F+=[(a,a+1,a+4,a+3),(a+1,a+2,a+5,a+4)]
me=bpy.data.meshes.new('l'); me.from_pydata(P,[],F); l=bpy.data.objects.new('l',me); s.collection.objects.link(l); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(mat((.05,.30,.07),.35)); l.rotation_euler=(-.7,0,0)
bpy.ops.mesh.primitive_circle_add(radius=2.05,fill_type='NGON',vertices=96,location=(0,3,.1),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(mat((1,.36,.2),1,1.1))
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,3.2,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(mat((.012,.10,.13),1,1.0))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.9,.85,.8,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
d=bpy.data.lights.new('k','AREA'); d.energy=420; d.size=3; k=bpy.data.objects.new('k',d); k.location=(-3,-4,4); k.rotation_euler=(-k.location).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(k)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=4.5; co=bpy.data.objects.new('c',c); co.location=(.08,-10,.12); co.rotation_euler=(math.pi/2,0,0); s.collection.objects.link(co); s.camera=co
s.render.engine='CYCLES'; s.cycles.samples=48; s.cycles.use_denoising=False; s.view_settings.view_transform='Standard'; s.render.resolution_x=s.render.resolution_y=512; s.render.filepath=sys.argv[1]; bpy.ops.render.render(write_still=True)
