"""Camera list executed by hero_views.py. No post-processing. 
Examples from root: python tests/hero_views.py live male index.html tests/hero_gallery.py 1440 1100 1
"""
from pathlib import Path
updated=ev("typeof e.u.groomHelmet==='object'")
for f in [False,True]:
 k='f' if f else 'm'
 def take(name,**kwargs):
  defaults=dict(reset=True,female=f,spot=5,hour=10.71)
  return shot(k+'-'+name,**(defaults|kwargs))
 take('portrait',center=1.626,a=pi+.456,d=.821,fov=24.)
 take('front',center=1.461,a=pi-.39,d=1.24,fov=31.1)
 take('walk',a=.035,d=3.36,fov=34.4,center=.939,lift=.235,hour=15.1,keys={'y':1,'walk':True},frames=59)
 take('run',a=pi-.51,d=3.18,fov=36.8,center=.95,lift=.15,hour=15.,keys={'y':1,'fast':True},frames=68)
 take('pack',a=.51,d=1.83,fov=29,center=1.25,lift=.041,hour=14.2,keys={'y':1,'walk':True},frames=45)
 take('helmet',spot=1,a=pi+.53,d=1.43,fov=31.,center=1.477,lift=.058,hour=9.12,keys={'y':1},frames=62)
 take('cycle',spot=6,a=pi-.94,d=3.1,fov=39,center=.963,lift=.031,hour=8.32,keys={'y':1},frames=109)
 take('glasses',a=pi-.21,d=.868,fov=25.1,center=1.646,specs=True,alt=1,face=1,style=5,outfit=6)
 take('dining',spot=16,a=pi-.47,d=1.681,fov=33,center=1.395,hour=12.08,style=4,face=2,alt=2)
 take('lecture',spot=15,a=pi+.277,d=1.37,fov=30.3,center=1.467,hour=8.61,specs=True,style=1,face=3,alt=3)
 if not updated:continue
 take('school',spot=0,follow=True,frames=100,hour=15.43,keys={'y':1,'walk':True})
 take('profile',center=1.639,a=pi-1.39,d=.76,fov=25)
 take('near',a=pi+.23,d=.646,fov=26.1,center=1.631)
 take('eyes',a=pi+.168,d=.589,fov=16.4,center=1.652)
 take('blink',a=pi+.168,d=.589,fov=16.4,center=1.652,blink=1.)
 take('shoes',a=1.9,d=1.28,fov=27.,center=.225,lift=.102,hour=14.7,keys={'y':1,'walk':True},frames=60)
 take('cloud',a=pi-.43,d=1.26,fov=31.7,center=1.484,weather='cloud',hour=13.16,spot=5,style=3,alt=2,face=3,outfit=3)
 take('rain',a=pi+.34,d=1.5,fov=32.5,center=1.441,weather='rain',hour=14.3,spot=0,style=5,alt=3,face=1,outfit=2,frames=185)
 take('night',a=pi-.27,d=1.47,fov=34.,center=1.459,weather='sun',hour=20.57,spot=0,alt=0,style=0,specs=True,frames=170)
 take('shore',a=.57,d=3.21,fov=37.,center=.96,lift=.188,spot=2,hour=17.21,style=0,frames=128,keys={'y':1,'fast':True})
 take('rider',spot=1,hour=9.37,follow=True,frames=140,keys={'y':1,'fast':True})
 take('reading',spot=20,hour=16.91,a=pi+.34,d=1.8,fov=33.,center=1.312,lift=.066,style=1,alt=3,face=1)
 for i in range(4):
  take('cap'+str(i),spot=1,a=pi-(1.29 if i%2 else .76),d=1.23,fov=32.1,center=1.465,lift=.05,hour=8.69,style=(i*2+1)%7,alt=i,face=i,specs=True,keys={'y':1},frames=82)
  take('caprear'+str(i),spot=1,a=.56,d=1.37,fov=32.,center=1.43,lift=.054,hour=15.12,alt=i,face=i,style=i,specs=True,keys={'y':1},frames=146)
  take('cut'+str(i),a=pi+.386,d=.902,fov=27.7,center=1.631,lift=.024,alt=i,face=i,style=3,outfit=i)
 for i in range(7):
  for back in [False,True]:
   take(('back' if back else 'look')+str(i),spot=5,a=.401 if back else pi-.342,d=3.48,center=.926,fov=32.1,lift=.21,hour=14.88,style=i,alt=(0,1,2,3,0,1,2)[i],outfit=(0,4,2,3,6,1,3)[i],bag=i not in (2,6),specs=i in (4,5),face=i%4,keys={'y':1,'walk':True},frames=41)
if updated:
 exec(Path('tests/hero_hands.py').read_text(encoding='utf8'))
print("gallery",len(session.records),"updated",updated,flush=True)
