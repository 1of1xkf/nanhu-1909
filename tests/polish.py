"""Final inspection, use -q 'qa&manual&start=25&q=2' in tools/browser.py."""
import json,math
from pathlib import Path
out=R/'work/release'
out.mkdir(parents=True,exist_ok=True)
def screenshot(name):
 shot('release/'+name,120)
 assert ev("e.r.getContext().getError()")==0
state=ev("""()=>{
 for(let i=0;i<32;i++)s.tick(1/60,keysOff)
 game.render(0,keysOff,false)
 return {where:spots[s.location],pos:[s.player.x,s.player.y,s.player.z],cam:s.cam.frame,birds:s.swans,passes:e.reflector.rendered,level:e.u.lakeZ.value}
}""")
print('shore',state,flush=True)
screenshot('swan-shore')
assert len(state['birds'])==8
def birdview(name,x,y,z,a,b,h,fov,hour):
 camera=ev("""A=>{
  const [x,y,z,a,b,h,fov,hour]=A
  if(!s.cam.flying)s.cam.fly()
  hud.visible=false;s.timeOfDay(hour)
  s.cam.flyV=[0,0,0];s.cam.flyPos=[x,y,z];s.cam.flyFov=fov
  s.cam.yaw=Math.atan2(a-x,b-y);s.cam.pitch=Math.atan2(h-z,Math.hypot(a-x,b-y))
  s.tick(1/60,keysOff);game.menu.instant=true
  game.render(0,keysOff,false);game.render(0,keysOff,false)
  return [s.cam.frame,e.reflector.rendered,e.u.lakeZ.value]
 }""",[x,y,z,a,b,h,fov,hour])
 print(name,camera,flush=True)
 screenshot(name)
birdview('swan-lake',69.6,45.9,1.05,62.4,55.16,-.22,35,16.46)
birdview('swan-lodge',59.6,51.6,.57,57.7,58.7,-.3,26,15.91)
for name,i in [('black',2),('white',4)]:
 a,b=state['birds'][i:i+2]
 x,y=(a['x']+b['x'])/2,(a['y']+b['y'])/2
 birdview('swan-'+name,x-.61,y-4.43,.203,x,y,-.636,31,15.87)
birdview('swan-dusk',65.9,49.1,.47,58.95,57.31,-.163,29,17.92)
birdview('swan-night',64.07,52.7,.63,57.7,58.7,-.16,32,20.22)
ev("""()=>{game.enter(5);hud.visible=false;s.cam.orbit(1.27,.024);s.cam.zoom=.794;for(let i=0;i<44;i++)s.tick(1/60);s.key("Space",keysOff)}""")
frames=[]
for j in range(0,71):
 row=ev("""j=>{
  if(j)s.tick(1/60,keysOff)
  let a=s.player
  if([0,5,11,19,28,39,49,54,67].includes(j))game.render(0,keysOff,false)
  return [j,a.rise,a.jumpT,a.air,a.prep,a.land,a.jumping,a.visibleZ,a.z,s.cam.frame.pos[2]]
 }""",j)
 frames.append(row)
 if j in [0,5,11,19,28,39,49,54,67]:screenshot('jump-'+str(j))
print('Jump',max(a[1] for a in frames),max(a[4] for a in frames),max(a[5] for a in frames),frames[-1],flush=True)
assert max(a[1] for a in frames)>.68 and max(a[4] for a in frames)>.95 and max(a[5] for a in frames)>.95 and not frames[-1][6] and abs(frames[-1][7]-frames[-1][8])<.002
sprint=ev("""()=>{
 const input={...keysOff,fast:true,y:1};game.enter(5)
 for(let i=0;i<50;i++)s.tick(1/60,input)
 let start=[s.player.x,s.player.y];s.key('Space',input)
 const rows=[]
 for(let i=0;i<80;i++){
  s.tick(1/60,input)
  const a=s.player
  if((i%8)==0)game.render(0,keysOff,false)
  rows.push([a.rise,a.jumpRun,a.speed,a.step,a.air,a.land,a.jumping,a.visibleZ,a.z])
 }
 return {rows,travel:Math.hypot(s.player.x-start[0],s.player.y-start[1])}
}""")
print('Sprint',sprint['travel'],sprint['rows'][-1],flush=True)
assert max(r[0] for r in sprint['rows'])>.799 and not sprint['rows'][-1][6]
ev("()=>{game.pause();game.menu.go('character');game.render(.056)}")
def choose(text):
 p.locator('#content button').filter(has_text=text).first.click()
 ev("()=>game.render(.064)")
choose('英气')
screenshot('face-m')
choose('女生');choose('清秀')
screenshot('face-f')
choose('男生')
prefs=ev("[s.options.maleFace,s.options.femaleFace,s.costume.features]")
print('Face options',prefs,flush=True)
result=dict(state=state,frames=frames,sprint=sprint,prefs=prefs,errors=p.errors)
(out/'polish.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')
assert prefs==[3,2,3] and not p.errors
ev('()=>{game.enter(0)}')
exec((R/'tests/surfaces.py').read_text(encoding='utf8'))

