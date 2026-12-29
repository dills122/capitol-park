"""Capitol Park lighting study. Run with Blender's bpy 4.5 Python module.
Input is our flattened Three.js GLB with linear vertex colour and world metre positions.
"""
from pathlib import Path
import argparse, json, struct, math, random
import bpy, numpy as np
from mathutils import Vector
P=argparse.ArgumentParser()
P.add_argument('--model',default='model/capitol-park.glb')
P.add_argument('--prefix',default='studies/test')
P.add_argument('--width',type=int,default=1280)
P.add_argument('--samples',type=int,default=12)
P.add_argument('--cpu',action='store_true')
P.add_argument('--sun',action='store_true')
P.add_argument('--legacy-cars',action='store_true',help='Use flat car panels for the early comparison model with reversed faces')
P.add_argument('--window-plate', action='store_true', help='Clear the moving cast for the fixed Stott camera, with the June GLB')
P.add_argument('--save',action='store_true')
P.add_argument('views',nargs='+')
args=P.parse_args()
if args.window_plate and args.views!=['stott']:P.error('Use stott for the window plate')
# These named groups belong to the June export in this kit. Leave seated
# diners, conversational groups, the statue and both parking lanes intact.
moving={'car 32','car 33'}|{f'person {i}' for i in [30,31,32,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,57,58,59,60,61,62]}
moving.update('car '+str(i) for i in (2,5,11,14,20,24,28,29,64,65,66))
random.seed(1931)
from streetscape import skyline,crown,dress
import summer
import patina
summer_day=args.window_plate and args.sun
def R(): return random.random()
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
cy=s.cycles
if not args.cpu:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    if any(d.type=='METAL' for d in prefs.get_devices_for_type('METAL')):
        prefs.compute_device_type='METAL'
        for d in prefs.devices: d.use=(d.type=='METAL')
        cy.device='GPU'
cy.samples=args.samples
cy.use_denoising=True
cy.use_adaptive_sampling=True
cy.adaptive_threshold=.025
cy.max_bounces=5
cy.diffuse_bounces=2
cy.glossy_bounces=3
cy.transparent_max_bounces=5
cy.sample_clamp_indirect=3
s.render.resolution_x=args.width
s.render.resolution_y=round(args.width*9/16)
s.render.resolution_percentage=100
s.render.use_persistent_data=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.3 if args.sun else .68
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.compression=18
def shader(typ): return graph.nodes.new('ShaderNode'+typ)
def pipe(o,i): graph.links.new(o,i)
def value(i,v):
    if isinstance(v,bpy.types.NodeSocket): pipe(v,i)
    else: i.default_value=v
def blend(a,b,f=1,mode='MULTIPLY'):
    m=shader('MixRGB');m.blend_type=mode
    for i,v in enumerate([f,a,b]): value(m.inputs[i],v)
    return m.outputs[0]
def mapping(x,lo,hi):
    n=shader('MapRange');pipe(x,n.inputs[0]);n.inputs[3].default_value=lo;n.inputs[4].default_value=hi
    return n.outputs[0]
def noise(coord,scale,detail=4):
    n=shader('TexNoise');pipe(coord,n.inputs[0])
    n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail
    return n.outputs[0]
mats={}
def material(kind):
    global graph
    if kind in mats: return mats[kind]
    mat=mats[kind]=bpy.data.materials.new(kind)
    mat.use_nodes=True; graph=mat.node_tree;graph.nodes.clear()
    out=shader('OutputMaterial')
    bs=shader('BsdfPrincipled')
    result=bs.outputs[0];q=bs.inputs
    geo=shader('NewGeometry');pos=geo.outputs['Position']
    c=shader('VertexColor');c.layer_name='pigment';col=c.outputs[0]
    rough=.63;metal=0
    if kind.startswith('light') or kind=='lit':
        strength=(float(kind.split()[1]) if kind!='lit' else 1.0)
        e=shader('Emission');pipe(col,e.inputs[0])
        e.inputs[1].default_value=1 if kind=='lit' else (.15 if strength<=.31 else strength*(.23 if args.sun else (1.03 if strength<2 else 2.24)))
        mat.cycles.emission_sampling='NONE'
        result=e.outputs[0]
    if kind in ['brick','stone','far wall','roof','asphalt','pavement slabs','park paving','plain']:
        stain=noise(pos,.68,6)
        grain=noise(pos,17,3)
        col=blend(col,mapping(stain,.53,1.4))
        col=blend(col,mapping(grain,.66,1.26))
        if kind in ['stone','brick','roof','park paving','pavement slabs','asphalt']:
            # Longer stains and repairs survive the final brush pass.
            vec=shader('VectorMath');vec.operation='MULTIPLY'
            pipe(pos,vec.inputs[0]);vec.inputs[1].default_value=(1,1,.23)
            weather=noise(vec.outputs[0],.207,4)
            col=blend(col,mapping(weather,.18,1.7))
            if summer_day and kind in ('stone','brick'):
                # Rain darkens the old limestone and brick in long runs.
                drip=shader('VectorMath');drip.operation='MULTIPLY'
                pipe(pos,drip.inputs[0]);drip.inputs[1].default_value=(1.,1.,.136)
                col=blend(col,mapping(noise(drip.outputs[0],1.41,4),.14,1.76))
            if summer_day and kind in ('park paving','asphalt','pavement slabs'):
                col=blend(col,mapping(noise(pos,1.83,3),.18,1.78))
            if kind=='park paving':
                col=blend(col,(.83,.99,1.1,1))
                col=blend(col,(.148,.113,.093,1),.14,'MIX')
            if kind=='roof':col=blend(col,(.78,.79,.825,1))
        bump=shader('Bump')
        t=grain; amount=.33;depth=.008
        if kind in ['asphalt','park paving','pavement slabs']:
            pools=noise(pos,.25,5)
            rough=mapping(pools,.15 if not args.sun else .46,.52 if not args.sun else .94)
            q['Coat Weight'].default_value=.24 if not args.sun else .035
            value(q['Coat Roughness'],mapping(pools,.035 if not args.sun else .25,.39))
            col=blend(col,mapping(pools,.33,.82))
            t=blend(grain,stain,.42,'MIX')
            amount=.19;depth=.005
        if kind in ['brick','park paving','pavement slabs']:
            wall=kind=='brick'
            br=shader('TexBrick')
            br.offset=.5 if kind!='pavement slabs' else 0
            br.offset_frequency=2
            if wall:
                uv=shader('Attribute');uv.attribute_name='wall'
                pipe(uv.outputs['Vector'],br.inputs[0])
            else: pipe(pos,br.inputs[0])
            a,b=(.23,.079) if wall else ((.22,.11) if kind=='park paving' else (1.48,1.48))
            for k,v in [('Scale',1.),('Mortar Size',.003 if wall else .004),('Mortar Smooth',.35),('Brick Width',a),('Row Height',b),('Color1',(1.24,1.18,1.12,1)),('Color2',(.65,.61,.58,1)),('Mortar',(.45,.41,.37,1) if wall else (.17,.15,.14,1))]: br.inputs[k].default_value=v
            col=blend(col,br.outputs[0])
            t=blend(grain,br.outputs[0],.52,'MIX')
            depth=.014;amount=.48 if wall else .32
        pipe(t,bump.inputs['Height']);bump.inputs['Strength'].default_value=amount;bump.inputs['Distance'].default_value=depth
        pipe(bump.outputs[0],q['Normal'])
    if kind=='window':
        col=(.025,.043,.059,1);metal=.76;rough=.095
        fres=shader('Fresnel');fres.inputs[0].default_value=1.65
        trans=shader('BsdfTransparent');trans.inputs[0].default_value=(.85,.91,.95,1)
        gloss=shader('BsdfAnisotropic');gloss.inputs['Color'].default_value=(.86,.95,1,1);gloss.inputs['Roughness'].default_value=.06
        mix=shader('MixShader');pipe(mapping(fres.outputs[0],.14,.93),mix.inputs[0]);pipe(trans.outputs[0],mix.inputs[1]);pipe(gloss.outputs[0],mix.inputs[2]);result=mix.outputs[0]
    if kind=='tinted glass':
        # A little through-light is enough to pick out seats in silhouette.
        fres=shader('Fresnel');fres.inputs[0].default_value=1.48
        trans=shader('BsdfTransparent');trans.inputs[0].default_value=(.32,.415,.47,1)
        gloss=shader('BsdfAnisotropic');gloss.inputs['Color'].default_value=(.73,.86,.98,1)
        gloss.inputs['Roughness'].default_value=.117
        mix=shader('MixShader');pipe(mapping(fres.outputs[0],.143,.8),mix.inputs[0])
        pipe(trans.outputs[0],mix.inputs[1]);pipe(gloss.outputs[0],mix.inputs[2]);result=mix.outputs[0]
    if kind=='leaves':
        tr=shader('BsdfTranslucent')
        pipe(col,tr.inputs[0])
        mix=shader('MixShader');mix.inputs[0].default_value=.32
        pipe(result,mix.inputs[1]);pipe(tr.outputs[0],mix.inputs[2]);result=mix.outputs[0]
    if kind=='skyglass':
        # Low iron glass reflects real surrounding buildings in a cool glaze.
        rough=.14;metal=.51
        q['Coat Weight'].default_value=.23
        q['Coat Roughness'].default_value=.079
    if kind=='car paint':
        rough=.22;metal=.45;q['Coat Weight'].default_value=.56
    if kind=='iron': rough=.34;metal=.48
    value(q['Base Color'],col);value(q['Roughness'],rough);value(q['Metallic'],metal)
    pipe(result,out.inputs[0])
    for i,n in enumerate(graph.nodes): n.location=(i%6*300,-i//6*650)
    return mat
def mesh(name,kind,points,faces,colors,normals=None):
    m=bpy.data.meshes.new(name)
    v=np.array(points,dtype='f')
    f=np.array(faces,dtype='i')
    c=np.array(colors,dtype='f')
    if kind=='asphalt':
        # Separate overlapping junction disks from road strips for ray tracing.
        v[:,2]+=np.arange(len(v))*.000028
    m.vertices.add(len(v));m.vertices.foreach_set('co',v.flatten())
    m.loops.add(f.size);m.loops.foreach_set('vertex_index',f.flatten())
    m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,f.size,f.shape[1],dtype='i'))
    m.update(calc_edges=True)
    # Preserve authored normals on the curved meshes. Hard architectural edges
    # retain face normals, including the undersides of ledges and stone trim.
    if normals is not None and not (args.legacy_cars and name.startswith('car ')) and (kind=='car paint' or name.startswith(('car ', 'person ', 'Mason statue', 'La Lanterna','lamppost'))):
        m.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=bool))
        m.normals_split_custom_set_from_vertices(normals.copy(order='C'))
    a=m.color_attributes.new(name='pigment',type='FLOAT_COLOR',domain='POINT')
    a.data.foreach_set('color',np.column_stack((c[:,:3],np.ones(len(v),'f'))).flatten())
    if kind=='brick':
        uv=m.attributes.new('wall','FLOAT_VECTOR','POINT')
        uv.data.foreach_set('vector',np.column_stack((v[:,1]*normals[:,0]-v[:,0]*normals[:,1],v[:,2],v[:,2]*0)).flatten())
    ob=bpy.data.objects.new(name,m)
    m.materials.append(material(kind));s.collection.objects.link(ob)
    return ob
def lamp(loc,watts,radius=.3,color=(1,.51,.21),kind='POINT'):
    src=bpy.data.lights.new('Glow',kind)
    src.color=color;src.energy=watts
    if kind=='POINT':src.shadow_soft_size=radius
    o=bpy.data.objects.new('Glow',src);o.location=loc;s.collection.objects.link(o)
    return o
# The GLB uses a flat mesh per semantic object/material. Its vertices are
# already in world space. Preserve the per-pane attributes for the rooms.
blob=Path(args.model).read_bytes()
n=struct.unpack_from('<I',blob,12)[0];scene=json.loads(blob[20:20+n]);start=28+n
def array(i):
    a=scene['accessors'][i];view=scene['bufferViews'][a['bufferView']]
    assert view.get('byteStride',view['byteLength']//a['count'])==view['byteLength']//a['count']
    f={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(blob,offset=start+view.get('byteOffset',0)+a.get('byteOffset',0),dtype=f,count=a['count']*dict(SCALAR=1,VEC3=3,VEC4=4)[a['type']]).reshape(a['count'],-1)
def orient(p): return np.column_stack((p[:,0],-p[:,2],p[:,1]))
extra={}
def quad(typ,a,b,c,d,color):
    p,f,k=extra.setdefault(typ,([],[],[]));i=len(p)
    p.extend((a,b,c,d));f.append((i,i+1,i+2,i+3));k.extend([color]*4)
def room(v,normal,attr,name):
    x,y,z=v[0];w=np.linalg.norm(v[1]-v[0]);h=v[2,2]-z
    if w<.03 or h<.03:return
    # Horizontal vector along each street front.
    dx,dy=(v[1,:2]-v[0,:2])/w
    shop=attr[2]==2 or z<2
    on=shop or attr[1]<(.17 if args.sun else .52)
    color=random.choice([(1,.52,.25),(1,.76,.52),(1,.46,.19),(.74,.86,1),(1,.65,.37)])
    if shop:color=(1,.49,.2) if R()<.7 else (1,.73,.51)
    brightness=(.082+.9*R()**2)*(1.32 if shop else 1.18) if on else ((.027+.17*R()**2) if args.sun else (.011+.036*R()))
    base=np.array(color if on else (.58,.7,1))*brightness
    if args.sun and not shop:
        # Blinds catch light in differently occupied apartments. Tint
        # by room so a full bank of glass never reads as one colour.
        base*=1.24
        if 'Farwell Building' in name:base*=1.23
    d=3.5 if shop else 1.8
    def pt(u,t,b):return (x+u*dx-dy*b,y+u*dy+dx*b,z+t)
    def rect(u1,u2,t1,t2,b,c):quad('lit',pt(u1,t1,b),pt(u2,t1,b),pt(u2,t2,b),pt(u1,t2,b),c)
    rect(-.01,w+.01,-.01,h+.01,d,base*.77)
    for row,k in [(0,.22),(h,1.15)]:
        quad('lit',pt(0,row,0),pt(w,row,0),pt(w,row,d),pt(0,row,d),base*k)
    for u in [0,w]:
        quad('lit',pt(u,0,0),pt(u,h,0),pt(u,h,d),pt(u,0,d),base*.42)
    if max(abs(x),abs(y))>135:return
    # Window treatments and furnishings in real depth. Keep each feature
    # inside its glazing so adjacent units cannot share a curtain.
    if summer_day and not shop and w>.4 and name.startswith(('Farwell Building','The Albert','Malcomson')):
        # Per-pane seeds keep new half-drawn shades independent of the shared rooms.
        rng=random.Random(int(attr[0]*4096))
        if rng.random()<.46:
            depth=rng.uniform(.14,.69)*h
            width=w*(1/3 if w>3.4 else .95)
            u=(rng.randrange(3)*width if w>3.4 else .017*w)
            cloth=rng.choice([(.34,.31,.254),(.18,.233,.266),(.128,.12,.108)])
            rect(u+.017,u+width-.017,h-depth,h-.018,.075,cloth)
            rect(u+.017,u+width-.017,h-depth,h-depth+.035,.071,tuple(c*.27 for c in cloth))
    if summer_day and shop:
        patina.shopfront(rect, x, y, w, h, name)
    if not shop and R()<.58:
        ht=h*(.07+.78*R()**2)
        rect(0,w,h-ht,h,.14,base*(1.6 if on else 1.15))
        rect(0,w,h-ht,h-ht+.022,.136,base*.18)
    if args.sun and not shop and attr[1]>.58:
        value=.112+.324*float(attr[1])**2
        shade=np.array((1.,.937,.812))*value
        reach=h*(.29+.68*float(attr[1])**4)
        rect(.023,w-.023,h-reach,h-.025,.103,shade)
        rect(.023,w-.023,h-reach,h-reach+.045,.095,shade*.22)
    if R()<.39 and not shop:
        for i in range(9):
            u=w*.023*i
            rect(u,u+w*.023,0,h,.165,base*(.36+.66*R()))
    if shop or on:
        u=w*(.23+.54*R())
        rect(u-.013,u+.013,h*.72,h,1.15,(.018,.014,.01))
        rect(u-w*.073,u+w*.073,h*.69,h*.74,1.14,base*5)
        rect(w*.12,w*.79,0,h*.21,d*.6,base*.19)
        rect(.08*w,w*.83,h*.205,h*.225,d*.59,base*.38)
        rect(.51*w,.81*w,.36*h,.59*h,d-.03,base*.36)
        if shop:
            for j in range(3):
                rect(0,w*.56,h*(.15+j*.115),h*(.164+j*.115),d*.88,base*.28)
                for k in range(9):
                    u=w*(k+.5)*.06
                    rect(u,u+.036*w,h*(.164+j*.115),h*(.22+j*.115+.05*R()),d*.87,base*R()*.47)
parked={}
for node in scene['nodes']:
    if 'mesh' not in node or not node['name'].endswith(' - car paint'):continue
    key=node['name'].split(' - ')[0]
    if not key.startswith('car ') or int(key.split()[1])>31:continue
    a=scene['accessors'][scene['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']]
    center=orient((np.array(a['min'])+a['max'])[None,:]*.5)[0,:2]
    rng=random.Random(key)
    r=rng.uniform(-.047,.047)
    parked[key]=(center,np.array([[math.cos(r),math.sin(r)],[-math.sin(r),math.cos(r)]]),np.array([rng.uniform(-.1,.1),rng.uniform(-.17,.17)]))
# Reuse exact placement in the browser route checks.
layout={'absent':sorted(moving),'parked':{k:[a.tolist() for a in v] for k,v in parked.items()},
        'hydrant':[5.3,2.85]}
if args.window_plate:Path(args.prefix).with_name('placement.json').write_text(json.dumps(layout))
for node in scene['nodes']:
    if 'mesh' not in node:continue
    name=node['name']
    if args.window_plate and name.split(' - ')[0] in moving:continue
    p=scene['meshes'][node['mesh']]['primitives'][0];att=p['attributes']
    kind=scene['materials'][p['material']]['name']
    v=orient(array(att['POSITION']))
    ns=orient(array(att['NORMAL']))
    f=array(p['indices']).reshape(-1,3)
    col=array(att['COLOR_0']).astype('f')/65535
    key=name.split(' - ')[0]
    if key=='traffic lights and hydrant':
        mask=(abs(v[:,0]+14.5)<.3)&(abs(v[:,1]-59)<.3)
        v[mask,:2]+=layout['hydrant']
    if key in parked:
        center,rot,offset=parked[key]
        v[:,:2]=(v[:,:2]-center)@rot+center+offset
        ns[:,:2]=ns[:,:2]@rot
    if summer_day:
        kind = patina.finish(quad, key, kind, v, col)
        if key=='planting beds':
            if kind=='leaves':continue
            if kind=='plain':
                # Retain the flat bed bottoms. The June mesh also bundled
                # the old flowers and spherical ground cover in this set.
                f=f[(v[f,2]<.405).all(axis=1)]
                col[:,:3]=(.055,.044,.023)
        if key=='paving' and kind=='plain':col[:,:3]=(.077,.127,.035)
        if key=='paving' and kind=='park paving':col[:,:3]*=(.81,1.11,1.17)
    if name.startswith('tree ') and kind=='leaves':
        if summer_day:summer.soften_tree(quad,key,v,col)
        else:crown(name,v,col,quad)
    if kind=='stone' and 'Farwell' in name and np.mean(col[:,:3])<.05:kind='iron'
    if kind=='window':
        attrs=array(att['_PANE'])
        for i in range(0,len(v),4):
            room(v[i:i+4],ns[i],attrs[i],name)
            if summer_day:summer.apartment_trim(quad,v[i:i+4],name)
    if kind=='far wall':
        for i in range(0,len(v),4):
            if summer_day and summer.frontage(quad,v[i:i+4],key):continue
            skyline(quad,v[i:i+4],args.sun)
    if 'lamppost' in name and kind.startswith('light') and not args.sun:
        loc=v.mean(0);loc[2]-=.34
        lamp(loc,298,.4)
    # Young street trees echo the park canopy on State and Grand River.
    if key in ('tree 16','tree 17','tree 18'):
        sources={'tree 16':(-12.23,-.59),'tree 17':(-15.73,5.37),'tree 18':(-13.56,28.35)}
        sites={'tree 16':[(-44,-60,.91),(-60,-60,1.13),(-48,68,.81)],
               'tree 17':[(-34,-60,1.11),(-72,-60,1.29),(-5,83,1.15)],
               'tree 18':[(-52,-60,.89),(-88,-60,1.1),(-18,93,1.16)]}
        for x,y,scale in sites[key]:
            ox,oy=sources[key]
            loc=(v-np.array([ox,oy,0]))*scale+np.array([x,y,0])
            mesh('Street tree',kind,loc,f,col,ns)
    mesh(name,kind,v,f,col,ns)
dress(quad,lamp,args.sun)
if summer_day:
    summer.edge_detail(quad)
    summer.planting(quad)
    patina.dress(quad)
for kind,(p,f,c) in extra.items():mesh('A thousand small lives',kind,p,f,c)
if not args.sun:
    for i in range(8):
        y=9.55+5.4*i
        a=lamp((-32.36,y,10.14),2250,.22,(1,.54,.22),'SPOT')
        a.data.spot_size=.69;a.data.spot_blend=.92;a.data.shadow_soft_size=.17
        a.rotation_euler=Vector((-.168,0,1)).to_track_quat('-Z','Y').to_euler()
    for i in range(7):
        y=9.55+5.4*(i+.5)
        lamp((-32.54,y,2.8),110,.74,(1,.51,.22))
        lamp((-32.28,y,10.55),238,1.05,(1,.62,.32))
        if i%2:lamp((-31.42,y,28.8),260,1.3,(1,.67,.39))
    for i in range(9):
        x=40.89-(i+.5)*2.615;y=-18.25+(i+.5)*4.56
        lamp((x-1.25,y-.72,2.92),160 if i in [3,4,5] else 56,.79)
    for i in range(5):
        x=40.89-(17+3.7*i)*.497-3.4;y=-18.25+(17+3.7*i)*.868-1.95
        lamp((x,y,3.12),90,.53,(1,.46,.17))
    for x,y in [(-31,16),(-31,22),(-23,26),(-21,16),(-23,10),(-10,62),(-7,60)]:
        lamp((x,y,2.25),52,.45,(1,.49,.18))
s.world=bpy.data.worlds.new('Detroit • west light')
s.world.use_nodes=True;graph=s.world.node_tree
tex=shader('TexCoord');sep=shader('SeparateXYZ');pipe(tex.outputs['Normal'],sep.inputs[0])
ramp=shader('ValToRGB');r=ramp.color_ramp
r.elements[0].color=((.94 if args.sun else .44),(.896 if args.sun else .6),1.15,1);r.elements[1].color=(.17,.35,.88,1)
r.elements.new(.155).color=(.25,.425,.89,1)
pipe(mapping(sep.outputs[2],0,-1.6),ramp.inputs[0])
bg=graph.nodes['Background'];pipe(ramp.outputs[0],bg.inputs[0])
bg.inputs['Strength'].default_value=1.13 if args.sun else .36
sun=lamp((0,0,140),5.67 if args.sun else .06,color=(1,.789,.567) if args.sun else (1,.53,.26),kind='SUN')
sun.rotation_euler=Vector((-1,.52,-1.63 if args.sun else -.42)).to_track_quat('-Z','Y').to_euler()
sun.data.angle=.055
if args.window_plate:
    if args.sun:
        sun.rotation_euler=Vector((-.64,.74,-1.25)).to_track_quat('-Z','Y').to_euler()
        sun.data.angle=.052
    else:
        bg.inputs['Strength'].default_value=.264
        sun.data.energy=.012
        s.view_settings.exposure=.68
# Subtle optical bloom from windows and strings of bulbs.
s.use_nodes=True
s.view_layers[0].use_pass_z=True;s.view_layers[0].pass_alpha_threshold=0

g=s.node_tree;g.nodes.clear()
rl=g.nodes.new('CompositorNodeRLayers');gl=g.nodes.new('CompositorNodeGlare');gl.glare_type='FOG_GLOW'
gl.quality='HIGH'
if gl.inputs.get('Threshold'):gl.inputs['Threshold'].default_value=1.45
if gl.inputs.get('Strength'):gl.inputs['Strength'].default_value=.28
if gl.inputs.get('Size'):gl.inputs['Size'].default_value=.42
out=g.nodes.new('CompositorNodeComposite')
mist=g.nodes.new('CompositorNodeMixRGB')
mist.inputs[2].default_value=(.098,.151,.295,1) if not args.sun else (.342,.472,.672,1)
haze=g.nodes.new('CompositorNodeMapRange')
haze.inputs[1].default_value=77 if args.sun else 63;haze.inputs[2].default_value=627 if args.sun else 497;haze.inputs[4].default_value=.68
haze.use_clamp=True;g.links.new(rl.outputs['Depth'],haze.inputs[0])
g.links.new(haze.outputs[0],mist.inputs[0]);g.links.new(rl.outputs['Image'],mist.inputs[1])
g.links.new(mist.outputs[0],gl.inputs['Image']);g.links.new(gl.outputs['Image'],out.inputs['Image'])
if args.window_plate and not args.sun:mist.inputs[2].default_value=(.066,.115,.236,1)
# Keep the unpainted camera distance from Cycles, independent of the light.
# Encoding centimetres as delta rows keeps the 16-bit depth field small.
if args.window_plate:
    distance=g.nodes.new('CompositorNodeOutputFile')
    distance.base_path=str(Path(args.prefix).absolute().parent)
    distance.format.file_format='OPEN_EXR'
    distance.format.color_mode='RGB'
    distance.format.color_depth='32'
    distance.file_slots[0].path=Path(args.prefix).name+'-z-'
    g.links.new(rl.outputs['Depth'],distance.inputs[0])
cams={
 'stott':((52.4,-60.1,58),(-18,6,14.5),49),
 'farwell':((-32.2,22,13.5),(27,1.5,5.5),34),
 'facade':((10,-12,21),(-33,26,17.6),40),
 'lanterna':((12,-3,3.82),(26,6.4,3.03),30),
 'shops':((12.8,-1,2.65),(26,5.1,4.58),45),
 'across':((16,-2,3),(-32,20,14),49),
 'curb':((15.78,1.85,2.24),(22,-7,1.72),31),
 'motors':((8.6,6.78,2.29),(23,2.79,1.84),30),
 'streetcars':((9.5,6.5,2.3),(23,2.1,1.85),27),
 'table':((17,1.6,1.8),(26.4,6.7,2.07),29),
 'south':((15.8,1.85,2.5),(41,-43,10),53),
 'north':((15.78,1.85,2.5),(17.65,29,5),51),
 'entrance':((-25.2,31.88,1.9),(-33.7,28.4,2.8),37),
 'corner':((26,-22,18),(-31,21,11),27),
 'iron':((-13,10,20),(-33.7,23,22),29)}
for key,(eye,target,fov) in cams.items():
    ca=bpy.data.cameras.new(key);ca.sensor_fit='VERTICAL';ca.sensor_height=24
    ca.lens=12/math.tan(math.radians(fov/2));ca.clip_end=3000
    cam=bpy.data.objects.new(key,ca);s.collection.objects.link(cam)
    cam.location=eye;cam.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
print('Ready',len(s.objects),flush=True)
if args.window_plate and args.sun and args.width==1920:
    # Store incident sun at chest height. Neighbouring visibility rays
    # per texel give the moving cast a continuous transition into tree shade.
    graph_eval=bpy.context.evaluated_depsgraph_get()
    toward=sun.rotation_euler.to_matrix() @ Vector((0,0,1))
    mask=np.zeros((288,336),dtype='f')
    for j in range(288):
        for i in range(336):
            if not s.ray_cast(graph_eval,Vector((i*.5-119.75,j*.5-63.75,1.17)),toward,distance=300)[0]:
                mask[j,i]=1
    for axis in [0,1]:
        mask=(np.roll(mask,1,axis)+np.roll(mask,-1,axis)+2*mask)*.25
    Path(args.prefix).with_name('sunlight.bin').write_bytes((mask*255).astype('u1').tobytes())
for key in args.views:
    s.camera=s.objects[key]
    s.render.filepath=str(Path(args.prefix+'-'+key+'.png').absolute())
    bpy.ops.render.render(write_still=True)
    if args.window_plate:
        import zlib
        img=bpy.data.images.load(str(Path(args.prefix+'-z-0001.exr').absolute()))
        pixels=np.empty(len(img.pixels),dtype=np.float32)
        img.pixels.foreach_get(pixels)
        depth=pixels.reshape(img.size[1],img.size[0],4)[:,:,0]
        # Cycles and WebGL both use a bottom-left pixel origin.
        cm=np.rint(np.clip(depth,0,300)*100).astype('<i2')
        cm[:,1:]=np.diff(cm,axis=1)
        Path(args.prefix+'-depth.bin').write_bytes(zlib.compress(cm.tobytes(),9))
        print('Z sample',depth[176,560],depth[286,380],flush=True)
if args.save:
    s.camera=s.objects['stott']
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args.prefix+'.blend').absolute()),compress=True)
