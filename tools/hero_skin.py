"""Offline student head and hands, sculpted in the game bind pose (millimetres).
A stereo-independent UV field, sculpted eye rims and corneas, two mesh levels,
eyelid and grip targets, packed directional occlusion. No camera impostors.
"""
from pathlib import Path
import sys,io,base64,json,gzip,os,time,math
import numpy as np
import humans as hm
import portraits as pt
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,eye as speye,diags
from scipy.sparse.linalg import spsolve
from scipy.interpolate import PchipInterpolator
from PIL import Image
R=Path(__file__).resolve().parents[1]
S=R/'models/hero'; W=R/'work/hero1909/sculpt'
W.mkdir(exist_ok=True,parents=True)
sys.path.append(str(R/'work/hero1909/wear/libs'))
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from scipy.stats import qmc
norm=hm.unit;ease=hm.scurve
def sat(x):return np.clip(x,0,1)
def g(x,a,w):return np.exp(-((x-a)/w)**2)
def normfield(p,f):
 q=p[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
 a=np.zeros_like(p)
 for c in f.T:np.add.at(a,c,n)
 return norm(a)
def uppermesh(p,f):
 e=np.stack((f,np.roll(f,-1,axis=1)),axis=-1).reshape(-1,2)
 u,count=np.unique(np.sort(e,axis=1),return_counts=True,axis=0)
 return u[count==1]
def ao(p,n,f,k=32,extent=32,offset=.12,cas_surface=None):
 scene=EmbreeScene()
 caster=p if cas_surface is None else cas_surface
 obj=TriangleMesh(scene,np.ascontiguousarray(caster,np.float32),np.ascontiguousarray(f,np.int32))
 org=np.ascontiguousarray(p+n*offset,np.float32)
 tan=norm(np.cross(n,np.where((abs(n[:,2])<.85)[:,None],np.array([0,0,1.]),np.array([0.,1.,0.]))))
 b=np.cross(n,tan)
 values=np.zeros(len(p))
 for a,t in qmc.Sobol(d=2,scramble=True,seed=1909).random_base2(int(math.log2(k))):
  phi=math.tau*t
  direction=math.sqrt(a)*(tan*math.cos(phi)+b*math.sin(phi))+math.sqrt(1-a)*n
  dist=scene.run(org,np.ascontiguousarray(direction,np.float32),query='DISTANCE')
  values+=np.where(dist>.002,np.maximum(0,1-dist/extent)**1.59,0)
 return 1-values/k
def hair_shadow(p,n,f,female):
 # One value per hairstyle, baked in head space. The very short range
 # masks only contact with the roots. Broad sun shadows remain dynamic.
 if not hasattr(hair_shadow,'raw'):
  packed=json.loads((R/'assets/heroHair.js').read_text(encoding='utf8').split('=',1)[1].rstrip(';\n'))
  hair_shadow.raw=gzip.decompress(base64.b64decode(packed['data']))
  hair_shadow.index=packed['index']
 raw=hair_shadow.raw
 result=np.ones((len(p),4))
 on=(p[:,2]>1517)&((p[:,2]>1661)|(p[:,1]<53)|(abs(p[:,0])>50))
 for idx in range(4):
  off,count,length=hair_shadow.index[f'{int(female)}_{idx}_0']
  skull=np.ndarray((count,3),'<i2',buffer=raw,offset=off,strides=(20,2)).astype(float)/80.+[0,0,1600]
  tag=np.ndarray((count,),'u1',buffer=raw,offset=off+9,strides=(20,))
  tri=np.ndarray((length//3,3),'<u2',buffer=raw,offset=off+20*count)
  kind=tag[tri[:,0]]
  # Only dense fibres and the scalp occlude the incoming hemisphere.
  tris=tri[(kind>=70)&(kind<=72)]
  s=ao(p[on],n[on],tris,32,32,.25,skull)
  result[on,idx]=s
 return relax(result,f,.37,2)
def relax(values,f,q=.4,passes=1):
 v=values.copy();a=f.ravel();d=np.maximum(1,np.bincount(a,minlength=len(v)))
 if values.ndim>1:d=d[:,None]
 for j in range(passes):
  u=np.zeros_like(values)
  for s in [1,2]:np.add.at(u,a,v[np.roll(f,s,axis=1).ravel()])
  v=v*(1-q)+u*(.5*q/d)
 return v
# A geometric surface carries two UV charts, with continuous normals at seams.
# pos and the difference targets use model millimetres until serialization.
def part(p,f,k,n=None,uv=None,tint=None,weights=None,old=None,delta=None,endN=None,extra=None):
 N=len(p)
 n=normfield(p,f) if n is None else n
 one=np.ones(N);zero=np.zeros(N)
 if weights is None:
  weights=np.zeros((N,17));weights[:,3]=1
 if uv is None:uv=np.zeros((N,2))
 if old is None:old=np.zeros((N,2))
 if tint is None:tint=np.ones((N,3))
 if delta is None:delta=np.zeros((N,3))
 if endN is None:endN=n
 if extra is None:extra=zero
 return dict(p=p,f=f,n=n,uv=uv,k=np.broadcast_to(k,(N,)),tint=tint,w=weights,old=old,delta=delta,endN=endN,extra=extra)
def concat(parts):
 out={}
 offset=0;fs=[]
 for it in parts:
  fs.append(it['f']+offset);offset+=len(it['p'])
 for col in parts[0]:
  if col!='f':out[col]=np.concatenate([it[col] for it in parts])
 out['f']=np.concatenate(fs)
 return out
def strip(n,m,invert=False):
 q=np.arange(n*m).reshape(m,n)[:-1,:-1].reshape(-1)
 f=np.stack([q,q+1,q+n,q+1,q+n+1,q+n],axis=1).reshape(-1,3)
 if invert:f=f[:,::-1]
 return f
def u8(x):return (sat(x)*255+.5).astype('u1')
def s8(x):return np.rint(np.clip(x,-1,1)*127).astype('i1')
def us(x):return np.rint(sat(x)*65535).astype('<u2')
def ss(x):
 assert np.max(abs(x))<32768,np.max(abs(x))
 return np.rint(x).astype('<i2')
FMT=np.dtype([('p','<i2',3),('normal','i1',3),('k','u1'),('uv','<u2',2),('tint','u1',3),('extra','u1'),
              ('idx','u1',4),('weight','u1',4),('old','<u2',2),('delta','<i2',3),('endN','i1',3),('pad','u1')])
assert FMT.itemsize==40
def pack(a,z0=1600):
 p=a['p'];N=len(p);out=np.zeros(N,FMT)
 assert N<65536 and np.isfinite(p).all() and a['f'].max()<N and a['f'].min()>=0
 out['p']=ss((p-[0,0,z0])*50)
 out['normal']=s8(a['n']);out['k']=a['k'];out['uv']=us(a['uv']);out['tint']=u8(a['tint'])
 out['extra']=u8(a['extra'])
 w=a['w'];j=np.argsort(-w,axis=1)[:,:4];k=np.take_along_axis(w,j,axis=1)
 assert min(k.sum(1))>.001
 out['idx']=j;out['weight']=u8(k/k.sum(1)[:,None])
 out['old']=us(a['old']);out['delta']=ss(a['delta']*130);out['endN']=s8(a['endN'])
 raw=out.tobytes()+a['f'].astype('<u2').tobytes()
 if 'hair' in a:
  raw+=u8(a['hair']).tobytes()
 if 'sprint' in a:
  delta,normal=a['sprint']
  # One extra, aligned six-byte record, only on the hands. No new draw.
  assert np.max(abs(delta))<63.5
  raw+=np.rint(delta*2).astype('i1').tobytes()+s8(normal).tobytes()
 return raw
def uv_old(a,base):
 x,y,n=hm.regions[a.gender]
 return ((base*[1,-1]+[0,1])*(256*n-8)+[x*256+4,y*256+4])/4096
def compress(data):return base64.b64encode(data).decode('ascii')
def material(name):
 src=Image.open(S/(name+'.png'))
 # Loss-limited storage only; UV registration is performed on the mesh.
 data=io.BytesIO()
 src.save(data,format='WEBP',quality=97,method=5)
 return compress(data.getvalue())

# Eye aperture on the asymmetric base. 14 arcs above the exposed cornea
# and 14 below it, including the canthi. Topology is shared by both sexes.
RIM=np.array([6769,6767,6768,6773,6775,6763,6756,6757,6762,6761,6760,6759,6758,6781,6780,6779,6783,6770,6778,6777,6776,6774,6772,6771,6782,6766,6765,6764])
MIRROR=cKDTree(hm.V[:13380]).query(hm.V[:13380]*[-1,1,1])[1]
RIMS={1:RIM,-1:MIRROR[RIM]}
def socket_mask(f,N):
 adj=[set() for _ in range(N)]
 for a,b,c in f:adj[a].update((b,c));adj[b].update((a,c));adj[c].update((a,b))
 q=[1056,MIRROR[1056]];v=set(q);rim=set(np.concatenate(list(RIMS.values())))
 for i in q:
  t=adj[i].difference(v).difference(rim);q.extend(t);v.update(t)
 assert len(q)==672
 return ~np.isin(f,q).any(1)
def sculpt_cage(p,base,fem,j):
 # Corrections to the male and female macro targets. Don't affect the
 # anchors of spectacles, hairstyle roots, or clothing at the shoulder.
 x,y,z=base.T;sg=np.sign(x);u=abs(x)
 front=ease(44,89,y);side=ease(0,69,y)
 jaw=g(z,1564,40)*ease(-24,41,y)
 cheek=g(u,43,23)*g(z,1624,22)*side
 pad=g(u,40,22)*g(z,1589,27)*side
 nose=front*g(u,12,19)*g(z,1615,12)
 bridge=front*g(u,0,9)*g(z,1633,16)
 tip=front*g(u,1,10)*g(z,1616,9.3)
 chin=front*g(u,0,36)*g(z,1549,20)
 lipz=1586 if fem else 1583.3
 lip=front*ease(37,22,u)*ease(21,10,abs(z-lipz))
 mouth=g(u,21,8)*g(z,lipz+2,8)*front
 socket=g(u,32,19)*g(z,1652,15)*front
 temple=g(u,58,16)*g(z,1653,24)*side
 # Natural masseter, nasolabial plane and lip closure.
 dx=sg*(jaw*ease(9,42,u)*(1.37 if fem else 2.44)+pad*.93+cheek*.39+temple*.25)
 dx+=sg*(1.01 if fem else 2.03)*nose*ease(0,10,u)
 dx+=.43*g(u,0,18)*g(z,1616,22)*front-.68*chin
 dx+=x*(.003 if not fem else .027)*lip
 dx+=sg*jaw*ease(1,19,u)*ease(1570,1549,z)*1.65
 dy=cheek*.85+pad*1.82-.91*chin-.81*socket+1.19*tip+.27*bridge
 dy+=nose*.46+g(u,16,8)*g(z,1603,12)*front*.78
 dy+=.86*mouth+lip*(-.51+g(u,5,12)*g(z,lipz-5,5)*1.67)
 dy-=g(u,2,15)*g(z,lipz+4.3,3.5)*front*1.19
 dy+=sg*.47*pad+.36*sg*cheek+.27*sg*jaw
 dz=(.62 if fem else -1.09)*lip-(.72 if fem else .89)*mouth
 # Soften the lateral peaks of the raised lip corners in hm08 and close
 # the labial gap. Preserve the characteristic cupid's bow on the outer lip.
 oral=(1587.11 if fem else 1583.1)
 corner=g(u,20.,10.8)*g(z,oral,10.)*ease(67,87,y)
 dz-=(2.17 if fem else .81)*corner
 line=(1586.78 if fem else 1583.05)+(.92 if fem else 2.14)*g(u,20.,10.8)
 labial=g(z,line,3.4)*ease(80,94,y)*ease(29.,17.,u)
 dz-=np.tanh((z-line)*1.51)*labial*(.47 if fem else .33)
 dz+=.55*tip-.21*bridge+sg*(.27*cheek+.14*jaw+.31*nose-.32*mouth)
 # Slight natural variation in the brow ridges with a soft lower lash line.
 dy+=g(u,31,24)*g(z,1668,8)*front*.72
 dz-=g(u,0,34)*g(z,1540,17)*front*(.36 if fem else .9)
 # Form a pendent lobe and a warmer, recessed concha. The hm08 lobe
 # terminates on an almost horizontal row of vertices in the front view.
 lobe=ease(54,23,abs(y-7))*g(z,1610.,8.2)*ease(62.,69.,u)
 dz+=lobe*(3.25*ease(75.,82.,u)-2.86*g(u,74.46,5.19))
 dx-=sg*2.66*lobe*ease(71.,80.8,u)
 dy+=1.56*lobe*g(u,76.,7.)
 bowl=g(u,76.,7.4)*g(z,1635.,11.)*g(y,7.,13.2)
 dx-=sg*bowl*1.54
 dy-=1.6*bowl
 # The laryngeal prominence and the two oblique tendons follow the
 # existing clavicle-to-head weights. Leave the garment interface fixed.
 mask=g(z,1512,31)*ease(1478,1502,z)*ease(65.,47.,y)*ease(-7.,24.,y)
 vocal=g(x,.74,8.4)*g(z,1509.,9.4)
 tendon=g(u,15.+(z-1494.)*.49,6.24)*mask
 dy+=(1.24 if fem else 3.19)*vocal*mask+tendon*(1.39 if fem else 2.1)
 dx+=sg*tendon*(.73 if fem else .95)
 dy-=mask*(.67 if fem else 1.08)*g(u,12,6.7)
 return p+np.column_stack((dx,dy,dz))
def desired_eye(s,fem):
 # Neutral lid shapes from the projected, polarised source. The final
 # position is a curved 3-D surface; the UV does not encode the eyeball.
 upper=np.array([(464,615),(461,606),(455,596),(441,582),(423,573),(401,567),(379,565),(356,566),(338,570),(322,576),(309,581),(301,586),(295,589),(290,591),(286,592)],float)
 lower=np.array([(291,592),(298,593),(309,597),(323,602),(340,607),(357,610),(377,612),(401,611),(421,608),(437,607),(447,607),(455,609),(461,612)],float)
 xy=np.concatenate((upper,lower))
 u=xy[:,0];v=xy[:,1]
 x=(578.-u)/6.18;z=1653+(584-v)/6.14
 if s<0:z+=.14-.53*g(x,42,7);x+=.23
 if fem:
  # Separate asymmetrical registration for the second subject.
  uf=np.array([457,454,449,438,421,401,380,357,337,320,307,298,292,287,282,288,296,306,318,335,352,376,398,416,431,442,450,454])
  vf=np.array([657,645,633,621,609,601,596,597,601,607,613,619,623,626,628,629,632,638,644,650,654,656,655,653,651,651,652,654])
  x=(566.-uf)/6.02
  z=1653+(620.-vf)/6.27
  if s<0:z+=.25-.46*g(x,35,10);x+=.1
 return np.stack((x*s,cornea(x,z,fem)+.08,z),axis=1)
def cornea(x,z,fem):
 c=x-30.45;dz=z-1653.35
 return (94.14 if fem else 96.0)-.021*c*c-.028*dz*dz-.081*c+.89*np.exp(-((x-31.6)**2+dz*dz)/47)
def solve_eyelids(p,tris,fem):
 # Distribute the displacement through the original anatomical edge loops.
 # Both the tear line and its outside lip are constrained independently.
 out=p.copy()
 for side,r in RIMS.items():
  pts=p[r];goal=desired_eye(side,fem)
  x,y,z=p.T
  active=np.where((abs(x-32*side)<37)&(abs(z-1653)<26)&(y>61))[0]
  active=np.intersect1d(active,np.unique(tris))
  ed=np.concatenate((tris[:,[0,1]],tris[:,[1,2]],tris[:,[2,0]]))
  ed=np.unique(np.sort(ed,axis=1),axis=0)
  d=np.maximum(.75,np.linalg.norm(p[ed[:,0]]-p[ed[:,1]],axis=1))
  mat=coo_matrix((d**(-1.15),ed.T),shape=(len(p),)*2).tocsr()
  mat=mat+mat.T
  D=np.asarray(mat.sum(1)).ravel()
  A=diags(D)-mat
  fixed=np.zeros_like(p);fixed[r]=goal-pts
  nearby=active[(abs(x[active]-32*side)<26)&(abs(z[active]-1653)<19)]
  # Start with anatomy-preserving broadening, then interpolate residuals.
  a=abs(x)
  layer=ease(66,90,y)*g(a,32,24)**1.33*g(z,1653,14)**1.12
  layer*=x*side>0
  warm=np.c_[side*(a-29.4)*.282*layer,(-.27-.5*ease(35,45,a))*layer,
             (-1.18-.97*ease(36,44,a))*layer]
  free=np.setdiff1d(active,r)
  L=A[free,:][:,free]+diags(np.full(len(free),.054))
  b=-A[free,:][:,r]@(fixed[r]-warm[r])
  delta=warm;delta[free]+=spsolve(L.tocsc(),b);delta[r]=fixed[r]
  out[active]+=delta[active]
 return out

def extend_throat(p,w,uv,F):
 # Grow the cut chest underneath the collars. Use boundary orientation
 # of the actual cage, including the irregular clavicle and neck topology.
 b=F[:,:,0];e=np.stack((b,np.roll(b,-1,axis=1)),axis=-1).reshape(-1,2)
 _,i,c=np.unique(np.sort(e,axis=1),axis=0,return_index=True,return_counts=True)
 e=e[i[c==1]]
 e=e[(p[e,2]<1540).all(1)]
 vids=np.unique(e)
 m=np.full(len(p),-1,int);m[vids]=np.arange(len(vids))
 ang=np.arctan2(p[vids,1]+3,p[vids,0]*.78)
 # Make the hem smaller than the cloth at the shoulders.
 strength=ease(1544,1495,p[:,2])*ease(54,115,abs(p[:,0]))
 p[:,0]*=1-.16*strength
 p[vids,0]*=.976
 p[vids,1]*=.955
 prev=vids;lsrc=np.unique(F.reshape(-1,2),axis=0);vt=np.zeros(len(p),int);vt[lsrc[:,0]]=lsrc[:,1]
 us=vt[vids]
 for z,rx,ry,sh in [(1472,97,76,-3),(1449,113,90,0),(1410,108,87,-1),(1395,98,73,-4)]:
  up=np.column_stack((rx*np.cos(ang),sh+ry*np.sin(ang),np.full_like(ang,z)))
  # Keep boundary vertices ordered even where the original loop doubles back.
  factor=ease(1490,1422,z)*.71
  up[:,:2]=up[:,:2]*(.48+factor*.68)+p[prev,:2]*(.52-factor*.68)
  block=np.zeros_like(w[prev]);block[:,2]=1
  nex=len(p)+np.arange(len(prev))
  p=np.concatenate((p,up));w=np.concatenate((w,block))
  a=m[e[:,0]];b=m[e[:,1]]
  pair=np.column_stack((prev,us));out=np.column_stack((nex,us))
  A=np.stack((pair[b],pair[a],out[a]),1);B=np.stack((pair[b],out[a],out[b]),1)
  F=np.concatenate((F,A,B));prev=nex
 return p,w,uv,F
def mesh_blink(p,F,reference,fem):
 # Closed lids share a curved contact line, with the upper lid travelling
 # further. Diffuse the displacement over anatomical neighbours. Keep all
 # points outside the orbital region perfectly still.
 delta=np.zeros_like(p)
 for side,rim in RIMS.items():
  x,y,z=p.T
  fixed=rim
  u=abs(x[rim]);t=sat((u-u[0])/(u[14]-u[0]))
  seam=z[rim[0]]*(1-t)+z[rim[14]]*t-1.64*np.sin(math.pi*t)
  delta[rim,2]=seam-z[rim]
  delta[rim,1]=cornea(u,seam,fem)-cornea(u,z[rim],fem)+.92*np.sin(math.pi*t)
  ed=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]])
  ed=np.unique(np.sort(ed,axis=1),axis=0)
  d=np.maximum(.38,np.linalg.norm(p[ed[:,0]]-p[ed[:,1]],axis=1))
  mat=coo_matrix((d**(-1.36),ed.T),shape=(len(p),)*2).tocsr()
  mat+=mat.T
  D=np.asarray(mat.sum(1)).ravel()
  A=diags(D)-mat
  ids=np.intersect1d(np.where((abs(x-32*side)<24)&(abs(z-1653)<16)&(y>74))[0],np.unique(F))
  free=np.setdiff1d(ids,rim)
  near=ease(14.,6.,abs(z[free]-1653))
  guard=(.016+.40*(1-near)+.048*ease(1653,1659,z[free]))
  L=A[free,:][:,free]+diags(guard)
  delta[free]=spsolve(L.tocsc(),-A[free,:][:,rim]@delta[rim])
 return delta
def lid_controls(a,j):
 p,w,uv,F=pt.head(a,0)
 p=p*1000.
 p=sculpt_cage(p,p,a.fem,0)
 p,w,uv,F=extend_throat(p,w,uv,F)
 F=F[socket_mask(F[:,:,0],len(p))]
 p=solve_eyelids(p,F[:,:,0],a.fem)
 neutral=p.copy()
 if j!=0:
  alt=pt.head(a,j)[0]*1000;old=pt.head(a,0)[0]*1000
  d=alt-old
  p[:len(d)]+=d*ease(1499,1541,old[:,2,None])
 blink=mesh_blink(p,F[:,:,0],neutral,a.fem)
 return p,w,uv,F,neutral,blink
def uv_portrait(p,fem):
 x,y,z=p.T
 # Registered to the neutral cage. All four sculpts inherit exactly the same
 # authored landmarks so features are attached to skin as its shape changes.
 if fem:
  # Independently register the eyelids, nostrils and vermilion border.
  u=566.-6.02*x
  phil=g(x,0,42)*g(z,1593,31)
  u+=(8.2-.75*x)*phil
  u-=.46*x*g(z,1611,9.)*g(x,0,29)
  v=620.-6.27*(z-1653.)
  v+=43.*g(z,1586.6,17.9)*g(x,0,54)**.625
  v-=7.5*g(z,1607.,8)*g(x,2,21)
  v-=ease(1659.,1681.,z)*12.4
  v+=g(x,-35,22)*g(z,1652,13)*1.8
  return np.column_stack((u/1122,v/1402))
 u=578-6.18*x
 v=584-6.14*(z-1653)
 v+=10.72*g(x,0,31)*g(z,1582,11)
 # Alar crease, philtrum, oral fissure and hollows have independent anchors.
 v+=6*g(x,0,13)*g(z,1610,8)
 u+=4.4*g(x,0,35)*g(z,1581,33)
 v+=3*g(x,24,25)*g(z,1663,17)*ease(1657,1665,z)
 v-=3*g(x,-34,19)*g(z,1653,9)
 v+=ease(11,24,abs(x))*g(z,1583,9)*5.
 return np.column_stack((u/1122,v/1402))
# Inner upper lip to inner lower lip, following the actual OBJ edge loops.
LIP=np.array([537,538,539,531,532,5359,533,525,524,528,3730,526,527,3709,529,530,536,535,534,540])
def mouth_shell(P,edge):
 # Fit the recessed oral surface to this particular sculpt, including
 # asymmetric corners. Connect only adjacent lip contours, no flat blocking
 # polygon intersects the cheek or projects beyond the commissure.
 upper=P[edge[:11]]
 bottom=P[edge[:9:-1]]
 lower=np.column_stack([np.interp(np.linspace(0,1,11),np.linspace(0,1,len(bottom)),v) for v in bottom.T])
 pos=np.vstack((upper,lower));pos[:,1]-=.186
 idx=strip(11,2)
 return part(pos,idx,89,n=np.broadcast_to([0.,1.,0.],pos.shape))
def cartilage_and_neck(p,tri,fem):
 # Millimetres on the subdivided surface. The tendons run from behind
 # the jaw to the inner clavicle and disappear before reaching the collar.
 x,y,z=p.T
 u=abs(x)
 earY=y-(7.6 if fem else 0.)+np.sign(x)*.16
 ear=g(z,1635.,33.)*ease(67.,79.,u)
 ridge=g(earY,1.7+.28*(z-1643.),2.65)*g(z,1644.,6.8)
 rim=g(earY,-5.4-.36*(z-1641.),2.27)*g(z,1639.,6.)
 canal=g(earY,1.04,4.12)*g(z,1632.6,3.52)
 pit=g(earY,-1.11,4.5)*g(z,1649.,3.4)
 helix=ear*(.87*ridge+.57*rim-1.03*canal-.57*pit)
 tendon=g(u,18.4+.421*(z-1493.),7.9)
 hollow=g(u,9.1+.414*(z-1493.),9.8)
 neck=ease(1477.,1501.,z)*ease(1566.,1535.,z)*ease(63.,41.,y)*ease(-29.,12.,y)
 throat=g(z,1516.6,7.33)*g(u,1.03,9.9)*ease(4.,21.,y)
 relief=helix+neck*(1.34*tendon-.841*hollow)+throat*(.8 if fem else 1.99)
 p+=normfield(p,tri)*relief[:,None]
def face(a,j):
 p,w,uv,F,ref,blink=lid_controls(a,j)
 f=F[:,:,0]
 layers=[]
 oldN=len(p)
 lipId=np.array([LIP,MIRROR[LIP]])
 sulcus=np.zeros(len(p));sulcus[lipId]=.692 if a.fem else .768
 # Follow the interior of the mouth down the throat. Prevent highlights
 # from the illuminated back of the tongue leaking out during a smile.
 neigh=[set() for _ in p]
 for i,k,l in f:
  neigh[i].update((k,l));neigh[k].update((i,l));neigh[l].update((i,k))
 interior=[554];seen=set(lipId.ravel())|{554}
 for i in interior:
  fresh=neigh[i].difference(seen);seen.update(fresh);interior.extend(fresh)
 assert len(interior)==380
 sulcus[interior]=1.
 cheek=lipId[:,7:15].reshape(-1)
 rim=np.unique(f[np.isin(f,cheek).any(1)])
 sulcus[rim]=np.maximum(sulcus[rim],.357)
 # Avoid an unrealistically tall triangular cleft at either commissure.
 uplift=1.-.622*g(abs(p[:,0]),21,5.66)*ease(81,93,p[:,1])*g(p[:,2],p[537,2],5.3)
 p[:,2]=p[537,2]+(p[:,2]-p[537,2])*uplift
 if a.fem:
  # The corner of a closed mouth is a folded commissure, not a slot
  # reaching the outside of the cheek. Roll the tucked edge inwards.
  away=abs(p[:,0])
  edge=ease(13.,22.2,away)*ease(32.,23.,away)*g(p[:,2],1587.8,3.74)*ease(75.,94.,p[:,1])
  p[:,1]-=edge*.774
  p[:,2]-=edge*(p[:,2]-1587.84)*.267
  p[:,0]*=1.-edge*.031
 p2,w2,uv2,f2=pt.loop(p,np.c_[w,sulcus],uv,F,.87)
 lipOcc=w2[:,-1];w2=w2[:,:17]
 ref2=pt.loop(ref,w,uv,F,.87)[0]
 b2=pt.loop(p+blink,w,uv,F,.87)[0]-p2
 cartilage_and_neck(p2,f2[:,:,0],a.fem)
 # The two levels share sample positions, base normals and baked AO.
 # Restrict occlusion to 26 mm so moving hair and the costume don't leave
 # permanent shadows on the skin when the head swivels.
 used=np.unique(f2[:,:,0])
 N=normfield(p2,f2[:,:,0]);NE=normfield(p2+b2,f2[:,:,0])
 active=np.full(len(p2),-1,int);active[used]=np.arange(len(used))
 occ=ao(p2[used],N[used],active[f2[:,:,0]],64,28)
 shade=np.ones(len(p2));shade[used]=relax(occ,active[f2[:,:,0]],.46,2)
 contact=np.ones((len(p2),4))
 contact[used]=hair_shadow(p2[used],N[used],active[f2[:,:,0]],a.fem)
 # Mild ambient diffusion. No light direction or sun shadow is baked.
 shadow=1.-shade
 shade=1.-(.73+.258*ease(58,71,abs(p2[:,0])))*shadow
 x,y,z=ref2.T
 proj=uv_portrait(ref2,a.fem)
 sx=abs(x)
 # Separate the frontal and side charts at the temples and beneath the jaw.
 mask=ease(41,78,y)*ease(72,55,sx)*ease(1719,1696,z)*ease(1536,1556,z)
 mask*=ease(.082,.17,proj[:,0])*ease(.925,.845,proj[:,0])
 mask*=ease(.986,.92,proj[:,1])
 # Clamp the interior mouth chart along the inner lip. No light leaks.
 crease=ease(93,97,y)*ease(27,18,sx)*g(z,1582,3.1)
 shade*=1-.049*crease
 # Suppress oversaturation at the underside of the chin.
 mask*=ease(48,71,y)
 # Blend the neck normal smoothly across the existing garment boundary.
 blend=(ease(1582.,1533.,z)*ease(1.,46.,np.hypot(x,y)))[:,None]
 for v in [N,NE]:
  v[:]=norm(v+.68*blend*(norm(relax(v,f2[:,:,0],.49,4))-v))
 for lod,(size,fs) in enumerate([(len(p2),f2),(oldN,F)]):
  pr,idx=np.unique(fs.reshape(-1,2),axis=0,return_inverse=True);ids,t=pr.T
  tint=np.column_stack((shade[ids],mask[ids],lipOcc[ids]))
  main=part(p2[ids],idx.reshape(-1,3),80,N[ids],proj[ids],tint,w2[ids],uv_old(a,uv2[t]),b2[ids],NE[ids])
  bits=[main,mouth_shell(p2,LIP),mouth_shell(p2,MIRROR[LIP])]
  for side,r in RIMS.items():
   bits.extend(ocular(p2[r],b2[r],side,a.fem,j,lod))
  layer=concat(bits)
  layer['hair']=np.ones((len(layer['p']),4))
  layer['hair'][:len(ids)]=contact[ids]
  layers.append(layer)
 return layers
def ocular(r,d,side,fem,j,lod):
 # Matched boundaries create a real moving aperture at every blink phase.
 # The cornea is curved both horizontally and vertically and the iris is
 # sampled in 3D at the deformed location, so it never squashes closed.
 a=r[:15];b=r[np.r_[0,27:13:-1]]
 x=abs(a[:,0]);xx=abs(b[:,0])
 assert min(np.diff(x))>0 and min(np.diff(xx))>0, (j,x,xx)
 u=np.unique(np.round(np.r_[x,xx,np.linspace(x[0],x[-1],41 if not lod else 14)],6))
 def sample(curve):
  return np.stack([np.interp(u,abs(curve[:,0]),v) for v in curve.T],axis=1)
 up,down=sample(a),sample(b)
 clo=sample((r+d)[:15])
 n=len(u);m=14 if not lod else 6
 s=np.linspace(0,1,m)[:,None,None];t=np.arange(n)/max(n-1,1)
 pts=up[None]*(1-s)+down[None]*s
 # Move slightly under each lid to avoid thin z cracks on silhouettes.
 pts[:,:,1]+=(.82*np.sin(math.pi*s[:,:,0])-.025)*np.sin(math.pi*t[None])**.55
 end=clo[None]-[0,.76,0]+np.zeros_like(pts)
 pos=pts.reshape(-1,3)
 x0=31.52+[0,1.39,-.81,.29][j]
 z0=1653.32+(.51 if fem else 0)+.114*side
 xloc=side*pos[:,0]-x0
 zloc=pos[:,2]-z0
 normal=norm(np.stack((side*xloc/.016*.001,np.ones(len(pos)),zloc/.014*.001),1))
 uv=np.column_stack((sat((xloc+20)/40),sat((zloc+10)/20)))
 tint=np.column_stack((np.repeat(np.linspace(0,1,m),n),np.tile(t,m),np.full(len(pos),.5)))
 stuff=[part(pos,strip(n,m,side<0),82,normal,uv,tint,delta=(end-pts).reshape(-1,3))]
 # Moist rim lies on the lower eyelid. Width diminishes at both canthi.
 for upper in (False,True):
  rim=up if upper else down
  weight=np.sin(math.pi*t)[:,None]
  tangent=norm(np.gradient(rim,axis=0))
  normal=norm(np.stack((side*(u-x0)/19,np.ones(n),(rim[:,2]-z0)/17),1))
  pp=[];nn=[];dd=[]
  for ang in np.linspace(-.75,1.05,4):
   vv=norm(normal*math.cos(ang)+np.array([0,0,1])*math.sin(ang))
   pp.append(rim+vv*(.185 if upper else .235)*weight+[0,.11,0])
   nn.append(vv)
   dd.append(clo-rim+[0,.64 if upper else .08,0])
  stuff.append(part(np.vstack(pp),strip(n,4),84 if upper else 83,np.vstack(nn),delta=np.vstack(dd)))
 if not lod:stuff.append(lashes(up,down,clo,u,side,fem,j))
 return stuff
def lashes(up,down,clo,u,side,fem,j):
 rng=np.random.default_rng(144+side*19+j)
 lines=[]
 for top in [True,False]:
  N=(84 if fem else 60) if top else 31
  s=np.linspace(.145,.972,N)+rng.uniform(-.006,.006,N)
  h=u[0]+s*(u[-1]-u[0])
  def sample(c):return np.stack([np.interp(h,u,v) for v in c.T],1)
  base=sample(up if top else down)
  base[:,1]+=.31+(1.29 if top else .32)*np.sin(math.pi*s)
  base[:,2]+=(.22 if top else -.6)+rng.normal(0,.18,N)
  tip=sample(clo)-sample(up if top else down)
  tip[:,1]+=.51 if top else .22
  br=np.maximum(.1,np.sin(math.pi*(s-.055)))**.51
  length=rng.uniform(.48,1.14,N)*br*((5.05 if fem else 3.63) if top else 1.61)
  direction=norm(np.stack((side*((s-.32)*1.32+rng.normal(0,.126,N)),np.full(N,1.0 if top else .352),rng.normal(.15 if top else -1.,.26,N)),1))
  width=rng.uniform(.065,.119,N) if top else rng.uniform(.044,.075,N)
  length*=.916 if top else .829
  P=[];D=[]
  for frac in [0,.51,1.]:
   dist=length*frac
   p=base+direction*dist[:,None]
   p[:,2]+=dist*(frac*(.39 if top else .14))
   d=tip.copy()
   if top:d[:,2]-=dist*1.07
   off=np.column_stack((width*(1.-.984*frac),np.zeros(N),np.zeros(N)))
   P.extend([p-off,p+off]);D.extend([d,d])
  pos=np.stack(P,1).reshape(-1,3);delta=np.stack(D,1).reshape(-1,3)
  F=strip(2,3)[None]+6*np.arange(N)[:,None,None]
  color=np.broadcast_to([.472 if top else .085,0.,.11],pos.shape)
  lines.append(part(pos,F.reshape(-1,3),84,n=np.broadcast_to([0.,1.,0.],pos.shape),tint=color,delta=delta))
 return concat(lines)

def grain():
 # Periodic 46mm tile of shallow dermal wells, oil and micro-normal XY.
 # Derived from a procedural relief field, with no photographed light baked in.
 from scipy.ndimage import gaussian_filter as blur
 N=512
 rng=np.random.default_rng(1909)
 def noise(scale):
  a=blur(rng.standard_normal((N,N)),scale,mode='wrap')
  return a/a.std()
 wells=np.zeros((N,N))
 r,c=rng.integers(0,N,(2,6100))
 np.add.at(wells,(r,c),rng.uniform(.4,1.3,len(r)))
 pit=blur(wells,.91,mode='wrap')-blur(wells,2.37,mode='wrap')
 pit/=pit.std()
 relief=noise(2.3)*.28+noise(.68)*.15+noise(6.8)*.31-.57*pit
 dx=(np.roll(relief,1,axis=1)-np.roll(relief,-1,axis=1))
 dy=(np.roll(relief,1,axis=0)-np.roll(relief,-1,axis=0))
 rough=sat(.5+.068*noise(10)+.055*noise(2)+.043*pit)
 fields=u8(np.stack((.5+dx*.157,.5+dy*.157,rough),2))
 data=io.BytesIO();Image.fromarray(fields).save(data,format='WEBP',quality=99,method=5)
 return compress(data.getvalue())
def bake(genders,number=4,hands=True):
 index={};data=bytearray();tex={'hand':material('hand')}
 def add(name,m,z):
  index[name]=[len(data),len(m['p']),m['f'].size,z*.001]
  data.extend(pack(m,z))
  print(name,len(m['f']),len(data),flush=True)
 for gender in genders:
  a=hm.Person(gender);code='f' if a.fem else 'm'
  tex[code]=material(gender)
  for j in range(number):
   for lod,m in enumerate(face(a,j)):add(code+'face'+str(j)+'_'+str(lod),m,1600)
  if hands:
   from hero_hands import limbs
   for key,m,z in limbs(a):add(code+key,m,z)
 payload=dict(index=index,tex=tex,pores=grain(),data=compress(gzip.compress(data,compresslevel=6,mtime=0)))
 target=R/'assets/heroSkin.js'
 tmp=W/'heroSkin.js.tmp'
 tmp.write_text('globalThis.NanhuSkin='+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8')
 os.replace(tmp,target)
 print(target.stat().st_size,'bytes',flush=True)
if __name__=='__main__':
 sys.modules.setdefault('hero_skin',sys.modules[__name__])
 args=sys.argv[1:]
 bake(['male'] if '--male' in args else ['male','female'],1 if '--sample' in args else 4,'--face-only' not in args)
