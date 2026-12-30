"""Page through QA captures without resizing the originals."""
import sys,math,pathlib
from PIL import Image,ImageDraw
dest,w,n,*paths=sys.argv[1:]
w,n=int(w),int(n)
def read(fn):
 p=pathlib.Path(fn)
 im=Image.open(p);h=round(im.height*w/im.width)
 im=im.resize((w,h),Image.Resampling.LANCZOS).convert('RGB')
 dr=ImageDraw.Draw(im)
 dr.rectangle((0,0,min(w,len(p.stem)*7+6),16),fill='#181e22')
 dr.text((2,1),p.stem,fill='#ffffff')
 return im
ims=list(map(read,paths))
h=max(i.height for i in ims)
o=Image.new('RGB',(w*n,h*math.ceil(len(ims)/n)),'#161a1c')
for j,a in enumerate(ims):o.paste(a,(j%n*w,j//n*h))
o.save(dest,quality=94)
