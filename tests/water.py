"""Compare projected cached reflections with redraws of the exact same game tick."""
import base64,cv2
import os
import numpy as np
n=0
rows=[]
for location,quarter in [(1,0),(2,0),(9,1),(13,1),(21,1),(6,0),(24,1)]:
 ev('i=>game.enter(i)',location)
 ev('''spin=>{window.stepTest=()=>game.render(1/60,{...keysOff,y:spin?0:1,orbitX:spin?.54:0})
 window.mapTest={};window.readPixels=()=>e.canvas.toDataURL("image/png").split(",")[1]
 for(let i=0;i<130;i++)stepTest()}''',quarter)
 for name in ['one','two','three']:
  pair=ev('''()=>{
   for(let i=0;i<9;i++)stepTest()
   let ok=false
   for(let k=0;k<12;k++){
    const last=e.reflector.rendered
    stepTest()
    if(last===e.reflector.rendered&&e.u.lakeImage.value){ok=true;break}
   }
   let old=readPixels(),age=s.time-e.reflector.last,polish=e.u.polish.value,level=e.u.lakeZ.value
   e.reflector.debugFull=true;e.lastMirror=null
   e.draw(s.cam.frame,s.time)
   e.reflector.debugFull=false
   return [old,readPixels(),ok,age,polish,level,e.r.getContext().getError()]
  }''')
  x,y=[cv2.imdecode(np.frombuffer(base64.b64decode(img),np.uint8),cv2.IMREAD_COLOR) for img in pair[:2]]
  diff=cv2.absdiff(x,y)
  change=diff.max(-1)
  pct=float((change>16).mean())*100
  rows.append([location,name,pair[2],round(pair[3],3),pair[4],round(pair[5],2),round(float(diff.mean()),4),round(pct,4),int(change.max()),pair[6]])
  if name=='one' or pct>.6:
   (R/'work'/('cache-'+str(location)+'-'+name+'.jpg')).write_bytes(cv2.imencode('.jpg',np.hstack([x,y,cv2.convertScaleAbs(diff,alpha=4)]),[cv2.IMWRITE_JPEG_QUALITY,94])[1].tobytes())
 print(location,*[r[2:] for r in rows[-3:]],flush=True)
(R/'work'/('water-'+os.getenv('LABEL','default')+'.json')).write_text(json.dumps(rows,indent=1),encoding='utf8')
assert all(row[-1]==0 for row in rows) and not p.errors

