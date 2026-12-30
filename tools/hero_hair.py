"""Bake the hero groom and short-fibre texture atlas in the campus bind frame.

No external downloads. Uses the included CC0 hm08 cranial surface for root
projection. All crown, part, sideburn and nape guides are authored here in mm.
Build with the same Python environment as humans.py:
    python tools/hero_hair.py
"""
from pathlib import Path
from functools import lru_cache
import io,base64,json,gzip,math,sys
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import cv2
from PIL import Image
import humans as hm
import portraits

R=Path(__file__).resolve().parents[1]

def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)

def unit(x):
 return x/np.maximum(1e-9,np.linalg.norm(x,axis=-1,keepdims=True))

def profile(p,fem=False):
 x,y,z=np.moveaxis(p,-1,0)
 return unit(np.stack((x*1.38,y+(0 if fem else 6),(z-1668)*1.14),-1))

def fibre_tile(seed,tier):
 """Packed opacity, strand ID, cross-strand variation and cuticle glint.
 Rasterisation uses 3x supersampling; every strip has clean gutters for mips.
 """
 S=3; H=512*S; W=128*S
 im=np.full((H,W,4),[127,127,127,0],np.uint8)
 rng=np.random.default_rng(seed)
 u=rng.uniform
 count=[212,116,53,19][tier]
 width=[2.34,1.89,1.75,2.24][tier]
 groups=rng.uniform(-.82,.82,[10])
 common=u(-1.,1.)
 for j in range(count):
  # Combine a common combing direction with groups of 4-8 adjacent fibres.
  q=j%len(groups)
  x=.59*u(-.95,.95)+.41*groups[q] if j%3 else u(-.9,.9)
  first=u(0,.095)
  end=u(.749,.999)+u(-.015,.035)-abs(x)**1.5*u(.01,.16)
  if j%7==0:end=u(.945,.999)
  if j%9==0:first=u(0,.017)
  t=np.linspace(first,min(.999,end),42)
  phase=u(-2,2)
  f1=np.sin(t*u(4,9)+phase)
  f2=np.sin(t*u(13,19)+phase)
  f3=np.sin(t*11+q)
  swing=(.036+.021*t)*f3+u(.014,.061)*f1+u(.007,.018)*f2
  x0=x*(.75+.201*np.sin(t*4.15-.3))+swing
  x0+=common*.082*np.sin(t*6.15+.41)
  # Split tips and single flyaways catch the light along the silhouette.
  x0+=u(-.26,.26)*(t**4)
  coords=np.stack([(.5+.47*np.clip(x0,-.98,.98))*W,(.021+.958*t)*H],1).round().astype(np.int32)
  albedo=np.clip(rng.normal(.49,.17)+groups[q]*.08,.106,.924)
  melanin=np.clip(rng.normal(.51,.155)+groups[q]*.12,.126,.87)
  glint=np.clip(rng.normal(.48,.173)+groups[q]*.072,.19,.97)
  rgb=[round(v*255) for v in (albedo,melanin,glint)]
  size=width*u(.55,1.21)*S
  for lo,hi,w in [(0,7,.59),(6,32,1.),(31,37,.76),(36,40,.47),(39,42,.31)]:
   cv2.polylines(im,[coords[lo:hi]],False,tuple(rgb+[int(u(.87,1.)*255)]),
                  max(1,int(round(size*w))),cv2.LINE_AA)
 im[:,:S]=[127,127,127,0];im[:,-S:]=[127,127,127,0]
 return cv2.resize(im,(128,512),interpolation=cv2.INTER_AREA)

def atlas():
 data=np.vstack([np.hstack([fibre_tile(19091+i*8+j,2*i+(j//4)) for j in range(8)]) for i in range(2)])
 # Keep alpha unassociated; the shader samples this as a data atlas, not sRGB.
 out=io.BytesIO()
 Image.fromarray(data).save(out,'WEBP',quality=95,method=5,exact=True)
 return base64.b64encode(out.getvalue()).decode()

@lru_cache(maxsize=4)
def scalp(female):
 # Fit the undercoat directly to the same cranial vertices as the four heads.
 # Hairline and earlobes stay fixed under the facial expression field.
 a=hm.Person('female' if female else 'male')
 p,w,uv,f=portraits.head(a,0,True)
 p*=1000
 x,y,z=p.T
 angle=np.degrees(np.arctan2(abs(x),y+(0 if female else 6)))
 edge=np.interp(angle,
  [0,9,20,29,39,43,48,55,60,65,69,76,84,94,100,108,113,118,126,135,142,162,180],
  [1720,1722,1722,1714,1700,1685,1671,1665,1653,1649,1653,1661,1666,1666,1661,1650,1634,1618,1606,1601,1595,1591,1592])
 if female:
  edge+=7.09*(1.-smooth(0.,35.,angle))
  edge+=np.sin(x*.132+y*.046)*1.32
 mask=z-edge+.7*np.sin(x*.46+y*.24)
 t=f[:,:,0]
 t=t[np.all(mask[t]>=-1.,axis=-1)]
 select,inv=np.unique(t.ravel(),return_inverse=True)
 faces=inv.reshape(-1,3)
 points=p[select]
 d=mask[select]
 normal=profile(points,female)
 base=points+normal*(.72+smooth(0,42,d)*4.7)[:,None]
 # One thin, intentionally irregular band of shadow below the first row of cards.
 return base,normal,d,faces

# A 20-byte record keeps submillimetre precision at the tips. Indices and
# influences are packed at build time. Only the selected mesh gets GPU buffers.
vertex_fmt=np.dtype([('p','<i2',3),('n','i1',3),('tag','u1'),
 ('uv','<u2',2),('color','u1',3),('swing','u1'),('axis','u1',2)])

def tail_spine(t):
 # (x, y, z, width, depth). The first bend rounds the hair tie in profile.
 guides=np.array([[0,-98,1687,12,12],[0,-126,1690,13,14],
                  [3,-152,1701,22,19],[5,-176,1687,28,24],
                  [5,-188,1657,32,24],[2,-193,1619,34,25],
                  [-1,-199,1572,35,22],[-4,-211,1534,31,20],
                  [-9,-224,1498,26,15],[-10,-227,1472,21,11],
                  [-6,-225,1446,16,9]],float)
 return CubicSpline(np.linspace(0,1,len(guides)),guides,axis=0,bc_type='natural')(t)

class Groom:
 def __init__(self,female,style,lod):
  self.female=female;self.style=style;self.lod=lod
  self.vertices=[];self.faces=[];self.count=0
  self.patch_no=0
  self.undercoat,self.underNormal,_,_=scalp(female)
  self.tree=cKDTree(self.undercoat)

 def add(self,p,n,tag,uv,color,faces,swing=0.,axis=None):
  pos=p.reshape(-1,3)
  v=np.zeros(len(pos),dtype=vertex_fmt)
  coord=(pos-[0,0,1600])*80
  assert np.all(abs(coord)<32768)
  v['p']=np.rint(coord)
  v['n']=np.rint(127*n.reshape(-1,3))
  v['tag']=tag
  v['uv']=np.rint(65535*np.clip(uv.reshape(-1,2),0,1))
  v['color']=np.rint(np.clip(color.reshape(-1,3),0,1)*255)
  # Encode a continuous hair tangent. Computing dFdx(worldPosition) in the
  # shader would quantise the specular band into one block per triangle.
  if axis is not None:
   axis=np.broadcast_to(axis,p.shape).reshape(-1,3)
   octant=axis/np.maximum(1.e-8,np.abs(axis).sum(axis=1)[:,None])
   xy=octant[:,:2]
   xy=np.where(octant[:,2:]<0,(1.-np.abs(xy[:,::-1]))*np.where(xy<0,-1.,1.),xy)
   v['axis']=np.rint(np.clip(xy*.5+.5,0,1)*255)
  v['swing']=np.rint(np.asarray(swing).reshape(-1)*255)
  self.vertices.append(v)
  self.faces.append(self.count+faces.reshape(-1))
  self.count+=len(v)

 def roots(self):
  base,normal,d,faces=scalp(self.female)
  if self.lod and len(faces)>780:
   base,faces,indices=hm.reduce(base,faces,780)
   normal=normal[indices];d=d[indices]
  x,y,z=base.T
  st=np.stack([np.arctan2(x,y)/6.283185307+.5,np.clip((z-1550)/240,0,1)],1)
  # Encode the true cut edge after density reduction. Its distance is
  # needed at the temple and behind the ear where a card may lift away.
  edges=np.sort(np.stack([faces.ravel(),np.roll(faces,1,axis=1).ravel()],1),axis=1)
  edge,n=np.unique(edges,axis=0,return_counts=True)
  boundary=base[np.unique(edge[n==1])]
  gap=cKDTree(boundary).query(base)[0]
  feather=np.clip(gap/10.,0,1)
  colors=np.stack([.419+.032*np.cos(x*.43),.59+.08*smooth(0,30,d),feather],1)
  self.add(base,normal,70,st,colors,faces)

 def patch(self,guides,count,rad=8.,segments=10,depth=1.,shade=1.,density=(1.,1.49,.82,.34),fall=.0,
           length=1.,flutter=1.,wild=1.,misc=0):
  """Smoothly comb sibling strips through all the guide curves in a patch.

  The first tier closes the part. Smaller tiered groups break up the specular
  lobe; the last tier carries individual silhouette strands. The same roots
  and authored guides drive both mesh densities.
  """
  self.patch_no+=1
  guides=np.array(guides,float)
  num,steps,_=guides.shape
  across=CubicSpline(np.linspace(0,1,num),guides,axis=0,bc_type='natural')
  for tier,weight in enumerate(density):
   if not weight:continue
   amount=max(1,round(count*weight))
   if self.lod:
    if tier>=2:continue
    if tier==1:amount=max(1,round(amount*.499))
   # Independent seeded batches keep the broad locks identical between LODs.
   rng=np.random.default_rng(190903+157*self.patch_no+2571*tier)
   dice=lambda a,b:rng.uniform(a,b,(amount,1,1))
   center=((np.arange(amount)+.5+rng.uniform(-.32,.32,amount))/amount)
   width=across(center)
   N=round(segments*([.948,1.05,1.14,1.46][tier])*(.68 if self.lod else 1.))
   N=max(5,N)
   cols=2 if self.lod or tier else 3
   t=np.linspace(0,1,N+1)[None,:,None]
   side=np.linspace(-1,1,cols)[None,None,:,None]
   path=CubicSpline(np.linspace(0,1,steps),width,axis=1,bc_type='natural')(t[0,:,0])
   tangent=unit(np.gradient(path,axis=1))
   extent=np.linalg.norm(np.diff(path,axis=1),axis=-1).sum(1)[:,None,None]
   facing=profile(path,self.female)
   if misc==1:
    # Parallel frames along the ponytail's central arc. Keep a near-round
    # section through the tie and let the braid slowly open as it falls.
    spine=tail_spine(t[0,:,0])
    facing=unit(path-spine[None,:,:3])
   elif misc==3:
    # Long sections fall vertically, with their outward normals preserving
    # the head-to-neck transition instead of converging beneath the neck.
    facing=unit(np.stack([path[:,:,0]*1.19,path[:,:,1]+12,np.maximum(-17,path[:,:,2]-1665)],-1))
   sideways=unit(np.cross(tangent,facing))
   # Edge groups lie a little farther out. Avoid hanging disconnected strands.
   lift=[-3.,.18,1.91,2.15][tier]*depth
   f=np.sin(t*np.pi)
   spread=[.77,1.81,2.61,2.9][tier]*wild
   separation=dice(-.7,.91)*spread
   phase=dice(.0,6.283)
   bend=(np.sin(t*dice(3.7,8.2)+phase)*.69+np.sin(t*dice(11.2,14.3)+phase*.5)*.25)*spread
   tip=(t**2)*dice(-1,1)*spread*1.56
   off=(lift+separation+f*bend*.62)*(.23+.77*smooth(0,.36,t))
   if tier==3:off+=f*dice(.35,3.22)*wild
   # Root every strip below the fitted scalp, including shorter layers
   # on the back. A constant displacement would leave some ends floating.
   _,index=self.tree.query(path[:,0,:])
   exposed=((path[:,0,:]-self.undercoat[index])*self.underNormal[index]).sum(-1)
   inset=np.clip(exposed+3.1,3.4,32.)[:,None,None]
   if misc==1:
    off*=smooth(.042,.318,t)
   elif misc in (2,5):
    off-=np.minimum(inset,7.6)*(1.-smooth(.0,.132,t))
    off*=1.-.913*smooth(.72,1.,t)
   elif misc==3:
    off-=np.minimum(inset,9.6)*(1.-smooth(.0,.159,t))
   else:off-=inset*(1.-smooth(.0,.391,t))
   path=path+facing*off+sideways*((f*.79+.31)*bend+tip)
   extension=(length-1.)+dice(-.125,.085)*[.71,1.,1.18,1.51][tier]*wild
   if misc==1:extension*=.68
   if misc==2:extension*=.227
   if misc==3:extension*=.51
   path+=tangent*(extent*extension*t**2)
   # A slight S-kink over the ear, separate from high-frequency loose tips.
   curl=np.sin(np.pi*t)*np.sin(2.5*np.pi*t+phase)
   path+=sideways*curl*wild*([.76,1.71,2.01,1.18][tier])
   path+=facing*f*wild*([-.31,.29,1.08,.81][tier])
   path[:,:,2:]-=fall*t**3
   # Eliminate sharp turns at the tips of the fine loose strands.
   path[:,1:-1]=.21*path[:,:-2]+.58*path[:,1:-1]+.21*path[:,2:]
   if tier==3:
    # A loose filament needs a continuous arc without brittle kinks.
    for _ in range(2):
     path[:,1:-1]=.24*path[:,:-2]+.52*path[:,1:-1]+.24*path[:,2:]
   if not self.female and self.style==0:
    x,y,z=path.transpose(2,0,1)
    # Raise only the cut edge over the ear and neck, preserving the roots.
    neck=smooth(-24.,-61.,y)*smooth(1632.,1571.,z)
    z+=4.6*neck
    y+=1.37*neck
    bangs=smooth(55.,84.,y)*smooth(1704.,1658.,z)*smooth(14.,42.,abs(x))
    z+=bangs*([6.,7.9,8.2,7.1][tier]+smooth(17.,-44.,x)*1.48)
   # Re-evaluate the frame after shaping the broken ends and shorter hairs.
   tangent=unit(np.gradient(path,axis=1))
   sideways=unit(np.cross(tangent,facing))
   # Parallel transport a local card frame. A raw cross product would
   # invert abruptly where a strand points straight out from the scalp.
   for h in range(1,N+1):
    axis=tangent[:,h]
    prior=sideways[:,h-1]
    parallel=unit(prior-axis*(prior*axis).sum(-1,keepdims=True))
    here=sideways[:,h]
    here=np.where((here*parallel).sum(-1,keepdims=True)<0,-here,here)
    sideways[:,h]=unit(.64*parallel+.36*here)
   face=unit(np.cross(sideways,tangent))
   face=np.where((face*facing).sum(-1,keepdims=True)<0,-face,face)
   twist=(dice(-.35,.35)+t*dice(-.44,.44))*[.54,.82,1.,1.35][tier]
   lateral=unit(sideways+face*twist)
   lateral=unit(lateral-.829*facing*(lateral*facing).sum(-1,keepdims=True))
   facing=unit(.79*facing+.21*face)
   scale=dice(.88,1.27)*[1.13,.594,.231,.083][tier]
   band=rad*scale*(.17+.83*smooth(0,.216,t))*(1.-.908*smooth(.66,1.,t)**1.54)
   if tier==3:band=dice(.151,.233)*(.17+.83*np.sin(np.pi*(.16+.84*t))**.61)
   P=path[:,:,None,:]+lateral[:,:,None,:]*side*band[:,:,None,:]
   P+=facing[:,:,None,:]*(1.-side**2)*band[:,:,None,:]*.112
   if not self.female and self.style==0:
    # Trim the crown with a soft curved envelope, retaining the actual
    # guide direction and the few loose individual fibres above it.
    x,y,z=np.moveaxis(P,-1,0)
    envelope=1784.6-.00476*(x-4.)**2-.00261*(y-4.)**2
    threshold=envelope+([.0,.36,2.91,9.31] if misc==4 else [.0,.36,1.09,5.15])[tier]
    z-=.854*np.logaddexp(0.,(z-threshold)*.81)/.81*smooth(1720.,1750.,z)
   if not self.female and self.style!=0:
    x,y,z=np.moveaxis(P,-1,0)
    # Soften isolated spikes, with a higher crest on the lifted cut.
    env=[0,1790,1786,1776][self.style]-.0048*(x-3.)**2-.00263*(y-10.)**2
    limit=env+[0.,.4,1.86,4.9][tier]
    z-=.856*np.logaddexp(0.,(z-limit)*.71)/.71*smooth(1720.,1750.,z)
    if self.style==3:
     # A tapered forehead edge, leaving denser roots away from the face.
     z+=smooth(48.,94.,y)*smooth(1739.,1691.,z)*(2.8+3.*smooth(43.,13.,abs(x)))
    # Keep the lowest fringe and side wisps above both eyelids.
    lower=1669.-9.*smooth(36.,54.,abs(x))-21.*smooth(54.,70.,abs(x))
    z+=.86*np.logaddexp(0.,(lower-z)*.66)/.66*smooth(57.,91.,y)
   if misc==3 or (misc==5 and self.female):
    x,y,z=np.moveaxis(P,-1,0)
    env=1779.9-.00422*(x-1.2)**2-.00267*(y-3.6)**2
    limit=env+[0.,.48,1.4,5.43][tier]
    z-=.933*np.logaddexp(0.,(z-limit)*.75)/.75*smooth(1720.,1750.,z)
    # Clear the two eyes across all four head variants.
    lower=1668.-45.*smooth(39.,65.,abs(x))
    z+=.87*np.logaddexp(0.,(lower-z)*.74)/.74*smooth(75.,101.,y)
   if misc==2 and self.female:
    # Softly trim the upper oval: side-by-side radial cards cannot end at a
    # uniform depth when viewed exactly down their length from the rear.
    x,y,z=np.moveaxis(P,-1,0)
    r=np.sqrt((x/87.3)**2+((y-2.)/119.)**2+(np.maximum(z-1683.,0.)/95.3)**2)
    ceiling=.998+[0.,.001,.003,.018][tier]
    k=.944*np.logaddexp(0.,(r-ceiling)*75.)/np.maximum(r*75.,1e-6)
    k*=smooth(1656.,1694.,z)
    x-=x*k
    z-=(z-1683.)*k
    y-=(y-2.)*k
   normal=unit(facing[:,:,None,:]+side*lateral[:,:,None,:]*[.16,.217,.268,.21][tier])
   tile=(tier*4+rng.integers(0,4,(amount,1,1)))
   st=np.empty(P.shape[:-1]+(2,))
   flip=rng.choice([-1.,1.],(amount,1,1))
   st[:,:,:,0]=((tile%8)+.5+.49*side[0:1,:,:,0]*flip)/8.
   st[:,:,:,1]=((tile//8)+.017+.968*t)/2.
   # Colour channels carry pigmentation, baked occlusion and spring response.
   col=np.empty_like(P)
   tone=shade*dice(.886,1.081)*[.528,.589,.617,.646][tier]
   col[:,:,:,0]=tone*(1.+.055*np.sin(phase+t*8.))
   col[:,:,:,1]=[.77,.91,.954,.974][tier]*(.871+.129*smooth(0,.36,t))*(1.-.071*side[0:1,:,:,0]**2)
   col[:,:,:,2]=flutter*(.11+.89*smooth(.04,.976,t))*[.331,.571,.712,.87][tier]*dice(.59,1.08)
   id0=np.arange(amount*(N+1)*cols).reshape(amount,N+1,cols)[:,:-1,:-1].reshape(-1,1)
   tris=id0+np.array([[0,1,cols,1,cols+1,cols]])
   swing=0.
   if misc==1:
    swing=.91*smooth(0,.715,t)
    swing=np.broadcast_to(swing,P.shape[:-1])
   if misc==3:swing=.69*smooth(1572.,1408.,P[:,:,:,2])
   self.add(P,normal,(75 if misc==1 else 71)+tier,st,col,tris,axis=tangent[:,:,None,:],swing=swing)

 def sidepart(self):
  # A loose 7:3 part sweeping over the student's right brow. The three
  # successive fans carry it from the forehead across the crown to the ear.
  comb=self.patch
  right=[
   [[-24,72,1721],[-23,93,1730],[-14,103,1727],[-3,110,1717],[5,112,1706],[12,112,1699],[18,109,1695],[27,105,1690]],
   [[-23,65,1738],[-22,87,1747],[-11,105,1745],[2,114,1734],[15,115,1719],[24,112,1709],[35,105,1696],[47,94,1684]],
   [[-24,54,1745],[-15,79,1756],[2,100,1751],[18,109,1738],[31,111,1719],[46,103,1711],[57,94,1695],[62,79,1680]],
   [[-20,40,1753],[-4,72,1762],[18,94,1753],[36,100,1733],[53,94,1714],[63,84,1697],[68,75,1681],[70,66,1661]],
   [[-21,32,1757],[0,57,1768],[29,78,1761],[52,83,1743],[68,74,1721],[75,63,1700],[77,54,1674],[77,45,1663]]]
  comb(right,9,8.46,15,1.05,1.014,(1,1.33,1.15,.43),length=.98,wild=1.12)
  # Shorter groups return toward the edge of the part, over the root fan.
  comb([
   [[-21,60,1735],[-24,91,1734],[-12,109,1732],[8,115,1710],[23,116,1694],[35,110,1676]],
   [[-18,66,1735],[-22,99,1743],[1,111,1737],[19,117,1720],[31,114,1697],[47,106,1679]],
   [[-15,62,1739],[-7,89,1752],[8,101,1752],[27,110,1737],[39,111,1717],[51,101,1701]]],
   4,4.1,14,.87,1.037,(0,.5,1.33,1.44),wild=1.117)
  left=[
   [[-20,74,1721],[-21,96,1725],[-28,107,1721],[-36,107,1709],[-43,99,1701],[-47,94,1692],[-50,91,1685],[-55,84,1676]],
   [[-22,69,1734],[-30,87,1744],[-41,98,1732],[-49,97,1727],[-55,92,1712],[-60,89,1698],[-66,82,1686],[-70,74,1677]],
   [[-22,53,1744],[-37,77,1750],[-51,88,1738],[-62,87,1720],[-70,80,1701],[-73,72,1681],[-74,64,1665],[-74,58,1655]],
   [[-21,34,1754],[-44,58,1751],[-63,71,1739],[-74,65,1721],[-79,54,1700],[-79,44,1681],[-79,37,1665],[-76,31,1653]]]
  comb(left,7,8.4,13,.96,.959,(1,1.23,1.4,.56),length=.956,wild=1.082)
  # Parietal sections grow laterally and then wrap down around the ears.
  side=[
   right[-1],
   [[-19,10,1760],[9,32,1775],[39,55,1765],[64,53,1747],[80,42,1722],[84,35,1698],[84,30,1671],[78,28,1650]],
   [[-18,-7,1760],[14,8,1780],[46,23,1769],[74,23,1742],[86,16,1718],[89,11,1693],[86,5,1672],[81,1,1658]],
   [[-16,-20,1763],[16,-10,1781],[53,-2,1764],[77,-9,1739],[88,-14,1716],[90,-19,1692],[86,-21,1668],[80,-23,1652]],
   [[-11,-31,1760],[21,-38,1776],[53,-44,1759],[73,-46,1737],[84,-47,1711],[85,-47,1686],[80,-45,1659],[73,-41,1631]],
   [[-12,-36,1759],[23,-61,1766],[49,-71,1751],[65,-74,1731],[72,-76,1704],[74,-73,1677],[70,-62,1653],[64,-48,1617]]]
  comb(side,17,10.2,14,1.12,.992,(1,1.65,.93,.49))
  comb([left[-1],
   [[-20,12,1758],[-46,37,1762],[-65,42,1746],[-79,40,1726],[-85,34,1704],[-85,26,1684],[-83,18,1664],[-79,14,1651]],
   [[-20,-5,1758],[-48,9,1763],[-68,17,1748],[-81,12,1729],[-87,7,1705],[-88,2,1683],[-86,-1,1664],[-80,-5,1659]],
   [[-20,-19,1756],[-48,-19,1763],[-69,-13,1748],[-81,-16,1728],[-88,-21,1707],[-87,-25,1684],[-83,-29,1663],[-79,-30,1648]],
   [[-10,-29,1756],[-45,-47,1761],[-66,-47,1741],[-77,-45,1721],[-83,-45,1698],[-82,-47,1674],[-78,-46,1651],[-71,-41,1631]],
   [[-10,-36,1757],[-39,-66,1757],[-55,-75,1739],[-64,-79,1725],[-70,-79,1703],[-71,-74,1677],[-69,-60,1645],[-66,-49,1615]]],
   15,9.73,12,1.12,.967,(1,1.72,.84,.54))
  # Offset crown vortex. Rear hair is a separate cut, not a mirrored fringe.
  comb([
   [[-14,-31,1756],[5,-66,1768],[32,-87,1750],[50,-94,1730],[56,-96,1701],[54,-95,1672],[51,-88,1648],[48,-75,1627]],
   [[-11,-34,1758],[-3,-70,1767],[15,-99,1746],[30,-113,1718],[36,-114,1692],[34,-113,1668],[31,-104,1639],[28,-86,1616]],
   [[-15,-36,1758],[-14,-75,1766],[-5,-105,1745],[4,-119,1717],[10,-124,1687],[12,-121,1655],[10,-105,1628],[7,-91,1607]],
   [[-16,-39,1757],[-30,-75,1760],[-35,-100,1741],[-31,-113,1719],[-26,-120,1690],[-19,-118,1658],[-18,-104,1631],[-22,-89,1606]],
   [[-13,-34,1755],[-37,-68,1756],[-50,-89,1737],[-52,-97,1719],[-52,-103,1694],[-49,-102,1664],[-45,-97,1646],[-41,-80,1618]],
   [[-11,-33,1757],[-41,-64,1755],[-59,-74,1738],[-65,-79,1719],[-66,-86,1699],[-64,-86,1676],[-62,-77,1654],[-57,-64,1625]]],
   17,10.47,14,1.07,.98,(1,1.81,1.17,.59))
  self.loose()
  self.whorl()
  self.mantle()
  self.feather()
  self.breakup()

 def loose(self):
  # Wind-lifted fringe over the darker front layer. Broad and fine locks
  # overlap in opposing S curves so the part is broken up from both sides.
  comb=self.patch
  comb([
   [[-18,69,1733],[-16,88,1749],[2,105,1748],[19,113,1730],[27,115,1706],[39,110,1685],[48,102,1674]],
   [[-21,57,1741],[-21,83,1757],[-4,103,1754],[15,115,1736],[26,117,1719],[35,113,1705],[48,106,1690]],
   [[-19,49,1744],[-17,73,1764],[7,91,1767],[27,109,1748],[43,111,1723],[53,99,1702],[57,94,1687]],
   [[-17,32,1753],[-13,58,1771],[9,80,1773],[28,95,1758],[47,103,1734],[59,95,1713],[69,81,1697]]],
   7,7.62,15,1.31,1.09,(.29,1.31,1.42,.79),wild=1.35)
  # Asymmetric pair of waves across the upper crown.
  comb([
   [[-23,65,1734],[-19,78,1757],[0,83,1767],[20,91,1763],[38,94,1750],[56,93,1727],[69,79,1705]],
   [[-19,46,1748],[-11,60,1774],[13,65,1780],[37,73,1766],[53,80,1742],[68,77,1720],[74,72,1707]],
   [[-16,29,1756],[-9,39,1775],[9,44,1786],[30,43,1780],[53,49,1766],[70,54,1742],[78,49,1721]],
   [[-11,2,1759],[1,9,1775],[25,10,1783],[42,18,1775],[59,34,1757],[75,43,1738],[80,37,1717]],
   [[-10,-38,1756],[5,-34,1771],[27,-26,1778],[45,-20,1775],[67,-19,1754],[81,-15,1733],[86,-12,1715]]],
   8,8.11,13,1.2,1.055,(.61,1.36,1.24,.71),wild=1.22)
  comb([
   [[-17,66,1733],[-21,87,1746],[-39,95,1744],[-52,98,1731],[-61,91,1709],[-65,83,1684],[-68,78,1672]],
   [[-16,45,1748],[-29,72,1756],[-43,82,1756],[-58,86,1738],[-71,79,1718],[-76,65,1691],[-77,51,1671]],
   [[-15,24,1756],[-30,42,1769],[-53,59,1758],[-67,65,1741],[-79,60,1720],[-86,48,1695],[-82,33,1672]],
   [[-15,-5,1759],[-32,11,1773],[-54,14,1762],[-72,26,1743],[-85,21,1720],[-90,17,1694],[-86,2,1674]],
   [[-13,-34,1757],[-29,-37,1768],[-53,-34,1759],[-72,-27,1742],[-86,-29,1716],[-88,-31,1692],[-84,-32,1671]]],
   9,7.5,13,1.27,1.044,(.52,1.08,.86,.58),wild=1.35)
  # Sparse crown flyaways bend away from the silhouette then rejoin the mass.
  comb([
   [[-21,81,1735],[-22,64,1760],[-13,61,1772],[5,63,1777],[25,59,1773],[36,57,1762]],
   [[-23,54,1756],[-13,40,1773],[3,39,1783],[21,36,1784],[42,33,1770],[61,31,1757]],
   [[-19,29,1760],[-12,14,1778],[8,7,1784],[27,-4,1782],[43,-22,1772],[60,-34,1758]],
   [[-14,-23,1761],[-3,-39,1777],[15,-50,1777],[39,-54,1767],[51,-60,1756],[62,-62,1746]]],
   8,4.16,13,.95,1.048,(0,0,.48,.78),wild=1.04)

 def cropped(self):
  # At the nape two soft overlapping rows meet the collar. The feathered
  # perimeter is rooted on skin; the dark shell never extends to the tips.
  comb=self.patch
  nape=[
   [[70,-28,1660],[75,-36,1651],[73,-39,1637],[67,-45,1623],[62,-46,1612],[56,-47,1600]],
   [[58,-70,1663],[66,-70,1648],[60,-69,1634],[57,-63,1614],[51,-59,1601],[47,-53,1584]],
   [[36,-89,1658],[48,-93,1642],[45,-88,1623],[41,-80,1608],[37,-68,1590],[32,-61,1578]],
   [[14,-98,1656],[26,-107,1639],[25,-98,1619],[23,-85,1601],[20,-74,1588],[18,-69,1574]],
   [[0,-101,1652],[4,-109,1637],[6,-97,1616],[3,-86,1598],[-1,-76,1584],[-3,-71,1572]]]
  for side in [1,-1]:
   flip=np.array([side,1,1])
   comb(np.array(nape)*flip,10,7.65,8,.77,.859,(1,1.61,1.27,.47),wild=.87,flutter=.59)
   comb(np.array([
    [[54,-37,1626],[67,-40,1627],[63,-42,1610],[59,-42,1599],[54,-43,1591]],
    [[48,-61,1625],[57,-62,1621],[52,-58,1602],[49,-55,1588],[44,-49,1577]],
    [[35,-72,1618],[39,-78,1614],[37,-73,1595],[32,-64,1582],[29,-62,1571]],
    [[17,-74,1613],[22,-85,1608],[21,-77,1592],[15,-71,1579],[18,-68,1570]],
    [[0,-82,1616],[4,-91,1608],[5,-79,1590],[0,-72,1578],[-4,-69,1568]]])*flip,
    8,5.1,7,.5,.885,(0,1.11,1.28,.58),wild=.81,flutter=.48)
   # Scissor-cut sideburns. The hairline curves around the upper helix.
   comb(np.array([
    [[61,57,1692],[69,58,1683],[73,55,1672],[73,51,1664],[72,49,1658],[70,46,1651]],
    [[66,39,1692],[76,46,1682],[76,41,1665],[74,36,1654],[74,32,1645],[73,30,1638]],
    [[68,23,1692],[79,32,1681],[80,29,1666],[78,26,1651],[75,24,1644],[73,23,1639]],
    [[70,14,1693],[81,21,1683],[81,19,1671],[80,16,1661],[79,14,1651],[77,11,1646]],
    [[69,-2,1693],[82,4,1683],[83,5,1672],[82,5,1666],[83,2,1660],[82,0,1656]],
    [[65,-23,1691],[79,-21,1684],[83,-19,1673],[81,-17,1667],[82,-16,1661],[80,-18,1655]]])*flip,
    9,5.63,8,.66,.847,(1,1.33,1.49,.58),wild=.841,flutter=.5)
   # Trim behind the ears, broken with individual wavy strands.
   comb(np.array([
    [[73,-13,1686],[82,-19,1676],[83,-22,1665],[79,-25,1650],[75,-31,1635],[69,-34,1623]],
    [[69,-27,1690],[83,-32,1673],[83,-36,1652],[76,-36,1633],[68,-37,1617],[63,-37,1602]],
    [[58,-47,1681],[76,-51,1661],[76,-52,1642],[69,-53,1623],[63,-50,1606],[55,-48,1593]],
    [[52,-68,1674],[67,-71,1657],[68,-68,1640],[63,-66,1623],[58,-62,1609],[51,-60,1596]],
    [[35,-87,1672],[50,-96,1658],[51,-91,1638],[46,-85,1618],[41,-80,1607],[39,-74,1594]]])*flip,
    10,7.3,8,.87,.881,(1,1.53,1.01,.48),wild=.88,flutter=.63)

 def whorl(self):
  # Spiral parting gives a soft transition where the side, front and rear
  # fans meet. Offset the centre away from the geometric apex of the skull.
  comb=self.patch
  def spiral(turn,extent,bump,dx,dy):
   guides=[]
   for phase in np.linspace(0,2*np.pi,13):
    arc=[]
    for t in np.linspace(0,1,10):
     a=phase+turn*(1.-t)**1.42
     r=extent*(.017+.983*t)
     x=-12.+dx+r*np.cos(a)
     y=-36.+dy+1.09*r*np.sin(a)
     z=1775.5+bump+6.6*np.sin(np.pi*t)-.0053*x*x-.00429*(y+10.)**2
     arc.append([x,y,z])
    guides.append(arc)
   return guides
  comb(spiral(1.01,44.,.19,0.,0.),18,7.48,9,.82,.991,(1,.92,.62,.21),wild=.86)
  comb(spiral(1.47,29.,1.25,2.,1.),8,6.66,11,.9,1.03,(.63,.82,.51,.32),wild=.7)
  comb([
   [[-14,-36,1764],[-13,-22,1776],[-14,-6,1778],[-23,9,1771],[-34,19,1767],[-48,32,1759]],
   [[-12,-19,1763],[-8,-5,1773],[-9,19,1778],[-14,37,1772],[-24,51,1764],[-34,62,1751]],
   [[-13,4,1762],[-7,32,1778],[-9,51,1774],[-14,61,1762],[-20,76,1755],[-29,86,1744]],
   [[-14,21,1758],[-10,40,1763],[-17,65,1760],[-23,73,1756],[-26,83,1749],[-29,95,1737]]],
   8,8.36,11,1.,1.048,(.73,1.12,.93,.51),wild=1.04)

 def mantle(self):
  # Cross the radial guides at the occipital ridge. Different fall lengths
  # avoid a horizontal ledge where shorter nape hairs meet the longer crown.
  comb=self.patch
  for side in (1,-1):
   flip=np.array([side,1,1])
   comb(np.array([
    [[4,-39,1758],[29,-68,1760],[56,-81,1749],[65,-87,1728],[71,-87,1704],[73,-82,1678],[67,-72,1655],[62,-62,1624]],
    [[-3,-49,1757],[23,-72,1762],[41,-91,1748],[56,-101,1724],[62,-101,1700],[59,-100,1670],[54,-93,1645],[46,-79,1617]],
    [[-10,-56,1757],[4,-88,1757],[24,-104,1740],[40,-113,1714],[45,-114,1691],[43,-111,1658],[34,-101,1636],[33,-84,1606]]])*flip,
    8,9.1,11,1.18,.977,(1,1.26,.64,.32),wild=1.28)
   comb(np.array([
    [[66,-39,1726],[80,-54,1714],[84,-62,1690],[78,-65,1667],[73,-59,1640],[65,-51,1617],[58,-43,1606]],
    [[55,-71,1722],[70,-81,1709],[71,-89,1680],[69,-84,1658],[63,-78,1634],[58,-67,1612],[50,-62,1601]],
    [[43,-92,1729],[56,-104,1712],[57,-107,1685],[52,-106,1652],[44,-96,1627],[42,-80,1609],[40,-70,1591]],
    [[26,-103,1726],[42,-115,1704],[36,-121,1677],[27,-114,1651],[21,-99,1627],[17,-85,1607],[21,-72,1590]],
    [[7,-111,1721],[10,-123,1702],[8,-124,1673],[2,-118,1644],[-6,-102,1620],[-7,-86,1600],[-3,-75,1584]]])*flip,
    11,8.14,10,1.03,.945,(.7,1.01,.68,.29),wild=1.34)
  # A few longer flyaways brush the forehead. The thinner tips catch light
  # instead of extending a hard black edge all the way down to the brow.
  comb([
   [[-18,94,1734],[-11,106,1728],[-2,109,1719],[4,110,1704],[16,109,1691],[26,105,1683],[33,101,1676]],
   [[-16,93,1744],[-5,109,1741],[9,116,1725],[16,118,1705],[26,114,1693],[36,109,1687],[43,105,1679]],
   [[-11,90,1747],[2,108,1743],[15,119,1729],[26,119,1709],[31,119,1692],[42,111,1678],[48,100,1670]],
   [[-2,91,1751],[7,111,1747],[21,117,1727],[32,117,1704],[41,111,1688],[49,101,1674],[54,95,1668]]],
   8,3.42,12,1.1,.986,(0,.26,.79,.78),wild=.872)
  for side in (1,-1):
   flip=np.array([side,1,1])
   comb(np.array([
    [[68,53,1687],[73,52,1672],[72,49,1660],[73,44,1650],[72,43,1640],[71,44,1637]],
    [[71,43,1691],[78,41,1671],[77,38,1656],[76,34,1645],[74,33,1635],[73,33,1628]],
    [[75,25,1681],[81,27,1666],[79,25,1657],[78,23,1645],[76,22,1633],[74,21,1627]]])*flip,
    7,4.22,9,.68,.968,(0,.51,.72,.91),wild=.78,flutter=.66)


 def feather(self):
  # A few groups grow in a different direction at the hairline; their
  # smaller tips bridge the gaps between the long fringe and temple hairs.
  comb=self.patch
  comb([
   [[-25,65,1734],[-27,88,1747],[-16,107,1748],[-1,116,1733],[6,116,1717],[11,112,1701],[14,108,1691],[16,107,1684]],
   [[-20,64,1738],[-25,87,1756],[-13,107,1755],[6,117,1738],[20,121,1721],[25,116,1701],[25,111,1685],[28,110,1676]],
   [[-19,59,1742],[-14,84,1761],[2,106,1756],[19,117,1735],[23,121,1716],[33,114,1698],[39,106,1686],[43,103,1673]],
   [[-15,55,1742],[-10,84,1763],[9,103,1759],[22,118,1736],[37,116,1710],[50,106,1696],[57,95,1679],[60,84,1667]]],
   10,4.12,13,1.09,1.11,(0,.36,1.19,1.06),wild=1.04)
  # Some tips graze the eyebrow instead of ending in a regular triangular fan.
  comb([
   [[6,102,1739],[23,110,1727],[32,112,1707],[35,112,1691],[42,104,1679],[45,102,1669]],
   [[13,103,1740],[28,111,1727],[41,114,1712],[46,111,1694],[50,103,1684],[51,96,1677]],
   [[29,90,1744],[44,109,1720],[55,103,1708],[59,94,1688],[58,88,1677],[59,86,1667]],
   [[40,85,1745],[54,96,1723],[64,91,1709],[69,79,1686],[67,71,1668],[66,70,1654]]],
   7,4.78,11,.8,.961,(0,.48,.91,1.09),wild=.83)
  comb([
   [[-18,77,1735],[-24,101,1734],[-32,108,1721],[-37,108,1707],[-44,104,1694],[-48,101,1678],[-49,99,1670]],
   [[-20,65,1743],[-32,97,1744],[-44,104,1725],[-46,104,1703],[-51,98,1686],[-55,94,1680],[-56,91,1673]],
   [[-27,59,1744],[-40,92,1742],[-56,96,1723],[-61,94,1702],[-65,84,1688],[-64,78,1671],[-65,74,1666]],
   [[-34,55,1748],[-50,84,1736],[-67,84,1714],[-71,78,1694],[-74,67,1677],[-72,60,1659],[-71,54,1646]]],
   8,5.21,11,.86,1.01,(0,.49,.98,.99),wild=.84)
  comb([
   [[-17,7,1762],[-30,15,1777],[-38,37,1774],[-39,60,1762],[-47,71,1752],[-62,82,1733]],
   [[-22,7,1762],[-31,24,1778],[-44,33,1771],[-58,36,1761],[-69,41,1740],[-76,44,1722]],
   [[-27,-7,1763],[-39,-8,1772],[-52,6,1766],[-67,27,1750],[-74,39,1738],[-82,37,1723]]],
   5,6.98,10,.79,1.07,(.4,.89,1.,1.01),wild=1.08)
  comb([
   [[-28,78,1730],[-35,87,1749],[-34,81,1762],[-24,69,1772],[-5,64,1779],[14,62,1778],[24,65,1768]],
   [[-27,67,1741],[-30,75,1760],[-21,74,1775],[-7,67,1781],[14,63,1784],[25,65,1777],[33,72,1766]],
   [[-21,48,1747],[-26,53,1763],[-22,49,1778],[-4,46,1788],[16,44,1787],[38,48,1778],[49,53,1766]],
   [[-22,31,1755],[-17,38,1776],[-5,24,1789],[11,20,1790],[28,19,1783],[38,18,1772],[49,15,1760]]],
   8,3.83,13,.96,1.11,(0,0,.86,1.36),wild=.94)

  # Off-centre the front roots. Several bent locks cross the part while
  # finer shafts soften the edge of the temple from an oblique view.
  comb([
   [[-23,67,1728],[-28,94,1748],[-17,108,1752],[-1,116,1744],[14,120,1720],[23,117,1705],[33,109,1698]],
   [[-18,53,1742],[-26,80,1763],[-19,98,1763],[-4,111,1756],[16,119,1741],[24,117,1721],[29,112,1701]],
   [[-18,32,1756],[-21,56,1771],[-17,73,1775],[-2,92,1768],[21,102,1755],[35,101,1736],[46,96,1722]],
   [[-16,9,1758],[-19,22,1774],[-13,47,1783],[3,62,1781],[24,79,1764],[37,85,1749],[49,87,1736]]],
   7,6.23,11,1.1,1.09,(.46,.89,1.02,.68),wild=.91)

 def breakup(self):
  # Back-combed transition around the whorl and shorter, softer neckline tips.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[-7,-5,1759],[22,-15,1772],[45,-21,1766],[64,-25,1752],[79,-35,1732],[83,-43,1709],[86,-48,1688]],
    [[-4,-14,1755],[17,-29,1772],[42,-42,1766],[59,-52,1750],[71,-60,1728],[80,-64,1703],[78,-68,1684]],
    [[-9,-23,1761],[15,-53,1769],[38,-65,1757],[55,-77,1744],[62,-87,1726],[66,-90,1702],[59,-97,1671]],
    [[-7,-36,1758],[8,-66,1762],[30,-87,1753],[38,-103,1730],[43,-111,1708],[41,-116,1682],[35,-113,1657]]])*flip,
    6,8.43,10,.91,.978,(.68,.84,.52,.21),wild=.97)
   self.patch(np.array([
    [[57,-49,1648],[64,-59,1630],[61,-57,1619],[56,-54,1603],[49,-49,1586]],
    [[49,-65,1637],[53,-73,1622],[48,-68,1610],[47,-58,1595],[43,-50,1579]],
    [[39,-79,1633],[42,-85,1618],[39,-76,1601],[35,-63,1588],[30,-61,1570]],
    [[21,-85,1628],[27,-94,1613],[24,-84,1599],[20,-72,1584],[16,-68,1568]],
    [[2,-93,1622],[7,-94,1604],[4,-84,1591],[6,-75,1579],[0,-70,1568]]])*flip,
    9,4.55,7,.83,.89,(0,.44,.68,.57),wild=.88,flutter=.63)

  # Fill the shallow gap immediately ahead of the vortex.
  self.patch([
   [[-8,-39,1757],[-24,-33,1777],[-42,-32,1767],[-53,-37,1758],[-65,-33,1744],[-73,-20,1725]],
   [[-7,-32,1760],[-24,-19,1778],[-45,-13,1767],[-57,-7,1754],[-70,-2,1742],[-79,2,1720]],
   [[-6,-26,1759],[-22,-3,1776],[-39,11,1769],[-61,15,1753],[-70,25,1741],[-82,31,1714]],
   [[-6,-18,1761],[-19,13,1774],[-39,26,1766],[-55,32,1755],[-68,41,1736],[-75,49,1711]]],
   6,7.32,11,.92,1.01,(.73,1.,.61,.17),wild=.88)


 def ponytail(self):
  # Gathered at the turn of the occipital bone. The ring of guides follows
  # the forehead, the helix and the nape before converging into the tie.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   crown=np.array([
    [[-7,84,1716],[-11,91,1748],[-12,57,1773],[-8,21,1780],[-7,-16,1776],[-5,-53,1763],[-6,-80,1745],[-4,-98,1722],[-5,-106,1706],[-2,-116,1697]],
    [[19,87,1723],[21,94,1745],[22,64,1766],[24,29,1774],[24,-15,1773],[21,-51,1762],[17,-76,1743],[13,-97,1722],[9,-106,1705],[6,-117,1695]],
    [[38,80,1716],[46,90,1733],[51,65,1750],[53,30,1759],[52,-13,1757],[46,-53,1747],[36,-78,1731],[25,-99,1712],[16,-106,1703],[9,-118,1692]],
    [[53,76,1695],[62,84,1712],[71,62,1735],[75,29,1740],[72,-15,1738],[64,-47,1732],[51,-76,1719],[37,-95,1707],[23,-106,1697],[12,-117,1691]],
    [[62,62,1672],[72,69,1695],[81,49,1716],[85,19,1721],[83,-14,1719],[76,-44,1714],[63,-70,1708],[46,-89,1698],[26,-104,1691],[12,-117,1687]],
    [[67,48,1663],[78,57,1675],[85,37,1696],[87,14,1700],[87,-14,1704],[81,-41,1701],[70,-65,1696],[48,-89,1691],[29,-103,1687],[12,-117,1683]],
    [[71,25,1648],[80,32,1667],[86,13,1680],[88,-6,1684],[85,-26,1687],[78,-49,1683],[67,-70,1680],[46,-88,1684],[26,-104,1683],[10,-118,1681]],
    [[72,15,1650],[79,18,1661],[84,3,1668],[85,-17,1671],[79,-38,1671],[71,-58,1667],[58,-79,1668],[41,-94,1675],[23,-105,1679],[8,-119,1681]]],float)*flip
   crown[:2,:,0]-=2.*side+4.
   self.patch(crown,19,9.68,18,.92,1.,(1,1.26,.77,.29),wild=.85,flutter=.29,misc=2)
   # The second layer is shorter near the hairline and crosses the first
   # at a shallow angle where the oval of the head changes curvature.
   top=crown[:6].copy()
   top[:,:,2]+=np.array([0,2,3.5,3.7,3.5,3.,2.,1.,.5,0])
   top[:,:,0]+=np.array([0,4,5,6,5,4,5,4,2,0])*side
   top[:,:,1]+=np.array([0,1.7,-1.,-4,-5,-6,-4,-3,-1,0])
   self.patch(top,10,6.85,15,.8,.962,(.38,.93,.72,.31),wild=1.,flutter=.49,misc=2)
   nape=np.array([
    [[72,-21,1647],[76,-28,1653],[77,-45,1658],[67,-67,1657],[51,-84,1661],[39,-94,1669],[22,-106,1676],[9,-116,1682]],
    [[62,-29,1625],[69,-43,1631],[66,-58,1639],[59,-76,1641],[46,-89,1650],[33,-99,1660],[19,-106,1670],[8,-117,1681]],
    [[51,-31,1612],[59,-49,1614],[55,-66,1620],[48,-82,1634],[39,-95,1645],[28,-101,1657],[14,-109,1669],[6,-117,1679]],
    [[39,-38,1594],[47,-55,1599],[44,-74,1611],[39,-89,1623],[29,-101,1639],[20,-107,1652],[11,-112,1664],[4,-118,1678]],
    [[22,-46,1581],[30,-63,1591],[28,-82,1603],[22,-97,1619],[18,-106,1636],[12,-109,1649],[7,-114,1662],[3,-119,1679]],
    [[-3,-51,1579],[-3,-68,1587],[-3,-85,1605],[-3,-99,1619],[-3,-107,1634],[-3,-112,1648],[-3,-115,1665],[-3,-118,1677]]],float)*flip
   self.patch(nape,13,8.51,12,1.,.956,(1.14,1.39,.79,.41),wild=.79,flutter=.36,misc=2)
   # Soft vellus edge at the nape. Only a few tips reach the collar.
   self.patch(np.array([
    [[54,-43,1631],[67,-44,1615],[64,-43,1599],[58,-42,1589],[56,-42,1576],[59,-44,1564]],
    [[39,-62,1625],[48,-63,1608],[48,-56,1593],[42,-51,1578],[38,-49,1564],[38,-54,1553]],
    [[24,-72,1616],[31,-69,1599],[30,-65,1583],[26,-61,1573],[22,-59,1558],[21,-61,1551]],
    [[3,-79,1615],[4,-77,1602],[6,-73,1588],[1,-68,1574],[4,-65,1566],[6,-68,1561]]])*flip,
    7,3.65,8,.49,.91,(0,.11,.74,.57),wild=1.01,flutter=.73)
  self.faceframe(0)
  self.wisps()
  self.ponyfringe()
  self.bind()
  # Cross-section sampled as radial arcs around a spline centre line.
  # Wind and the bone together add lag without pulling the tie loose.
  t=np.linspace(0,1,15)
  spine=tail_spine(t)
  normal=unit(np.cross(np.gradient(spine[:,:3],axis=0),[1,0,0]))
  def flowing(radius,turn,flutter,fall):
   groups=[]
   for a in np.linspace(0,6.2831853,19):
    phase=a+turn*t+.081*np.sin(a*3+5.*t)
    width=spine[:,3]*(np.cos(phase)+.109*t*np.sin(3.*a+7.*t))
    dep=spine[:,4]*(np.sin(phase)+.107*t*np.cos(5.*a+3.57*t))
    streak=spine[:,:3]+radius*(np.array([1.,0.,0.])*width[:,None]+normal*dep[:,None])
    streak[:,0]+=np.sin(3.9*t+3.*a)*flutter*(t**.81)
    streak[:,1]+=np.sin(8.*t+a)*flutter*t
    streak[:,2]+=t*t*(fall+13.*np.sin(a*4.1)+9.*np.cos(a*3.))
    groups.append(streak)
   return groups
  self.patch(flowing(.52,-.81,9.,18.),15,10.43,18,.8,.876,(1.,.82,.37,0),wild=.85,flutter=.69,misc=1)
  self.patch(flowing(.86,.51,10.,4.),20,8.72,21,1.,.986,(1.,1.28,.83,.5),wild=1.,flutter=.9,misc=1)
  self.patch(flowing(1.05,-.23,13.,25.),16,7.31,20,.93,1.03,(.42,1.,1.09,.62),wild=1.11,flutter=1.09,misc=1)
  self.patch(flowing(1.23,-.36,16.,44.),9,5.23,19,.98,1.,(0,.27,.76,1.02),wild=1.29,flutter=1.19,misc=1)

 def bind(self):
  # Two fabric-covered elastic bands grip the gathered hair. Their shared
  # radial frame is tilted slightly upward along the first bend of the tail.
  a=np.linspace(0,np.pi*2,18 if self.lod else 37)[:,None]
  b=np.linspace(0,np.pi*2,6 if self.lod else 11)[None,:]
  for i in range(2):
   r=17.5-i*.6+.48*np.sin(a*3.0)
   w=3.02
   x=(r+w*np.cos(b))*np.cos(a)
   z=(r+w*np.cos(b))*np.sin(a)
   y=-(116.1+i*5.4)+w*np.sin(b)+.142*z
   p=np.stack([x,y,z+1688+i*1.5],axis=-1)
   n=unit(np.stack([np.cos(b)*np.cos(a),np.sin(b)+0*a,np.cos(b)*np.sin(a)-.142*np.sin(b)],axis=-1))
   c=np.zeros_like(p)+([.086,.11,.161] if i==0 else [.131,.157,.186])
   st=np.stack([a+0*b,b+0*a],-1)/(np.pi*2)
   k=np.arange(a.size*b.size).reshape(a.size,b.size)[:-1,:-1].reshape(-1,1)
   self.add(p,n,79,st,c,k+np.array([0,1,b.size,b.size,1,b.size+1]))

 def faceframe(self,shape):
  # Curtain fringe. The long outer strands skim the cheek. Forehead and
  # eyebrow stay legible throughout large head turns and while wearing specs.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   arch=np.array([
    [[-1,76,1725],[4,95,1742],[22,105,1734],[40,102,1714],[54,93,1691],[63,82,1678],[69,68,1658],[69,64,1643]],
    [[-1,67,1733],[16,91,1749],[36,99,1734],[55,94,1710],[65,82,1695],[71,68,1677],[73,58,1655],[71,55,1636]],
    [[3,54,1741],[26,78,1753],[49,88,1737],[63,83,1719],[73,73,1694],[79,57,1675],[77,47,1652],[76,43,1629]],
    [[12,41,1749],[39,65,1754],[59,73,1734],[72,67,1719],[79,56,1691],[82,40,1672],[79,32,1648],[76,30,1622]]],float)
   arch[:,:,0]=arch[:,:,0]*side-8.3*(1.-np.linspace(0.,1.,8)**.62)-2
   arch[:,:,2]+=side*np.array([0.,2.,1.7,2.,4.1,6.,8.,8.])
   self.patch(arch,5,6.78,14,.93,1.01,(.57,1.06,1.42,.82),wild=.93,flutter=.9)
   # A few fine curtain hairs cross the neat part and brush one brow.
   whisps=arch[:3].copy()
   whisps[:,:,1]+=np.array([0,2,4,3,5,8,8,5])
   whisps[:,:,0]-=np.array([0,3,7,8,7,6,2,2])*side
   whisps[:,:,2]-=np.array([0,4,8,12,10,11,9,14])
   self.patch(whisps,5,2.81,15,.78,.99,(0,.19,.89,1.07),wild=1.17,flutter=.97)
   temples=np.array([
    [[59,57,1684],[72,65,1667],[73,60,1645],[73,59,1627],[75,58,1609],[74,54,1593],[67,51,1579],[63,51,1571]],
    [[63,42,1682],[77,49,1665],[79,46,1641],[76,43,1617],[78,43,1604],[80,39,1581],[74,35,1563],[76,38,1549]],
    [[67,25,1679],[80,33,1661],[79,33,1634],[78,30,1621],[79,25,1602],[76,22,1594],[73,23,1578],[66,29,1569]],
    [[68,16,1668],[81,20,1661],[80,20,1641],[77,22,1625],[78,21,1612],[76,19,1598],[70,23,1586],[71,28,1576]]],float)*flip
   temples[:,:,2]+=side*np.array([0,4,3,6,6,8,11,13.])
   self.patch(temples,6,4.09,13,.77,.99,(0,.28,1.04,.96),wild=.96,flutter=1.09)
   self.patch(np.array([
    [[72,44,1681],[75,46,1667],[74,44,1651],[73,43,1639],[72,39,1625]],
    [[70,32,1687],[79,34,1665],[78,33,1649],[75,29,1632],[73,27,1619]],
    [[74,21,1683],[82,24,1668],[79,23,1651],[77,17,1634],[76,18,1623]],
    [[71,0,1679],[81,9,1667],[80,11,1659],[79,12,1648],[76,12,1635]]])*flip,
    6,4.61,9,.64,.849,(.4,.79,.86,.79),wild=.79,flutter=.6)


 def wisps(self):
  # Fine S-shaped locks near the skin soften the transition from tied hair
  # to bare temple. They turn down, crossing the combed direction behind them.
  for side in (1,-1):
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[68,-22,1683],[84,-21,1674],[83,-25,1657],[77,-28,1644],[72,-31,1632],[67,-33,1613],[61,-34,1607]],
    [[62,-30,1674],[80,-36,1666],[78,-40,1649],[76,-38,1635],[68,-40,1617],[64,-41,1603],[57,-42,1591]],
    [[57,-45,1664],[75,-54,1652],[75,-54,1636],[70,-51,1621],[61,-51,1604],[59,-48,1585],[48,-51,1573]],
    [[38,-55,1653],[61,-67,1644],[60,-71,1627],[56,-69,1608],[53,-63,1594],[48,-57,1574],[39,-58,1567]]])*flip,
    8,5.81,10,.84,.878,(.5,.91,.94,.67),wild=.89,flutter=.71)
   self.patch(np.array([
    [[58,-32,1621],[68,-34,1616],[64,-29,1601],[63,-26,1586],[57,-22,1570],[53,-22,1558]],
    [[54,-43,1627],[63,-40,1614],[63,-36,1594],[58,-32,1578],[51,-27,1556],[50,-29,1547]],
    [[44,-53,1618],[56,-54,1602],[55,-46,1584],[48,-39,1569],[45,-42,1554],[46,-42,1548]]])*flip,
    4,3.92,10,.87,.875,(0,.12,.83,.96),wild=.86,flutter=.84)
   # Fold over the root of the fringe, avoiding a rigid straight part.
   fan=np.array([
    [[-7,78,1724],[-7,97,1742],[3,106,1741],[15,111,1730],[26,109,1713],[35,106,1697],[48,98,1686],[53,91,1664]],
    [[-6,65,1732],[-7,88,1755],[9,101,1752],[27,109,1736],[39,104,1712],[52,97,1696],[58,91,1672],[62,85,1659]],
    [[-8,48,1745],[-2,76,1763],[16,90,1761],[36,98,1746],[54,93,1726],[64,84,1707],[72,72,1684],[74,61,1666]],
    [[-7,28,1757],[0,57,1777],[25,75,1770],[47,85,1753],[67,77,1734],[76,65,1712],[81,56,1697],[82,46,1683]],
    [[-5,17,1757],[3,36,1777],[28,49,1778],[53,58,1757],[70,58,1738],[81,45,1717],[85,39,1705],[85,28,1693]]],float)
   fan[:,:,0]=fan[:,:,0]*side-8.1*(1.-np.linspace(0,1,8))
   fan[:,:,2]-=(1.-side)*np.array([0,1,2,2,2,3,3,2])
   self.patch(fan,7,6.91,12,.88,1.041,(.76,1.08,1.06,.6),wild=.87,flutter=.79)
   loose=fan[:3].copy()
   loose[:,:,0]-=np.array([0,1,4,8,10,12,11,6])*side
   loose[:,:,2]-=np.array([0,2,6,10,11,12,8,5])
   loose[:,:,1]+=np.array([0,3,6,7,8,9,8,6])
   self.patch(loose,4,2.76,13,.91,1.,(0,.19,.88,.84),wild=1.06,flutter=.93)
  self.patch([
    [[-11,88,1731],[-8,100,1730],[-6,103,1725],[-5,104,1718],[-1,103,1712],[2,103,1707]],
    [[-6,88,1733],[-3,99,1734],[2,105,1725],[7,106,1716],[10,105,1707],[14,104,1701]],
    [[4,88,1737],[8,102,1739],[13,108,1730],[17,109,1721],[20,109,1711],[24,106,1706]],
    [[15,82,1734],[19,99,1734],[26,107,1725],[30,108,1716],[35,105,1707],[38,104,1699]]],
    7,3.52,8,.69,.98,(0,.12,.61,.83),wild=1.,flutter=.77)


 def airy(self,parted=True):
  # Loosen the temple and the rear ear edge with a few out-of-plane hairs.
  # Their lengths, curls and highlights diverge from the dense row beneath.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[64,57,1684],[74,57,1668],[76,52,1658],[78,48,1647],[74,45,1639],[72,47,1632]],
    [[70,44,1670],[77,42,1658],[75,40,1647],[77,35,1639],[76,31,1631],[74,32,1624]],
    [[69,32,1668],[80,32,1653],[80,28,1641],[79,26,1633],[77,21,1626],[75,22,1621]],
    [[68,22,1669],[81,22,1657],[82,18,1646],[79,17,1637],[78,15,1632],[80,17,1626]]])*flip,
    7,3.13,8,.85,1.035,(0,.14,.53,.86),wild=1.,flutter=.67)
   self.patch(np.array([
    [[66,-21,1685],[82,-21,1670],[83,-25,1654],[82,-31,1642],[75,-33,1626],[72,-37,1618]],
    [[64,-37,1670],[78,-40,1652],[77,-39,1639],[73,-42,1625],[69,-43,1613],[62,-43,1602]],
    [[57,-49,1662],[72,-57,1644],[71,-58,1629],[65,-54,1616],[62,-50,1606],[56,-52,1593]]])*flip,
    6,2.99,10,.88,.963,(0,0,.43,.91),wild=1.16,flutter=.89)
  if not parted:return
  # Raised and re-entering strands run *across* the part in irregular arcs.
  self.patch([
    [[-24,76,1741],[-32,70,1757],[-24,73,1773],[-9,83,1778],[9,88,1771],[17,100,1756],[24,110,1743]],
    [[-26,64,1751],[-29,53,1770],[-23,57,1785],[0,60,1789],[16,66,1783],[24,77,1773],[34,83,1752]],
    [[-23,42,1756],[-20,33,1778],[-3,39,1791],[18,42,1793],[37,47,1783],[48,57,1768],[58,62,1741]],
    [[-22,19,1757],[-10,14,1781],[6,18,1794],[28,22,1792],[46,19,1779],[59,28,1765],[66,37,1746]]],
    8,2.7,14,1.,1.117,(0,0,.28,1.39),wild=1.11,flutter=1.02,misc=4)
  self.patch([
    [[-15,29,1762],[-17,20,1780],[-28,27,1783],[-44,36,1776],[-58,45,1758],[-70,56,1741]],
    [[-10,42,1757],[-16,38,1771],[-29,47,1781],[-44,65,1773],[-55,73,1756],[-65,77,1731]],
    [[-8,57,1752],[-13,71,1771],[-32,77,1772],[-51,81,1757],[-58,87,1738],[-64,88,1712]]],
    6,2.93,13,.86,1.102,(0,0,.25,.91),wild=1.23,flutter=1.11,misc=4)

 def ponyfringe(self):
  # Alternate thin locks overlay the converging curtain roots. Their ends
  # dissolve before reaching the brow, keeping the central part narrow.
  self.patch([
   [[-21,75,1731],[-18,96,1740],[-25,104,1734],[-33,108,1717],[-40,106,1700],[-48,101,1687],[-56,94,1672]],
   [[-8,73,1731],[-15,94,1743],[-19,107,1734],[-25,111,1718],[-37,110,1704],[-46,105,1687],[-53,99,1674]],
   [[-6,77,1731],[-10,94,1743],[-12,105,1734],[-16,111,1717],[-21,110,1701],[-30,105,1691],[-41,101,1677]]],
   5,4.35,12,.96,1.,(0,.42,.86,1.01),wild=.95,flutter=.91)
  self.patch([
   [[-9,84,1732],[-8,101,1733],[-3,107,1726],[4,108,1714],[12,106,1700],[19,105,1693],[28,105,1684]],
   [[-6,76,1731],[-5,99,1741],[2,107,1735],[12,112,1718],[24,112,1706],[32,109,1691],[39,104,1678]],
   [[-5,76,1731],[-7,95,1741],[5,106,1736],[19,110,1723],[32,110,1708],[46,101,1695],[53,96,1680]]],
   6,4.51,12,.85,1.065,(0,.56,1.11,.87),wild=.95,flutter=.9)
  # Flyaways arc across the rear oval instead of ending at the same radius.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[5,55,1764],[19,51,1780],[38,35,1779],[58,16,1765],[68,-8,1756],[70,-38,1731],[65,-57,1717],[58,-69,1704]],
    [[4,31,1765],[24,23,1781],[43,-2,1779],[56,-24,1761],[62,-44,1741],[57,-71,1726],[45,-85,1714],[29,-97,1698]],
    [[-2,6,1767],[12,-5,1781],[28,-27,1777],[42,-50,1757],[43,-68,1744],[36,-82,1728],[29,-95,1717],[20,-103,1702]],
    [[-5,-10,1762],[-2,-23,1778],[8,-48,1774],[20,-71,1750],[23,-86,1738],[17,-98,1722],[12,-104,1711],[7,-105,1696]]])*flip,
    8,4.66,14,.97,1.047,(0,.29,.49,1.08),wild=.97,flutter=.88,misc=4)


 def short_base(self):
  # The alternate short cuts share a low taper, ending just above the ear.
  # Their fringe, crown flow and upper volume are sculpted independently.
  for side in [1,-1]:
   flip=np.array([side,1,1])
   sides=np.array([
    [[47,56,1737],[64,66,1734],[74,58,1719],[78,54,1705],[79,49,1686],[78,45,1667],[74,39,1654]],
    [[48,39,1746],[68,46,1740],[79,41,1723],[83,37,1703],[84,31,1684],[81,26,1666],[77,25,1649]],
    [[48,13,1743],[68,18,1744],[82,15,1725],[86,13,1707],[87,9,1685],[84,6,1668],[82,3,1654]],
    [[47,-11,1744],[69,-9,1741],[82,-9,1725],[86,-13,1704],[87,-15,1685],[84,-18,1663],[81,-16,1652]],
    [[42,-29,1743],[63,-33,1742],[78,-38,1724],[82,-39,1704],[82,-41,1679],[77,-39,1652],[73,-37,1634]],
    [[39,-55,1737],[57,-63,1735],[66,-68,1714],[74,-70,1691],[72,-68,1667],[69,-60,1642],[64,-51,1614]],
    [[24,-69,1736],[42,-83,1728],[53,-93,1705],[56,-93,1684],[55,-91,1663],[54,-84,1639],[46,-73,1615]]],float)
   if self.style==1:
    sides[:,:,1]-=np.array([0,1,3,5,6,7,10])
    sides[:,:,2]+=np.array([0,0,0,2,4,5,6])
   if self.style==2:
    sides[:,:,0]+=np.array([0,1,3,5,6,6,3])
    sides[:,:,2]-=np.array([0,-3,-3,1,3,4,8])
   if self.style==3:
    sides[:,:,0]-=np.array([0,1,1,2,2,2,0])
    sides[:,:,2]+=np.array([0,0,1,2,6,8,8])
   self.patch(sides*flip,17,8.35,10,.95,.964,(1.02,1.31,.97,.43),wild=.86)
   back=np.array([
    [[-6,-22,1759],[23,-38,1771],[50,-49,1758],[70,-54,1742],[77,-57,1716],[80,-53,1686],[75,-47,1664],[71,-41,1632]],
    [[-4,-22,1761],[26,-48,1767],[51,-69,1750],[65,-75,1727],[73,-76,1704],[73,-72,1681],[70,-59,1649],[63,-48,1615]],
    [[-2,-31,1758],[17,-63,1767],[40,-89,1749],[52,-96,1729],[57,-96,1707],[57,-95,1677],[53,-87,1648],[49,-75,1623]],
    [[-3,-33,1756],[10,-68,1764],[21,-98,1744],[30,-112,1719],[36,-114,1694],[34,-112,1663],[31,-101,1636],[29,-88,1607]],
    [[-6,-36,1757],[-5,-75,1762],[0,-103,1741],[5,-117,1718],[8,-122,1688],[8,-117,1658],[9,-105,1630],[6,-91,1607]],
    [[-8,-37,1756],[-14,-73,1760],[-16,-102,1741],[-13,-117,1719],[-12,-122,1689],[-10,-118,1659],[-8,-104,1628],[-7,-90,1603]]],float)
   if self.style==3:back[:,:,2]+=[0,0,0,0,1,3,8,11]
   if self.style==2:back[:,:,1]-=[0,3,5,5,3,4,2,1]
   self.patch(back*flip,13,9.82,12,1.,.961,(1.,1.22,.74,.41),wild=.94)
   self.patch(np.array([
     [[67,-38,1719],[79,-49,1701],[79,-54,1667],[72,-50,1647],[69,-44,1622],[63,-36,1607]],
     [[52,-62,1721],[69,-76,1697],[71,-78,1668],[62,-73,1643],[59,-61,1622],[53,-51,1596]],
     [[30,-91,1719],[48,-104,1693],[48,-105,1665],[45,-96,1638],[38,-85,1618],[35,-66,1592]],
     [[6,-111,1718],[15,-120,1694],[13,-119,1667],[9,-110,1642],[5,-94,1616],[3,-76,1588]]])*flip,
     10,8.76,9,.87,.939,(.78,.99,.66,.32),wild=.93)
  self.airy(False)

 def brush_up(self):
  # A lifted forelock, with the main sweep pushed off the forehead.
  quiff=np.array([
    [[-54,59,1688],[-60,78,1699],[-69,78,1721],[-78,56,1730],[-81,31,1724],[-81,8,1712],[-77,-19,1700],[-67,-45,1684]],
    [[-45,69,1705],[-51,88,1720],[-58,88,1746],[-64,66,1751],[-73,35,1745],[-75,7,1735],[-72,-22,1721],[-68,-55,1703]],
    [[-34,78,1713],[-38,94,1731],[-38,88,1757],[-45,67,1768],[-51,42,1762],[-56,7,1755],[-57,-30,1744],[-59,-62,1722]],
    [[-22,80,1719],[-25,99,1739],[-24,94,1764],[-26,72,1776],[-34,45,1775],[-42,9,1766],[-41,-32,1758],[-46,-67,1744]],
    [[-14,85,1716],[-11,103,1744],[-7,98,1768],[-8,74,1781],[-7,47,1786],[-10,9,1779],[-17,-30,1773],[-20,-68,1756]],
    [[-3,84,1714],[3,104,1743],[7,102,1769],[11,78,1785],[16,42,1789],[17,1,1780],[14,-32,1772],[12,-69,1757]],
    [[13,82,1714],[16,103,1741],[21,103,1766],[31,84,1780],[33,46,1782],[39,7,1770],[40,-29,1758],[39,-65,1744]],
    [[26,78,1716],[29,100,1736],[41,98,1755],[53,77,1765],[56,49,1766],[58,12,1758],[61,-25,1741],[53,-63,1724]],
    [[39,75,1708],[44,92,1729],[51,95,1746],[64,71,1754],[74,45,1745],[78,12,1732],[74,-19,1718],[67,-47,1704]],
    [[50,67,1694],[57,85,1708],[68,81,1726],[77,60,1734],[83,37,1721],[85,9,1701],[80,-11,1681],[74,-29,1656]],
    [[60,58,1672],[67,72,1692],[77,65,1708],[82,50,1703],[85,30,1694],[84,11,1680],[81,-4,1666],[77,-20,1657]]],float)
  self.patch(quiff,27,9.57,15,.98,.988,(1.,1.23,.78,.41),wild=.93,misc=2)
  locks=quiff[2:-1].copy()
  locks[:,:,0]+=[0,2,3,6,7,9,10,7]
  locks[:,:,1]+=[0,2,5,7,5,3,2,0]
  locks[:,:,2]+=[0,1,4,5,3,1,0,0]
  self.patch(locks,15,6.88,14,.88,1.04,(.66,1.11,.89,.71),wild=1.23,misc=2)
  self.patch([
    [[-25,67,1744],[-20,84,1761],[-9,86,1774],[3,68,1788],[12,47,1794],[24,21,1793],[39,3,1772]],
    [[-13,68,1739],[-16,91,1763],[-2,98,1781],[19,88,1789],[34,67,1782],[49,41,1779],[65,12,1755]],
    [[-4,75,1732],[-6,103,1762],[15,107,1773],[33,98,1773],[49,79,1769],[66,55,1758],[76,29,1741]]],
    8,5.09,13,1.04,1.04,(0,.47,1.09,.77),wild=1.12)
  # Fine offshoots break up the broad forehead edge.
  for side in [-1,1]:
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[6,88,1741],[9,99,1733],[14,101,1729],[18,99,1719],[22,98,1710],[30,98,1703]],
    [[20,85,1745],[24,98,1739],[31,99,1727],[34,97,1715],[40,93,1707],[46,89,1696]],
    [[37,74,1742],[48,92,1728],[54,92,1714],[59,84,1699],[61,79,1687],[62,75,1681]],
    [[50,70,1730],[62,86,1716],[68,78,1697],[71,73,1685],[73,66,1676],[73,58,1667]]])*flip,
    9,3.74,9,.71,.978,(.11,.74,1.12,.63),wild=.91)

 def fringe(self):
  # A longer textured fringe, laid forwards from a rear off-centre whorl.
  # Loose secondary locks cross the lower edge in a different direction.
  fore=np.array([
    [[-10,-23,1758],[-44,-4,1772],[-72,15,1754],[-86,28,1729],[-90,32,1703],[-87,38,1681],[-84,40,1662],[-78,43,1648]],
    [[-8,-23,1758],[-39,6,1775],[-63,36,1768],[-79,57,1747],[-85,63,1722],[-83,68,1696],[-81,68,1679],[-76,66,1659]],
    [[-9,-27,1760],[-28,7,1777],[-45,48,1774],[-57,79,1755],[-65,91,1726],[-67,90,1709],[-65,91,1689],[-63,89,1671]],
    [[-11,-28,1762],[-23,9,1783],[-31,55,1783],[-37,86,1759],[-47,102,1734],[-50,105,1710],[-49,104,1692],[-48,104,1671]],
    [[-11,-32,1762],[-9,8,1787],[-14,57,1781],[-24,89,1764],[-32,108,1738],[-34,112,1716],[-30,115,1692],[-27,111,1668]],
    [[-10,-31,1761],[3,9,1786],[6,52,1783],[3,87,1765],[-7,109,1739],[-11,119,1719],[-11,121,1693],[-5,117,1676]],
    [[-9,-30,1760],[14,4,1784],[25,45,1782],[26,82,1765],[16,105,1742],[12,117,1714],[13,119,1691],[18,116,1669]],
    [[-9,-26,1760],[23,3,1781],[39,39,1778],[46,76,1752],[40,102,1735],[34,111,1711],[33,111,1692],[40,110,1674]],
    [[-8,-25,1758],[24,4,1779],[54,37,1765],[63,68,1746],[61,87,1725],[56,98,1705],[51,102,1687],[55,99,1668]],
    [[-9,-21,1758],[29,4,1777],[68,28,1756],[78,49,1734],[78,69,1717],[74,77,1694],[69,80,1671],[71,74,1657]],
    [[-7,-25,1758],[39,-4,1772],[74,9,1746],[87,27,1725],[91,38,1703],[88,45,1681],[85,47,1663],[80,46,1648]]],float)
  self.patch(fore,28,9.29,16,1.,.985,(1.,1.19,.79,.27),wild=.94)
  upper=fore[1:-1].copy()
  upper[:,:,0]+=[0,9,8,0,-4,-8,-7,-11]
  upper[:,:,1]+=[0,0,1,1,2,4,4,5]
  upper[:,:,2]+=[0,1,5,7,5,3,7,14]
  self.patch(upper,17,6.64,15,1.,1.016,(.61,1.21,.93,.69),wild=1.17)
  self.patch([
   [[-33,21,1763],[-37,53,1778],[-37,88,1762],[-43,102,1741],[-53,105,1716],[-64,94,1698],[-69,81,1678]],
   [[-6,28,1767],[-10,58,1785],[-11,94,1771],[-15,110,1749],[-27,118,1728],[-41,112,1704],[-49,105,1683]],
   [[5,24,1763],[8,55,1785],[19,90,1771],[17,111,1748],[5,120,1732],[-4,124,1708],[-8,122,1686]],
   [[23,17,1769],[44,47,1775],[52,79,1761],[50,101,1742],[42,113,1728],[33,118,1708],[30,117,1689]]],
   9,5.5,13,.92,1.03,(.41,.9,1.09,.72),wild=1.27)
  self.patch(fore[1:-1,3:],13,3.48,9,.84,1.0,(0,.42,.96,.67),length=1.006,wild=.83)

 def cropped_brush(self):
  # Closely clipped crown. Individual sections grow along the oval rather
  # than using long fringe curves shrunk towards the centre of the head.
  for side in (1,-1):
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[-3,-34,1758],[-2,-12,1772],[-2,16,1776],[1,40,1771],[0,65,1756],[1,82,1740],[0,94,1726],[1,95,1714]],
    [[10,-28,1757],[19,-7,1771],[21,17,1773],[24,42,1768],[26,64,1754],[27,77,1739],[25,91,1724],[25,94,1712]],
    [[18,-34,1757],[32,-6,1766],[39,16,1766],[43,39,1758],[46,57,1746],[47,75,1731],[45,84,1717],[42,86,1701]],
    [[24,-28,1755],[49,-9,1754],[55,15,1754],[59,40,1746],[62,51,1733],[61,64,1716],[60,71,1702],[62,73,1687]],
    [[30,-33,1751],[53,-19,1750],[63,-1,1743],[70,17,1731],[71,34,1721],[73,46,1704],[72,52,1685],[73,54,1670]]])*flip,
    16,8.91,11,.77,.959,(1.05,1.24,.83,.37),wild=.86,flutter=.69)
   self.patch(np.array([
    [[-4,70,1736],[-3,69,1754],[0,58,1765],[6,43,1775],[13,32,1779],[23,19,1776]],
    [[13,65,1739],[23,67,1755],[27,61,1764],[32,47,1771],[38,36,1770],[47,21,1766]],
    [[18,55,1740],[39,60,1751],[46,51,1761],[55,41,1761],[62,29,1754],[67,16,1744]],
    [[42,51,1738],[51,54,1749],[59,46,1751],[67,37,1742],[73,27,1734],[73,10,1724]]])*flip,
    9,6.33,9,.82,1.048,(.63,.84,.85,.44),wild=.8,flutter=.63)
   self.patch(np.array([
    [[-4,72,1737],[4,84,1745],[8,91,1732],[5,97,1720],[3,97,1712]],
    [[14,69,1742],[24,83,1744],[27,90,1731],[24,96,1717],[26,97,1708]],
    [[29,68,1735],[46,81,1733],[47,87,1720],[49,89,1704],[48,89,1694]],
    [[46,61,1726],[59,74,1718],[64,76,1700],[64,77,1688],[65,76,1676]]])*flip,
    10,3.47,8,.66,.936,(.15,.67,.91,.68),wild=.8,flutter=.5)
  self.patch([
    [[-40,-35,1748],[-37,-20,1768],[-30,-4,1776],[-17,10,1777],[-7,24,1775],[8,33,1774]],
    [[-28,-44,1751],[-24,-30,1768],[-15,-15,1776],[0,0,1777],[18,12,1774],[26,27,1771]],
    [[-10,-52,1752],[-9,-31,1767],[4,-16,1774],[20,-4,1776],[30,8,1773],[44,22,1765]]],
    11,6.12,8,.75,.991,(1.1,1.23,.67,.47),wild=.86,flutter=.66)


 def short_whorl(self):
  # Offset the crown so the front, side and rear fans overlap from above.
  self.whorl()
  for side in (1,-1):
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[-6,-32,1763],[11,-46,1771],[36,-53,1768],[57,-56,1752],[70,-57,1730],[78,-56,1701],[79,-47,1678]],
    [[-6,-25,1767],[18,-26,1777],[41,-33,1771],[62,-32,1756],[79,-32,1733],[84,-31,1708],[84,-35,1681]],
    [[-8,-19,1766],[13,-7,1781],[39,-8,1776],[63,-12,1761],[82,-9,1732],[87,-12,1708],[86,-16,1686]],
    [[-6,-14,1767],[10,5,1781],[39,10,1775],[65,10,1756],[80,14,1730],[86,15,1704],[85,13,1687]],
    [[-6,-8,1765],[11,14,1781],[36,28,1773],[61,34,1753],[76,38,1731],[82,41,1708],[81,40,1682]]])*flip,
    11,8.98,12,1.,.997,(1.1,1.24,.72,.42),wild=.91,misc=5)
   self.patch(np.array([
    [[-6,-2,1761],[15,-10,1781],[31,-29,1777],[43,-51,1766],[49,-73,1749],[50,-92,1732],[55,-96,1717]],
    [[-7,-9,1760],[17,-29,1779],[31,-48,1768],[37,-70,1757],[35,-90,1743],[34,-104,1726],[32,-111,1707]],
    [[-9,-14,1760],[11,-40,1778],[21,-60,1768],[23,-80,1754],[19,-98,1742],[15,-115,1722],[11,-119,1703]],
    [[-8,-15,1760],[-2,-38,1776],[4,-65,1768],[-1,-86,1754],[-5,-102,1737],[-6,-115,1723],[-9,-119,1703]]])*flip,
    8,8.31,12,.9,1.,(1.,1.16,.66,.31),wild=.88,misc=5)
   # Soften the high temple gap between the fringe and the taper.
   self.patch(np.array([
    [[57,65,1710],[73,71,1708],[79,60,1694],[79,46,1675],[78,35,1664],[76,29,1653]],
    [[51,66,1724],[66,76,1722],[75,69,1710],[81,53,1696],[82,40,1677],[80,28,1661]],
    [[49,57,1737],[68,69,1731],[75,59,1718],[81,44,1707],[83,32,1683],[81,13,1666]],
    [[50,42,1739],[69,51,1738],[78,46,1725],[83,30,1707],[86,20,1694],[84,3,1673]]])*flip,
    8,6.96,10,.84,.979,(.89,1.09,.73,.41),wild=.94,misc=5)
   if self.style!=2:
    # Frame the short hairline with smaller, unevenly cut sections.
    self.patch(np.array([
     [[4,83,1741],[10,91,1744],[19,96,1730],[21,98,1722],[26,100,1714],[27,98,1707]],
     [[16,78,1740],[24,91,1741],[34,95,1728],[35,98,1716],[39,97,1707],[44,94,1697]],
     [[28,76,1738],[38,88,1734],[49,94,1721],[52,91,1709],[53,89,1697],[58,85,1684]],
     [[46,67,1727],[60,81,1719],[65,81,1706],[68,79,1694],[69,73,1682],[71,63,1669]]])*flip,
     11,4.12,9,.77,.992,(.14,.74,1.18,.79),wild=.88)


 def loose_hair(self):
  # Side-parted bob, softly fringed bob and shoulder length. Each cut has
  # its own part, face-framing sections, perimeter and distribution of mass.
  short=self.style!=3
  swing=self.style==1
  for side in (1,-1):
   flip=np.array([side,1,1])
   guides=np.array([
    [[-3,64,1731],[23,78,1753],[51,83,1735],[69,76,1706],[78,62,1679],[78,55,1651],[78,50,1624],[81,46,1597],[77,40,1574],[71,36,1554],[62,38,1539]],
    [[-6,50,1744],[24,64,1762],[56,70,1745],[75,66,1715],[84,54,1684],[87,43,1655],[87,42,1627],[89,40,1601],[87,33,1570],[79,30,1548],[68,33,1535]],
    [[-3,29,1751],[24,43,1772],[58,48,1756],[79,42,1727],[88,34,1694],[93,30,1656],[95,25,1625],[96,21,1596],[95,17,1569],[86,14,1545],[75,9,1531]],
    [[-3,16,1757],[29,25,1776],[61,24,1759],[80,22,1731],[93,12,1697],[98,10,1661],[99,5,1632],[100,2,1597],[97,-1,1567],[90,-5,1547],[80,-9,1531]],
    [[-4,-3,1759],[29,0,1776],[59,-1,1760],[79,-4,1731],[92,-8,1696],[98,-14,1661],[102,-18,1626],[100,-21,1595],[98,-26,1571],[89,-32,1551],[76,-35,1537]],
    [[-5,-22,1761],[25,-25,1774],[53,-31,1756],[75,-35,1729],[87,-40,1698],[95,-43,1666],[97,-47,1633],[97,-50,1600],[94,-53,1576],[82,-55,1557],[69,-57,1544]],
    [[-6,-29,1757],[22,-46,1767],[46,-55,1749],[67,-63,1727],[78,-69,1694],[84,-73,1663],[86,-73,1632],[84,-75,1606],[78,-76,1583],[72,-77,1562],[59,-74,1551]],
    [[-6,-34,1755],[16,-61,1759],[37,-77,1740],[52,-86,1713],[65,-92,1681],[69,-92,1657],[71,-91,1631],[66,-90,1606],[62,-86,1583],[53,-85,1567],[48,-83,1553]],
    [[-2,-37,1754],[10,-66,1754],[23,-91,1732],[31,-99,1709],[38,-105,1682],[45,-109,1656],[49,-108,1631],[47,-105,1606],[45,-101,1582],[39,-95,1567],[33,-89,1555]],
    [[-4,-39,1754],[5,-71,1750],[10,-95,1731],[15,-109,1706],[20,-116,1678],[24,-117,1651],[25,-116,1625],[24,-112,1603],[23,-108,1583],[20,-102,1567],[16,-92,1558]],
    [[-5,-39,1755],[-5,-71,1754],[-5,-95,1733],[-3,-109,1708],[-5,-116,1679],[-4,-119,1649],[-5,-117,1624],[-5,-114,1601],[-5,-109,1584],[-5,-105,1569],[-6,-95,1556]]],float)
   guides*=flip
   part=-18. if swing else 5. if short else -9.
   guides[:,:,0]+=part*np.array([1.,.73,.29,.1,0,0,0,0,0,0,0])*np.linspace(1,.0,len(guides))[:,None]
   if swing:
    # The fuller side bends toward the cheekbone, the opposite side peels
    # away from the helix. The two halves need visibly different cuts.
    if side==1:
     guides[:5,:,0]+=[0,0,1,4,6,8,10,10,9,5,0]
     guides[:5,:,2]+=[0,0,0,0,0,0,1,0,-2,-5,-11]
     guides[:5,:,1]+=[0,0,2,5,6,6,8,9,8,7,6]
    else:
     guides[:5,:,1]+=[0,0,0,-4,-11,-19,-24,-32,-37,-42,-44]
     guides[:5,:,2]+=[0,0,0,0,4,10,13,16,19,23,27]
   if self.style==2:
    guides[:,:,0]+=side*np.array([0,0,0,0,-1,-1,-2,-2,-1,1,3])
    guides[:,:,2]-=[0,0,0,0,0,0,0,1,2,5,6]
   if not short:
    # Tuck both sections behind the shoulders. The fall is extended below
    # the ears and begins to follow the spine instead of rigidly turning
    # with the head where it first touches the collar.
    q=np.array([
     [[90,32,1583],[94,23,1559],[95,12,1533],[94,-12,1512],[96,-30,1489],[98,-52,1465],[101,-68,1452]],
     [[95,26,1580],[99,14,1554],[104,-7,1524],[107,-31,1499],[109,-51,1478],[113,-66,1455],[118,-81,1444]],
     [[101,15,1584],[106,2,1556],[108,-20,1528],[111,-44,1505],[111,-67,1482],[109,-84,1459],[107,-98,1442]],
     [[104,-8,1581],[108,-23,1554],[109,-47,1528],[111,-68,1501],[116,-88,1474],[117,-111,1451],[119,-130,1433]],
     [[104,-32,1580],[107,-47,1556],[106,-70,1530],[108,-93,1503],[118,-112,1478],[120,-129,1452],[122,-143,1434]],
     [[97,-62,1578],[103,-76,1550],[110,-96,1520],[116,-115,1494],[116,-133,1465],[115,-151,1434],[111,-166,1408]],
     [[88,-85,1578],[91,-99,1551],[96,-117,1522],[101,-133,1490],[108,-149,1460],[112,-169,1431],[108,-182,1401]],
     [[73,-103,1584],[79,-119,1555],[84,-133,1525],[91,-149,1493],[98,-164,1463],[94,-183,1431],[93,-196,1400]],
     [[53,-117,1585],[56,-131,1554],[63,-147,1527],[68,-164,1494],[70,-184,1458],[72,-199,1429],[68,-214,1392]],
     [[28,-126,1589],[32,-140,1556],[35,-153,1525],[40,-176,1488],[49,-194,1448],[44,-214,1413],[38,-221,1385]],
     [[-5,-126,1587],[-4,-141,1556],[-6,-155,1521],[-5,-177,1485],[-5,-199,1452],[-4,-219,1416],[-4,-225,1393]]],float)*flip
    guides=np.concatenate([guides[:,:7],q],axis=1)
   # Two layers interleave in broad sections. The smaller clumps follow
   # shallow waves, strongest on the outer volume of the loose bob.
   n=guides.shape[1]
   t=np.linspace(0,1,n)[None,:]
   a=np.linspace(.0,2.*np.pi,len(guides))[:,None]
   uplift=4. if swing else 1. if short else 2.8
   guides[:,:,0]+=side*uplift*np.sin(10*t+a)*smooth(.25,.85,t)
   guides[:,:,1]+=uplift*np.sin(14*t-a)*smooth(.26,.81,t)
   self.patch(guides,27 if short else 26,10.42 if short else 11.33,17 if short else 21,1.,.988,(1.,1.24,.71,.32),wild=.88,flutter=.86,misc=3)
   cross=guides.copy()
   amount=np.sin(t*np.pi)
   cross[:,:,0]+=side*(np.sin(np.pi*t)*5.2+6.3*np.sin(a+7*t)*amount)
   cross[:,:,1]+=np.cos(a*.51)*(8.4*amount)+8.*np.sin(6.*t+a)*t
   cross[:,:,2]+=(2.41+1.9*np.sin(a))*amount+(6.+11.*np.sin(a*2.6))*t**3
   self.patch(cross,16,7.17,16 if short else 21,.8,1.058,(.57,.93,.98,.52),wild=1.06,flutter=.98,misc=3)
   # A few shorter pieces conceal the borders where the dense rows converge.
   self.patch(np.array([
    [[-4,-6,1762],[29,-14,1778],[62,-22,1752],[81,-35,1726],[90,-40,1684],[96,-39,1657],[104,-35,1617],[98,-38,1585]],
    [[-4,-17,1760],[21,-35,1774],[47,-55,1757],[72,-65,1728],[81,-73,1694],[89,-76,1661],[91,-74,1621],[86,-69,1597]],
    [[-4,-24,1759],[15,-53,1768],[35,-83,1742],[56,-92,1713],[65,-95,1684],[72,-96,1657],[74,-98,1623],[71,-95,1591]],
    [[-6,-23,1755],[4,-64,1763],[19,-90,1738],[32,-108,1709],[39,-113,1683],[44,-115,1651],[49,-114,1616],[52,-109,1595]],
    [[-6,-24,1758],[-6,-64,1762],[-3,-98,1732],[0,-114,1711],[-3,-118,1680],[4,-120,1652],[2,-116,1623],[-7,-113,1599]]])*flip,
    11,7.88,12,.91,.986,(.82,.98,.71,.36),wild=.98,misc=3)
  if swing:self.asymmetric()
  elif short:self.airbang()
  else:self.faceframe(3)
  self.lock_crown(part)
  self.loose_part(part)
  self.soften_brow()

 def lock_crown(self,part):
  # Cross the stepped roots of the long curtain at the part. The separate
  # bands follow different paths before meeting the heavier sections.
  for side in (1,-1):
   patch=np.array([
    [[0,50,1752],[16,64,1767],[39,71,1759],[62,71,1741],[77,64,1719],[86,48,1692],[87,44,1663]],
    [[0,29,1758],[21,48,1775],[44,53,1767],[66,48,1747],[80,42,1727],[87,38,1699],[90,30,1676]],
    [[0,7,1760],[20,22,1778],[42,27,1775],[66,23,1754],[80,22,1730],[90,16,1705],[94,8,1671]],
    [[0,-14,1762],[22,-4,1780],[46,-6,1770],[68,-12,1750],[82,-16,1726],[91,-20,1699],[96,-20,1661]],
    [[-2,-28,1760],[20,-26,1776],[44,-35,1765],[64,-45,1746],[78,-50,1719],[88,-50,1691],[95,-46,1652]],
    [[-3,-32,1755],[15,-49,1770],[35,-63,1756],[56,-71,1737],[70,-80,1709],[74,-87,1680],[76,-90,1648]],
    [[-4,-34,1753],[7,-61,1765],[23,-83,1749],[37,-94,1726],[44,-110,1696],[51,-112,1668],[55,-113,1636]],
    [[-5,-28,1757],[-4,-62,1766],[-1,-89,1742],[3,-104,1719],[4,-119,1694],[-1,-122,1667],[2,-119,1634]]],float)
   patch[:,:,0]=patch[:,:,0]*side+part*np.array([1.,.76,.42,.14,.05,0.,0.])*np.linspace(1.,0.,len(patch))[:,None]
   self.patch(patch,15,8.52,12,.92,1.019,(.93,1.03,.69,.42),wild=.89,misc=3)
   arc=patch[:5].copy()
   arc[:,:,2]+=[0,3,5,4,9,11,16]
   self.patch(arc,7,3.92,13,1.,1.073,(0,.12,.49,.93),wild=1.11,misc=3)

 def asymmetric(self):
  # A low side sweep narrows toward the outer brow, then turns in below
  # the cheek. The smaller half is flicked back over the left temple.
  self.patch([
    [[-19,70,1729],[-17,97,1731],[-1,108,1720],[19,111,1705],[36,108,1692],[55,99,1681],[68,85,1659],[70,77,1638],[70,66,1616]],
    [[-17,61,1735],[-13,92,1743],[9,112,1730],[30,113,1714],[49,107,1696],[64,92,1677],[74,77,1653],[76,67,1627],[74,62,1600]],
    [[-17,50,1746],[-13,81,1757],[8,103,1747],[35,110,1729],[55,103,1706],[71,89,1680],[80,75,1651],[81,64,1612],[75,62,1585]],
    [[-14,38,1751],[5,71,1766],[28,94,1755],[53,104,1737],[69,96,1707],[77,86,1683],[83,73,1653],[87,62,1612],[80,55,1576]],
    [[-16,21,1757],[12,55,1777],[36,79,1768],[60,89,1741],[79,83,1717],[89,72,1683],[94,61,1649],[94,57,1611],[91,53,1574]],
    [[-15,5,1761],[14,34,1779],[44,57,1763],[70,69,1745],[86,61,1718],[94,56,1694],[99,47,1662],[100,42,1620],[99,34,1579]]],
    15,8.84,15,1.,1.05,(1.,1.32,.96,.56),wild=1.01,misc=3)
  self.patch([
    [[-18,69,1733],[-24,90,1734],[-37,101,1724],[-49,97,1702],[-58,86,1680],[-65,75,1665],[-70,64,1646],[-71,56,1627]],
    [[-17,63,1737],[-30,89,1745],[-46,94,1733],[-62,88,1712],[-68,78,1693],[-74,68,1675],[-78,59,1642],[-76,52,1614]],
    [[-17,46,1743],[-37,74,1754],[-57,81,1743],[-72,76,1720],[-78,64,1696],[-83,52,1670],[-84,45,1641],[-79,41,1605]],
    [[-19,27,1749],[-43,57,1755],[-63,67,1737],[-79,59,1718],[-86,52,1692],[-89,37,1666],[-89,28,1640],[-86,15,1615]]],
    9,8.32,14,.92,.981,(1.,1.21,.77,.53),wild=.91,misc=3)
  self.patch([
    [[-18,72,1731],[-14,98,1729],[4,106,1714],[21,110,1696],[40,108,1684],[54,98,1668],[67,80,1638]],
    [[-16,70,1737],[-7,102,1740],[12,116,1727],[29,119,1706],[48,113,1691],[62,99,1664],[71,82,1631]],
    [[-15,57,1747],[-4,98,1752],[21,114,1739],[43,119,1716],[56,108,1684],[69,93,1654],[76,79,1625]]],
    9,4.36,14,.9,1.031,(0,.62,1.04,.94),wild=1.01,flutter=1.01)

 def airbang(self):
  fringe=np.array([
    [[4,24,1757],[-23,60,1769],[-51,81,1747],[-68,85,1718],[-71,81,1691],[-75,73,1663],[-75,68,1638],[-71,62,1601]],
    [[2,23,1759],[-19,67,1762],[-40,91,1745],[-55,97,1723],[-60,96,1696],[-62,93,1684],[-65,88,1668],[-72,77,1642]],
    [[3,31,1759],[-13,63,1764],[-31,98,1744],[-41,107,1724],[-44,108,1705],[-44,107,1690],[-47,103,1673],[-51,99,1663]],
    [[3,26,1759],[-7,66,1766],[-15,98,1749],[-20,109,1726],[-24,116,1707],[-24,116,1692],[-26,112,1681],[-30,106,1670]],
    [[4,24,1758],[2,64,1766],[3,97,1747],[1,113,1727],[0,119,1708],[1,119,1694],[3,116,1682],[2,111,1677]],
    [[5,25,1756],[13,64,1767],[23,95,1746],[26,109,1726],[27,114,1707],[26,116,1693],[27,111,1684],[30,107,1673]],
    [[5,25,1756],[24,65,1763],[37,92,1744],[43,104,1724],[46,109,1700],[48,105,1688],[49,101,1674],[52,95,1666]],
    [[5,23,1757],[31,60,1763],[50,83,1741],[58,95,1718],[62,96,1696],[65,92,1676],[68,87,1660],[70,79,1643]],
    [[6,26,1757],[35,56,1760],[60,74,1738],[69,81,1713],[75,76,1687],[78,71,1659],[77,64,1633],[79,56,1603]]],float)
  self.patch(fringe,23,5.59,14,.9,1.012,(.47,.81,1.03,.58),wild=.8,misc=3)
  fringe[:,:,0]+=np.array([0,7,4,-2,-5,-2,2,6])
  fringe[:,:,2]+=np.array([0,4,5,7,4,6,8,8])
  fringe[:,:,1]+=np.array([0,1,3,7,4,2,2,3])
  self.patch(fringe,12,4.15,13,.8,1.07,(.07,.67,1.02,.79),wild=.91,misc=3)
  for side in (1,-1):
   self.patch(np.array([
    [[29,54,1746],[59,81,1741],[71,87,1706],[76,82,1676],[77,73,1639],[78,66,1605],[74,61,1578],[67,57,1552]],
    [[32,41,1751],[61,66,1745],[76,73,1712],[82,68,1680],[85,63,1644],[83,58,1606],[81,53,1572],[73,49,1547]],
    [[26,34,1751],[63,54,1747],[79,58,1717],[89,55,1685],[90,51,1645],[92,48,1601],[88,42,1567],[82,39,1544]]])*[side,1,1],
    6,6.9,13,.9,1.,(.86,1.,.73,.59),wild=.93,misc=3)


 def loose_part(self,part):
  # Narrow, wandering part line. The hair emerges from opposite sides and
  # a few small crossovers soften the otherwise exposed strip of undercoat.
  for side in (1,-1):
   rows=[]
   for y in np.linspace(-63.,75.,10):
    line=part*smooth(-47.,50.,y)+2.3*np.sin(y*.081)
    rise=1774.-.00434*y*y-.00476*line*line
    x=np.array([-10,-1.,9,22,38,53,66])*side+line*np.array([1.,1.,1.,.84,.57,.29,.17])
    yy=y*np.array([1.,1.,1.04,1.05,1.07,1.02,.96])+side*np.array([0.,1.,4.,5.,8.,10.,10.])
    z=rise+np.array([-11.,1.9,6.,5.,1.4,-3.8,-8.2])-.00558*(x*x-line*line)
    z-=.0038*(yy*yy-y*y)
    rows.append(np.stack((x,yy,z),axis=1))
   self.patch(rows,16,7.62,10,.76,1.02,(1.,1.07,.55,.24),wild=.82,flutter=.66,misc=5)
   self.patch(np.array(rows)[::2]+[0,0,2.7],6,3.67,12,.73,1.08,(0,.19,.76,.84),wild=.92,misc=5)
  # Small groups spring out of alignment above each ear.
  for side in (1,-1):
   flip=np.array([side,1,1])
   if self.style!=2:
    guide=np.array([
      [[-6,78,1734],[2,105,1734],[21,112,1710],[43,106,1698],[56,98,1675],[62,87,1652],[67,84,1631],[67,80,1612]],
      [[-9,68,1735],[13,106,1742],[30,111,1726],[50,104,1705],[65,94,1682],[72,85,1651],[72,79,1627],[69,72,1594]],
      [[-7,54,1743],[23,98,1748],[42,108,1732],[60,101,1711],[70,95,1679],[77,83,1649],[77,75,1619],[75,67,1588]],
      [[-4,53,1741],[36,87,1751],[54,95,1736],[71,88,1705],[78,81,1678],[82,74,1652],[80,70,1618],[77,61,1578]]],float)*flip
    guide[:,:,0]+=part*np.array([.6,.31,.19,.14,.02,0.,0.,0.])
    self.patch(guide,7,4.87,13,.92,1.,(.09,.48,.92,.84),wild=.91,flutter=.99,misc=3)
   if self.style==2:
    self.patch(np.array([
     [[3,59,1750],[2,94,1745],[3,115,1726],[4,120,1710],[9,120,1692],[7,116,1677],[11,111,1669]],
     [[9,58,1753],[11,97,1748],[20,115,1730],[22,119,1711],[21,119,1691],[19,116,1674],[23,108,1668]],
     [[21,58,1753],[31,97,1740],[32,111,1720],[37,116,1706],[38,115,1687],[37,108,1674],[39,103,1667]],
     [[36,56,1745],[45,90,1736],[51,105,1715],[54,106,1693],[54,103,1675],[56,96,1664],[60,93,1657]]])*flip,
     9,3.41,11,.76,1.04,(0,.46,1.13,1.04),wild=.83,flutter=.83,misc=3)
   if self.style==3:continue
   # Turn in at the nape. The wisps end at staggered heights around the collar.
   self.patch(np.array([
    [[73,-38,1670],[96,-53,1651],[96,-63,1619],[91,-62,1587],[80,-62,1564],[69,-58,1542],[59,-49,1538]],
    [[60,-60,1661],[80,-83,1639],[76,-90,1612],[69,-92,1580],[59,-87,1557],[51,-78,1542],[45,-71,1533]],
    [[34,-84,1669],[58,-105,1647],[54,-110,1621],[48,-103,1592],[41,-103,1572],[34,-96,1553],[28,-87,1543]],
    [[9,-93,1663],[34,-119,1636],[26,-115,1611],[22,-114,1585],[21,-114,1567],[19,-107,1550],[11,-94,1543]],
    [[-5,-95,1668],[-2,-120,1636],[1,-117,1610],[-3,-114,1584],[-4,-107,1561],[2,-103,1554],[-6,-85,1539]]])*flip,
    7,5.07,11,.86,.972,(.48,.76,.61,.53),wild=.9,misc=3)


 def soften_brow(self):
  # A narrow inner row closes holes between the long bangs, leaving a few
  # individual threads visible in silhouette against a bright background.
  if self.style==2:
   self.patch([
    [[0,69,1744],[-11,87,1746],[-21,102,1732],[-26,107,1715],[-29,110,1698],[-31,105,1687],[-31,105,1674]],
    [[2,68,1741],[-1,91,1744],[-6,104,1737],[-14,112,1714],[-15,113,1699],[-14,114,1683],[-13,111,1673]],
    [[0,70,1746],[7,91,1747],[9,105,1734],[8,112,1719],[7,114,1701],[9,112,1685],[11,108,1674]],
    [[3,66,1743],[12,92,1745],[15,107,1730],[18,111,1714],[20,112,1699],[22,109,1683],[26,106,1672]],
    [[5,69,1745],[21,91,1744],[26,106,1727],[32,109,1710],[31,108,1696],[30,104,1686],[32,102,1674]]],
    10,5.13,11,.71,.956,(.71,1.08,.68,.51),wild=.79,misc=3)
   return
  for side in (-1,1):
   q=np.array([
     [[-4,74,1732],[-7,96,1738],[1,102,1725],[7,104,1715],[16,102,1707],[19,103,1699],[26,99,1694]],
     [[-6,67,1736],[-5,94,1747],[5,109,1736],[14,111,1720],[25,108,1707],[36,103,1694],[39,99,1682]],
     [[-6,58,1741],[3,88,1753],[16,105,1743],[29,110,1729],[39,106,1710],[50,100,1691],[59,90,1678]],
     [[-6,51,1744],[11,79,1759],[24,101,1754],[42,110,1735],[56,102,1711],[62,88,1684],[70,74,1664]]],float)
   part=(-16 if self.style==1 else -8.)
   q[:,:,0]=q[:,:,0]*side+part*np.array([.71,.69,.63,.56,.45,.31,.19])
   q[:,:,2]+=side*np.array([0,1,1,1,2,4,6])
   self.patch(q,7,4.87,12,.87,1.,(.19,.62,.94,.67),wild=.95,flutter=.89,misc=3)
   flip=np.array([side,1,1])
   self.patch(np.array([
    [[64,56,1690],[75,66,1674],[79,62,1651],[78,57,1636],[74,54,1610],[71,51,1596],[68,50,1582]],
    [[67,39,1682],[80,47,1662],[83,46,1643],[83,41,1621],[80,38,1599],[77,37,1578],[71,38,1564]],
    [[69,19,1687],[83,39,1662],[86,31,1643],[85,26,1623],[83,22,1605],[81,21,1584],[78,24,1567]],
    [[71,9,1685],[83,23,1665],[89,21,1648],[88,18,1629],[87,15,1606],[85,16,1586],[81,21,1572]]])*flip,
    7,5.14,12,.79,.958,(.68,.78,.88,.57),wild=.82,flutter=.92,misc=3)

 def bake(self):
  self.roots()
  if self.female:
   if self.style==0:self.ponytail()
   else:self.loose_hair()
  else:
   self.cropped()
   if self.style==0:
    self.sidepart()
    self.airy()
   else:
    self.short_base()
    if self.style==1:self.brush_up()
    elif self.style==2:self.fringe()
    else:self.cropped_brush()
    self.short_whorl()
  v=np.concatenate(self.vertices)
  f=np.concatenate(self.faces)
  assert len(v)<65535 and f.max()<len(v)
  assert len(v)==self.count
  return v,f.astype('<u2')

def library():
 raw=bytearray()
 index={}
 for female,style in [(f,i)for f in [False,True] for i in range(4)]:
  for lod in [0,1]:
   v,f=Groom(female,style,lod).bake()
   key=('%d_%d_%d'%(female,style,lod))
   index[key]=(len(raw),len(v),len(f))
   print(key,'vertices',len(v),'triangles',len(f)//3,'overhead',len(v)*20+len(f)*2)
   raw.extend(v.tobytes());raw.extend(f.tobytes())
   while len(raw)%4:raw.append(0)
 pack=gzip.compress(raw,compresslevel=6,mtime=0)
 print('groom gzip',len(pack))
 result=dict(index=index,data=base64.b64encode(pack).decode(),atlas=atlas())
 dest=R/'assets/heroHair.js'
 dest.write_text('globalThis.NanhuGroom='+json.dumps(result,separators=(',',':'))+';\n',encoding='utf8')
 print('combined script',dest.stat().st_size)
if __name__=='__main__':library()
