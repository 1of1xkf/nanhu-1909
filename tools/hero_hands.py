"""Forearm, wrist, finger arcs, nails and sports socks for the player.

Use the same palm coordinates as the CMU retargeting / handle IK. The five
finger chains of hm08 are only needed here; at runtime all phalanges are
driven by one continuous curl coordinate and its corrective midpoint.
"""
import math
import numpy as np
from scipy.spatial.transform import Rotation
from hero_skin import hm,pt,norm,normfield,g,ease,sat,ao,relax,part,concat

def combine_digits():
 d=np.zeros((len(hm.V),5,3))
 for key,ww in hm.W.items():
  if not key.startswith('finger'):continue
  digit,link=map(int,key[6:].split('.')[0].split('-'))
  ids,w=np.array(ww).T
  d[ids.astype(int),digit-1,link-1]+=w
 return d
digit_weights=combine_digits()
def rotate(a,b):
 c=np.cross(norm(a),norm(b))
 return Rotation.from_rotvec(norm(c)*np.arctan2(np.linalg.norm(c),np.dot(norm(a),norm(b)))).as_matrix()
def opposed(q,thumb,fem):
 # Thumb opposition across the palm. Each link has a distinct local
 # orientation. Refit the thumb-index web along with the metacarpal.
 anchors=np.array([[-9,27,33],[-26,47,47],[-38,57,70],[-54,60,94]] if fem else
                  [[-10,31,34],[-30,54,51],[-45,63,76],[-63,61,99]],float)
 dest=np.array([[-10,29,35],[-34,37,34],[-57,33,49],[-61,27,74]],float)
 if fem:dest[:,1]-=2.
 dest[:,0]-=1.15
 weights=np.maximum(thumb,0)
 weights/=np.maximum(1.e-6,weights.sum(1)[:,None])
 z=q.copy()*0
 for j in range(3):
  r=rotate(anchors[j+1]-anchors[j],dest[j+1]-dest[j])
  stretch=np.linalg.norm(dest[j+1]-dest[j])/np.linalg.norm(anchors[j+1]-anchors[j])
  h=norm(anchors[j+1]-anchors[j])
  a=q-anchors[j]
  a+=(a@h*(stretch-1))[:,None]*h
  z+=weights[:,j,None]*(a@r.T+dest[j])
 return z
def sport_curl(rest,q,digit,weight,radius,arclen,fem):
 # The hand does not close round a cylinder during a sprint. Preserve
 # phalanx lengths along a continuous arc through MCP, PIP and DIP, then
 # let the thumb lie over the radial side of the index finger. End points
 # and knot spacing are fitted independently for the two rest meshes.
 y=q[:,1];d=q[:,2]
 f=.936 if fem else 1.
 start=(78. if fem else 81.)-8.9*ease(-16.,-39.,y)-2.4*ease(6.,24.,y)
 s=(arclen+67.-start)/f
 us=np.arange(-12.,144.,.25)
 turns=np.interp(us,[-12.,0.,6.,20.,31.,46.,53.,66.,88.],
              [.10,.208,.48,1.01,1.207,2.535,2.76,3.13,3.23])
 # Smooth joint centres to keep the inner folds from turning inside out.
 from scipy.ndimage import gaussian_filter1d
 turns=gaussian_filter1d(turns,10)
 xp=-np.cumsum(np.sin(turns))*.25
 dp=np.cumsum(np.cos(turns))*.25
 theta=np.interp(s,us,turns)
 rad=radius*.934
 px=-5.64+f*(np.interp(s,us,xp)-xp[48])+rad*np.cos(theta)
 pz=start+f*(np.interp(s,us,dp)-dp[48])+rad*np.sin(theta)
 lanes=np.array([0.,21.74,1.25,-17.15,-33.48])*f
 centres=np.array([0.,20.,-.7,-18.1,-35.7]) if fem else np.array([0.,22.,-.9,-19.,-36.9])
 sl=np.array([0.,.046,-.075,-.165,-.09]) if not fem else np.array([0.,.032,-.056,-.118,-.042])
 py=rest[:,1]+((lanes-.912*centres-.912*np.maximum(0.,d-106.)[:,None]*sl)*digit.sum(2)).sum(1)*ease(64.,103.,d)
 fingers=np.column_stack((px,py,pz))
 dest=rest+(fingers-rest)*ease(-11.,10.,s)[:,None]
 # Directional thumb opposition follows the metacarpal rather than a
 # uniform inward offset of the fingers, which can collapse the thumb web.
 anchors=np.array([[-9,26,31],[-26,47,47],[-38,57,70],[-54,60,94]] if fem else
                  [[-10,31,34],[-30,54,51],[-45,63,76],[-63,61,99]],float)
 goals=np.array([[-11,29,34],[-33,42,49],[-50,41,72],[-60.5,27.8,95]],float)*f
 thumb=np.zeros_like(q)
 ww=digit[:,0,:]
 for j in range(3):
  r=rotate(anchors[j+1]-anchors[j],goals[j+1]-goals[j])
  thumb+=ww[:,j,None]*((q-anchors[j])@r.T+goals[j])
 thumb/=np.maximum(1e-6,ww.sum(1)[:,None])
 return dest+(thumb-dest)*weight[:,None]

def curled(q,digit,fem):
 # The grip line runs in local Y. Positive depth points towards the tips.
 x,y,d=q.T
 thumb=digit[:,0,:].sum(1)
 extent=ease(9,68,d)
 stretch=ease(55,111,d)
 channel=1-.106*stretch
 # Restore the width of the last phalanx lost during the original
 # glove-style projection. Interdigit spacing is preserved.
 x0=np.interp(d,[0,32,60,89,113,139,160,180],
     ([-2,-2,-3,-6,-14,-26,-37,-47] if fem else [-2,-2,-3,-6,-16,-28,-41,-51]))
 # Adjusted arclength and the radius normal to the resting finger.
 g0=(x-x0)
 slope=np.interp(d,[28,72,94,115,145],[0.,.135,.32,.46,.49])
 arclen=d-67.-slope*g0/(1.+slope*slope)+.109*np.maximum(d-103,0)
 radius=g0/np.sqrt(1.+slope*slope)
 radius*=.881+.087*stretch
 # Cupped palm, then a smooth flexion at MCP, PIP and DIP.
 theta=np.interp(arclen,[-100,-43,-10,0,19,34,56,79,98,119,144],
     [-.95,-.86,-.246,0,.36,.843,1.704,2.734,3.535,4.27,4.66])
 theta*=1.035 if fem else 1.
 radial=31.4-5.4*ease(-5,43,arclen)+radius-(1.38 if fem else 0.)
 flex=ease(17,64,d)
 # Relax the fingers just enough to let each successive fingertip curl
 # at rest. In particular the little finger does not trail in a line.
 rest=q.copy()
 tip=ease(91,163,d)
 rest[:,0]-=(2.4+4.1*ease(30,-26,y))*tip
 rest[:,1]*=1.-.088*extent
 rest[:,2]-=3.6*tip
 pole=opposed(q,digit[:,0,:],fem)
 weight=ease(.014,.916,thumb)*ease(9.,43.,d)
 rest[:,1]-=weight*4.13
 rest[:,0]+=weight*3.84
 def arc(a):
  # Keep the arc length when opening the fingers half-way to avoid
  # linearly collapsing the knuckles into the handlebar.
  aa=theta*a
  r0=26.0/a
  rad=radial+r0-26.
  px=-6.-r0+rad*np.cos(aa)
  pd=67.+rad*np.sin(aa)
  # The original relaxed hand fans out quite widely. On contact with
  # the cylindrical grip the pads lie in four adjacent channels.
  lanes=np.array([0.,24.1,3.8,-15.14,-31.67])*(.952 if fem else 1.)
  infl=digit.sum(2)
  position=np.array([0,22.0,0.,-18.,-36.]) if fem else np.array([0,23.,-1.,-19.8,-36.3])
  drift=np.array([0,.052,-.075,-.138,-.067]) if not fem else np.array([0,.025,-.064,-.108,-.046])
  shift=lanes-position
  dy=shift[None,:]-np.maximum(0.,d-107)[:,None]*drift[None,:]
  py=y+.66*ease(65,145,d)+(dy*infl).sum(1)*ease(68.,112.,d)*a
  dest=np.column_stack((px,py,pd))
  out=rest+(dest-rest)*flex[:,None]
  opposedPose=rest+(pole-rest)*min(1.,a*1.12)
  out+=weight[:,None]*(opposedPose-out)
  return out
 full=arc(1.)
 mid=arc(.567)
 # Correct the fleshy inner surface and remove coincident folds without
 # moving the wrist or closing the warm-up hand into a rigid fist.
 xx=full[:,0]+32.;zz=full[:,2]-67.
 r=np.hypot(xx,zz);rr=17.82 if fem else 17.23
 dr=np.logaddexp(0.,(rr-r)*.84)/.84
 f=ease(28,46,d)*dr/np.maximum(r,.1)
 full[:,0]+=xx*f;full[:,2]+=zz*f
 # Each digit has its own distal axis, rounded nail UV and knuckle tint.
 # Independent anatomical UV chart for the dorsal hand. The proximal
 # palm chart transitions into each finger in its own phalange frame.
 scale=1.07 if fem else 1.
 palmU=556.-y*5.29*scale
 palmV=1178.-d*5.81
 uv=np.column_stack((palmU,palmV))
 uv[:,0]=np.clip(uv[:,0],444.-ease(-18,45,d)*154.,676.+ease(-26,49,d)*107.)
 uv[:,1]=np.clip(uv[:,1],619,1498)
 # Target center-lines, from MCP to the end of each nail (1024 x 1536).
 paths=[
  [(272,808),(234,723),(203,637),(161,534),(152,484)],
  [(408,642),(398,493),(392,367),(383,226),(382,93)],
  [(540,634),(533,462),(529,332),(529,169),(533,33)],
  [(652,690),(649,520),(648,400),(653,234),(654,99)],
  [(758,727),(755,597),(762,497),(780,382),(785,260)]]
 cuticle=np.zeros(len(q));heat=np.zeros(len(q))
 for i in range(5):
  joint=digit[:,i,:]
  if joint.max()<.1:continue
  pts=np.stack([np.average(q,axis=0,weights=joint[:,j]**2) for j in range(3)])
  D=norm(pts[2]-pts[1])
  out=np.array([.18,1.,-.08]) if i==0 else np.array([1.,.028,0.])
  W=norm(np.cross(D,out));U=np.cross(W,D)
  # Use the tip of the actual subdivided surface; skeleton tail markers
  # stop about five millimetres behind the nail.
  active=joint[:,2]>.02
  Q=q-pts[2]
  end=max((Q@D)[active])
  width=[6.2,5.37,5.45,5.06,4.18][i]*(.857 if fem else 1.)
  length=[7.51,6.23,6.61,6.16,4.88][i]*(.91 if fem else 1.)
  xoff=np.average(Q@W,weights=joint[:,2]**3)
  u=(Q@W-xoff)/width
  v=(Q@D-end+length+1.68)/length
  cuticle[active]=sat(1.-.471*((.83*u[active])**4+(.83*v[active])**4)**.25)*ease(.59,4.26,(Q@U)[active])
  ptsX,ptsY=np.array(paths[i]).T
  centres=(pts-pts[0])@D
  axis=(q-pts[0])@D
  start=centres[0]-(12. if i==0 else 17.)
  endMarker=end+centres[2]
  # Register the middle and terminal knuckle skin folds at the joints.
  knots=[start,0.,centres[1]*.51,(centres[1]+centres[2])*.5,endMarker]
  if i==0:knots=[start,0.,centres[1]+2.,endMarker-10.,endMarker]
  wide=W.copy()
  if i==0:wide=norm(np.cross(D,[.04,1.,0.]))
  cross=np.interp(axis,centres,pts@wide)
  across=q@wide-cross
  delta=np.interp(axis,knots,ptsX)
  px=delta-across*(4.98 if i!=0 else -4.65)*scale
  py=np.interp(axis,knots,ptsY)
  widthPx=np.interp(axis,knots,[44,43,42,35,26] if i!=4 else [36,37,31,29,18])
  px=np.clip(px,delta-widthPx,delta+widthPx)
  fac=ease(.0,.91,joint.sum(1))*ease(start-6.,.1,axis)
  uv+=(np.column_stack((px,py))-uv)*fac[:,None]
  ax=(q-pts[0])@D
  jointTint=.34*g(ax,-5.,6.1)+.52*g(ax,np.linalg.norm(pts[1]-pts[0])*.7,5.4)
  jointTint+=.61*g(v,.28,1.85)
  heat+=jointTint*sat(np.sum(joint,axis=1))
 heat+=.28*g(d,76,46)+.17*g(d,-3,14)+.27*g(d,-266,31)
 soft=sport_curl(rest,q,digit,weight,radius,arclen,fem)
 return rest,mid,full,uv/[1024.,1536.],cuticle,sat(heat),sat(theta/4.9)*(1.-weight),soft

def arms(a):
 p,w,u,F=a.skin('male_casualsuit06')
 p=p*1000
 f=F[:,:,0]
 F=F[(p[f,2].max(1)<1306)&(w[:,[7,8,9,13,14,15]].sum(1)[f].min(1)>.685)]
 pw=np.c_[w,digit_weights.reshape(-1,15)]
 p2,w2,uv2,F2=pt.loop(p,pw,u,F,.84)
 fs=F2[:,:,0];used=np.unique(fs);inv=np.full(len(p2),-1);inv[used]=np.arange(len(used))
 fs=inv[fs];P=p2[used];wt=w2[used,:17];dig=w2[used,17:].reshape(-1,5,3)
 side=np.sign(P[:,0])
 # Work on both hands in the right palm basis (local X points outward).
 Q=np.column_stack((abs(P[:,0])-185.,P[:,1],880.-P[:,2]))
 start,mid,end,chart,cut,heat,turn,sport=curled(Q,dig,a.fem)
 def restore(A):return np.column_stack((side*(A[:,0]+185),A[:,1],880.-A[:,2]))
 op,half,close=map(restore,(start,mid,end))
 d=close-op
 # Soften the high curvature between the metacarpals and the thumb web,
 # holding the joint locations under the sleeve fixed.
 blend=ease(897.,829.,op[:,2])[:,None]
 close+=blend*(relax(d,fs,.398,2)-d)
 sport=restore(sport)
 sport+=blend*(relax(sport-op,fs,.34,2)-(sport-op))
 sportN=normfield(sport,fs)
 delta=close-op
 mid=half-(op+close)*.5
 corr=(mid[:,[0,2]]/176.+.5)
 assert corr.min()>=0. and corr.max()<=1.
 N=normfield(op,fs);endN=normfield(close,fs)
 shade=ao(op,N,fs,32,23)
 shade=1.-.53*(1.-relax(shade,fs,.36,2))
 tint=np.column_stack((shade,cut,heat))
 # Separate anatomical split under the cuff. Reindex the two subsets
 # from the same subdivided surface, so both sides of the seam coincide.
 for lod,idx in enumerate((fs,inv[F[:,:,0]])):
  band=op[idx,2].max(axis=1)<954.
  for name,tri in [('hands',idx[band]),('arms',idx[~band])]:
   ids,fi=np.unique(tri,return_inverse=True)
   mesh=part(op[ids],fi.reshape(-1,3),81,N[ids],chart[ids],tint[ids],wt[ids],corr[ids],delta[ids],endN[ids],turn[ids])
   if name=='hands':
    # Offset from the existing .81 curved-finger sample, including its
    # nonlinear correction. Separate grip and run motions can crossfade.
    base=op+delta*.81
    base[:,[0,2]]+=mid[:,[0,2]]*(4*.81*.19)
    mesh['sprint']=(sport[ids]-base[ids],sportN[ids])
   yield name+'_'+str(lod),mesh,1020

def calves(a):
 # Previous game clipping mask and shoe last. Same visual boundary where
 # the sprinter's shorts overlap. The sock receives its own ribbed shader.
 uv,f=hm.obj(hm.source,'body')
 w=hm.weights.copy();p=a.transfer(a.v,w,'face')
 leg=(w[:,[4,5,6,10,11,12]].sum(axis=1)>.658)&(p[:,2]<.741)&(p[:,2]>.06)
 f=f[leg[f[:,:,0]].all(axis=1)]
 taper=ease(.61,.708,p[:,2])
 p[:,1]-=(p[:,1]-.014)*taper*.267
 p[:,0]-=(p[:,0]-.087*np.sign(p[:,0]))*taper*.21
 hide=ease(.646,.706,p[:,2])
 p[:,0]-=(p[:,0]-.093*np.sign(p[:,0]))*hide*.151
 p[:,1]-=(p[:,1]-.009)*hide*.168
 sock=ease(.272,.238,p[:,2])
 p[:,0]+=(p[:,0]-.099*np.sign(p[:,0]))*sock*.09
 p[:,1]+=(p[:,1]+.016)*sock*.12
 P,W,_,F=pt.loop(p*1000,w,uv,f,.91)
 # Vertices around the inseam may already cross the X=0 plane in the
 # base cage. Use the dominant thigh bone rather than the side of the
 # deformed vertex to maintain clearance below the inner shorts panel.
 side=np.where(W[:,10]>W[:,4],1.,-1.)
 P[:,0]+=side*np.maximum(0.,33.-P[:,0]*side)*ease(650.,691.,P[:,2])
 X,Y,Z=P.T
 band=g(Z,246,6)
 P[:,0]+=(X-99*np.sign(X))*band*.042
 P[:,1]+=(Y+16.)*band*.04
 N=normfield(P,F[:,:,0])
 for lod,tri in enumerate((F[:,:,0],f[:,:,0])):
  ids,fi=np.unique(tri,return_inverse=True)
  x,y,z=P[ids].T
  tint=np.column_stack((1.-.29*ease(605,674,z)-.21*ease(167.,111.,z),np.zeros(len(x)),.34*g(z,525.,39.)))
  yield 'calves_'+str(lod),part(P[ids],fi.reshape(-1,3),85,N[ids],tint=tint,weights=W[ids]),400
def limbs(a):
 yield from arms(a)
 yield from calves(a)
