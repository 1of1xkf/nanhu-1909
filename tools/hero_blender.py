"""Create an editable rig and wardrobe from the two actual game characters.

Run with a Python interpreter that has bpy and NumPy. The web game and the
other offline bakes don't import bpy. The packed .blend is an authoring aid,
not a render dependency. Authoritative texturing and motion live in src/.
"""
from pathlib import Path
import json,sys,re,os,math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
import build

R=Path(__file__).resolve().parents[1]
D=R/'work/hero1909/blender/export'
OUT=R/'交付/写实主角升级/南湖1909_主角与服装.blend'
BONES=['Pelvis','Spine','Chest','Head','Thigh.L','Shin.L','Foot.L','UpperArm.L','Forearm.L','Hand.L','Thigh.R','Shin.R','Foot.R','UpperArm.R','Forearm.R','Hand.R','Tie','Rucksack']
PARENT=[-1,0,1,2,0,4,5,2,7,8,0,10,11,2,13,14,3,2]
NEXT={0:1,1:2,2:3,4:5,5:6,7:8,8:9,10:11,11:12,13:14,14:15}
TAIL={3:(0,.006,1.745),6:(-.099,.166,.025),9:(-.225,0,.743),12:(.099,.166,.025),15:(.225,0,.743),16:(0,-.156,1.452),17:(0,-.174,1.039)}
LOOKS={'student':'01 卫衣','summer':'02 短袖','runner':'03 跑步','pullover':'04 长袖','teacher':'05 衬衫','coat':'06 夹克','kit':'07 球衣'}
NAMES=['01 自然','02 圆润','03 清秀','04 英气']
DT={'Float32Array':'<f4','Uint8Array':'u1','Int8Array':'i1','Int16Array':'<i2','Uint16Array':'<u2','Uint32Array':'<u4'}
def bind_positions():
 # Joint centres are the single source of truth in the game rig.
 text=(R/'src/rig.js').read_text(encoding='utf8')
 data=re.search(r'const rest=(\[.*?\n\])',text,re.S)[1]
 return np.array(json.loads(re.sub(r'(?<!\d)\.(\d)',r'0.\1',data)))
def load(prefix):
 pack=json.loads((D/(prefix+'.json')).read_bytes())
 src=(D/(prefix+'.bin')).read_bytes()
 def attr(info):
  off,n,c,dtype,normalized=info
  out=np.frombuffer(src,DT[dtype],n*c,off).reshape(-1,c)
  if normalized:out=out.astype('f')/float(np.iinfo(out.dtype).max)
  return out
 parts={k:{name:attr(value) for name,value in table.items()} for k,table in pack['parts'].items()}
 return pack,parts
def folder(parent,name):
 c=bpy.data.collections.new(name);parent.children.link(c);return c
def setup_armature(collection,title,x,scale):
 data=bpy.data.armatures.new(title+' 骨架')
 arm=bpy.data.objects.new(title+' · 18 骨',data)
 arm.location=(x,0,0);arm.scale=(scale,)*3
 collection.objects.link(arm)
 arm.select_set(True);bpy.context.view_layer.objects.active=arm
 bpy.ops.object.mode_set(mode='EDIT')
 pivots=bind_positions()
 for i,name in enumerate(BONES):
  b=data.edit_bones.new(name)
  b.head=pivots[i]
  b.tail=pivots[NEXT[i]] if i in NEXT else TAIL[i]
  if i:b.parent=data.edit_bones[BONES[PARENT[i]]]
  b.use_connect=False
 bpy.ops.object.mode_set(mode='OBJECT')
 arm.data.display_type='STICK'
 arm.hide_set(True);arm.select_set(False)
 arm['说明']='取消隐藏后可编辑姿态。骨骼命名顺序与游戏中的蒙皮矩阵相同。模型面向 +Y，单位为米。'
 return arm
def animate(arm,pack):
 # D is the world skin matrix in the game. P = D B and Blender needs
 # B_local^-1 P_parent^-1 P. Preserve quaternion sign from frame to frame.
 bs=[arm.pose.bones[k] for k in BONES]
 rest=[b.bone.matrix_local.copy() for b in bs]
 inv=[(b if i==0 else rest[PARENT[i]].inverted()@b).inverted() for i,b in enumerate(rest)]
 previous=[None]*len(bs)
 for frame,key in enumerate(pack['keys'],1):
  pose=[Matrix(np.array(m).reshape(4,4).T.tolist())@b for m,b in zip(key['matrices'],rest)]
  for i,b in enumerate(bs):
   local=pose[i] if i==0 else pose[PARENT[i]].inverted()@pose[i]
   pos,q,s=(inv[i]@local).decompose()
   if previous[i] is not None:q.make_compatible(previous[i])
   previous[i]=q.copy()
   b.location=pos;b.rotation_mode='QUATERNION';b.rotation_quaternion=q
   b.keyframe_insert(data_path='location',frame=frame,group=b.name)
   b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
 arm.animation_data.action.name=arm.name+' · 原地步态与跳跃'
def material(name,kind):
 if name in bpy.data.materials:return bpy.data.materials[name]
 m=bpy.data.materials.new(name)
 m.use_nodes=True
 t=m.node_tree;b=t.nodes.get('Principled BSDF')
 rough={'iris':.25,'hardware':.31,'glass':.096,'skin':.564,'hair':.6}.get(kind,.798)
 b.inputs['Roughness'].default_value=rough
 if kind=='hardware':b.inputs['Metallic'].default_value=.8
 if kind=='glass':
  b.inputs['Alpha'].default_value=.106
  b.inputs['Transmission Weight'].default_value=.55
  m.surface_render_method='BLENDED'
 color=t.nodes.new('ShaderNodeVertexColor');color.layer_name='色料';color.location=(-630,150)
 value=color.outputs['Color']
 if kind in ('male','female','hair'):
  pic=t.nodes.new('ShaderNodeTexImage')
  pic.location=(-640,-164)
  image=D/'groom.webp' if kind=='hair' else R/'models/hero'/(kind+'.png')
  pic.image=bpy.data.images.load(str(image),check_existing=True)
  if kind=='hair':
   t.links.new(pic.outputs['Alpha'],b.inputs['Alpha'])
   m.surface_render_method='DITHERED'
  else:
   node=t.nodes.new('ShaderNodeMixRGB');node.location=(-259,152)
   t.links.new(color.outputs['Alpha'],node.inputs[0])
   t.links.new(value,node.inputs[1]);t.links.new(pic.outputs['Color'],node.inputs[2])
   value=node.outputs[0]
   b.inputs['Subsurface Weight'].default_value=.069
   b.inputs['Subsurface Scale'].default_value=.002
 t.links.new(value,b.inputs['Base Color'])
 return m
def paint(attrs,prefix):
 art=attrs['art']
 k=np.rint(art[:,2]).astype(int)
 c=attrs['tint'].astype('f').copy()
 alpha=np.zeros((len(c),1),'f')
 skin=np.array([.882,.693,.613]if prefix=='female' else [.826,.631,.543])
 def setc(ids,rgb,with_tint=False):
  test=np.isin(k,ids)
  c[test]=np.array(rgb)*(c[test,:1] if with_tint else 1.)
 setc([50,51,52,53,58,63,69],[.151,.221,.347],True)
 setc([68],[.812,.803,.757],True)
 setc([55,56,67],[.708,.528,.342],True)
 setc([70,71,72,73,74,75,76,77,78,79],[.193,.153,.147],True)
 setc([81,85],skin,True);setc(80,skin)
 setc([83],[.663,.369,.34]);setc([84],[.173,.117,.092]);setc(89,[.39,.163,.146])
 setc([93],[.56,.693,.715])
 c[k==80]*=.39+.61*attrs['tint'][k==80,:1]
 alpha[k==80,0]=attrs['tint'][k==80,1]
 c[(k==85)&(attrs['position'][:,2]<.246)]=[.826,.824,.811]
 c[np.isin(k,[6,11])]*=[.304,.357,.425]
 c[k==20]=[.914,.889,.814]
 eye=k==82
 d=np.linalg.norm((art[eye,:2]-.5)*np.array([40.,20.]),axis=1)
 c[eye]=np.where((d>5.73)[:,None],np.array([.724,.638,.579]),
   np.where((d>2.22)[:,None],np.array([.218,.134,.096]),np.array([.05,.035,.024])))
 return np.c_[np.power(np.clip(c,.0,1.),2.2),alpha].astype('f')
def code(k,prefix):
 if k==80:return '面部 · '+prefix,prefix
 if k==82:return '角膜与虹膜','iris'
 if k in (81,83,85,89):return '皮肤','skin'
 if k in (71,72,73,75,76,77):return '发片','hair'
 if k in (70,74,78,79,84):return '发根与纤维','base'
 if k in (14,28,91):return '五金','hardware'
 if k==93:return '镜片','glass'
 if k==94:return '骑行头盔','base'
 if k==95:return '织带','base'
 if k in (6,11):return '丹宁','base'
 if k in (55,56,57,67):return '帆布','base'
 if k in (60,61,62,65,66):return '鞋面与鞋底','base'
 return '织物和配件','base'

def add_part(pack,a,collection,arm,name,show=True):
 prefix='female' if pack['female'] else 'male'
 obj_key=('女 · ' if pack['female'] else '男 · ')+name
 v=a['position'];idx=a['index'].reshape(-1,3).astype('i')
 mesh=bpy.data.meshes.new(obj_key)
 mesh.vertices.add(len(v));mesh.vertices.foreach_set('co',v.ravel())
 mesh.loops.add(idx.size);mesh.loops.foreach_set('vertex_index',idx.ravel())
 mesh.polygons.add(len(idx));mesh.polygons.foreach_set('loop_start',np.arange(len(idx),dtype='i')*3)
 mesh.update(calc_edges=True)
 mesh.polygons.foreach_set('use_smooth',np.ones(len(idx),dtype='?'))
 obj=bpy.data.objects.new(obj_key,mesh)
 collection.objects.link(obj)
 obj.parent=arm
 art=a['art'];tag=np.rint(art[:,2]).astype('i')
 uv=art[:,:2].copy();h=(tag>=70)&(tag<=79);uv[h]-=np.floor(uv[h])
 uv[:,1]=1.-uv[:,1]
 layer=mesh.uv_layers.new(name='UV')
 layer.data.foreach_set('uv',uv[idx.ravel()].ravel())
 color=mesh.color_attributes.new(name='色料',type='FLOAT_COLOR',domain='POINT')
 color.data.foreach_set('color',paint(a,prefix).ravel())
 tagdata=mesh.attributes.new(name='实机材质编号',type='INT',domain='POINT')
 tagdata.data.foreach_set('value',tag)
 if 'rootLight' in a:
  light=mesh.color_attributes.new(name='四发型根部透光',type='FLOAT_COLOR',domain='POINT')
  light.data.foreach_set('color',a['rootLight'].ravel())
 mesh.color_attributes.active_color_index=mesh.color_attributes.find('色料')
 mids=tag[idx[:,2]];lookup=np.zeros(128,'i');seen={}
 for k in sorted(set(mids.tolist())):
  group,kind=code(k,prefix)
  if group not in seen:
   seen[group]=len(mesh.materials)
   mesh.materials.append(material(group,kind))
  lookup[k]=seen[group]
 mesh.polygons.foreach_set('material_index',lookup[mids])
 if 'normal' in a:
  normals=a['normal'].copy()
  norm=np.maximum(.00001,np.linalg.norm(normals,axis=1))
  mesh.normals_split_custom_set_from_vertices((normals/norm[:,None]).tolist())
 w=a['influence']
 w=w/np.maximum(w.sum(1,keepdims=True),.00001)
 for i,bone in enumerate(BONES):
  weights=np.round((w*(a['bones']==i)).sum(1)*65535).astype('i')
  ids=np.flatnonzero(weights>0)
  if not len(ids):continue
  g=obj.vertex_groups.new(name=bone)
  # Each binding keeps its quantized influence. Bucket equal weights for
  # efficient import of high density faces and cards.
  ids=ids[np.argsort(weights[ids])]
  for group in np.split(ids,1+np.flatnonzero(np.diff(weights[ids]))):
   g.add(group.tolist(),float(weights[group[0]])/65535,'REPLACE')
 if 'morphMm' in a and np.any(a['morphMm']):
  obj.shape_key_add(name='Basis')
  def shape(label,p,track=None):
   key=obj.shape_key_add(name=label,from_mix=False)
   key.data.foreach_set('co',p.astype('f').ravel())
   if track:
    for i,f in enumerate(pack['keys'],1):
     key.value=f[track] if track=='blink' else .134+.866*f[track]
     key.keyframe_insert(data_path='value',frame=i)
  p=v+a['morphMm']/130000.
  if 'fistMm' in a:
   shape('车把 · 握持',p)
   mid=v+a['morphMm']*(.81/130000.)
   mid[:,[0,2]]+=(a['skinChart'][:,:2]-.5)*.704*.81*.19
   shape('运动 · 松拳',mid+a['fistMm']*.0005,'run')
  else:shape('眨眼',p,'blink')
 mod=obj.modifiers.new('实机骨架','ARMATURE');mod.object=arm
 obj.hide_viewport=not show;obj.hide_render=not show
 return obj

def character(parent,prefix,x):
 pack,items=load(prefix)
 title='女主角' if pack['female'] else '男主角'
 coll=folder(parent,title)
 arm=setup_armature(coll,title,x,pack['scale'])
 animate(arm,pack)
 portrait=folder(coll,title+' · 五官')
 cuts=folder(coll,title+' · 发型')
 details=folder(coll,title+' · 肢体及眼镜')
 garments=folder(coll,title+' · 衣柜')
 for i in range(4):
  add_part(pack,items['Face'+str(i)],portrait,arm,'五官 '+NAMES[i],i==0)
  add_part(pack,items['Hair'+str(i)],cuts,arm,'发型 '+str(i+1),i==0)
 for k,label in [('hands','手与手腕'),('arms','短袖配套前臂'),('calves','运动短裤配套小腿'),('Frame','镜框'),('Lens','镜片'),('Helmet','骑行头盔 · 自然')]:
  add_part(pack,items[k],details,arm,label,k=='hands')
 for role,label in LOOKS.items():
  look=folder(garments,title+' · '+label)
  for k,tag in [('Cloth_','穿搭'),('Pack_','肩带与背包')]:
   add_part(pack,items[k+role],look,arm,label+' · '+tag,role=='student')
 print(prefix, 'parts',len(items),'frames',len(pack['keys']),flush=True)
 return arm
def verify():
 scene=bpy.context.scene
 assert len([o for o in scene.objects if o.type=='ARMATURE'])==2
 assert len([o for o in scene.objects if o.type=='MESH'])==56
 stats={}
 for prefix,name in [('male','男主角'),('female','女主角')]:
  obj=bpy.data.objects[name+' · 18 骨']
  assert len(obj.pose.bones)==18
  pack=json.loads((D/(prefix+'.json')).read_bytes())
  maximum=0.
  for frame in [1,37,68,110,164,180,221,230,247,280,300]:
   scene.frame_set(frame)
   bpy.context.view_layer.update()
   for i,mat in enumerate(pack['keys'][frame-1]['matrices']):
    b=obj.pose.bones[BONES[i]]
    result=np.array(b.matrix@b.bone.matrix_local.inverted())
    err=float(abs(result-np.asarray(mat).reshape(4,4).T).max())
    maximum=max(maximum,err)
  stats[prefix]={'maxMatrixError':maximum}
  print(prefix,'maxMatrixError',maximum,flush=True)
  assert maximum<.0001,(prefix,maximum)
 for image in bpy.data.images:
  if image.source=='FILE' and image.users:assert image.packed_file is not None,image.name
 scene.frame_set(1)
 (D/'verify.json').write_text(json.dumps(stats,indent=1))
def main():
 build.run_node(R,'tools/hero_export.js')
 bpy.ops.wm.read_factory_settings(use_empty=True)
 scene=bpy.context.scene;scene.name='南湖 1909  ·  人物工坊'
 scene.render.fps=60;scene.frame_start=1;scene.frame_end=300
 scene.unit_settings.system='METRIC'
 for frame,name in [(1,'站立'),(34,'步行'),(106,'慢跑'),(166,'冲刺'),(215,'腾跃'),(269,'停步')]:
  scene.timeline_markers.new(name,frame=frame)
 arm=character(scene.collection,'male',.477)
 character(scene.collection,'female',-.477)
 info=bpy.data.texts.new('01 · 主角编辑说明')
 info.write("""南湖 1909    /    NANHU 1909

这是运行时近景网格的可编辑副本。人物朝向 +Y。按空格可查看 300 帧原地动作。
每位主角有独立骨架。骨架在视口中默认隐藏，使用大纲视图的眼睛图标恢复显示。
顶点组来自游戏的逐顶点权重。脸部有眨眼形态键，手有运动与车把形态键。
切换造型时请保留一套五官、一款发型和一套衣服，使用匹配的肩带与背包。
短袖、跑步和球衣需打开前臂，跑步和球衣还需开启小腿。眼镜需同时打开镜框与镜片。
预设骑行头盔按自然脸型生成，游戏另外按脸型调整下颌系带，并用顶点着色器收起发束。
衣柜、五官和发型中备用物件在大纲视图通过显示器图标切换。渲染可见性需独立切换。

这里的颜色和简化材质用于模型检查。浏览器负责完整材质、毛发、灯光和实时动作。
游戏不读取这个文件。改动需回到源码中的生成器或写入兼容的运行时网格再重新打包。
原始模型、纹理、许可及游戏用的形变控制详见源码包。
""")
 for img in bpy.data.images:
  if img.source=='FILE' and img.users:img.pack()
 scene.frame_set(1)
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    view=area.spaces.active
    view.region_3d.view_distance=3.41
    view.region_3d.view_location=Vector((0,0,.925))
    view.region_3d.view_rotation=Vector((-.23,-1.,-.06)).to_track_quat('-Z','Y')
    view.shading.type='SOLID';view.shading.color_type='VERTEX';view.shading.show_cavity=True
    view.overlay.show_overlays=False
   if area.type=='OUTLINER':
    area.spaces.active.show_restrict_column_viewport=True
    area.spaces.active.show_restrict_column_render=True
 OUT.parent.mkdir(parents=True,exist_ok=True)
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(OUT),compress=True)
 bpy.ops.wm.open_mainfile(filepath=str(OUT))
 verify()
 print('BLEND',OUT,OUT.stat().st_size,flush=True)
if __name__=='__main__':
 main()
