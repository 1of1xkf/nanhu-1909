"""Compare the extra surface treatment at an identical game time and camera.
Run from tools/browser.py -w 1920 -H 1080 -q 'qa&manual&start=0&q=2'.
"""
import base64,io
from PIL import Image
import numpy as np
target=R/'work/paving'
target.mkdir(parents=True,exist_ok=True)
report=ev("""()=>{
 if(!game.manual||!e.roads||!e.u.roadStrength)throw Error('Requires manual full desktop game')
 let counts={},groups=[],indoor=[],arr=e.roads.materials
 for(let m of game.data.groups){
  const ids=m.geo.attributes.pavementCode
  if(!ids)continue
  groups.push(m.name)
  if(/阅览室|食堂内|室内|大讲堂|课堂|礼堂|礼堂|图书馆|热熔|陈列馆|玻璃/.test(m.name))indoor.push(m.name)
  for(const i of ids.array)if(i)counts[i]=(counts[i]||0)+1
 }
 return {counts,groups,indoor,...e.roads,names:groups,sites:[...new Set(Object.values(arr))],cases:[]}
}""")
print('Outdoor groups',report['groups'],report['points'],'vertices',report['counts'],report['sites'],'indoor',report['indoor'])
assert report['groups']>0 and not report['indoor']
cases=[
 # x/y in metres, azimuth clockwise from north, height over terrain, pitch, hour
 ('asphalt',-445.48,-243.66,.096,1.32,-.602,8.58),
 ('asphaltWet',-445.48,-243.66,.096,1.32,-.602,8.58),
 ('tar',-125.96,-44.39,.004,1.23,-.664,9.35),
 ('brick',-551.65,170.34,.664,1.12,-.642,14.73),
 ('warmBrick',-13.239,-323.356,1.179,1.08,-.719,8.58),
 ('granite',-398.45,229.09,.723,1.19,-.749,9.32),
 ('walk',-505.917,436.83,3.113,1.36,-.582,14.51),
 ('tile',-412.16,-60.01,.059,1.08,-.697,15.32),
 ('path',6.431,492.37,.666,1.22,-.58,9.26)
]
for name,*params in cases:
 cam=ev("""a=>{
  let [x,y,yaw,h,pitch,hour,rain]=a
  s.options.timeRate=0
  game.options.weather=s.weather=rain?'rain':'sun'
  s.timeOfDay(hour); s.rain=+rain;hud.visible=false
  if(!s.cam.flying)s.cam.fly()
  const z=s.ground.nav.flightBase(x,y)
  s.cam.flyPos=[x,y,z+h];s.cam.flyFov=58;s.cam.yaw=yaw;s.cam.pitch=pitch
  s.cam.flyV=[0,0,0]
  s.tick(1/60,keysOff);s.life.jump(s)
  game.menu.instant=true
  game.render(0,keysOff,false);game.render(0,keysOff,false)
  return [s.cam.frame,e.u.roadRain.value,s.time]
 }""",params+[name.endswith('Wet')])
 pics=[]
 for switch in (0,1):
  pic=ev("""a=>{
    e.u.roadStrength.value=a;game.render(0,keysOff,false)
    return [e.canvas.toDataURL('image/png').split(',')[1],e.r.getContext().getError(),s.time]
   }""",switch)
  assert pic[1]==0 and pic[2]==cam[2]
  buf=base64.b64decode(pic[0])
  (target/(name+'-'+str(switch)+'.png')).write_bytes(buf)
  a=np.array(Image.open(io.BytesIO(buf)).convert('RGB'))
  pics.append(a)
 h,w,_=pics[0].shape
 y,x=round(.692*h),round(.5*w)
 patches=[p[y-126:y+126,x-247:x+247].astype('int16') for p in pics]
 diff=abs(patches[1]-patches[0])
 row={'name':name,'camera':cam,'px':[w,h],'region':[x-247,y-126,x+247,y+126],'meanRGB8':round(float(diff.mean()),3),'p90RGB8':round(float(np.percentile(diff,90)),2),'pixelsChanged':round(float((np.max(diff,axis=2)>0).mean()),4)}
 report['cases'].append(row)
 print(name,'mean',row['meanRGB8'],'fraction',row['pixelsChanged'],'wet',cam[1],flush=True)
report['errors']=p.errors
(target/'comparison.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
assert not p.errors and all(row['pixelsChanged']>.01 for row in report['cases'][:6])
