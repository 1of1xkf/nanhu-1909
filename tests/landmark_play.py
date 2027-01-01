"""Offline controls and live meshes. Launch through tools/browser.py with
-q 'qa&manual&start=0&q=1'. Output is written to work/site-replay/.
"""
from pathlib import Path
import json,math
folder=R/'work/site-replay'
folder.mkdir(parents=True,exist_ok=True)
result={}
def save(key,value):
 result[key]=value
 (folder/'live.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
 print(key,str(value)[:210],flush=True)
wait(640)
meta=ev("""()=>({changes:game.data.changes,lamps:game.data.siteLampCount,
 names:spots.slice(-4).map(a=>a.name),quality:game.options.quality,touch:game.touch,
 lite:e.lite,shader:e.r.getContext().getError()})""")
save('site',meta)
assert meta['changes']['badge']['english']==36 and meta['shader']==0
assert meta['names']==['不显山','同功亭','图书馆南侧','东门校徽']
if not meta['touch']:
 key('n')
 p.wait_for_function("game.paused&&game.menu.section==='travel'")
 place=p.locator('#content').get_by_text('东门校徽',exact=True).first
 place.scroll_into_view_if_needed(timeout=5000)
 place.click(timeout=4000)
 p.wait_for_function("s.location===29&&!game.paused")
save('clock',ev("""()=>{
 const {position:a,site:m}=e.directory.find(r=>r.g.name==='图书馆·钟盘').g.geo.attributes
 const parts=[]
 for(let i=0;i<m.count;i++)if(m.array[i]===482||m.array[i]===483)parts.push(i)
 if(parts.length!==64)throw Error('clock layout')
 const entries=[]
 for(const h of [0,7.999,8,10.25,12,15.52,16.999,17,20.75,23.999,0]){
  s.timeOfDay(h);game.render(0,keysOff,false)
  let maxAngle=0
  for(let k=0;k<64;k+=8){
   const i=parts[k]
   let y=0,z=0
   for(let j=i+4;j<i+8;j++){y+=a.getY(j)-108.88;z+=a.getZ(j)-45.64}
   const angle=Math.atan2(y*(a.getX(i)<-128.53?-1:1),z)
   const delta=angle-h*Math.PI*2/(k%16?1:12)
   maxAngle=Math.max(maxAngle,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))*180/Math.PI)
  }
  const lamp=h<8||h>=17,lit=parts.filter(i=>m.array[i]===483).length
  if(lit!==(lamp?32:0)||maxAngle>.115)throw Error('clock '+[h,maxAngle,lit])
  entries.push({hour:h,lit:!!lit,maxErrorDegrees:+maxAngle.toFixed(3)})
 }
 return entries
}"""))
save('daisies',ev("""()=>{
 const flowers=e.forest.filter(r=>r.o.name.startsWith('不显山·黄花'))
 if(flowers.length!==2)throw Error('flower batches')
 const seen=[]
 for(let i of [26,27,29,26]){
  game.enter(i);hud.firstKeys=null
  for(let j=0;j<15;j++)s.tick(1/60,keysOff)
  game.render(.01,keysOff,false)
  const counts=flowers.map(r=>r.coords.length/8),n=counts[0]+counts[1]
  if(n!==(i===29?0:game.data.cfg.inst['不显山·黄花'].length/8))throw Error('flowers lost')
  if(i===26&&!counts[0])throw Error('petals missing')
  if(i===27&&!counts[1])throw Error('far group missing')
  seen.push([i,...counts])
 }
 return seen
}"""))
save('uphill',ev("""()=>{
 game.enter(26);hud.firstKeys=null
 const pts=[[-205.91,-373.08],[-205.12,-377.06],[-204.54,-382.12],
 [-201.82,-387.2],[-199.28,-393.75],[-195.84,-398.88],[-193.09,-401.61],
 [-190.21,-406.81],[-187.74,-409.63],[-187.,-411.4],[-187,-421.85],[-187.,-425.93]]
 const p=s.player,start=p.z,controls={...keysOff,y:1,walk:true}
 let n=0,high=0,last=p.z,peak=0,dt=1/60
 for(const [x,y]of pts){
  let i=0
  while(Math.hypot(x-p.x,y-p.y)>.155&&i<660){
   s.cam.yaw=Math.atan2(x-p.x,y-p.y)
   s.tick(dt,controls);i++;n++
   if(n%16===0)game.render(dt,keysOff,false)
   if(!Number.isFinite(s.ground.valid(p.x,p.y,p.z)))throw Error('floor')
   if(!s.cam.frame.pos.every(Number.isFinite))throw Error('camera')
   peak=Math.max(peak,Math.abs(p.z-last));last=p.z;high=Math.max(high,p.z)
  }
  if(i>=660)throw Error('stuck: '+[x,y,p.x,p.y,p.z])
 }
 game.render(dt,keysOff,false)
 if(high-start<5||peak>.19)throw Error('terrain')
 return {frames:n,start,high,peakStep:peak,exit:[p.x,p.y,p.z]}
}"""))
save('crossings',ev("""()=>{
 const rot=Math.PI*52.5/180,c=Math.cos(rot),d=Math.sin(rot)
 const xy=(x,y)=>({x:338.51+c*x-d*y,y:-162.665+d*x+c*y})
 const X=(x,y)=>(x-338.51)*c+(y+162.665)*d,Y=(x,y)=>(y+162.665)*c-(x-338.51)*d
 const buf=piece=>e.directory.find(q=>q.g.name==='东门安保·'+piece).g.geo.attributes.position.array
 const arms=buf('感应抬杆'),wings=buf('行人闸翼')
 const records=[]
 for(const [u,type]of [[18.234,null],[-19.258,null],[10.66,'car'],[-14.22,'ebike']]){
  game.enter(29,{...xy(u,type?-24.51:-12.47),hour:9.22,yaw:-rot,pitch:-.145})
  hud.firstKeys=null
  if(type){
   const v=s.traffic.add(type,s.player.x,s.player.y,s.player.yaw,null,1)
   if(!v)throw Error('failed to mount')
   v.rider=true;v.fit=1;v.bank=0;s.vehicle=v;s.mode=v.bike?'ride':'drive'
   s.traffic.queryAround(s.focus);s.cam.reset(v.yaw,-.17,0)
  }
  const advance={...keysOff,y:1}
  let entered=false,peak=0,q=s.focus,temp=0,floor
  for(let j=-60;j<540;j++){
   s.tick(1/60,j<0?keysOff:advance)
   q=s.focus;floor=Y(q.x,q.y)
   if(j%5===0)game.render(1/60,keysOff,false)
   if(!Number.isFinite(s.ground.valid(q.x,q.y,q.z))||!s.cam.frame.pos.every(isFinite)||q.bump>.01)throw Error('impeded '+u)
   if(Math.abs(floor+(type?10.1:5.522))<(type?2.4:.41)){
    const a=type?arms:wings
    let extent=-Infinity
    for(let k=0;k<a.length;k+=3){
     const x=X(a[k],a[k+1])
     if(type?x*u<=0:Math.abs(x-u)>.53)continue
     extent=Math.max(extent,type?a[k+2]+2.9506:Y(a[k],a[k+1])+5.522)
    }
    if(extent<(type?4.15:.61))throw Error('late opening '+[type,u,floor,extent])
    peak=Math.max(peak,extent);entered=true;temp++
   }
   if(floor>3.1)break
  }
  if(!entered||floor<3.1)throw Error('crossing '+u)
  records.push({lane:u,type:type||'walk',framesInOpening:temp,extent:peak,end:floor})
 }
 return records
}"""))
save('lixing',ev("""()=>{
 const details=game.data.changes.lixing
 if(details?.treads!==32||details.inscription.length!==3)throw Error('west wing data')
 const rot=-27*Math.PI/180,c=Math.cos(rot),d=Math.sin(rot)
 const xy=(a,b)=>({x:-595+a*c-b*d,y:-617+a*d+b*c})
 const route=[[101.1,49.28],[109.76,49.28],[109.76,37.66],[108.96,37.66],
              [108.96,49.28],[101.09,49.28],[101.09,36.62],[104.2,34.7]]
 game.enter(0,{...xy(101.1,36.74),hour:14.51,yaw:-rot,pitch:-.1})
 hud.firstKeys=null
 const hero=s.player,z0=hero.z,advance={...keysOff,y:1,walk:true}
 let n=0,high=z0,peak=0,reached=[]
 for(const [a,b]of route){
  const {x,y}=xy(a,b)
  let i=0
  while(Math.hypot(hero.x-x,hero.y-y)>.123&&i<580){
   const z=hero.z
   s.cam.yaw=Math.atan2(x-hero.x,y-hero.y)
   s.tick(1/60,advance);i++;n++
   if(n%32===0)game.render(1/60,keysOff,false)
   if(s.mode!=='walk'||!Number.isFinite(s.ground.valid(hero.x,hero.y,hero.z))||!s.cam.frame.pos.every(Number.isFinite))throw Error('west stair support')
   high=Math.max(high,hero.z)
   peak=Math.max(peak,Math.abs(z-hero.z))
  }
  if(i>=580)throw Error('stair obstruction '+[a,b,hero.x,hero.y,hero.z])
  reached.push(+hero.z.toFixed(4))
 }
 if(high-z0<4.95||Math.abs(hero.z-z0)>.13||peak>.18)throw Error('uneven landing '+[z0,high,hero.z,peak])
 s.timeOfDay(19.45)
 game.render(1/60,keysOff,false)
 return {frames:n,rise:high-z0,peakStep:peak,reached,extraTriangles:details.added-details.removed}
}"""))
save('gl',ev('()=>e.r.getContext().getError()'))
assert result['gl']==0 and not p.errors
