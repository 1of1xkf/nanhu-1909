"""Rest-pose portrait sculpts for the adult student rigs.

Offsets here are measured in millimetres in the canonical game skeleton.
Each eye surface shares the brow/eyelid coordinate field. The hair line,
neck joint and the ear height stay fixed across the four identities.
"""
import numpy as np

def ease(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
def soft(x,z,centre,height,w,h):
 return np.exp(-((x-centre)/w)**2-((z-height)/h)**2)
def sculpt(p,fem,j,part='skin'):
 # Natural / round and open / fine and long / defined brow and chin.
 signed,y,z=(p*1000).T
 x=np.abs(signed);side=np.sign(signed)
 front=ease(12,72,y)
 # Silhouette. Distinguish mandibular width and chin height from cheek fullness.
 skull=ease(1501,1549,z)*ease(1677,1625,z)*ease(-38,30,y)
 chin=soft(x,z,0.,1557 if fem else 1545,35,25)*front
 jaw=ease(1518,1566,z)*ease(1618,1573,z)*ease(-3,57,y)
 cheek=soft(x,z,45,1621,28,29)*ease(28,69,y)
 temple=ease(28,54,x)*ease(74,53,x)*ease(10,62,y)
 jawScale=([-.006,.046,-.058,.104] if fem else [-.024,.033,-.064,.098])[j]
 broad=([-.007,.043,-.039,.008] if fem else [-.011,.033,-.04,.018])[j]
 dx=side*(x*jaw*jawScale+skull*ease(16,55,x)*broad*59*ease(77,61,x)+[0,.7,-.46,.43][j]*cheek)
 dy=([1.8,2.6,1.3,2.05] if fem else [1.9,3.4,1.7,2.3])[j]*cheek
 dy+=([-.5,-1.,.8,1.9] if fem else [.1,-1.3,1.5,2.8])[j]*chin
 dz=([.56,4.64,-3.,-.56] if fem else [5.1,8.51,.19,2.31])[j]*skull
 dz+=([1.2,2.2,-.65,.51] if fem else [.28,1.31,-1.23,.36])[j]*chin
 # Malar plane beneath the lower lid. Tiny left/right differences keep the
 # symmetry of the source cage from reading like a reflection.
 pad=soft(x,z,31.,1636.,25.,14.)*ease(47,82,y)
 dy+=pad*([1.14,1.8,.82,.94][j]+.16*side)
 dx+=.31*skull*front
 # Mouth and philtrum. This model's neutral lip seam sits 9 mm higher on
 # the female rig. Avoid moving the nostrils when thinning the upper lip.
 line=1585.15 if fem else 1576.1
 lipZ=z-line
 labial=ease(74,97,y)*ease(38,22,x)*ease(25,12,np.abs(lipZ))
 bow=soft(x,lipZ,5,3,5,5)*front
 smile=([2.03,2.84,1.48,1.11] if fem else [1.68,2.63,1.38,.82])[j]
 mass=([.82,.92,.732,.833] if fem else [.623,.713,.628,.673])[j]
 corners=ease(2,22,x)*ease(36,22,x)*ease(23,5,abs(lipZ))*ease(66,94,y)
 dx+=signed*([.082,.056,.122,.174] if fem else [.097,.144,.063,.16])[j]*labial
 dz+=(mass-1.)*lipZ*labial+.32*bow
 dz+=smile*corners+(.67 if fem else 1.98)*labial+.28*corners*side
 dy-=labial*([2.84,1.68,3.2,2.52] if fem else [4.66,4.55,4.75,4.95])[j]
 dy+=corners*.35
 # The bridge, nasal base and tip have separate falloffs.
 tipZ=1615 if fem else 1613.4
 base=soft(x,z,11.8,tipZ-5,10.2,8.)*ease(76,96,y)
 tip=soft(x,z,0,tipZ,11.6,10.4)*ease(78,97,y)
 nose=soft(x,z,9,tipZ+2,13,14.4)*ease(75,97,y)
 bridge=soft(x,z,0,1635,9,20.7)*ease(78,93,y)
 dx-=signed*nose*([.115,.061,.164,.092] if fem else [.114,.059,.152,.073])[j]
 dx-=side*base*[.76,.27,.61,.38][j]
 dy+=tip*([2.31,.62,2.7,3.09] if fem else [1.88,.14,2.83,3.13])[j]
 dy+=bridge*([2.15,.42,2.78,3.85] if fem else [2.95,.59,3.27,4.51])[j]
 dz+=nose*([.12,1.56,-1.22,-.94] if fem else [.41,1.55,-2.16,-1.12])[j]
 # Eyes. Carry the entire anterior shell through the lateral and tilt fields.
 # Upper eyelids are shaped independently, without scaling the eyeball vertically.
 eyeX=31.15 if fem else 30.95
 slot=soft(x,z,eyeX,1653,26.,18.)*ease(46,82,y)
 eye=ease(28,15,abs(x-eyeX))*ease(18,7,abs(z-1652.1))*ease(53,81,y)
 if part=='eye':eye=np.ones_like(x)
 dx+=side*eye*([.39,1.79,-.83,.19][j]+(x-eyeX)*[.072,.061,.153,.056][j])
 tilt=([.018,-.029,.051,.09] if fem else [.021,-.021,.049,.085])[j]
 dz+=eye*(x-eyeX)*tilt+slot*side*.208
 if part in ('skin','lash'):
  if part=='lash':eye=ease(28,14,abs(x-eyeX))
  ledge=1652.2 if fem else 1651.3
  lift=([.049,.141,-.035,.014] if fem else [.166,.252,.061,.116])[j]
  dz+=(z-ledge)*lift*eye
 dy+=([.15,.14,-.26,-.66][j]+.12*side)*slot
 arch=soft(x,z,29.,1669.,23.,12.)*ease(28,81,y)
 dy+=arch*[.33,-.44,-.09,1.24][j]
 if part=='brow':
  mean=1668 if fem else 1665.1
  u=(x-32.)/20.
  dx+=side*((x-32.)*[.005,-.08,.044,.013][j]+[0,1.32,-.09,-.2][j])
  dz+=(z-mean)*([.029,.049,.015,.13] if fem else [-.131,.108,-.031,-.103])[j]
  dz+=([.36,.19,1.05,-.37] if fem else [1.26,2.21,1.92,1.15])[j]+u*[-.126,-.99,-.06,.632][j]
  dz+=np.exp(-((u-.47)/.47)**2)*[.22,-.41,.82,.57][j]+side*.237
 if part=='eye':
  # Orient the pupil down to the optical axis of the opening.
  dz-=.22 if fem else .82
  dy+=.27
 if part=='lash':
  dz-=ease(1656,1659,z)*1.35+.19
  dy-=ease(93.,103.,y)*1.83
 if part=='skin':
  # Lift the corners of the upper lip into the philtrum and shade the
  # nasolabial plane more gently than the base cage.
  dy+=1.012*soft(x,z,23.,line+6,10.,17.)*front
  dy+=.573*soft(x,z,16.,tipZ-7.,9.,16.)*front
  # Reduce harsh transitions where the collar meets the throat.
  neck=ease(1529,1495,z)*ease(76,42,x)*ease(-51,-17,y)
  dx-=signed*.062*neck
  dy+=2.15*neck*ease(24,40,y)
 return (p*1000+np.stack([dx,dy,dz],axis=-1))*.001

def fit_brows(brow,p,f):
 # Project each hair card onto the deformed brow ridge, so an oblique
 # view never exposes a floating strip or pushes the arch below the skin.
 tri=p[f[:,:,0]]*1000
 lo,hi=tri.min(axis=1),tri.max(axis=1)
 tri=tri[(hi[:,2]>1656)&(lo[:,2]<1686)&(hi[:,1]>50)]
 r=brow.copy()*1000
 a,b,c=tri.transpose(1,0,2)
 u=b-a;v=c-a
 den=u[:,0]*v[:,2]-v[:,0]*u[:,2]
 den=np.where(abs(den)>.00001,den,np.nan)
 for i,pt in enumerate(r):
  d=pt-a
  s=(d[:,0]*v[:,2]-v[:,0]*d[:,2])/den
  t=(u[:,0]*d[:,2]-d[:,0]*u[:,2])/den
  good=(s>=-.0001)&(t>=-.0001)&(s+t<=1.0001)
  if good.any():r[i,1]=np.max((a[:,1]+u[:,1]*s+v[:,1]*t)[good])+.64
 return r*.001

def relax(p,f,iterations=1):
 # A small amount of tangential smoothing on the cheeks and throat.
 # Eyelid folds, lip edges and the alar rim are intentionally retained.
 a=p.copy()
 x,y,z=(p*1000).T;x=np.abs(x)
 muzzle=ease(28,11,x)*ease(1657,1633,z)*ease(1551,1575,z)*ease(54,84,y)
 mouth=ease(37,24,x)*ease(1561,1576,z)*ease(1608,1593,z)*ease(66,92,y)
 eye=soft(x,z,31.,1653.,21.,11.)*ease(44,80,y)
 softArea=np.maximum(ease(33,74,y),ease(1555,1513,z))
 strength=softArea*(1-np.maximum.reduce([muzzle,eye,mouth]))*.22
 grade=ease(1492,1512,z)*ease(1574,1537,z)
 strength=np.maximum(strength,.39*grade)
 tri=f[:,:,0].copy();idx=tri.ravel()
 n=np.maximum(1,np.bincount(idx,minlength=len(p)))
 for j in range(iterations):
  off=np.zeros_like(a)
  np.add.at(off,idx,((a[np.roll(tri,1,axis=1)]+a[np.roll(tri,2,axis=1)])*.5).reshape(-1,3))
  a+=(off/n[:,None]-a)*(strength*(n>1))[:,None]
 return a

def loop(p,w,uv,f,amount=.79):
 # One Loop subdivision level, with a separate midpoint index per UV island
 # but shared 3-D positions and normals across each geometric edge.
 tri=f[:,:,0];tex=f[:,:,1]
 def edges(faces):
  pairs=np.stack((faces,np.roll(faces,-1,axis=1)),axis=-1)
  ids,inv,cnt=np.unique(np.sort(pairs.reshape(-1,2),axis=1),axis=0,return_inverse=True,return_counts=True)
  return ids,inv.reshape(-1),cnt
 e,ex,count=edges(tri)
 u,ux,unused=edges(tex)
 x,y=e.T
 # New odd vertices. Keep the neck boundary open at its exact bind position.
 center=.5*(p[x]+p[y]);across=np.zeros_like(center)
 np.add.at(across,ex,p[np.roll(tri,1,axis=1)].reshape(-1,3))
 delta=(across-center*2)*.125
 center+=delta*(amount*(count==2))[:,None]
 # Even vertex weights.
 sums=np.zeros_like(p);np.add.at(sums,x,p[y]);np.add.at(sums,y,p[x])
 n=np.maximum(1,np.bincount(e.ravel(),minlength=len(p)))
 alpha=(.625-(.375+.25*np.cos(2*np.pi/n))**2)*amount
 alpha[e[count!=2].reshape(-1)]=0
 alpha[n<=2]=0
 q=p+(sums/n[:,None]-p)*alpha[:,None]
 v0,v1,v2=f.transpose(1,0,2)
 m0,m1,m2=np.stack((ex+len(p),ux+len(uv)),axis=1).reshape(-1,3,2).transpose(1,0,2)
 pack=lambda a,b,c:np.stack((a,b,c),axis=1)
 tris=np.concatenate((pack(v0,m0,m2),pack(v1,m1,m0),pack(v2,m2,m1),pack(m0,m1,m2)))
 return np.concatenate((q,center)),np.concatenate((w,.5*(w[x]+w[y]))),np.concatenate((uv,uv[u].mean(axis=1))),tris

def head(a,j,detail=False):
 p,w,uv,f=a.skin('male_casualsuit01')
 f=f[np.min(p[f[:,:,0],2],axis=1)>1.41]
 p=relax(sculpt(p,a.fem,j),f,2)
 return loop(p,w,uv,f) if detail else (p,w,uv,f)

def brow_name(fem,j):
 return (['eyebrow005','eyebrow010','eyebrow005','eyebrow005'] if fem else ['eyebrow001','eyebrow005','eyebrow005','eyebrow001'])[j]
def component(a,part,j):
 if part=='head':return head(a,j)
 if part=='hero':return head(a,j,True)
 if part=='brow':
  key=brow_name(a.fem,j)
 elif part=='lash':key='eyelashes01'
 elif part=='eye':key='high-poly'
 else:raise ValueError(part)
 p,w,uv,f=a.accessory(key)
 p=sculpt(p,a.fem,j,part)
 if part=='brow':
  skin,_,_,tri=head(a,j)
  p=fit_brows(p,skin,tri)
 return p,w,uv,f

