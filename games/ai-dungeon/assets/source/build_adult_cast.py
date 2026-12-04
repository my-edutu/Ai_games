"""Original Ashen Oath cast. Blender 4.3+, deterministic, no downloaded geometry.

The existing CC0 KayKit deform/socket hierarchy and source gait reference are
retained. Adult rest lengths, visible surfaces, equipment, coordinated combat,
archery mechanics and the run are authored here. Output is glTF 2.0 skinning.
Run: blender -b -t 2 --python games/ai-dungeon/assets/source/build_adult_cast.py
"""
import bpy, math, json, pathlib, struct, sys, hashlib
from mathutils import Vector, Matrix, Quaternion
from math import sin, cos, pi, sqrt

ROOT=pathlib.Path(__file__).resolve().parents[4]
OUT=ROOT/'public/ai-dungeon/authored'
EVIDENCE=ROOT/'games/ai-dungeon/assets/source/evidence'
OUT.mkdir(parents=True,exist_ok=True); EVIDENCE.mkdir(parents=True,exist_ok=True)
FPS=30
SOURCE=ROOT/'public/ai-dungeon/models/player/player_swordsman.glb'
ROLES=['vanguard','revenant','warden','ranger','mystic','cultist','ranger-longbow','ranger-recurve']
if '--roles' in sys.argv: ROLES=sys.argv[sys.argv.index('--roles')+1].split(',')
RENDER='--no-render' not in sys.argv

def clamp(v,a=0,b=1): return max(a,min(b,v))
def mix(a,b,t): return a+(b-a)*t
def blend(a,b,t): return {a:1-clamp(t),b:clamp(t)}
def quat(axis,angle): return Quaternion(Vector(axis),angle)

# Archive source performances before creating an independently adult rest rig.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
source=next(o for o in bpy.data.objects if o.type=='ARMATURE')
REST={b.name: b.matrix_local.copy() for b in source.data.bones}
SOURCE_BONES={b.name:{'head':b.head_local.copy(),'tail':b.tail_local.copy(),'parent':b.parent.name if b.parent else None} for b in source.data.bones}
SOURCE_CLIPS={}
for a in list(bpy.data.actions):
    name=a.name.removesuffix('_Rig'); source.animation_data.action=a
    frames=[]
    for i in range(int(a.frame_range[1])+1):
        bpy.context.scene.frame_set(i)
        frames.append({p.name:{'matrix':p.matrix.copy(),'basis':p.matrix_basis.copy()} for p in source.pose.bones})
    SOURCE_CLIPS[name]=frames
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)

# Adult anatomical landmarks, meters, Blender Z-up/-Y-forward (glTF Y-up/+Z).
BONES={
 'root':((0,0,0),(0,0,.20),None),
 'hips':((0,0,.945),(0,0,1.075),'root'),
 'spine':((0,0,1.075),(0,0,1.35),'hips'),
 'chest':((0,0,1.35),(0,0,1.56),'spine'),
 'head':((0,0,1.605),(0,0,1.815),'chest'),
}
for side,s in [('l',1),('r',-1)]:
    BONES.update({
     'upperarm.'+side:((s*.205,0,1.495),(s*.500,.012,1.495),'chest'),
     'lowerarm.'+side:((s*.500,.012,1.495),(s*.758,0,1.495),'upperarm.'+side),
     'wrist.'+side:((s*.758,0,1.495),(s*.793,0,1.495),'lowerarm.'+side),
     'hand.'+side:((s*.793,0,1.495),(s*.885,0,1.495),'wrist.'+side),
     'handslot.'+side:((s*.847,0,1.480),(s*.847,-.085,1.480),'hand.'+side),
     'upperleg.'+side:((s*.105,0,.943),(s*.111,-.014,.520),'hips'),
     'lowerleg.'+side:((s*.111,-.014,.520),(s*.111,.015,.110),'upperleg.'+side),
     'foot.'+side:((s*.111,.015,.110),(s*.111,-.071,.020),'lowerleg.'+side),
     'toes.'+side:((s*.111,-.071,.020),(s*.111,-.205,.020),'foot.'+side),
    })
BONES.update({
 'bowupper':((.844,0,1.484),(1.15,0,1.484),'hand.l'),
 'bowlower':((.844,0,1.484),(.54,0,1.484),'hand.l'),
 'bowstring':((.919,.025,1.496),(.919,.065,1.496),'hand.l'),
 'arrow':((-.846,0,1.484),(-1.55,0,1.484),'hand.r'),
})

def new_rig(name):
    data=bpy.data.armatures.new(name+' adult armature'); rig=bpy.data.objects.new(name+'Rig',data)
    bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active=rig; rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for n,(h,t,parent) in BONES.items():
        b=data.edit_bones.new(n); b.head=h; b.tail=t
        if parent: b.parent=data.edit_bones[parent]
        # Preserve source twist/roll; only adult translations/lengths are new.
        b.align_roll(REST[n].to_3x3().col[2] if n in REST else Vector((0,0,1)))
    bpy.ops.object.mode_set(mode='OBJECT'); rig.select_set(False)
    for p in rig.pose.bones: p.rotation_mode='QUATERNION'
    rig['role']=name.split('-')[0];rig['variant']=name
    return rig

PALETTES={
 'vanguard':[(.205,.255,.280),(.39,.285,.135),(.038,.105,.110),(.060,.050,.038),(.38,.34,.26),(.07,.20,.21)],
 'revenant':[(.135,.145,.140),(.29,.165,.080),(.105,.075,.055),(.043,.036,.030),(.46,.42,.32),(.29,.09,.035)],
 'warden':[(.115,.135,.145),(.43,.325,.135),(.105,.028,.027),(.040,.035,.030),(.46,.425,.335),(.40,.13,.035)],
 'ranger':[(.155,.185,.175),(.31,.255,.145),(.047,.082,.055),(.075,.046,.023),(.30,.18,.10),(.07,.16,.10)],
 'mystic':[(.145,.170,.205),(.37,.31,.18),(.060,.071,.125),(.055,.042,.042),(.32,.23,.16),(.16,.17,.33)],
 'cultist':[(.13,.12,.125),(.30,.20,.11),(.120,.027,.035),(.045,.034,.032),(.44,.40,.30),(.34,.065,.08)],
}

def materials(role):
    mats=[]
    for i,(label,col) in enumerate(zip(['blackened steel','worn bronze edges','woven cloth','leather and mail','carved bone','inset ember'],PALETTES[role])):
        m=bpy.data.materials.new(role+' / '+label);m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1)
        p.inputs['Roughness'].default_value=[.40,.45,.93,.79,.69,.32][i]
        p.inputs['Metallic'].default_value=[.82,.74,0,.14,0,.1][i]
        vc=m.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Oath patina'
        m.node_tree.links.new(vc.outputs['Color'],p.inputs['Base Color'])
        if i==5:
            p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=.7
        m.diffuse_color=(*col,1);mats.append(m)
    return mats

class Forge:
    def __init__(self,role): self.role=role;self.v=[];self.f=[];self.mi=[];self.w=[];self.cols=[];self.part_counts={};self.parts=[];self.smooth=[]
    def add(self,label,verts,faces,mat,weights,color=1,smooth=False):
        start=len(self.v); self.v.extend([tuple(v) for v in verts]);self.f.extend([tuple(start+x for x in f) for f in faces]);self.mi.extend([mat]*len(faces))
        self.smooth.extend([smooth]*len(faces))
        self.w.extend([weights(Vector(v)) if callable(weights) else weights.copy() for v in verts])
        col=PALETTES[self.role][mat]
        for k,v in enumerate(verts):
            # Repeatable per-vertex forge/cloth variation, no global RNG.
            grain=1+.045*sin(v[0]*174+v[1]*103+v[2]*91)+.025*sin(k*2.399)
            self.cols.append(tuple(clamp(c*color*grain,0,1) for c in col)+(1,))
        self.part_counts[label]=len(faces);self.parts.append({'name':label,'vertices':[start,len(verts)],'material':mat})
    def loft(self,label,rings,mat,weights,sides=16,cap=True,axis='z',facets=0):
        verts=[]
        for c,r1,r2 in rings:
            for j in range(sides):
                a=2*pi*j/sides;f=1+facets*cos(a*4)
                if axis=='z': v=(c[0]+r1*cos(a)*f,c[1]+r2*sin(a)*f,c[2])
                elif axis=='x': v=(c[0],c[1]+r1*cos(a)*f,c[2]+r2*sin(a)*f)
                else: v=(c[0]+r1*cos(a)*f,c[1],c[2]+r2*sin(a)*f)
                verts.append(v)
        faces=[]
        for r in range(len(rings)-1):
            for j in range(sides): faces.append((r*sides+j,r*sides+(j+1)%sides,(r+1)*sides+(j+1)%sides,(r+1)*sides+j))
        if cap: faces.extend([tuple(reversed(range(sides))),tuple((len(rings)-1)*sides+j for j in range(sides))])
        self.add(label,verts,faces,mat,weights,smooth=True)
    def ribbon(self,label,points,width,depth,mat,weights):
        # A faceted raised seam following a fitted surface, not a detached tube.
        verts=[]
        for i,p in enumerate(points):
            p=Vector(p); tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(i-1,0)])
            if tangent.length<1e-6:tangent=Vector((0,0,1))
            tangent.normalize(); side=tangent.cross(Vector((0,-1,0)))
            if side.length<.01: side=Vector((1,0,0))
            side.normalize()
            verts.extend([p-side*width/2,p+Vector((0,-depth,0)),p+side*width/2])
        faces=[]
        for i in range(len(points)-1):
            for j in range(2):faces.append((i*3+j,i*3+j+1,(i+1)*3+j+1,(i+1)*3+j))
        self.add(label,verts,faces,mat,weights)
    def plate(self,label,outline,center,mat,weights,thickness=.015,color=1):
        # Convex perimeter with an articulated central ridge and bevel back.
        c=Vector(center);v=[c]+[Vector(p) for p in outline];n=len(outline)
        v.extend([Vector(p)+Vector((0,thickness,0)) for p in outline]);f=[]
        for i in range(n):f.append((0,1+i,1+(i+1)%n));f.append((1+i,1+n+i,1+n+(i+1)%n,1+(i+1)%n))
        f.append(tuple(1+n+i for i in reversed(range(n))));self.add(label,v,f,mat,weights,color)
    def ellipsoid(self,label,c,rx,ry,rz,mat,weights,sides=12,rows=7):
        rings=[]
        for i in range(rows+1):
            a=-pi/2+pi*i/rows;f=max(.025,cos(a));rings.append(((c[0],c[1],c[2]+rz*sin(a)),rx*f,ry*f))
        self.loft(label,rings,mat,weights,sides=sides)
    def tube(self,label,points,radii,mat,weights,sides=8):
        v=[]
        for i,p in enumerate(points):
            p=Vector(p);d=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
            if d.length<1e-5:d=Vector((0,0,1))
            d.normalize();x=d.cross(Vector((0,1,0)))
            if x.length<.01:x=d.cross(Vector((1,0,0)))
            x.normalize();y=d.cross(x).normalized()
            for j in range(sides):v.append(p+radii[i]*(x*cos(j*2*pi/sides)+y*sin(j*2*pi/sides)))
        f=[]
        for i in range(len(points)-1):
            for j in range(sides):f.append((i*sides+j,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,(i+1)*sides+j))
        f.extend([tuple(reversed(range(sides))),tuple((len(points)-1)*sides+j for j in range(sides))]);self.add(label,v,f,mat,weights)
    def make(self,rig,mats):
        mesh=bpy.data.meshes.new(self.role+' original forged surface');mesh.from_pydata(self.v,[],self.f);mesh.update()
        obj=bpy.data.objects.new(self.role+' • continuous body and fitted equipment',mesh);bpy.context.collection.objects.link(obj)
        for m in mats:mesh.materials.append(m)
        for p,mi,sm in zip(mesh.polygons,self.mi,self.smooth):p.material_index=mi;p.use_smooth=sm
        color=mesh.color_attributes.new(name='Oath patina',type='FLOAT_COLOR',domain='POINT')
        for d,c in zip(color.data,self.cols):d.color=c
        groups={n:obj.vertex_groups.new(name=n) for n in BONES}
        for i,weights in enumerate(self.w):
            total=sum(weights.values())
            for n,w in weights.items():
                if w>1e-6:groups[n].add([i],w/total,'REPLACE')
        mod=obj.modifiers.new('Full body skeletal deformation','ARMATURE');mod.object=rig
        obj.parent=rig;obj['original_geometry']=True;obj['surface_parts']=len(self.parts)
        # UVs are unnecessary: patina is supplied by original vertex colors.
        return obj

def torso_weight(v):
    z=v.z
    if z<1.04:return {'hips':1}
    if z<1.20:return blend('hips','spine',(z-1.04)/.16)
    if z<1.36:return blend('spine','chest',(z-1.20)/.16)
    return {'chest':1}

def leg_weight(side,v):
    if v.z>.84:return blend('upperleg.'+side,'hips',(v.z-.84)/.15)
    if v.z>.58:return {'upperleg.'+side:1}
    if v.z>.46:return blend('lowerleg.'+side,'upperleg.'+side,(v.z-.46)/.12)
    if v.z>.17:return {'lowerleg.'+side:1}
    return blend('foot.'+side,'lowerleg.'+side,(v.z-.10)/.07)

def arm_weight(side,v):
    x=abs(v.x)
    if x<.23:return blend('chest','upperarm.'+side,(x-.17)/.06)
    if x<.46:return {'upperarm.'+side:1}
    if x<.54:return blend('upperarm.'+side,'lowerarm.'+side,(x-.46)/.08)
    if x<.74:return {'lowerarm.'+side:1}
    if x<.79:return blend('lowerarm.'+side,'hand.'+side,(x-.74)/.05)
    return {'hand.'+side:1}

def add_body(f,role):
    heavy=role in ['vanguard','warden'];slim={'ranger':.87,'mystic':.94,'cultist':.82,'revenant':.86,'warden':1.14}.get(role,1)
    # Joined-looking continuous fitted mail underlayer: shoulders, elbow and knee
    # joints are skin-deformed rather than rigid floating attachments.
    rings=[((0,0,z),x*slim,y) for z,x,y in [(.885,.135,.088),(.96,.153,.100),(1.045,.132,.084),(1.13,.133,.09),(1.25,.176,.105),(1.38,.203,.113),(1.46,.206,.096),(1.51,.157,.078),(1.555,.064,.055),(1.625,.058,.052)]]
    f.loft('fitted mail torso neck and pelvis',rings,3,torso_weight,sides=24)
    for side,s in [('l',1),('r',-1)]:
        aw=lambda v,side=side:arm_weight(side,v);lw=lambda v,side=side:leg_weight(side,v)
        f.loft(side+' continuous arm sleeve',[((s*x,0,1.495),y,z) for x,y,z in [(.175,.078,.081),(.225,.080,.084),(.305,.073,.079),(.425,.059,.065),(.485,.054,.058),(.51,.053,.057),(.555,.058,.064),(.66,.050,.055),(.752,.038,.041),(.79,.040,.037),(.845,.045,.033),(.886,.034,.028)]],3,aw,axis='x',sides=16)
        f.loft(side+' continuous leg and knee',[((s*mix(.105,.111,clamp((.94-z)/.4)),mix(0,-.014,clamp((.94-z)/.4)),z),x*slim,y) for z,x,y in [(.95,.088,.083),(.865,.090,.088),(.75,.082,.078),(.63,.062,.058),(.55,.055,.056),(.515,.055,.056),(.465,.056,.056),(.37,.056,.056),(.25,.045,.045),(.15,.037,.041),(.10,.043,.051)]],3,lw,sides=16)
        # Five visible curled digits around a real gripped haft, including thumb.
        for k in range(4):
            xx=s*(.811+k*.018)
            f.tube(side+' curled gauntlet finger '+str(k),[(xx,.034,1.508),(xx,.049,1.489),(xx,.035,1.466),(xx,.004,1.461)],[.011,.012,.011,.009],0 if heavy else 3,{'hand.'+side:1},sides=6)
        f.tube(side+' opposed thumb',[(s*.814,-.031,1.49),(s*.836,-.044,1.47),(s*.856,-.019,1.46)],[.017,.014,.010],0 if heavy else 3,{'hand.'+side:1},sides=7)
        f.plate(side+' raised gauntlet back',[(s*.789,-.028,1.528),(s*.846,-.036,1.532),(s*.886,-.025,1.523),(s*.884,.026,1.522),(s*.803,.033,1.526)],(s*.843,0,1.541),0,{'hand.'+side:1},.012)
        boot(side,s,f)
    # Pelvis is human, with belts and overlapping articulated tassets rather than
    # an inflated barrel. Layer edges are physically inset into the underbody.
    f.loft('leather waist belt',[((0,0,z),x,y) for z,x,y in [(1.005,.151,.104),(1.055,.149,.100)]],3,{'hips':1},sides=24)
    f.plate('cast bronze belt clasp',[(-.040,-.107,1.005),(.040,-.107,1.005),(.040,-.109,1.057),(-.040,-.109,1.057)],(0,-.122,1.031),1,{'hips':1},.012)
    f.plate('recessed belt clasp face',[(-.023,-.123,1.013),(.023,-.123,1.013),(.023,-.123,1.047),(-.023,-.123,1.047)],(0,-.126,1.03),3,{'hips':1},.004)

def boot(side,s,f):
    weight={'foot.'+side:1};verts=[];outline=[(-.043,.080),(.043,.080),(.057,.032),(.060,-.095),(.043,-.218),(.013,-.244),(-.019,-.240),(-.047,-.212),(-.062,-.090),(-.057,.030)]
    for z,scale in [(0,1),(.024,1.02),(.047,.96),(.105,.88)]:
        for x,y in outline:verts.append((s*.111+x*scale,y,z+(0 if z<.1 else .025*clamp((y+.2)/.25))))
    faces=[];n=len(outline)
    for r in range(3):
        for j in range(n):faces.append((r*n+j,r*n+(j+1)%n,(r+1)*n+(j+1)%n,(r+1)*n+j))
    faces.extend([tuple(reversed(range(n))),tuple(3*n+j for j in range(n))]);f.add(side+' leather welt and fitted boot',verts,faces,3,weight)
    f.loft(side+' boot ankle', [((s*.111,.015,z),rx,ry) for z,rx,ry in [(.065,.05,.065),(.13,.047,.05),(.195,.044,.047)]],3,weight,sides=12)
    for k in range(4 if f.role in ['vanguard','warden'] else 2):
        y=-.184+k*.039;z=.106+k*.006;half=.055+(.006 if k==2 else 0)
        f.plate(side+' articulated sabaton '+str(k),[(s*.111-half,y-.023,z-.008),(s*.111+half,y-.023,z-.008),(s*.111+half,y+.026,z),(s*.111-half,y+.026,z)],(s*.111,y,z+.017),0 if f.role in ['vanguard','warden'] else 3,weight,.012)

def role_armor(f,role):
    """Structural role construction, not ornaments on the same plate mannequin."""
    if role=='warden':
        # Monumental overlapping slab armor, a deep central breastbone and a
        # high gorget; substantially wider shoulder and pelvis masses.
        f.loft('warden black iron back carapace',[((0,.02,z),rx,ry) for z,rx,ry in [(1.05,.169,.113),(1.24,.221,.149),(1.44,.242,.125),(1.51,.172,.104)]],0,torso_weight,sides=12,facets=.06)
        for k,(z,w,h) in enumerate([(1.40,.213,.17),(1.23,.189,.13),(1.095,.160,.095)]):
            f.plate('warden monumental thorax slab '+str(k),[(-w,-.102,z+h*.45),(0,-.157,z+h*.64),(w,-.102,z+h*.45),(w*.88,-.124,z-h*.50),(0,-.170,z-h*.68),(-w*.88,-.124,z-h*.50)],(0,-.199,z),0,torso_weight,.028)
            for s in [-1,1]:f.ribbon('warden deep bronze slab edge',[(s*w,-.104,z+h*.45),(s*w*.88,-.127,z-h*.5),(0,-.174,z-h*.68)],.015,.005,1,torso_weight)
        f.loft('warden tall ancient gorget',[((0,0,z),rx,ry) for z,rx,ry in [(1.48,.112,.096),(1.57,.108,.090),(1.61,.085,.074)]],0,{'chest':1},sides=12)
        for s,side in [(1,'l'),(-1,'r')]:
            aw=lambda v,side=side:arm_weight(side,v);lw=lambda v,side=side:leg_weight(side,v)
            f.plate(side+' warden jutting fortress shoulder',[(s*.19,-.072,1.568),(s*.29,-.108,1.637),(s*.414,-.060,1.598),(s*.451,-.052,1.474),(s*.332,-.093,1.429),(s*.205,-.086,1.473)],(s*.31,-.151,1.535),0,aw,.090)
            f.ribbon(side+' warden shoulder cut rim',[(s*.20,-.077,1.570),(s*.29,-.112,1.640),(s*.414,-.066,1.602),(s*.449,-.057,1.478)],.019,.005,1,aw)
            for x,z in [(.34,1.54),(.395,1.52)]:f.plate(side+' warden shoulder ancient tally',[(s*x-.006,-.138,z-.024),(s*x+.006,-.138,z-.024),(s*x+.006,-.138,z+.024),(s*x-.006,-.138,z+.024)],(s*x,-.143,z),1,aw,.003)
            f.loft(side+' warden tapered gauntlet',[((s*x,0,1.495),ry,rz) for x,ry,rz in [(.555,.084,.085),(.60,.091,.095),(.75,.050,.058)]],0,aw,sides=10,axis='x',facets=.10)
            f.loft(side+' warden armored upper arm',[((s*.36,0,1.495),.077,.079),((s*.455,0,1.495),.066,.070)],0,aw,sides=10,axis='x')
            f.loft(side+' warden cuisse',[((s*.115,-.002,z),rx,ry) for z,rx,ry in [(.91,.101,.105),(.77,.101,.104),(.62,.077,.075)]],0,lw,sides=12)
            f.loft(side+' warden greave slab',[((s*.111,0,z),rx,ry) for z,rx,ry in [(.49,.075,.082),(.36,.079,.080),(.16,.050,.056)]],0,lw,sides=10,facets=.12)
            f.plate(side+' warden arched knee',[ (s*.111-.07,-.055,.58),(s*.111,-.09,.625),(s*.111+.07,-.055,.58),(s*.111+.07,-.063,.505),(s*.111,-.095,.46),(s*.111-.07,-.063,.505)],(s*.111,-.125,.545),0,lw,.026)
            for j in range(3):
                z=1.015-j*.074;f.plate(side+' warden long fauld slab '+str(j),[(s*.025,-.122,z),(s*.180,-.103,z+.01),(s*.204,-.104,z-.063),(s*.055,-.153,z-.096)],(s*.115,-.176,z-.045),0,{'hips':.7,'upperleg.'+side:.3},.028)
        f.plate('warden worn ivory funerary seal',[(-.045,-.202,1.41),(0,-.205,1.46),(.045,-.202,1.41),(.031,-.209,1.34),(0,-.217,1.32),(-.031,-.209,1.34)],(0,-.222,1.39),4,{'chest':1},.014)
        return
    if role=='revenant':
        # Exposed asymmetrical ribcage and long bone on one side; a damaged,
        # half-surviving armor culture rather than the Vanguard's fitted suit.
        for s in [-1,1]:
            for k in range(5):
                z=1.415-k*.045;w=.164-k*.009
                f.tube('revenant exposed rib '+str(s)+' '+str(k),[(s*.012,-.105,z),(s*w*.68,-.126,z-.015),(s*w,-.067,z-.033),(s*w*.90,.030,z-.020)],[.009,.013,.012,.008],4,torso_weight,sides=8)
            f.tube('revenant collar bone',[(0,-.062,1.484),(s*.095,-.092,1.484),(s*.183,-.045,1.474)],[.014,.019,.014],4,{'chest':1},sides=8)
        f.tube('revenant sternum',[(0,-.112,1.45),(0,-.145,1.29),(0,-.119,1.19)],[.018,.021,.014],4,torso_weight,sides=8)
        f.plate('revenant surviving broken right breastplate',[(-.011,-.156,1.412),(-.15,-.098,1.426),(-.178,-.091,1.338),(-.127,-.123,1.315),(-.146,-.112,1.25),(-.055,-.138,1.205),(-.012,-.151,1.256)],(-.091,-.174,1.34),0,torso_weight,.018)
        f.plate('revenant torn single shoulder',[(-.19,-.062,1.565),(-.27,-.095,1.597),(-.399,-.051,1.54),(-.366,-.063,1.484),(-.317,-.092,1.51),(-.29,-.101,1.46),(-.222,-.084,1.481)],(-.285,-.133,1.535),0,lambda v:arm_weight('r',v),.055)
        for side,s in [('l',1),('r',-1)]:
            aw=lambda v,side=side:arm_weight(side,v);lw=lambda v,side=side:leg_weight(side,v)
            for off in [-.025,.025]:f.tube(side+' exposed forearm bones',[(s*.54,-.034,1.495+off),(s*.64,-.041,1.495+off),(s*.75,-.025,1.495+off)],[.016,.013,.018],4,aw,sides=7)
            f.tube(side+' knee to ankle bone',[(s*.111,-.056,.50),(s*.111,-.054,.34),(s*.111,-.045,.17)],[.035,.024,.033],4,lw,sides=9)
            if side=='r':f.loft('revenant single rusted leg plate',[((s*.111,-.003,z),rx,ry) for z,rx,ry in [(.86,.09,.085),(.72,.075,.074),(.62,.058,.06)]],0,lw,sides=10)
            else:f.tube('revenant exposed left femur',[(s*.111,-.077,.87),(s*.111,-.081,.73),(s*.111,-.062,.58)],[.034,.025,.037],4,lw,sides=9)
        return
    if role=='ranger':
        f.loft('ranger fitted leather jerkin',[((0,0,z),rx,ry) for z,rx,ry in [(1.06,.128,.091),(1.18,.147,.102),(1.36,.181,.111),(1.445,.176,.099),(1.486,.122,.073)]],3,torso_weight,sides=20)
        f.plate('ranger tailored diagonal leather overlap',[(-.157,-.062,1.46),(-.035,-.111,1.468),(.145,-.085,1.22),(.119,-.092,1.11),(-.069,-.108,1.17)],(-.012,-.132,1.32),3,torso_weight,.013)
        f.ribbon('ranger diagonal shoulder strap',[(-.165,-.047,1.49),(-.055,-.117,1.36),(.070,-.12,1.22),(.132,-.084,1.08)],.035,.006,3,torso_weight)
        f.ribbon('ranger seam stitching',[(-.15,-.07,1.46),(-.03,-.122,1.33),(.10,-.11,1.14)],.004,.002,1,torso_weight)
        for side,s in [('l',1),('r',-1)]:
            aw=lambda v,side=side:arm_weight(side,v);lw=lambda v,side=side:leg_weight(side,v)
            f.loft(side+' ranger forearm leather bracer',[((s*.57,0,1.495),.063,.063),((s*.72,0,1.495),.044,.047)],3,aw,sides=12,axis='x')
            for xx in [.58,.70]:f.loft(side+' ranger bracer straps',[((s*xx,0,1.495),.065 if xx<.6 else .049,.066 if xx<.6 else .051),((s*(xx+.013),0,1.495),.064 if xx<.6 else .049,.065 if xx<.6 else .051)],1,aw,sides=12,axis='x')
            f.loft(side+' ranger boot gaiter',[((s*.111,.005,z),rx,ry) for z,rx,ry in [(.16,.043,.048),(.29,.052,.055),(.40,.058,.060)]],3,lw,sides=12)
        f.plate('ranger single flat bow shoulder',[ (.19,-.056,1.557),(.28,-.077,1.576),(.35,-.058,1.526),(.31,-.077,1.47),(.22,-.081,1.478)],(.271,-.108,1.53),3,lambda v:arm_weight('l',v),.04)
        for s in [-1,1]:f.loft('ranger fitted belt pouch',[((s*.156,-.046,z),.036,.034) for z in [.94,1.016]],3,{'hips':1},sides=8)
        return
    # Casters are clothed, with neither steel cuirass nor plated knee system.
    f.loft(role+' fitted woven upper robe',[((0,0,z),rx,ry) for z,rx,ry in [(1.01,.147,.107),(1.16,.151,.104),(1.32,.177,.114),(1.46,.19 if role=='mystic' else .163,.098),(1.52,.10,.070)]],2,torso_weight,sides=24)
    for side,s in [('l',1),('r',-1)]:
        aw=lambda v,side=side:arm_weight(side,v)
        f.loft(side+' '+role+' loose sleeve',[((s*x,0,1.495),ry,rz) for x,ry,rz in [(.19,.09,.092),(.30,.091,.090),(.44,.075,.077),(.51,.062,.064),(.60,.074,.077),(.73,.063,.064)]],2,aw,sides=16,axis='x')
        f.loft(side+' '+role+' tied cuff',[((s*.73,0,1.495),.063,.064),((s*.755,0,1.495),.048,.047)],3,aw,sides=14,axis='x')
    if role=='mystic':
        for s in [-1,1]:f.ribbon('mystic broad embroidered stole',[(s*.10,-.051,1.52),(s*.18,-.08,1.43),(s*.124,-.12,1.26),(s*.095,-.122,1.05)],.060,.005,1,torso_weight)
        f.ellipsoid('mystic chest sapphire',(0,-.123,1.39),.025,.011,.034,5,{'chest':1},sides=12,rows=8)
    else:
        for k in range(4):
            z=1.12+k*.035;f.tube('cultist body binding cord',[(-.14,-.045,z),(0,-.120,z-.015),(.14,-.045,z+.018)],[.008,.008,.008],3,torso_weight,sides=6)
        for s in [-1,1]:f.tube('cultist tied bone fetish',[(s*.14,-.085,1.42),(s*.10,-.129,1.31),(s*.11,-.12,1.21)],[.011,.014,.010],4,torso_weight,sides=7)

def add_armor(f,role):
    if role!='vanguard':return role_armor(f,role)
    heavy=role in ['vanguard','warden'];robe=role in ['mystic','cultist'];mat=0 if heavy or role=='revenant' else 3
    f.loft('forged fitted cuirass',[((0,0,z),rx,ry) for z,rx,ry in [(1.075,.141,.098),(1.12,.152,.111),(1.22,.179,.122),(1.34,.214 if heavy else .20,.131),(1.42,.213 if heavy else .195,.119),(1.477,.175,.095)]],mat,torso_weight,sides=24,facets=.025)
    # Cuirass fluting: five raised converging ridges match the anatomical surface.
    for s in [-1,1]:
        for k in range(2):
            x=.055+k*.061
            f.ribbon('cuirass converging flute '+str(s)+' '+str(k),[(s*x*.50,-.114,1.12),(s*x*.73,-.132,1.24),(s*x,-.135+abs(x)*.12,1.36),(s*x*.90,-.110,1.45)],.014 if heavy else .009,.008,1 if k==0 else 0,torso_weight)
    f.plate('sternum pointed crest',[(-.034,-.131,1.407),(0,-.119,1.468),(.034,-.131,1.407),(.019,-.146,1.30),(0,-.138,1.246),(-.019,-.146,1.30)],(0,-.159,1.368),1,torso_weight,.009)
    f.plate('sternum inset',[(-.011,-.160,1.39),(0,-.161,1.426),(.011,-.160,1.39),(0,-.163,1.33)],(0,-.165,1.381),3,torso_weight,.004)
    # Segmented belly lames, each with a distinct forged lip.
    for k in range(3):
        z=1.08+k*.040;w=.148+k*.008
        f.loft('abdominal plate lame '+str(k),[((0,0,z),w,.106+k*.005),((0,0,z+.026),w+.006,.110+k*.005)],mat,torso_weight,sides=24)
        f.ribbon('abdominal bronze lip '+str(k),[(-w*.8,-.071,z),(0,-.114-k*.004,z-.004),(w*.8,-.071,z)],.009,.004,1,torso_weight)
    f.loft('gorget neck seal',[((0,0,z),rx,ry) for z,rx,ry in [(1.497,.087,.074),(1.531,.083,.071),(1.55,.071,.062)]],0,{'chest':1},sides=16)
    for side,s in [('l',1),('r',-1)]:
        aw=lambda v,side=side:arm_weight(side,v);lw=lambda v,side=side:leg_weight(side,v)
        # Pauldron is fitted to a continuous shoulder. Three overlapping curved
        # lames retain a silhouette at the actual 120–220 px game body size.
        width=1.13 if role=='warden' else (1 if heavy else .84)
        for k in range(3):
            xx=.216+k*.049
            f.loft(side+' curved pauldron lame '+str(k),[((s*(xx-.018),0,1.495),.107*width-k*.010,.099*width-k*.006),((s*(xx+.022),0,1.495),.121*width-k*.012,.117*width-k*.009),((s*(xx+.047),0,1.495),.098*width-k*.008,.094*width-k*.006)],mat,aw,sides=16,axis='x',facets=.045)
        # Cuff plates stop before elbow, so the dark joint can actually flex.
        for name,a,b,r0,r1 in [('rerebrace',.35,.457,.077,.061),('vambrace',.558,.736,.071,.045)]:
            f.loft(side+' fitted '+name,[((s*a,0,1.495),r0,r0*1.05),((s*(a+.03),0,1.495),r0*1.07,r0*1.08),((s*b,0,1.495),r1,r1*1.07)],mat,aw,sides=12,axis='x',facets=.06)
            f.loft(side+' '+name+' bronze cuff',[((s*(b-.012),0,1.495),r1*1.08,r1*1.13),((s*(b+.002),0,1.495),r1*1.08,r1*1.13)],1,aw,sides=12,axis='x')
        f.ellipsoid(side+' elbow couter',(s*.502,.011,1.491),.055,.069,.067,0,aw,sides=12,rows=5)
        # Thigh plate and large diamond kneecap make the adult leg lengths clear.
        f.loft(side+' thigh cuisse',[((s*.11,-.005,z),rx,ry) for z,rx,ry in [(.91,.091,.089),(.84,.094,.095),(.71,.077,.082),(.625,.061,.064)]],mat,lw,sides=12,facets=.06)
        x=s*.111
        f.plate(side+' angular kneecap',[(x-.056,-.058,.565),(x,-.073,.603),(x+.056,-.058,.565),(x+.060,-.064,.512),(x,-.082,.471),(x-.060,-.064,.512)],(x,-.106,.539),0,lw,.025)
        f.loft(side+' forged greave',[((x,0,z),rx,ry) for z,rx,ry in [(.478,.060,.068),(.425,.066,.072),(.33,.057,.061),(.21,.045,.052),(.16,.043,.049)]],mat,lw,sides=12,facets=.08)
        f.ribbon(side+' shin central ridge',[(x,-.064,.462),(x,-.083,.405),(x,-.063,.29),(x,-.054,.17)],.021,.009,1,lw)
        # Fitted fauld/tassets cover upper thigh, not the entire crotch void.
        for j in range(2):
            z=.995-j*.064
            f.plate(side+' articulated tasset '+str(j),[(s*.041,-.109,z),(s*.161,-.076,z+.009),(s*.188,-.076,z-.047),(s*.078,-.116,z-.072)],(s*.116,-.132,z-.024),mat,{'hips':.55,'upperleg.'+side:.45},.018)
    # Fine visible rivets remain physically on plate borders, one material batch.
    for s in [-1,1]:
        for z in [1.19,1.29,1.39]:f.ellipsoid('cuirass flush rivet', (s*(.138+(z-1.19)*.10),-.092,z),.009,.006,.009,1,torso_weight,sides=7,rows=4)

def cloth_panel(f,label,rows,width,mat,back=False,split=0,ragged=False):
    verts=[];cols=10
    for r,(z,y) in enumerate(rows):
        t=r/(len(rows)-1);w=mix(width*.66,width,t)
        for j in range(cols+1):
            u=j/cols;x=(u-.5)*2*w;pleat=.014*sin(u*pi*8)*(0.3+t)
            zz=z+(.019*sin(u*31) if ragged and r==len(rows)-1 else 0)
            verts.append((x,y+pleat,zz))
    faces=[]
    for r in range(len(rows)-1):
        for j in range(cols):
            if split and r>1 and abs((j+.5)/cols-.5)<split:continue
            faces.append((r*(cols+1)+j,r*(cols+1)+j+1,(r+1)*(cols+1)+j+1,(r+1)*(cols+1)+j))
    def weight(v):
        if back and v.z>1.14:return torso_weight(v)
        if v.z>.87:return {'hips':1} if not back else blend('hips','spine',clamp((v.z-.92)/.25))
        side='l' if v.x>=0 else 'r';return {'hips':.46,'upperleg.'+side:.54}
    f.add(label,verts,faces,mat,weight)
    # Visible contrasting woven hem / seam (geometry follows exactly the cloth).
    for s in [-1,1]:
        pts=[]
        for r,(z,y) in enumerate(rows):
            t=r/(len(rows)-1);pts.append((s*mix(width*.66,width,t)*.86,y-.007,z+.006))
        f.ribbon(label+' woven border',pts,.012,.002,1,weight)

def add_cloth(f,role):
    if role in ['mystic','cultist']:
        rings=[]
        for z,rx,ry in [(1.035,.147,.11),(.88,.177,.131),(.68,.218,.153),(.44,.258,.174),(.25 if role=='mystic' else .28,.282 if role=='mystic' else .244,.19)]:
            rings.append(((0,.01,z),rx,ry))
        def robeweight(v):
            if v.z>.87:return {'hips':1}
            return {'hips':.72,'upperleg.l' if v.x>0 else 'upperleg.r':.28}
        f.loft(role+' continuous flared ankle robe',rings,2,robeweight,sides=28,cap=False,facets=.055)
        if role=='mystic':
            cloth_panel(f,'mystic broad rear ceremonial drape',[(1.49,.105),(1.25,.16),(1.0,.17),(.71,.195),(.44,.22),(.25,.25)],.295,2,back=True,split=0)
            for s in [-1,1]:f.ribbon('mystic long woven stole',[(s*.10,-.123,1.06),(s*.11,-.155,.83),(s*.14,-.173,.59),(s*.18,-.19,.29)],.047,.003,1,robeweight)
            for j in range(7):
                a=pi+pi*j/6;f.ribbon('mystic bound robe hem',[(.265*cos(a),.01+.185*sin(a),.28),(.267*cos(a+.13),.01+.186*sin(a+.13),.28)],.013,.002,1,robeweight)
        else:
            cloth_panel(f,'cultist torn asymmetrical back veil',[(1.51,.084),(1.26,.148),(1.01,.16),(.72,.18),(.35,.22)],.201,2,back=True,split=.12,ragged=True)
            for s in [-1,1]:
                f.plate('cultist ragged hanging apron',[(s*.018,-.137,1.03),(s*.136,-.113,1.03),(s*.18,-.16,.50),(s*.11,-.185,.20 if s<0 else .33),(s*.09,-.174,.42),(s*.032,-.16,.30)],(s*.09,-.185,.71),2,robeweight,.005)
        return
    if role=='ranger':
        f.plate('ranger short single shoulder weather cloak',[(-.13,.075,1.493),(-.245,.10,1.46),(-.31,.16,1.20),(-.275,.23,.89),(-.11,.24,.81),(.055,.18,1.06),(.028,.10,1.40)],(-.12,.25,1.22),2,torso_weight,.008)
        cloth_panel(f,'ranger short split leather overskirt',[(1.04,-.117),(.92,-.13),(.80,-.13)],.11,3,split=.14)
        return
    if role=='revenant':
        cloth_panel(f,'revenant shredded burial skirt',[(1.055,-.103),(.95,-.125),(.80,-.135),(.62,-.14)],.132,2,split=.17,ragged=True)
        f.plate('revenant torn half mantle',[(-.14,.09,1.49),(-.25,.14,1.45),(-.23,.20,1.04),(-.15,.22,.75),(-.06,.21,.87),(.02,.18,1.21),(-.02,.12,1.46)],(-.13,.23,1.22),2,torso_weight,.006)
        return
    robe=role in ['mystic','cultist'];warden=role=='warden'
    end=.38 if robe else (.56 if warden else .70)
    cloth_panel(f,'split front oath tabard',[(1.07,-.115),(.99,-.140),(.88,-.148),(.74,-.137),(end,-.115)],.152 if robe else .118,2,split=.11,ragged=role in ['revenant','cultist'])
    cape_end=.30 if warden else (.46 if robe else .67)
    cloth_panel(f,'shoulder fastened back mantle',[(1.49,.095),(1.32,.152),(1.12,.159),(.92,.174),(.72,.192),(cape_end,.205)],.260 if warden else .205,2,back=True,split=.06,ragged=role in ['revenant','cultist'])
    # Two bronze clasps fasten the mantle into the gorget.
    for s in [-1,1]:f.ellipsoid('mantle gorget clasp',(s*.092,-.070,1.486),.021,.012,.020,1,{'chest':1},sides=10,rows=5)
    if role=='warden':
        for s in [-1,1]:
            for k in range(4):
                x=s*(.195+k*.022);z=1.52-k*.009
                f.tube('warden woven shoulder braid',[(x,-.065,z),(x,-.102,z-.015),(s*.12,-.137,1.41)],[.008,.008,.006],1,{'chest':1},sides=6)

def helmet(f,role):
    w={'head':1}
    hood=role in ['ranger','mystic','cultist']
    skull=role=='revenant'
    # Underlying adult head is 0.238 m tall. No legacy geometry or head scaling.
    f.loft('adult cranial and jaw volume',[((0,0,z),rx,ry) for z,rx,ry in [(1.595,.048,.056),(1.624,.066,.072),(1.677,.081,.083),(1.747,.088,.087),(1.790,.067,.068),(1.817,.030,.036),(1.824,.005,.010)]],3 if role=='cultist' else 4 if skull or hood else 0,w,sides=20,facets=.015)
    if hood:
        # Open-faced continuous hood with a genuine hole around the face.
        verts=[];faces=[];rows=[(1.565,.091,.083),(1.64,.113,.115),(1.74,.114,.12),(1.825,.087,.090),(1.855,.02,.025)]
        if role=='cultist':rows=[(1.53,.135,.106),(1.65,.125,.12),(1.77,.109,.114),(1.93,.064,.073),(2.025,.003,.010)]
        if role=='mystic':rows=[(1.55,.125,.086),(1.66,.124,.119),(1.77,.115,.120),(1.82,.091,.093),(1.844,.036,.040)]
        seg=18
        for z,rx,ry in rows:
            for j in range(seg+1):
                a=-.18*pi+(1.36*pi)*j/seg
                verts.append((rx*cos(a),ry*sin(a)+.008,z))
        for r in range(len(rows)-1):
            for j in range(seg):faces.append((r*(seg+1)+j,r*(seg+1)+j+1,(r+1)*(seg+1)+j+1,(r+1)*(seg+1)+j))
        f.add('open tailored cowl',verts,faces,2,w)
        if role=='cultist':
            f.plate('cultist long folded face veil',[(-.090,-.078,1.78),(0,-.120,1.84),(.090,-.078,1.78),(.050,-.098,1.60),(0,-.116,1.55),(-.050,-.098,1.60)],(0,-.140,1.69),2,w,.012)
            for s in [-1,1]:f.plate('cultist deep ember eye slit',[(s*.017,-.139,1.738),(s*.055,-.115,1.739),(s*.055,-.115,1.733),(s*.017,-.139,1.731)],(s*.034,-.129,1.736),5,w,.002)
        else:
            for s in [-1,1]:f.ribbon('hood stitched face border',[(s*.076,-.047,1.577),(s*.094,-.065,1.665),(s*.095,-.066,1.745),(s*.067,-.046,1.820),(0,-.014,1.845)],.011,.004,3,w)
            if role=='ranger':f.plate('ranger fitted leather mouth wrap',[(-.060,-.082,1.681),(.060,-.082,1.681),(.056,-.083,1.626),(0,-.085,1.602),(-.056,-.083,1.626)],(0,-.101,1.647),3,w,.008)
            f.plate('human sculpted nose',[(-.014,-.085,1.713),(0,-.097,1.727),(.014,-.085,1.713),(.020,-.094,1.675),(0,-.105,1.669),(-.020,-.094,1.675)],(0,-.124,1.688),4,w,.004)
            if role=='mystic':
                for s in [-1,1]:f.tube('mystic visible aged brow',[(s*.016,-.09,1.723),(s*.041,-.091,1.726),(s*.065,-.075,1.72)],[.006,.008,.006],3,w,sides=6)
                f.tube('mystic short dark beard',[(-.048,-.061,1.65),(0,-.093,1.603),(.048,-.061,1.65)],[.012,.024,.012],3,w,sides=8)
    elif skull:
        f.plate('skeletal brow',[(-.079,-.059,1.75),(-.032,-.094,1.754),(0,-.101,1.733),(.032,-.094,1.754),(.079,-.059,1.75),(.07,-.078,1.701),(0,-.111,1.708),(-.07,-.078,1.701)],(0,-.115,1.739),4,w,.015)
        for s in [-1,1]:
            f.plate('deep eye socket',[(s*.014,-.100,1.72),(s*.061,-.086,1.724),(s*.068,-.090,1.687),(s*.022,-.108,1.684)],(s*.041,-.111,1.701),3,w,.006)
            f.ellipsoid('inset revenant eye',(s*.039,-.115,1.702),.011,.004,.006,5,w,sides=8,rows=4)
            f.plate('carved cheekbone',[(s*.076,-.068,1.686),(s*.047,-.099,1.667),(s*.021,-.105,1.644),(s*.063,-.078,1.640)],(s*.059,-.112,1.671),4,w,.013)
        f.plate('nasal cavity',[(-.011,-.107,1.687),(.011,-.107,1.687),(.015,-.105,1.660),(-.015,-.105,1.660)],(0,-.113,1.675),3,w,.004)
        for j in range(7):
            x=(j-3)*.013
            f.loft('individual skull tooth',[((x,-.083,1.624),.005,.012),((x,-.087,1.643),.006,.014)],4,w,sides=6)
        f.tube('skeletal lower jaw',[(-.055,-.057,1.646),(-.050,-.080,1.610),(0,-.095,1.601),(.050,-.080,1.610),(.055,-.057,1.646)],[.012,.012,.014,.012,.012],4,w,sides=8)
    else:
        f.loft('pointed bascinet shell',[((0,0,z),rx,ry) for z,rx,ry in [(1.603,.059,.071),(1.64,.083,.091),(1.705,.102,.105),(1.766,.102,.104),(1.811,.074,.079),(1.845,.025,.036),(1.850,.003,.008)]],0,w,sides=20,facets=.02)
        # Angular visor is a fitted solid surface; the black apertures are inset.
        f.plate('forged pointed visor',[(-.081,-.067,1.724),(0,-.109,1.737),(.081,-.067,1.724),(.071,-.084,1.652),(0,-.105,1.603),(-.071,-.084,1.652)],(0,-.131,1.677),0,w,.012)
        for s in [-1,1]:
            f.plate('recessed visor eye slit',[(s*.012,-.127,1.711),(s*.071,-.088,1.715),(s*.071,-.091,1.704),(s*.012,-.128,1.701)],(s*.038,-.112,1.707),3,w,.002)
            f.ribbon('visor brow metal rim',[(s*.009,-.126,1.718),(s*.044,-.108,1.723),(s*.077,-.078,1.724)],.010,.004,1,w)
            for k in range(3):
                z=1.646+k*.014;x=s*(.033+(2-k)*.003)
                f.plate('visor breathing aperture',[(x-.005,-.114,z),(x+.005,-.114,z),(x+.005,-.115,z+.008),(x-.005,-.115,z+.008)],(x,-.116,z+.004),3,w,.002)
        f.ribbon('bascinet raised sagittal seam',[(0,-.112,1.729),(0,-.086,1.798),(0,-.035,1.848),(0,.05,1.821),(0,.085,1.75)],.013,.003,1,w)
    if role=='warden':
        # Low forged crown grows directly out of helmet; no floating ornament.
        f.loft('warden fitted crown band',[((0,0,1.784),.102,.102),((0,0,1.803),.094,.093)],1,w,sides=16)
        for j in range(7):
            a=-pi*.8+j*pi*.6/3;x=.091*cos(a);y=.091*sin(a)
            top=1.905+(.018 if j==3 else 0)
            f.plate('warden crown tooth',[(x-.014,y,1.797),(x+.014,y,1.797),(x*.90,y*.90,top)],(x,y-.008,1.826),1,w,.012)
    if role in ['mystic','cultist']:
        f.plate('cowl forehead reliquary',[(-.016,-.103,1.77),(0,-.105,1.80),(.016,-.103,1.77),(0,-.110,1.73)],(0,-.117,1.768),1,w,.006)
    if role in ['ranger','mystic']:
        for s in [-1,1]:f.plate('small shadowed eye',[ (s*.018,-.087,1.709),(s*.052,-.079,1.709),(s*.052,-.079,1.699),(s*.018,-.087,1.699)],(s*.035,-.093,1.704),3,w,.002)

def sword(f,role):
    w={'hand.r':1};s=-1;grip=-.846;z=1.484;y=0
    length=.84 if role=='warden' else (.66 if role=='revenant' else .72)
    # The blade axis is continuous through the CLOSED hand and leather haft.
    f.loft('leather wrapped sword hilt',[((x,y,z),r,r) for x,r in [(-.79,.018),(-.84,.019),(-.902,.018)]],3,w,sides=10,axis='x')
    f.ellipsoid('sword peened pommel',(-.773,y,z),.027,.029,.029,1,w,sides=10,rows=6)
    for k in range(7):
        x=-.797-k*.015;f.loft('sword grip wrap', [((x,y,z),.020,.020),((x-.004,y,z),.020,.020)],1,w,sides=8,axis='x')
    f.tube('swept solid crossguard',[(-.940,-.120,z),(-.916,-.085,z),(-.907,0,z),(-.916,.085,z),(-.940,.120,z)],[.015,.017,.021,.017,.015],1,w,sides=8)
    xs=[-.92,-1.00,-.92-length*.72,-.92-length*.91,-.92-length]
    widths=[.039,.047,.037,.025,.001]
    if role=='warden':widths=[.049,.073,.063,.040,.001]
    if role=='revenant':widths=[.040,.057,.065,.045,.002]
    verts=[]
    for x,ww in zip(xs,widths):verts.extend([(x,-ww,z),(x,0,z+.013),(x,ww,z),(x,0,z-.013)])
    faces=[]
    for i in range(4):
        for j in range(4):faces.append((i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j))
    faces.extend([(3,2,1,0),(16,17,18,19)]);f.add('full tang diamond section forged blade',verts,faces,0,w,1.85)
    f.ribbon('blade central dark fuller',[(-.99,0,z+.014),(-1.20,0,z+.014),(-.92-length*.82,0,z+.014)],.009,.001,3,w)
    return {'bone':'hand.r','restGrip':[-.846,0,1.484],'restTip':[xs[-1],0,z],'length':length}

def shield(f,role):
    # A real hand-held kite shield. Build in the bone's original rest space;
    # its closed gauntlet and two fitted leather straps occupy the rear plane.
    w={'hand.l':1};center=Vector((.845,0,1.49))
    if role=='warden':return
    if role=='revenant':
        outline=[(-.19,-.10),(-.16,.12),(-.02,.18),(.04,.11),(.08,.17),(.19,.04),(.15,-.11),(.03,-.16),(-.035,-.11),(-.10,-.17)]
        pts=[center+Vector((u,-.060,z)) for u,z in outline]
        f.plate('revenant broken asymmetrical burial buckler',pts,center+Vector((0,-.098,0)),3,w,.026)
        for i in [0,1,4,5,6,8]:f.tube('revenant surviving buckler rim',[pts[i],pts[(i+1)%len(pts)]],[.009,.009],0,w,sides=6)
        f.plate('revenant buckler rusted boss',[center+Vector((u,-.103,z)) for u,z in [(-.055,-.04),(-.035,.056),(.041,.045),(.057,-.027)]],center+Vector((0,-.132,0)),0,w,.014)
        f.tube('revenant actual buckler grip',[(.808,.013,1.49),(.875,.013,1.49)],[.015,.015],3,w,sides=8)
        return
    # Rest shield extends along X (idle vertical) and Z (idle horizontal).
    long=.34 if role=='warden' else .275;wide=.185 if role=='warden' else .153
    outline=[(-long*.78,wide*.62),(-long*.62,wide),(long*.28,wide*.86),(long,0),(long*.28,-wide*.86),(-long*.62,-wide),(-long*.78,-wide*.62)]
    v=[]
    for u,t in outline:v.append(center+Vector((u,-.064,t)))
    c=center+Vector((-.01,-.102,0));f.plate('forged convex kite shield',v,c,0,w,.026)
    # Seven edge segments and inset panel keep metal/leather material hierarchy.
    for i,p in enumerate(v):f.tube('shield rolled bronze rim',[p,v[(i+1)%len(v)]],[.009,.009],1,w,sides=6)
    inner=[center+Vector((u*.76,-.090,t*.76)) for u,t in outline]
    f.plate('shield recessed oath field',inner,center+Vector((0,-.117,0)),2,w,.008)
    f.ribbon('shield axial iron spine',[center+Vector((-.19,-.119,0)),center+Vector((0,-.137,0)),center+Vector((long*.78,-.104,0))],.019,.004,1,w)
    f.tube('shield hand grip',[(.816,.008,1.49),(.855,.008,1.49),(.885,-.025,1.49)],[.015,.015,.015],3,w,sides=8)
    f.tube('shield fitted forearm strap',[(.75,-.032,1.43),(.75,.030,1.46),(.75,.032,1.52),(.75,-.032,1.55)],[.013,.013,.013,.013],3,w,sides=6)

def staff(f,role):
    w={'hand.r':1};x=-.845
    if role=='mystic':
        f.tube('mystic tall ashwood pilgrim staff',[(.045,0,1.484),(-.27,.008,1.484),(-.62,-.007,1.484),(-.846,0,1.484),(-1.36,-.005,1.484),(-1.73,.015,1.484)],[.018,.019,.017,.021,.017,.016],3,w,sides=10)
        wheel=[(.045+.155*cos(a*2*pi/20),.125*sin(a*2*pi/20),1.484) for a in range(21)]
        f.tube('mystic vertical astrolabe staff wheel',wheel,[.012]*len(wheel),1,w,sides=8)
        for s in [-1,1]:f.tube('mystic staff crossed spokes',[(-.11,0,1.484),(.045,s*.103,1.484),(.20,0,1.484)],[.007,.008,.007],1,w,sides=7)
        f.ellipsoid('mystic staff luminous enclosed stone',(.045,-.010,1.484),.046,.033,.032,5,w,sides=12,rows=7)
        for xx in [-.32,-.64,-.97,-1.39,-1.70]:f.loft('mystic staff bronze ferrule',[((xx,0,1.484),.023,.023),((xx-.024,0,1.484),.023,.023)],1,w,sides=10,axis='x')
        return {'bone':'hand.r','restGrip':[-.846,0,1.484],'restTip':[.20,0,1.484],'length':1.93}
    if role=='cultist':
        f.tube('cultist crooked charred staff',[(-.29,0,1.484),(-.48,.032,1.49),(-.69,-.021,1.484),(-.846,0,1.484),(-1.14,.032,1.488),(-1.48,-.012,1.484)],[.022,.026,.021,.023,.020,.014],3,w,sides=8)
        f.tube('cultist hooked sacrificial crook',[(-.31,0,1.484),(-.15,.113,1.484),(.042,.108,1.484),(.091,.008,1.484),(-.021,-.076,1.484),(-.082,-.052,1.484)],[.025,.024,.019,.015,.010,.003],4,w,sides=9)
        for xx in [-.43,-.73,-.98,-1.25]:f.loft('cultist staff bound cord',[((xx,0,1.484),.027,.027),((xx-.042,0,1.484),.027,.027)],2,w,sides=10,axis='x')
        f.ellipsoid('cultist crook captive ember',(-.06,.031,1.484),.021,.018,.017,5,w,sides=10,rows=6)
        return {'bone':'hand.r','restGrip':[-.846,0,1.484],'restTip':[.091,.008,1.484],'length':1.58}
    # Held at center by the same closed fist. Long staff points outward in bind,
    # down/up in idle; it is not an orbiting presentation prop.
    f.tube('gnarled staff haft',[(-.44,0,1.484),(-.70,.005,1.484),(-.845,0,1.484),(-1.15,-.007,1.484),(-1.63,0,1.484)],[.018,.017,.019,.018,.015],3,w,sides=10)
    for xx in [-.50,-.72,-.96,-1.41,-1.61]:f.loft('staff metal ferrule',[((xx,0,1.484),.024,.024),((xx-.026,0,1.484),.024,.024)],1,w,sides=10,axis='x')
    for s in [-1,1]:f.tube('staff forked reliquary',[(-.46,0,1.484),(-.38,s*.074,1.484),(-.28,s*.067,1.484),(-.23,s*.014,1.484)],[.020,.019,.014,.009],1,w,sides=8)
    f.ellipsoid('staff enclosed carved relic',(-.33,0,1.484),.058,.041,.038,4,w,sides=12,rows=7)
    f.ellipsoid('staff inset focal gem',(-.33,-.040,1.484),.024,.008,.021,5,w,sides=10,rows=6)
    return {'bone':'hand.r','restGrip':[-.846,0,1.484],'restTip':[-.23,0,1.484],'length':1.40}

def bow(f):
    w={'hand.l':1};center=Vector((.844,0,1.484));variant=getattr(f,'variant','ranger')
    half=.83 if variant.endswith('longbow') else (.53 if variant.endswith('recurve') else .67)
    def curve(u):
        if variant.endswith('recurve'):return -.13*sin(abs(u)*pi)+.105*abs(u)**6
        if variant.endswith('longbow'):return -.075*sin(abs(u)*pi)
        return -.105*sin(abs(u)*pi)+.022*abs(u)**5
    fractions=[-1,-.88,-.70,-.48,-.22,0,.22,.48,.70,.88,1]
    pts=[center+Vector((u*half,curve(u),.012)) for u in fractions]
    def limb_weight(v):
        u=clamp((abs(v.x-center.x)-.065)/(.24 if half>.6 else .18));return {'hand.l':1-u,'bowupper' if v.x>center.x else 'bowlower':u}
    radii=[.010,.014,.017,.020,.023,.026,.023,.020,.017,.014,.010]
    f.tube(('tall yew longbow' if variant.endswith('longbow') else 'compact recurved composite bow' if variant.endswith('recurve') else 'laminated field bow'),pts,radii,3,limb_weight,sides=10)
    nock=Vector(BONES['bowstring'][0])
    def string_weight(v):
        upper=v.x>nock.x;tip=pts[-1].x if upper else pts[0].x;u=clamp(abs(v.x-nock.x)/abs(tip-nock.x));return {'bowstring':1-u,'bowupper' if upper else 'bowlower':u}
    f.tube('deforming physical bowstring',[pts[0],nock,pts[-1]],[.0032,.0032,.0032],4,string_weight,sides=6)
    for u in [-.66,-.32,.32,.66]:
        t=u*half;f.tube('bow fitted bronze limb binding',[center+Vector((t-.016,curve(u),.012)),center+Vector((t+.016,curve(u),.012))],[.023,.023],1,limb_weight,sides=8)
    f.tube('bow wrapped grip',[center+Vector((-.046,0,.012)),center+Vector((.046,0,.012))],[.030,.030],2,w,sides=10)
    # Nock, shaft, fletching and point are one fully skinned arrow. Its bone is
    # held at the physical string nock during drawing and hidden after release.
    aw={'arrow':1};z=1.484
    f.tube('nocked arrow shaft',[(-.846,0,z),(-1.54,0,z)],[.0045,.0035],4,aw,sides=7)
    for s in [-1,1]:
        f.plate('nocked arrow feather',[(-.875,s*.003,z),(-.955,s*.004,z),(-.949,s*.030,z),(-.894,s*.026,z)],(-.918,s*.019,z+.002),2,aw,.003)
    f.plate('nocked broadhead',[(-1.53,-.018,z),(-1.59,0,z),(-1.53,.018,z),(-1.544,0,z)],(-1.55,0,z+.007),0,aw,.008)
    # Quiver and six arrows are fixed to chest; no extra draw calls.
    f.loft('leather back quiver',[((.115,.158,z),rx,ry) for z,rx,ry in [(1.03,.037,.036),(1.42,.049,.045)]],3,{'chest':1},sides=10)
    for k in range(5):
        x=.087+k*.014;y=.156+.012*(k%2)
        f.tube('quiver arrow shaft',[(x,y,1.20),(x,y,1.60)],[.003,.003],4,{'chest':1},sides=5)
        f.plate('quiver arrow fletching',[(x-.012,y,1.60),(x-.013,y,1.55),(x+.012,y,1.55),(x+.010,y,1.60)],(x,y-.002,1.575),2,{'chest':1},.003)
    return {'bone':'hand.l','restGrip':list(center),'restTip':list(pts[0]),'length':half*2,'variant':'longbow' if variant.endswith('longbow') else 'recurve' if variant.endswith('recurve') else 'standard','mechanismBones':['bowupper','bowlower','bowstring','arrow'],'releaseSeconds':11/30}

# Offline retargeting. Mesh remains attached to this one skeleton; there are no
# runtime overlays, head transforms, fabricated impacts, or gameplay mutations.
def source_sample(name,t):
    arr=SOURCE_CLIPS[name];p=clamp(t)*(len(arr)-1);i=min(int(p),len(arr)-2);a=p-i
    out={}
    for n in BONES:
        if n not in REST:continue
        l1,q1,s1=arr[i][n]['matrix'].decompose();l2,q2,s2=arr[i+1][n]['matrix'].decompose()
        out[n]=Matrix.LocRotScale(l1.lerp(l2,a),q1.slerp(q2,a),Vector((1,1,1)))
    return out

def set_world_pose(rig,name,pos,rotation):
    rig.pose.bones[name].matrix=Matrix.LocRotScale(pos,rotation,Vector((1,1,1)))
    bpy.context.view_layer.update()

def track_value(keys,t,index):
    for i in range(len(keys)-1):
        a,b=keys[i],keys[i+1]
        if t<=b[0]:
            u=clamp((t-a[0])/(b[0]-a[0]));u=u*u*(3-2*u)
            return Vector(a[index]).lerp(Vector(b[index]),u)
    return Vector(keys[-1][index])

def adult_arms(rig,nr,mode,t):
    """Offline arm retarget: preserve source torso timing and its real rig, but
    solve adult reaches to a closed grip. The chibi source's broad arm spread
    cannot be copied literally onto 0.6-meter arms without a cruciform pose.
    """
    role=rig['role']
    swing=[(0,(-.31,-.13,1.05),(-.08,-.12,-.99)),(.18,(-.40,.10,1.49),(-.34,.22,.91)),(.26,(-.40,.07,1.50),(-.28,.17,.94)),(.378,(-.19,-.49,1.20),(.04,-.96,-.27)),(.54,(-.21,-.39,1.00),(.12,-.59,-.80)),(.76,(-.25,-.20,.98),(-.05,-.22,-.97)),(1,(-.31,-.13,1.05),(-.08,-.12,-.99))]
    bowleft=[(0,(.30,-.18,1.22)),(.12,(.17,-.43,1.42)),(.25,(.065,-.78,1.53)),(.40,(.065,-.78,1.54)),(.48,(.065,-.78,1.54)),(.68,(.13,-.46,1.39)),(1,(.30,-.18,1.22))]
    bowright=[(0,(-.31,-.13,1.05)),(.12,(.09,-.38,1.44)),(.25,(.025,-.26,1.61)),(.32,(.012,-.075,1.645)),(11/27,(.012,-.075,1.645)),(.46,(-.018,.055,1.66)),(.56,(-.045,.035,1.62)),(.76,(-.26,-.13,1.18)),(1,(-.31,-.13,1.05))]
    for side,s in [('r',-1),('l',1)]:
        un='upperarm.'+side;ln='lowerarm.'+side;wn='wrist.'+side;hn='hand.'+side;sn='handslot.'+side
        target=Vector((-.31,-.13,1.05)) if side=='r' else Vector((.30,-.18,1.22))
        if role=='warden' and side=='l':target=Vector((.37,-.10,1.04))
        if role=='revenant':target.z-=.05;target.x+=s*.035
        blade=Vector((-.08,-.12,-.99))
        if mode=='Attack':
            if side=='r':target=track_value(swing,t,1);blade=track_value(swing,t,2).normalized()
            else:target+=Vector((.12,.065,-.035))*sin(pi*t)
        elif mode=='Walk':
            target+=Vector((.025*sin(t*2*pi),.055*sin(t*2*pi+s),-.018+.020*cos(t*4*pi)))
            blade=Vector((-.08+.04*sin(t*2*pi),-.13+.09*sin(t*2*pi+s),-.99)).normalized()
        elif mode=='Run':
            # Oppose the support leg; the armed fist carries a real weapon and
            # never inherits the exaggerated empty-handed sprint swing.
            target+=Vector((.012*s,s*.20*cos(t*2*pi),.09+.025*cos(t*4*pi)))
            blade=Vector((-.08,-.24+.12*s*cos(t*2*pi),-.96)).normalized()
        elif mode=='Idle':target.z+=.003*sin(t*2*pi)
        elif mode=='Guard':target+=Vector((-.035 if side=='l' else .015,-.10,.10 if side=='l' else .035))*sin(pi*t)
        elif mode=='Dodge':target+=Vector((s*-.045,-.04,.06))*sin(pi*t)
        elif mode=='BowShoot':
            target=track_value(bowleft if side=='l' else bowright,t,1)
            draw=track_value([(0,(0,0,0)),(.20,(1,0,0)),(.60,(1,0,0)),(1,(0,0,0))],t,1).x
            if side=='r':blade=blade.lerp(Vector((0,-1,0)),draw).normalized()
        elif mode=='Cast':
            pulse=sin(pi*clamp(t/.84)) if t<.84 else 0
            if role=='warden':
                hammer=[(0,tuple(target)),(.20,(s*.26,.02,1.76)),(.30,(s*.26,.02,1.76)),(.394,(s*.24,-.49,.94)),(.62,(s*.25,-.35,.92)),(1,tuple(target))]
                target=track_value(hammer,t,1)
                if side=='r':blade=track_value([(0,(-.08,-.12,-.99)),(.20,(-.12,.16,.98)),(.30,(-.12,.16,.98)),(.394,(.02,-.31,-.95)),(.62,(.05,-.38,-.92)),(1,(-.08,-.12,-.99))],t,1).normalized()
            else:target=target.lerp(Vector((s*.20,-.42,1.40 if role=='mystic' else 1.28)),pulse)
        elif mode=='Hurt':target+=Vector((s*.035,.045,.025))*sin(pi*t)
        # Right blade: the planar steel stays in the actual fist throughout the
        # wind-up, forward contact and recovery; left shield stays in guard.
        if side=='r':
            xx=-blade.normalized();yy=Vector((1,0,0));yy=(yy-xx*yy.dot(xx)).normalized();zz=xx.cross(yy).normalized()
            D=Matrix((xx,yy,zz)).transposed();hq=D.to_quaternion()@nr[hn].to_quaternion()
        else:
            hq=SOURCE_CLIPS['Idle'][0][hn]['matrix'].to_quaternion()@REST[hn].to_quaternion().inverted()@nr[hn].to_quaternion()
            if mode=='BowShoot':
                bowD=Matrix(((0,0,1),(0,-1,0),(1,0,0))).transposed()
                draw=track_value([(0,(0,0,0)),(.20,(1,0,0)),(.60,(1,0,0)),(1,(0,0,0))],t,1).x;hq=hq.slerp(bowD.to_quaternion()@nr[hn].to_quaternion(),draw)
        H=rig.pose.bones[un].head.copy();handD=hq@nr[hn].to_quaternion().inverted()
        wristOffset=handD@(Vector(BONES[hn][0])-Vector(BONES[wn][0]));A=target-wristOffset
        L1=(Vector(BONES[un][1])-Vector(BONES[un][0])).length;L2=(Vector(BONES[ln][1])-Vector(BONES[ln][0])).length
        delta=A-H;dist=min(delta.length,L1+L2-.004);direction=delta.normalized();A=H+direction*dist
        along=(L1*L1-L2*L2+dist*dist)/(2*dist);height=sqrt(max(.00001,L1*L1-along*along))
        pole=Vector((s*.75,.65,-.05))
        if mode=='BowShoot':pole=Vector((-.25,1.0,.15)) if side=='r' else Vector((.3,0,-1))
        bend=(pole-direction*pole.dot(direction)).normalized();K=H+direction*along+bend*height
        for n,a,b in [(un,H,K),(ln,K,A)]:
            restdir=Vector(BONES[n][1])-Vector(BONES[n][0]);q=restdir.rotation_difference(b-a)@nr[n].to_quaternion();set_world_pose(rig,n,a,q)
        wq=handD@nr[wn].to_quaternion();set_world_pose(rig,wn,A,wq)
        handPos=A+wristOffset;set_world_pose(rig,hn,handPos,hq)
        slotPos=rig.pose.bones[hn].matrix@nr[hn].inverted()@Vector(BONES[sn][0]);set_world_pose(rig,sn,slotPos,handD@nr[sn].to_quaternion())

def body_choreography(rig,nr,src,mode,t):
    role=rig['role'];h=Vector((0,0,.915));hipyaw=0;hippitch=.015;spinepitch=.015;chestyaw=0;chestpitch=0;roll=0
    if role=='warden':h.z=.895
    if role=='revenant':h.z=.875;h.x=-.024;spinepitch=.13;chestpitch=.10;roll=-.055
    if role=='cultist':h.z=.90;spinepitch=.08;chestpitch=.06
    if mode=='Attack':
        keys=[(0,(0,0,.915),(0,.015,.015,)),(.18,(-.055,.065,.835),(.32,-.025,-.04)),(.26,(-.06,.07,.830),(.38,-.03,-.04)),(.378,(.045,-.125,.845),(-.30,.08,.17)),(.54,(.060,-.160,.825),(-.43,.09,.21)),(.76,(.02,-.055,.875),(-.10,.035,.06)),(1,(0,0,.915),(0,.015,.015))]
        h=track_value(keys,t,1);angles=track_value(keys,t,2);hipyaw,hippitch,spinepitch=angles
        chestyaw=track_value([(0,(0,0,0)),(.24,(.21,0,0)),(.40,(-.24,0,0)),(.56,(-.22,0,0)),(1,(0,0,0))],t,1).x
        if role=='warden':h.z-=.025;spinepitch*=1.12
        if role=='revenant':h.x-=.025;h.z-=.025;spinepitch+=.12;roll=-.07
    elif mode=='BowShoot':
        draw=track_value([(0,(0,0,0)),(.24,(1,0,0)),(.52,(1,0,0)),(1,(0,0,0))],t,1).x
        hipyaw=-1.05*draw;chestyaw=-.25*draw;h.z-=.025*draw;spinepitch=.015
    elif mode=='Walk':
        phase=2*pi*t;sl=max(0,src['foot.l'].translation.z-.109);sr=max(0,src['foot.r'].translation.z-.109)
        h.x=clamp((sr-sl)*.6,-.045,.045);h.z-=.018-.011*cos(phase*2);hipyaw=.09*sin(phase);chestyaw=-.15*sin(phase);hippitch=.045;spinepitch=.025;roll=-.025*sin(phase)
        if role=='revenant':h.z-=.035;spinepitch+=.12
    elif mode=='Run':
        # Two contacts per cycle. Compression follows landing; pelvis rises
        # into the brief flight after toe-off. Body stays inside a fixed root.
        step=(t*2)%1
        h.z=track_value([(0,(.855,0,0)),(.27,(.820,0,0)),(.72,(.845,0,0)),(.86,(.895,0,0)),(1,(.855,0,0))],step,1).x
        h.y=-.035;h.x=.026*cos(t*2*pi);hipyaw=.10*cos(t*2*pi)
        chestyaw=-.18*cos(t*2*pi);hippitch=.11;spinepitch=.08;roll=-.025*cos(t*2*pi)
        if role=='revenant':h.z-=.025;spinepitch+=.09
    elif mode=='Guard':h.z-=.065*sin(pi*t);h.y-=.035*sin(pi*t);spinepitch+=.075*sin(pi*t)
    elif mode=='Dodge':h.x-=.18*sin(pi*t);h.z-=.13*sin(pi*t);hipyaw=.16*sin(pi*t);roll=-.20*sin(pi*t)
    elif mode=='Cast':
        pulse=sin(pi*t);h.z-=.03*pulse;hipyaw=.12*pulse;chestyaw=-.17*pulse;spinepitch-=.035*pulse
        if role=='warden':
            h+=track_value([(0,(0,0,0)),(.20,(0,.035,-.075)),(.30,(0,.035,-.075)),(.394,(0,-.13,-.15)),(.62,(0,-.13,-.16)),(1,(0,0,0))],t,1)
            spinepitch+=track_value([(0,(0,0,0)),(.20,(-.07,0,0)),(.30,(-.07,0,0)),(.394,(.31,0,0)),(.62,(.35,0,0)),(1,(0,0,0))],t,1).x
    elif mode=='Hurt':
        pulse=sin(pi*t);h.y+=.07*pulse;h.z-=.06*pulse;spinepitch-=.16*pulse;chestyaw=.13*pulse
    elif mode=='Idle':h.z+=.003*sin(2*pi*t);spinepitch+=.006*sin(2*pi*t)
    Rh=quat((0,0,1),hipyaw)@quat((1,0,0),hippitch)@quat((0,1,0),roll)
    Rs=Rh@quat((1,0,0),spinepitch);Rc=Rs@quat((0,0,1),chestyaw)@quat((1,0,0),chestpitch)
    set_world_pose(rig,'hips',h,Rh@nr['hips'].to_quaternion())
    for n,parent,R in [('spine','hips',Rs),('chest','spine',Rc),('head','chest',quat((0,0,1),hipyaw*.12)@quat((1,0,0),.025+max(0,spinepitch)*.22))]:
        p=rig.pose.bones[parent].matrix@nr[parent].inverted()@Vector(BONES[n][0]);set_world_pose(rig,n,p,R@nr[n].to_quaternion())
    # Shoulders/hip sockets stay connected to the retimed torso and pelvis.
    for n in ['upperarm.l','upperarm.r','upperleg.l','upperleg.r']:
        par=BONES[n][2];p=rig.pose.bones[par].matrix@nr[par].inverted()@Vector(BONES[n][0]);set_world_pose(rig,n,p,rig.pose.bones[n].matrix.to_quaternion())

def animate_bow(rig,nr,mode,t):
    hand=rig.pose.bones['hand.l'].matrix;D=hand@nr['hand.l'].inverted()
    draw=track_value([(0,(0,0,0)),(.14,(0,0,0)),(.32,(1,0,0)),(11/27,(1,0,0)),(12/27,(0,0,0)),(.48,(.10,0,0)),(.52,(0,0,0)),(1,(0,0,0))],t,1).x if mode=='BowShoot' else 0
    for n,s in [('bowupper',1),('bowlower',-1)]:
        p=D@Vector(BONES[n][0]);q=D.to_quaternion()@quat((0,0,1),s*.18*draw)@nr[n].to_quaternion();set_world_pose(rig,n,p,q)
    restnock=D@Vector(BONES['bowstring'][0])
    rh=rig.pose.bones['hand.r'].matrix;RD=rh@nr['hand.r'].inverted();fingers=RD@Vector((-.846,0,1.484))
    nock=restnock.lerp(fingers,draw)
    set_world_pose(rig,'bowstring',nock,D.to_quaternion()@nr['bowstring'].to_quaternion())
    # The nocked arrow exists only during handling/draw. Runtime owns the actual
    # released projectile; the asset does not invent a hit or a second projectile.
    window=D@Vector((.919,-.015,1.496));direction=(window-nock)
    if direction.length<.02:direction=D.to_3x3()@Vector((0,-1,0))
    q=Vector((-1,0,0)).rotation_difference(direction.normalized())@nr['arrow'].to_quaternion();set_world_pose(rig,'arrow',nock,q)
    visible=mode=='BowShoot' and .12<=t<11/27 and rig['role']=='ranger'
    rig.pose.bones['arrow'].scale=(1,1,1) if visible else (.00001,.00001,.00001)
    bpy.context.view_layer.update()

def pose_performance(rig,src,mode,t):
    nr={b.name:b.matrix_local for b in rig.data.bones}
    # Source global angular deformations preserve the authored upper-body act.
    for n,(head,tail,parent) in BONES.items():
        p=rig.pose.bones[n];p.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    for n,(head,tail,parent) in BONES.items():
        h=Vector(head)
        if parent:h=rig.pose.bones[parent].matrix@nr[parent].inverted()@h
        rot=src[n].to_quaternion()@REST[n].to_quaternion().inverted()@nr[n].to_quaternion() if n in src else nr[n].to_quaternion()
        if n=='root':h=Vector((0,0,0));rot=nr[n].to_quaternion()
        if n=='hips':
            sh=src['hips'].translation
            # Source crouch compressed by its extreme chibi thigh: use a bounded
            # real pelvis dip while retaining its twist and body anticipation.
            bob=clamp((sh.z-.291)*.42,-.055,.025)
            if mode=='Idle':bob*=.28
            h=Vector((clamp(sh.x,-.035,.035),clamp(sh.y*.70,-.10,.10),.945+bob))
            if mode=='Dodge':h.x+=-.16*sin(pi*t);h.z-=.11*sin(pi*t)
            if mode=='Guard':h.z-=.026*sin(pi*t)
        if mode=='Idle' and n in ['spine','chest','head']:
            # Slower 2-second breath, source angular pose retained.
            restq=nr[n].to_quaternion();rot=restq.slerp(rot,.60)
        set_world_pose(rig,n,h,rot)
    body_choreography(rig,nr,src,mode,t)
    adult_arms(rig,nr,mode,t)
    animate_bow(rig,nr,mode,t)
    if mode=='Dodge':
        p=rig.pose.bones['chest'];p.rotation_quaternion=quat((0,0,1),-.18*sin(pi*t))@p.rotation_quaternion
    bpy.context.view_layer.update()
    # Solve leg lengths to original performance contact targets. All ground
    # correction is baked here, never read back into the simulation.
    for side,s in [('l',1),('r',-1)]:
        un='upperleg.'+side;ln='lowerleg.'+side;fn='foot.'+side;tn='toes.'+side
        H=rig.pose.bones[un].head.copy();sf=src[fn].translation
        stance=mode not in ['Walk','Run','Death','Dodge']
        fy=-.11 if side=='l' else .11;fx=s*(.22 if rig['role']=='warden' else .155);lift=0;yaw=.14*s
        if mode=='Walk':
            fy=(sf.y-.015)*1.8+.015;fx=s*.13+(sf.x-s*.12848)*.6;lift=min(.115,max(0,sf.z-.109)*.8)
        elif mode=='Run':
            phase=(t+(0 if side=='l' else .5))%1
            fx=s*.13;yaw=.06*s
            if phase<=.36:
                # Precisely 1.90m/cycle * phase: a distance-driven actor has
                # zero horizontal support-foot slip over this interval.
                fy=-.342+1.90*phase;lift=0;runpitch=0
            else:
                v=track_value([(.36,(.342,0,0)),(.43,(.325,.16,.65)),(.51,(.23,.33,.85)),(.65,(-.05,.35,.15)),(.83,(-.35,.17,-.28)),(1,(-.342,0,0))],phase,1)
                fy,lift,runpitch=v
        elif mode=='Attack' and side=='l':
            step=track_value([(0,(0,0,0)),(.12,(0,0,0)),(.34,(1,0,0)),(.61,(1,0,0)),(.90,(0,0,0)),(1,(0,0,0))],t,1).x
            fy-=.17*step;fx+=.035*step
            if .12<t<.34:lift=.060*sin(pi*(t-.12)/.22)
            if .61<t<.90:lift=.035*sin(pi*(t-.61)/.29)
        elif mode=='BowShoot':
            draw=track_value([(0,(0,0,0)),(.24,(1,0,0)),(.60,(1,0,0)),(1,(0,0,0))],t,1).x
            fy+=(-.09 if side=='l' else .09)*draw;fx*=1-.30*draw;yaw-=.45*draw
        footrot=quat((0,0,1),yaw)@nr[fn].to_quaternion()
        if mode=='Walk':
            # Preserve the source toe roll only in flight; planted soles stay flat.
            pitch=clamp((src[fn].to_quaternion()@REST[fn].to_quaternion().inverted()).to_euler().x,-.32,.32)*clamp(lift/.07)
            footrot=quat((1,0,0),pitch)@footrot
        elif mode=='Run':footrot=quat((1,0,0),runpitch)@footrot
        d=footrot@nr[fn].to_quaternion().inverted()
        restankle=Vector(BONES[fn][0]);sole=[Vector((s*.111+x,y,0)) for x in [-.068,.068] for y in [-.232,.085]]
        low=min((d@(p-restankle)).z for p in sole)
        A=Vector((fx,fy,lift-low))
        L1=(Vector(BONES[un][1])-Vector(BONES[un][0])).length
        L2=(Vector(BONES[ln][1])-Vector(BONES[ln][0])).length
        delta=A-H;dist=min(delta.length,L1+L2-.002);direction=delta.normalized()
        if delta.length>L1+L2-.002:A=H+direction*dist
        along=(L1*L1-L2*L2+dist*dist)/(2*dist);height=sqrt(max(.00001,L1*L1-along*along))
        pole=Vector((0,-1,0));bend=(pole-direction*pole.dot(direction)).normalized();K=H+direction*along+bend*height
        for name,a,b in [(un,H,K),(ln,K,A)]:
            restdir=Vector(BONES[name][1])-Vector(BONES[name][0]);q=restdir.rotation_difference(b-a)@nr[name].to_quaternion()
            set_world_pose(rig,name,a,q)
        set_world_pose(rig,fn,A,footrot)
        toehead=rig.pose.bones[fn].matrix@nr[fn].inverted()@Vector(BONES[tn][0])
        set_world_pose(rig,tn,toehead,d@nr[tn].to_quaternion())

CLIPS=[
 ('Idle','Idle',2.0,True,None),('Walk','Walking_A',1.0,True,None),
 ('Run','Idle',20/30,True,None),
 ('Attack','1H_Melee_Attack_Slice_Horizontal',.90,False,.34),
 ('Cast','Spellcast_Shoot',1.05,False,.42),('Guard','Idle',.85,False,None),
 ('Hurt','Hit_A',.42,False,None),('Death','Death_A',1.15,False,None),
 ('Dodge','Idle',.62,False,None),('BowShoot','2H_Ranged_Shoot',.90,False,11/30)
]

def bake_actions(rig,role,obj):
    rig.animation_data_create();actions=[];samples={}
    for canonical,srcname,duration,loop,contact in CLIPS:
        action=bpy.data.actions.new(canonical);rig.animation_data.action=action
        frames=round(duration*FPS);trace=[]
        for frame in range(frames+1):
            t=frame/frames
            # Close actual loops exactly; original clip has tiny end mismatch.
            tt=0 if loop and frame==frames else t
            src=source_sample(srcname,tt)
            if canonical=='Death':
                # The source's short-limbed tumble is not a safe adult fall.
                # Keep its initial recoil in the upper torso, then settle the
                # same source idle hold into an original grounded adult fall.
                death=src;src=source_sample('Idle',0)
                influence=.20*sin(pi*clamp(t/.7))
                for n in ['chest','head','upperarm.r','upperarm.l','lowerarm.r','lowerarm.l']:
                    l,q,s=src[n].decompose();src[n]=Matrix.LocRotScale(l,q.slerp(death[n].to_quaternion(),influence),s)
            pose_performance(rig,src,canonical,tt)
            if canonical=='Death':
                # Source death uses a toy tumble. Retain its shoulder collapse,
                # author an adult fall to the back and a terminal grounded hold.
                fall=clamp((t-.12)/.73);ease=fall*fall*(3-2*fall)
                hip=rig.pose.bones['hips'];q=quat((1,0,0),-pi/2*ease)
                M=Matrix.Translation((0,.12*ease,-.72*ease))@Matrix.Translation((0,0,.945))@q.to_matrix().to_4x4()@Matrix.Translation((0,0,-.945))
                hip.matrix=M@hip.matrix;bpy.context.view_layer.update()
                evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());low=min(v.co.z for v in evaluated.data.vertices)
                if low<.001 or fall>=1:
                    root=rig.pose.bones['root'];root.location.y+=.001-low;bpy.context.view_layer.update()
            for p in rig.pose.bones:
                p.keyframe_insert(data_path='location',frame=frame,group=p.name)
                p.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=p.name)
                p.keyframe_insert(data_path='scale',frame=frame,group=p.name)
            trace.append({'time':round(frame/FPS,4),'rightHand':list(rig.pose.bones['hand.r'].head),'leftFoot':list(rig.pose.bones['foot.l'].head),'rightFoot':list(rig.pose.bones['foot.r'].head)})
        for fc in action.fcurves:
            for kp in fc.keyframe_points:kp.interpolation='CONSTANT' if 'arrow' in fc.data_path and 'scale' in fc.data_path else 'LINEAR'
        action.use_fake_user=True;actions.append(action);samples[canonical]=trace
    rig.animation_data.action=actions[0];bpy.context.scene.frame_set(0)
    return actions,samples

def static_idle_glb(path):
    """Set node defaults to first Idle sample; preserve skin inverse bind matrices.
    A viewer which does not start an AnimationMixer sees a grounded idle, not T.
    """
    blob=path.read_bytes();jlen=struct.unpack_from('<I',blob,12)[0];doc=json.loads(blob[20:20+jlen]);boff=20+jlen
    binlen=struct.unpack_from('<I',blob,boff)[0];binary=blob[boff+8:boff+8+binlen]
    a=next(x for x in doc['animations'] if x['name']=='Idle')
    nc={'VEC3':3,'VEC4':4,'SCALAR':1}
    for channel in a['channels']:
        target=channel['target'];acc=doc['accessors'][a['samplers'][channel['sampler']]['output']];view=doc['bufferViews'][acc['bufferView']]
        off=view.get('byteOffset',0)+acc.get('byteOffset',0);values=list(struct.unpack_from('<'+'f'*nc[acc['type']],binary,off))
        if target['path'] in ['rotation','translation','scale']:doc['nodes'][target['node']][target['path']]=values
    doc['asset']['copyright']='Original Ashen Oath geometry: AI Games project, 2026. Source armature and base angular performances: KayKit, CC0.'
    doc['asset']['extras']={'authoredCast':'ashen-oath-adult-v2','metersPerUnit':1,'forward':'+Z','up':'+Y','staticPose':'Idle@0','sourceLicense':'CC0'}
    jb=json.dumps(doc,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4)
    binary+=b'\x00'*((-len(binary))%4)
    output=struct.pack('<III',0x46546C67,2,12+8+len(jb)+8+len(binary))+struct.pack('<II',len(jb),0x4E4F534A)+jb+struct.pack('<II',len(binary),0x004E4942)+binary
    path.write_bytes(output)
    return doc

def render_proof(rig,obj,role,actions):
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.render.resolution_x=760;scene.render.resolution_y=900;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.world=bpy.data.worlds.new('neutral proof studio');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.055,.065,.075,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    scene.view_settings.view_transform='AgX'
    # Proof has fixed lighting and ground; no arena scenery to mask defects.
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006));ground=bpy.context.object
    gm=bpy.data.materials.new('proof ground');gm.diffuse_color=(.055,.062,.066,1);gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.055,.062,.066,1);gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.95;ground.data.materials.append(gm)
    lights=[]
    for loc,power,color,size in [((-3,-4,6),950,(.92,.96,1),4),((3,1,4),1150,(1,.73,.43),3),((1,-4,2),300,(.50,.67,1),3)]:
        d=bpy.data.lights.new('proof softbox','AREA');d.energy=power;d.color=color;d.shape='DISK';d.size=size;o=bpy.data.objects.new('proof softbox',d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler();lights.append(o)
    d=bpy.data.cameras.new('proof camera');cam=bpy.data.objects.new('proof camera',d);bpy.context.collection.objects.link(cam);cam.location=(3.8,-6.2,3.2);cam.rotation_euler=(Vector((0,0,.95))-cam.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO';d.ortho_scale=2.36;scene.camera=cam
    for clip,frame in [('Idle',0),('Attack',10),('Walk',9)]:
        rig.animation_data.action=next(a for a in actions if a.name==clip);scene.frame_set(frame);scene.render.filepath=str(EVIDENCE/(role+'-'+clip.lower()+'.png'));bpy.ops.render.render(write_still=True)
    for o in [ground,cam]+lights:bpy.data.objects.remove(o,do_unlink=True)
    rig.animation_data.action=actions[0];scene.frame_set(0)

manifest={'schema':'ai-dungeon-authored-cast/v1','revision':'ashen-oath-20261204-v2','units':'meters','up':'+Y','forward':'+Z','staticPose':'Idle@0','maxMaterialDraws':6,'sourceRig':{'path':'models/player/player_swordsman.glb','sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'license':'CC0','retained':'23 source deform/socket bone names and hierarchy; source gait/contact rhythm and retargeting reference performances','replaced':'all visible mesh topology and materials; adult rest translations; coordinated adult body, support stance and hand/weapon choreography; grounded death fall','added':'four skinned bow mechanism bones: bowupper, bowlower, bowstring, arrow'},'clips':{},'roles':{}}
for name,src,dur,loop,contact in CLIPS:
    manifest['clips'][name.lower()]={'name':name,'duration':round(round(dur*FPS)/FPS,6),'loop':loop,'source':src}
    if contact is not None:manifest['clips'][name.lower()]['contactSeconds']=contact
manifest['clips']['walk']['distancePerCycleMeters']=1.15
manifest['clips']['run'].update({'source':'Original authored adult run','distancePerCycleMeters':1.90,'contactPhases':{'left':[0,.36],'right':[.5,.86]},'footfallPhases':[0,.5]})
manifest['clips']['death']['terminalHold']=True
manifest['actionMap']={'idle':'Idle','walk':'Walk','run':'Run','move':'Walk','attack':'Attack','cast':'Cast','guard':'Guard','hurt':'Hurt','death':'Death','dodge':'Dodge'}
if (OUT/'manifest.json').exists():manifest['roles'].update(json.loads((OUT/'manifest.json').read_text()).get('roles',{}))

for assetname in ROLES:
    role=assetname.split('-')[0]
    print('BUILDING ORIGINAL CAST',assetname,flush=True)
    for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
    for a in list(bpy.data.actions):bpy.data.actions.remove(a)
    scene=bpy.context.scene;scene.render.fps=FPS
    rig=new_rig(assetname);f=Forge(role);f.variant=assetname;mats=materials(role)
    add_body(f,role);add_armor(f,role);add_cloth(f,role);helmet(f,role)
    if role=='ranger':equipment=bow(f)
    elif role in ['mystic','cultist']:equipment=staff(f,role)
    else:equipment=sword(f,role);shield(f,role)
    obj=f.make(rig,mats);actions,samples=bake_actions(rig,role,obj)
    headTransform=rig.pose.bones['head'].matrix@rig.data.bones['head'].matrix_local.inverted()
    anatomicalHeight=max((headTransform@Vector(v)).z for v,w in zip(f.v,f.w) if w.get('head',0)>.5)
    strideScale=2.55/anatomicalHeight if role=='warden' else 1.0
    # Native asset transform, including bones, gear and every animated stride.
    # The application must preserve this transform, never normalize a bbox.
    rig.scale=(strideScale,strideScale,strideScale);bpy.context.view_layer.update()
    anatomicalHeight*=strideScale
    bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);obj.select_set(True);bpy.context.view_layer.objects.active=rig
    path=OUT/(assetname+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_nla_strips=True,export_anim_single_armature=True,export_def_bones=True,export_extras=True,export_yup=True,export_apply=False,export_rest_position_armature=True)
    doc=static_idle_glb(path)
    tris=sum(len(face)-2 for face in f.f);manifest['roles'][assetname]={'url':'/dungeon/authored/'+assetname+'.glb','file':assetname+'.glb','sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'vertices':len(f.v),'triangles':tris,'materials':len(doc['materials']),'skinJoints':len(doc['skins'][0]['joints']),'anatomicalHeightMeters':round(anatomicalHeight,6),'headHeightMeters':round(.25*strideScale,6),'strideScale':round(strideScale,9),'walkDistanceMeters':round(1.15*strideScale,9),'runDistanceMeters':round(1.90*strideScale,9),'equipment':equipment,'actionOverrides':{'attack':'BowShoot'} if role=='ranger' else {}}
    (EVIDENCE/(assetname+'-motion-trace.json')).write_text(json.dumps(samples,indent=2))
    (EVIDENCE/(assetname+'-surface-manifest.json')).write_text(json.dumps(f.parts,indent=2))
    if RENDER:render_proof(rig,obj,role,actions)
    print('EXPORTED',path,path.stat().st_size,'bytes',tris,'triangles',flush=True)
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('CAST COMPLETE',str(OUT/'manifest.json'),flush=True)
