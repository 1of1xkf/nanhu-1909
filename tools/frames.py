"""Contact sheets from local playtests. Arguments: movie, prefix, start, end, step, width, cols, rows."""
import cv2,sys,numpy as np, math
args=sys.argv[1:]
v=cv2.VideoCapture(args[0])
fps=v.get(cv2.CAP_PROP_FPS)
start,end,step=map(float,args[2:5])
w,cols,rows=map(int,args[5:8])
h=int(w*v.get(4)/v.get(3))
t=start
i=0
v.set(1,int(round(t*fps)))
j=int(round(t*fps))
while t<end-1e-5:
 if i%(cols*rows)==0: out=np.zeros(((h+2)*rows,w*cols,3),dtype=np.uint8)
 while j<round(t*fps):
  v.grab();j+=1
 ok,a=v.read();j+=1
 if not ok:break
 a=cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA)
 cv2.putText(a,'%02d:%04.1f'%(int(t//60),t%60),(5,16),0,.44,(0,0,0),3,cv2.LINE_AA)
 cv2.putText(a,'%02d:%04.1f'%(int(t//60),t%60),(5,16),0,.44,(245,255,255),1,cv2.LINE_AA)
 x,y=i%cols*w,i//cols%rows*(h+2)
 out[y:y+h,x:x+w]=a
 i+=1;t=start+i*step
 if i%(cols*rows)==0 or t>=end-1e-5:
  filename='%s%d.jpg'%(args[1],(i-1)//(cols*rows))
  cv2.imwrite(filename,out,[cv2.IMWRITE_JPEG_QUALITY,93]);print(filename)
