"""Inspect the same neutral pose and outfit for each sculpt."""
from pathlib import Path
from math import pi
from PIL import Image
import os,base64
stage=os.getenv('FIT','portraits')
dest=R/'work'/stage
dest.mkdir(parents=True,exist_ok=True)
def sample(name,female,j=0,angle=.142,alt=0,**kwargs):
 scale=.947 if female else 1
 param=dict(angle=pi-angle,eye=1.647*scale,h=1.619*scale,d=.844,fov=24.9,female=female,features=j,light=1,alt=alt,time=4.2,outfit=4 if female else 0)
 param.update(kwargs)
 encoded,error=ev("""s=>{
  show(s)
  return [e.canvas.toDataURL('image/jpeg',.989).split(',')[1],e.r.getContext().getError()]
 }""",param)
 assert error==0
 (dest/(name+'.jpg')).write_bytes(base64.b64decode(encoded))
for female in [False,True]:
 n='f' if female else 'm'
 for j in range(4):
  sample(n+str(j),female,j)
  sample(n+'side'+str(j),female,j,1.17)
  sample(n+'set'+str(j),female,j,.39,j,specs=j==2,blink=1 if j==3 else 0,light=.15)
print('errors',p.errors)
assert not p.errors
