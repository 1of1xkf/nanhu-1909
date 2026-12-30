"""Build the in-game skinned mesh library from CC0 hm08 facial and clothing geometry.
Original player rig is in metres, +Y forward, Z up. Only visible head, hand and
forearm regions are used. The tail of the ponytail has a separate swing joint.
"""
import numpy as np, re,json,io,gzip,base64,struct,zipfile,os,sys,math
from pathlib import Path
from PIL import Image,ImageDraw
from scipy.spatial.transform import Rotation
import portraits
R=Path(__file__).resolve().parents[1]
D=R/'models/human'
A=D/'system'
source=(D/'base.obj').read_text().splitlines()
V=np.array([l.split()[1:4] for l in source if l.startswith('v ')],float)
J=json.loads((D/'default.mhskel').read_bytes())
W=json.loads((D/'default_weights.mhw').read_bytes())['weights']
# Canonical coordinates shared by the GPU skin and the game IK solver.
hip=np.array([0.,0.,.948])
waist=np.array([0.,0.,1.094])
chest=np.array([0.,0.,1.253])
head=np.array([0.,.002,1.544])
points=[hip,waist,chest,head]
for s in [-1,1]:
 points.extend([np.array([s*x,y,z])for x,y,z in [(.099,0,.948),(.099,0,.52),(.099,0,.092),(.185,0,1.447),(.185,0,1.146),(.185,0,.88)]])
points.append(np.array([0.,-.09,1.66]))
points=np.array(points)
def ix(x):return 4 if x<0 else 10
def unit(x):return x/np.maximum(1e-8,np.linalg.norm(x,axis=-1,keepdims=True))
def basis(a,b,side=[1.,0.,0.]):
 # Rest axis points down, local X axis points to the player's right.
 z=unit(a-b);y=unit(np.cross(z,side));x=np.cross(y,z)
 return np.stack([x,y,z])
def convert(a):return a[...,[0,2,1]]*[-1.,1.,1.]
def scurve(a,b,v):
 q=np.clip((v-a)/(b-a),0,1)
 return q*q*(3-2*q)
def bone(k):
 side=-1 if k.endswith('.L') else 1;i=ix(side)
 if k.startswith('upperleg'):return i
 if k.startswith('lowerleg'):return i+1
 if k.startswith(('foot','toe')):return i+2
 if k.startswith('upperarm'):return i+3
 if k.startswith('lowerarm'):return i+4
 if k.startswith(('metacarpal','finger','wrist')):return i+5
 if k.startswith(('root','pelvis','spine05','spine04')):return 0
 if k in ['spine02','spine03']:return 1
 if k.startswith(('spine01','clavicle','breast','shoulder','neck01')):return 2
 return 3
weights=np.zeros((len(V),len(points)))
for k,values in W.items():
 for i,w in values:weights[i,bone(k)]+=w
weights/=np.maximum(.0001,weights.sum(axis=1)[:,None])
def obj(lines,part=None):
 uv=np.array([l.split()[1:3]for l in lines if l.startswith('vt ')],float)
 faces=[]
 active=part is None
 for l in lines:
  if part and l.startswith('g '):active=l.split()[1]==part
  if not active or not l.startswith('f '):continue
  a=[tuple(int(x)-1 for x in it.split('/')[:2])for it in l.split()[1:]]
  for j in range(1,len(a)-1):faces.append([a[0],a[j],a[j+1]])
 return uv,np.array(faces,int)
def attrib(name,field=''):
 if name=='high-poly':cat='eyes'
 elif name.startswith('eyebrow'):cat='eyebrows'
 elif name.startswith('eyelash'):cat='eyelashes'
 elif name.startswith(('short','long','ponytail','bob')):cat='hair'
 else:cat='clothes'
 return A/cat/name/(name+field)
def adapt(name,v):
 f=attrib(name,'.mhclo').read_text(encoding='utf8').splitlines()
 off=np.ones(3)
 refs=[];omit=set()
 mode=0
 for l in f:
  row=l.split()
  if not row or l.startswith('#'):continue
  if row[0].endswith('_scale'):
   i='xyz'.index(row[0][0]);off[i]=abs(v[int(row[1]),i]-v[int(row[2]),i])/float(row[3])
  elif row[0]=='verts':mode=1
  elif row[0]=='delete_verts':mode=2
  elif row[0].isdigit():
   if mode==1:refs.append(list(map(float,row)) if len(row)>1 else [int(row[0])]*3+[1,0,0,0,0,0])
   elif mode==2:
    for i,x in enumerate(row):
     if x=='-':omit.update(range(int(row[i-1]),int(row[i+1])+1))
     else:omit.add(int(x))
 ar=np.array(refs)
 inds=ar[:,:3].astype(int);ratios=ar[:,3:6,None]
 w=(weights[inds]*ratios).sum(axis=1)
 w=np.maximum(w,0);w/=np.maximum(.0001,w.sum(axis=1)[:,None])
 p=(v[inds]*ratios).sum(axis=1)+ar[:,6:]*off[None,:]
 uv,F=obj(attrib(name,'.obj').read_text(encoding='utf8').splitlines())
 return p,w,uv,F,omit
class Person:
 def __init__(self,gender):
  self.gender=gender;self.fem=gender=='female'
  t=np.loadtxt(D/('asian-'+gender+'-young.target'))
  v=self.v=V.copy()
  v[t[:,0].astype(int)]+=t[:,1:]
  def joint(b,t='head'):
   return convert(v[J['joints'][J['bones'][b][t]]].mean(axis=0))
  self.joint=joint
  self.eye=joint('eye.L')
  c=joint('root');c[2]=joint('upperleg01.L')[2];c[1]=joint('upperleg01.L')[1]
  self.c=c
  self.hs=(.112 if self.fem else .105)
  self.scale=.499/(joint('upperarm01.L')[2]-c[2])
  self.xscale=.18/abs(joint('upperarm01.L')[0])
  self.yscale=self.scale*.975
  self.transforms={}
  for s,side in [(-1,'.L'),(1,'.R')]:
   k=ix(s)
   A,B,C,Shoulder,E,F,G,H=[joint(n+side)for n in ['upperleg01','lowerleg01','foot','upperarm01','lowerarm01','wrist','finger3-1','finger2-1']]
   for j,a,b in [(0,A,B),(1,B,C),(3,Shoulder,E),(4,E,F)]:
    M=basis(a,b)
    M[:2]*=self.scale*(.99 if j==3 else 1)
    M[2]*=np.linalg.norm(points[k+j]-points[k+j+1])/np.linalg.norm(a-b)
    self.transforms[k+j]=(a,M)
   self.transforms[k+2]=(C,np.diag([self.scale,self.scale,self.scale]))
   # Index finger edge faces forward, fingertips down.
   z=unit(F-G);y=unit(H-joint('finger5-1'+side));x=unit(np.cross(y,z));y=np.cross(z,x)
   self.transforms[k+5]=(F,np.stack([x,y,z])*self.scale)
 def eyeTarget(self):return 1.653
 def face(self,p):
  a=(p-[0,self.eye[1],self.eye[2]])*self.hs+[0,.078,self.eyeTarget()]
  # A small taper towards the lower face and a relaxed closed smile.
  m=scurve(1.634,1.557,a[:,2])
  a[:,0]*=1-(.102 if self.fem else .045)*m
  # Soften the midface, relax the lower eyelid and jaw. Apply to hair
  # and eye shells as well, preserving the registration at the temples.
  if self.fem:
   a[:,2]+=np.maximum(0,1.639-a[:,2])*.041
   a[:,1]-=.0046*np.exp(-((a[:,2]-1.611)/.024)**2-((a[:,0])/.014)**2)*scurve(.067,.095,a[:,1])
   a[:,0]*=1+.018*scurve(1.619,1.684,a[:,2])
  a[:,2]+=.0039*np.exp(-(((a[:,2]-1.589)/.013)**2+((np.abs(a[:,0])-.022)/.013)**2+((a[:,1]-.099)/.04)**2))
  return a
 def transfer(self,raw,w,name):
  p=convert(raw)
  # Preserve widths independently from the hip to shoulder distance.
  mid=(p-self.c)*[self.xscale,self.yscale,self.scale]+hip
  mid[:,1]+=(.007 if self.fem else -.007)*scurve(.96,1.35,mid[:,2])
  face=self.face(p)
  t=scurve(1.415,1.524,face[:,2])[:,None]
  t*=scurve(.162,.081,abs(face[:,0]))[:,None]
  if name=='face':
   mid=mid*(1-t)+face*t
   # Widen eyelid opening slightly around the visible eye.
   eyeMask=np.exp(-((abs(mid[:,0])-.031)/.017)**4-((mid[:,2]-1.653)/.009)**4)*scurve(.061,.088,mid[:,1])
   mid[:,2]+=(.234 if self.fem else .17)*(mid[:,2]-1.653)*eyeMask
   f=t[:,0]>.97
   w[f,:]=0;w[f,3]=1
  if name.startswith('shoes'):
   w[:]=0;w[:,6]=(p[:,0]<0);w[:,12]=(p[:,0]>=0)
  dest=(w[:,:4].sum(axis=1)[:,None])*mid
  for k,(o,M) in self.transforms.items():
   mask=w[:,k]>0
   if not np.any(mask):continue
   a=(p[mask]-o)@M.T+points[k]
   if k in [9,15]:
    s=1 if k==15 else -1
    length=np.maximum(0,.814-a[:,2])
    a[:,0]-=s*(.003*scurve(0,.055,length)+.004*scurve(.04,.112,length))
    a[:,2]+=.014*scurve(.045,.117,length)
    a[:,1]*=1.-.35*scurve(.0,.066,length)
    a[:,2]=.88+(a[:,2]-.88)*(.855 if not self.fem else .965)
    a[:,0]=s*.185+(a[:,0]-s*.185)*.87
   # Bridge the wrist by applying its local frame gradually.
   if k in [8,14] and name=='face':
    wrist=self.transforms[k+1]
    q=(p[mask]-wrist[0])@wrist[1].T+points[k+1]
    mix=scurve(.97,.878,a[:,2])[:,None]
    a=a*(1-mix)+q*mix
   dest[mask]+=a*w[mask,k,None]
  if name.startswith('shoes'):
   dest[:,2]+=.001-np.min(dest[:,2])
   # Keep the sock shaft under the trouser cuff.
   mask=scurve(.116,.154,dest[:,2])
   dest[:,0]=dest[:,0]*(1-mask*.48)+np.sign(dest[:,0])*.099*(mask*.48)
   dest[:,1]*=1-mask*.62
   dest[:,2]-=.054*mask
  if name.startswith(('male_','female_')):
   dz=scurve(1.474,1.593,dest[:,2])
   dest[:,2]-=dz*.046
   dest[:,1]-=scurve(1.07,1.29,dest[:,2])*scurve(1.56,1.45,dest[:,2])*.012
   dest[:,1]*=1.-.082*scurve(.999,1.37,dest[:,2])
   sc=scurve(.026,.098,abs(dest[:,0]))*scurve(1.3,1.09,dest[:,2])*scurve(.74,.93,dest[:,2])
   dest[:,1]*=1-.074*sc
  return dest
 def skin(self,garment):
  uv,f=obj(source,'body')
  # No body geometry below the collar except hands and any visible forearms.
  v=convert(self.v)
  isHead=(v[:,2]>self.joint('neck01')[2]-.6)&(abs(v[:,0])<1.03)
  arms=(weights[:,[7,8,9,13,14,15]].sum(axis=1)>.7)
  isHand=(weights[:,[9,15]].sum(axis=1)>.18)
  isHand|=arms & (v[:,2]<(self.joint('wrist.L')[2]+.45))
  isArm=arms & (v[:,2]<(self.joint('lowerarm01.L')[2]+.96))
  w=weights.copy()
  p=self.transfer(self.v,w,'face')
  mask=isHead|isHand
  if garment.endswith('06') or garment.startswith('female_'):mask|=isArm
  f=f[np.all(mask[f[:,:,0]],axis=1)]
  return p,w,uv,f
 def accessory(self,k):
  p,w,uv,f,_=adapt(k,self.v)
  if k.startswith(('short','long','ponytail','bob','eyebrow','eyelash','high-')):
   p=self.face(convert(p));w[:]=0;w[:,3]=1
   if k.startswith('ponytail'):
    a=scurve(-.085,-.142,p[:,1])*scurve(1.745,1.625,p[:,2])
    w[:,16]=a;w[:,3]=1-a
    p[:,1]-=.033*a
    p[:,2]-=.006*scurve(.02,.087,p[:,1])*scurve(1.737,1.68,p[:,2])
   if k.startswith('long'):
    # Shoulder-length hair, tucked behind the ears on the backpack side.
    s=scurve(1.633,1.25,p[:,2])
    p[:,2]+=(1.61-p[:,2])*.52*s
    p[:,1]-=.065*scurve(1.61,1.44,p[:,2])*scurve(.012,-.045,p[:,1])
    a=scurve(1.56,1.33,p[:,2])
    w[:,3]=1-.73*a;w[:,2]=.73*a
   if k.startswith('short'):
    p[:,2]+=.007*scurve(1.68,1.755,p[:,2])
    if k=='short03':
     fringe=scurve(.018,.089,p[:,1])*(1-scurve(1.655,1.751,p[:,2]))
     p[:,2]+=.042*fringe
     p[:,1]-=.004*fringe
     p[:,0]*=1-.075*fringe
   if k.startswith('bob'):
    # Brush the long front lock over the temple instead of hiding an eye.
    # Keep a curved hairline independent of the mesh's UV seams.
    x,y,z=p.T
    frontier=1.706 if k=='bob01' else 1.686
    level=frontier-.018*scurve(-.02,.048,x)
    mask=scurve(.041,.087,y)*scurve(.078,.045,x)*scurve(-.068,-.039,x)
    move=mask*np.logaddexp(0,(level-z)*91)/91
    p[:,2]+=.926*move
    p[:,0]+=.109*move
    p[:,1]-=.209*move
   if k.startswith('eyebrow'):
    p[:,2]+=(.004 if self.fem else .0022)+(.0013 if self.fem else .0007)*scurve(.034,.02,abs(p[:,0]))
    p[:,1]+=.0019
   if k.startswith('eyelash'):
    p[:,1]+=.00025
    p[:,2]=1.653+(p[:,2]-1.653)*1.06
    f=f[np.mean(p[f[:,:,0],2],axis=1)>1.6525]
  else:p=self.transfer(p,w,k)
  return p,w,uv,f
def inspect():
 for gender in ['male','female']:
  a=Person(gender)
  print(gender,round(a.scale,3),'eye',a.eye,'source',a.c)
  for name in ['face','shoes05','male_casualsuit01','ponytail01' if a.fem else 'short03','high-poly','eyebrow001']:
   p,w,uv,f=a.skin('male_casualsuit01') if name=='face' else a.accessory(name)
   ids=f[:,:,0].ravel()
   u=uv[f[:,:,1].ravel()]
   if name=='face':
    ok=p[ids,2]>1.46
    print('head-uv',u[ok].min(0),u[ok].max(0))
   print(name,len(f),'extremes',p[ids].min(0).round(3),p[ids].max(0).round(3),'w',round(w[ids].sum(axis=1).min(),2))
if __name__=='__main__' and 'inspect' in sys.argv:inspect()

# atlas coordinates in 256px cells. Only colour texels used by the garment are kept.
regions={
 'male':(0,0,4),'female':(4,0,4),'short03':(8,0,3),'ponytail01':(11,0,3),
 'high-poly':(14,0,2),'eyebrow001':(14,2,1),'eyebrow007':(15,2,1),'eyelashes01':(15,7,1),
 'short01':(8,3,2),'bob01':(10,3,2),'shoes05':(12,3,2),
 'male_casualsuit01':(0,4,7),'male_casualsuit06':(7,5,4),
 'bob02':(14,3,2),'short02':(4,11,2),'short04':(4,13,2),'long01':(7,13,3),'male_casualsuit02':(10,13,3),'shoes06':(13,13,2),
 'eyebrow005':(15,5,1),'eyebrow010':(15,6,1),
 'female_casualsuit01':(11,5,4),'male_casualsuit03':(7,9,4),
 'male_worksuit01':(11,9,4),'male_casualsuit05':(0,11,4)
}
def albedo(name):
 if name in ['male','female']:
  cache=D/(name+'_visible.webp')
  if cache.exists():return Image.open(cache).convert('RGBA')
  z=zipfile.ZipFile(R/'work/mh.zip')
  tex=Image.open(io.BytesIO(z.read('skins/young_asian_'+name+'/young_lightskinned_'+name+'_diffuse3.png'))).convert('RGB')
  _,_,uv,F=Person(name).skin('male_casualsuit06')
  import cv2
  h=np.zeros((tex.height,tex.width),np.uint8)
  pts=(uv[F[:,:,1]]*[tex.width,-tex.height]+[0,tex.height]).round().astype(np.int32)
  for tri in pts:cv2.fillConvexPoly(h,tri,255)
  h=cv2.dilate(h,np.ones((18,18),np.uint8))
  masked=Image.composite(tex,Image.new('RGB',tex.size,(194,141,106)),Image.fromarray(h))
  masked.save(cache,quality=98)
  return masked.convert('RGBA')
 if name=='high-poly':return Image.open(A/'eyes/materials/brown_eye.png').convert('RGBA')
 p=attrib(name,'_diffuse.png')
 if not p.exists():p=attrib(name,'.png')
 tex=Image.open(p).convert('RGBA')
 if name.startswith('eyelash'):
  a=np.array(tex)
  a[:,:,3]=(a[:,:,3]*.79).astype(np.uint8)
  tex=Image.fromarray(a)
 if name.startswith('eyebrow'):
  a=np.array(tex)
  a[:,:,3]=np.minimum(255,a[:,:,3].astype(float)*1.02)
  tex=Image.fromarray(a)
 if name.startswith(('male','female','shoes')):
  ao=attrib(name,'_ao.png')
  a=np.array(tex)
  if ao.is_file():
   o=np.asarray(Image.open(ao).convert('L').resize(tex.size),float)/255
   a[:,:,:3]=a[:,:,:3]*(.26+.74*o[:,:,None])
  a[:,:,3]=255
  tex=Image.fromarray(a)
 return tex
def atlas():
 atlas=Image.new('RGBA',(4096,4096),(255,255,255,255))
 for k,(x,y,n) in regions.items():
  im=albedo(k)
  dim=n*256
  im=im.resize((dim-8,dim-8),Image.Resampling.LANCZOS)
  atlas.paste(im,(x*256+4,y*256+4))
 buf=io.BytesIO()
 atlas.save(buf,format='WEBP',quality=94,method=4)
 return buf.getvalue()
def reduce(p,f,limit):
 import fast_simplification as fs
 if len(f)<=limit*1.06:return p,f,np.arange(len(p))
 # Simplify UV islands independently by keeping OBJ index discontinuities.
 x,i,c=fs.simplify(np.ascontiguousarray(p,dtype=np.float64),f.astype(np.int32),target_count=limit,agg=6,return_collapses=True)
 from scipy.spatial import cKDTree
 ind=cKDTree(p).query(x)[1]
 return x,i,ind
# type flags: skin, eyes, eyebrows, hair, upper clothing, denim, shoes.
def bake(a,key):
 profile=key[:-1] if key[-1].isdigit() and key[:-1] in ('head','hero','eye','brow','lash') else ''
 if profile:
  feature=int(key[-1])
  p,w,uv,f=portraits.component(a,profile,feature)
  if profile in ('head','hero'):name=a.gender;flag=1
  if profile=='eye':name='high-poly';flag=2
  if profile=='brow':
   name=portraits.brow_name(a.fem,feature);flag=3
  if profile=='lash':name='eyelashes01';flag=39
 elif key=='kit':
  # Warm-up shirt + relaxed, knee-length court shorts. Reuse the original
  # upper seams. Bind the two leg openings to their respective femurs.
  name='female_casualsuit01' if a.fem else 'male_casualsuit06'
  p,w,uv,f=a.accessory(name)
  start=1311 if a.fem else 2822
  keep=p[f[:,:,0],2].min(1)>.586
  f=f[keep]
  z=p[:,2].copy()
  region=(np.arange(len(z))>=start)
  p[:,2]-=scurve(1.12,.975,z)*(.057 if a.fem else .005)*(~region)
  factor=scurve(.9,.629,z)*region
  x=p[:,0];sign=np.sign(x)
  p[:,0]+=(x-.083*sign)*factor*.118+sign*.0043*factor
  p[:,1]+=(p[:,1]-.013)*factor*(.32 if a.fem else .24)
  p[:,2]+=factor*.019
  flag=5
 elif key=='calves':
  # Only the portion between the shoe and the shorts is added. The sports
  # sock and exposed lower leg receive game materials instead of a skin map.
  name=a.gender;flag=1
  uv,f=obj(source,'body')
  w=weights.copy()
  p=a.transfer(a.v,w,'face')
  leg=(w[:,[4,5,6,10,11,12]].sum(axis=1)>.658)&(p[:,2]<.741)&(p[:,2]>.06)
  f=f[leg[f[:,:,0]].all(axis=1)]
  taper=scurve(.61,.708,p[:,2])
  p[:,1]-=(p[:,1]-.014)*taper*.267
  p[:,0]-=(p[:,0]-.087*np.sign(p[:,0]))*taper*.21
  sock=scurve(.272,.238,p[:,2])
  p[:,0]+=(p[:,0]-.099*np.sign(p[:,0]))*sock*.09
  p[:,1]+=(p[:,1]+.016)*sock*.12
 elif key in ['skin','summer']:
  p,w,uv,f=a.skin('male_casualsuit01' if key=='skin' else 'male_casualsuit06')
  name=a.gender;flag=1
 else:
  p,w,uv,f=a.accessory(key)
  name=key;flag=2 if key=='high-poly' else 3 if key.startswith('eye') else 4 if key.startswith(('short','long','bob','pony')) else 7 if key.startswith('shoe') else 5
 mask=f[:,:,0]
 q=p[mask]
 # Accumulate area-weighted normals before splitting the UV seams.
 normal=np.zeros_like(p)
 facen=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
 for col in mask.T:np.add.at(normal,col,facen)
 normal=unit(normal)
 idx,F=np.unique(f.reshape(-1,2),axis=0,return_inverse=True)
 F=F.reshape(-1,3)
 po,tx=idx.T
 p,w,uv,normal=p[po],w[po],uv[tx],normal[po]
 x,y,n=regions[name]
 uv=((uv*[1,-1]+[0,1])*(256*n-8)+[x*256+4,y*256+4])/4096
 ids=np.full(len(p),flag,dtype=np.uint8)
 if flag==5:
  # At the waist, use the garment topology to keep the shirt hem coherent.
  if name=='male_casualsuit01':ids[(p[:,2]<1.016)&(w[:,[7,8,9,13,14,15]].sum(1)<.1)]=6
  elif name=='male_casualsuit02':ids[po<886]=6
  elif name=='male_casualsuit03':ids[po>=1613]=6
  elif name=='male_worksuit01':ids[po>=1115]=6
  elif name.endswith('06'):ids[po>=2822]=6
  elif name.startswith('female_'):ids[po>=1311]=6
  else:ids[(p[:,2]<1.0)&(abs(p[:,0])<.186)]=6
 if flag==1 and not profile:
  # The untextured underside of the wrist gets a warmer tint.
  ids[p[:,2]<1.35]=8
  thumb=np.zeros(len(V))
  for k,v in W.items():
   if k.startswith('finger1-'):
    for i,z in v:thumb[i]+=z
  ids[thumb[po]>.19]=30
  # Normalize the relaxed hand splay. A separate vertex deformation wraps
  # these vertices around the bicycle levers in the runtime.
  idx=(ids==8)&(p[:,2]<.81)
  d=np.sign(p[idx,0]);r=.806-p[idx,2]
  p[idx,0]+=d*.005*scurve(0,.065,r)
  p[idx,1]*=1-.244*scurve(.005,.062,r)
 if key=='calves':ids[:]=31
 if flag==4 and name.startswith('pony'):ids[:]=9
 if flag==2:
  ids[:]=2
 # Send no more than four influences to the GPU. Bind groups share one palette.
 bi=np.argsort(-w,axis=1)[:,:4];bw=np.take_along_axis(w,bi,axis=1)
 bw/=np.maximum(1e-9,bw.sum(axis=1,keepdims=True))
 dist={1:(1280,290),2:(112,0),3:(84,0),4:(780,170),5:(2660,530),7:(390,68)}
 sizes=(0,0) if profile else (387,128) if key=='calves' else dist[flag]
 for lod,m in enumerate([len(F),*sizes]):
  if m==0:continue
  if key in ('skin','summer') and lod==0:
   # Close range head geometry is instanced independently of hands and clothes.
   s,t,r=p,F[np.max(p[F,2],axis=1)<1.41],np.arange(len(p))
  elif not profile and lod==0 and (key.startswith('eye') or key=='high-poly'):
   continue
  else:s,t,r=reduce(p,F,m)
  if len(s)>65534 and len(np.unique(t))>65534:raise ValueError('portrait index overflow '+key)
  if len(t)==0:continue
  # Cull a vanishing fragment when the proxy has multiple small islands.
  ind,tri=np.unique(t.ravel(),return_inverse=True)
  i=r[ind];s=s[ind]
  typ=ids[i]
  nor=normal[i]
  # Quantized 24-byte records. Room for the game-specific tint flags.
  fmt=np.dtype([('p','<i2',(3,)),('n','i1',(3,)),('tag','u1'),('uv','<u2',(2,)),('bi','u1',(4,)),('bw','u1',(4,)),('pad','<u2')])
  buf=np.zeros(len(i),dtype=fmt)
  buf['p']=np.round(s*10000).astype(np.int16)
  buf['n']=np.round(nor*127);buf['uv']=(uv[i]*65535).round()
  buf['bi']=bi[i];buf['bw']=(bw[i]*255).round();buf['tag']=typ
  yield lod,buf.tobytes(),tri.astype('<u2').tobytes(),len(i),len(t)*3
def library():
 image=atlas()
 print('Texture page',len(image))
 raw=bytearray()
 index={}
 for gender in ['male','female']:
  a=Person(gender)
  style=['pony'+'tail01','bob01','bob02','long01','eyebrow007','eyebrow010','female_casualsuit01'] if a.fem else ['short03','short01','short02','short04','eyebrow001','male_casualsuit06','male_worksuit01']
  style+=[part+str(j) for j in range(4) for part in ('head','hero','eye','brow','lash')]
  for key in ['skin','summer','high-poly','eyelashes01','eyebrow005','male_casualsuit01','male_casualsuit03','male_casualsuit05','male_casualsuit02','shoes05','shoes06','kit','calves']+style:
   for lod,buf,tri,n,m in bake(a,key):
    index[gender+'_'+key+'_'+str(lod)]=[len(raw),n,m]
    raw.extend(buf);raw.extend(tri)
    while len(raw)%4:raw.append(0)
 encoded=gzip.compress(raw,compresslevel=6,mtime=0)
 print('Character parts',len(index),len(encoded),len(raw))
 package={'map':base64.b64encode(image).decode(),'index':index,'data':base64.b64encode(encoded).decode(),'skeleton':points.round(4).tolist()}
 (R/os.getenv('ACTOR_OUT','assets/student.js')).write_text('globalThis.NanhuPeople='+json.dumps(package,separators=(',',':'))+';\n',encoding='utf8')
if __name__=='__main__' and 'inspect' not in sys.argv:library()

