"""Sample a centre cycle of public Carnegie Mellon BVH motion, retarget for the Nanhu rig.
Download the named files from https://github.com/una-dinosauria/cmu-mocap/tree/master/data
to work/motion/ to refit an animation. Units are converted to a leg length of 86 cm.
"""
import math,json,re,os,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks
R=Path(__file__).resolve().parents[1]
M=R/'work/motion'
def decode(name):
 lines=(M/(name+'.bvh')).read_text().splitlines()
 m=lines.index('MOTION')
 d=np.array([s.split() for s in lines[m+3:] if s.strip()],float)
 dt=float(lines[m+2].split()[-1]);q=[];pos={};rot={};index=0
 for row in lines[1:m]:
  w=row.split()
  if not w:continue
  if w[0] in ('ROOT','JOINT'):q.append(w[1])
  if w[0]=='End':q.append('end')
  if w[0]=='}':q.pop()
  if w[0]=='OFFSET':offset=np.array(w[1:],float)
  if w[0]=='CHANNELS':
   n=int(w[1]);a=q[-1];b=q[-2] if len(q)>1 else None
   if n==6:pos[a]=d[:,index:index+3];index+=3;n-=3
   else:pos[a]=pos[b]+rot[b]@offset
   axes=''.join(s[0] for s in w[-3:]);r=Rotation.from_euler(axes,d[:,index:index+3],degrees=True).as_matrix()
   rot[a]=rot[b]@r if b else r
   index+=n
 assert index==d.shape[1]
 return pos,dt
def mag(x):return np.linalg.norm(x,axis=-1)
def unit(x):return x/np.maximum(mag(x)[:,None],1e-6)
def motion(name):
 p,dt=decode(name)
 scale=.863/np.mean(mag(p['RightLeg']-p['RightFoot'])+mag(p['RightLeg']-p['RightUpLeg']))
 hip=(p['RightUpLeg']+p['LeftUpLeg'])*.5
 # Filter out the pelvic sway to obtain a centreline.
 center=gaussian_filter1d(hip,22,axis=0)
 f=gaussian_filter1d(center,29,order=1,axis=0)
 f[:,1]=0;f=unit(f)
 up=np.array([0,1,0])
 right=np.cross(f,up)
 rhs=(p['RightArm']-p['LeftArm'])
 if np.median((rhs*right).sum(axis=1))<0:right*=-1
 frame=np.stack([right,f,np.broadcast_to(up,f.shape)],axis=2)
 P={k:np.einsum('ij,ijk->ik',(v-hip)*scale,frame) for k,v in p.items()}
 H=hip*scale
 return P,H,dt,((hip-center)*right).sum(axis=1)*scale
def inspect(name):
 p,h,dt,dx=motion(name)
 print(name,len(h),np.round((h[-1]-h[0]),2),round(mag(h[-1]-h[0])/(len(h)*dt),2))
 for k in ['Left','Right']:
  a=p[k+'Foot'];b=p[k+'ToeBase']
  j=find_peaks(a[:,1],distance=50,prominence=.16)[0]
  print(k,'heel',list(map(int,j)),np.round(a[j,1],2),'heel-z',np.round((a[j,2]+h[j,1]),2))
  print('toe:',list(map(int,find_peaks(-b[:,2]-h[:,1],distance=45,prominence=.03)[0])))
 print('Arm',p['RightArm'].mean(axis=0).round(3),'leg',p['RightUpLeg'].mean(axis=0).round(3))
if __name__=='__main__' and 'inspect' in sys.argv:
 for n in ['16_15','16_17','09_01','07_01']:inspect(n)

def cycle(name,start,stop,running):
 p,h,dt,s=motion(name)
 n=stop-start
 a=slice(start,stop)
 # Mirror and average one side across the midline to remove a small turning bias
 # in the capture. Retain the motion of the wrists, elbows, chest and hips.
 side=np.array([1,-1,-1])
 def mirrored(key):
  r=p['Right'+key][a];l=p['Left'+key][a]
  return (r-np.roll(l,len(r)//2,axis=0)*side)*.5
 def avg(key):
  r=p[key][a]
  return (r-np.roll(r,len(r)//2,axis=0)*side)*.5
 gt=mirrored('UpLeg')
 ft=mirrored('Foot')
 knee=mirrored('Leg')
 toe=mirrored('ToeBase')
 hand,forearm,arm=map(mirrored,('Hand','ForeArm','Arm'))
 mean=(p['RightArm'][a]+p['LeftArm'][a])*.5
 twist=(p['RightArm'][a]-p['LeftArm'][a])*.5
 g=(h[a,1]+np.roll(h[a,1],n//2))*.5
 rootZ=g-np.mean(g)
 sway=(s[a]-np.roll(s[a],n//2))*.5
 pitch=np.arctan2(toe[:,2]-ft[:,2],toe[:,1]-ft[:,1])+.397
 # For planted feet, the horizontal contact path is a world stationary line
 # at the gait's metric stride. Push off pivots around the front sole.
 u=np.arange(n)/n
 delta=ft[:,2]+g
 stance=.29 if running else .54
 h0=np.percentile(delta,8)
 z=np.maximum(0,delta-h0)
 z[z<.01]=0
 footX=np.clip(ft[:,0],.045,.135)
 tilt=np.arctan2(gt[:,2],gt[:,0])
 hipYaw=np.arctan2(gt[:,1],gt[:,0])
 chestYaw=np.arctan2(twist[:,1],twist[:,0])
 chestRoll=np.arctan2(twist[:,2],twist[:,0])
 chestPitch=np.arctan2(mean[:,1],mean[:,2])
 def direction(v,length):return unit(v)*length
 # Measure relative to the moving shoulder, and retarget the arm lengths.
 v=direction(forearm-arm,.301)
 w=direction(hand-forearm,.266)
 if not running:
  v[:,1]=np.clip((v[:,1]-np.mean(v[:,1]))*1.65-.03,-.166,.166)
  v=direction(v,.301)
 data=np.column_stack([rootZ,sway,hipYaw,tilt,chestYaw,chestRoll,chestPitch,footX,ft[:,1],z,pitch,knee[:,0],knee[:,1],v,w])
 data=gaussian_filter1d(data,sigma=n*.016,mode='wrap',axis=0)
 # Re-centre the frame around a practical straight-ahead neutral.
 for i in [2,3,4,5]:data[:,i]-=np.mean(data[:,i])
 data[:,6]-=np.mean(data[:,6])-(.235 if running else .064)
 data[:,6]=np.clip(data[:,6],0,.34)
 stride=mag(h[stop]-h[start])
 print(name,'stride',round(stride,3),'time',round(n*dt,3))
 return dict(duration=round(n*dt,4),stride=round(stride,4),poses=data.round(5).tolist())
if __name__=='__main__' and 'inspect' not in sys.argv:
 obj={'walk':cycle('16_15',200,342,False),'run':cycle('09_01',34,123,True)}
 (R/'src/data_gait.js').write_text('// Retargeted cycles. Carnegie Mellon Graphics Lab motion capture. NSF #0196217.\nexport default '+json.dumps(obj,separators=(',',':'))+'\n',encoding='utf8')
