// Scheduled, area-based pedestrian simulation. Far journeys are parametric:
// no per-person updates outside nearby road cells or indoors on other floors.
import strips from './data_walk.js'
import {sin,cos,PI,TAU,rand,min,max,abs,hypot,atan2,sq,damp,mix,turn,wrap,clamp,smooth,sat,offset,sqrt} from './kit.js'
import {dist2,onBody,bodyGap} from './ground.js'
import {stride} from './rig.js'
import {outfits} from './people.js'
const zoneKey=(x,y)=>Math.floor(x/54)*10001+Math.floor(y/54)
const bin=(x,y)=>Math.floor(x/2.6)*65537+Math.floor(y/2.6)
const inc=[-65538,-65537,-65536,-1,0,1,65536,65537,65538]
const step=(x,y,r)=>x+clamp(y-x,-r,r)
const curve=(a,b,h)=>smooth(a-.9,a,h)*smooth(b+.9,b,h)
const nullX=-12345
const away={x:nullX,y:nullX,z:-9999,yaw:0}
export function schedule(hour){
 const sunrise=curve(6.83,20.41,hour),study=curve(7.99,21.43,hour)
 const morning=curve(7.27,8.043,hour)
 const slot=(h,end)=>smooth(h-.44,h+.09,hour)*smooth(end+.29,end-.017,hour)
 const lecture=max(slot(8,9.56),slot(9.94,11.61)*.81,slot(14,15.52)*.92,slot(15.88,17.55)*.74,slot(19,20.53)*.44)
 const meals=max(curve(7.05,7.54,hour)*.51,curve(11.53,12.51,hour),curve(17.5,18.54,hour)*.88)
 let sessions=max(morning,curve(9.53,10.12,hour)*.77,curve(13.51,14.0,hour)*.84,curve(15.43,16.22,hour)*.93)
 let evening=curve(16.51,19.39,hour)
 return {
  road:.096+.51*sunrise+.19*sessions+.177*meals,
  class:.055+.29*sunrise+.615*sessions,
  library:.063+.29*sunrise+.33*study+.14*sessions,
  arrival:.12+.39*sunrise+.26*study+.19*sessions,
  dining:.04+.247*sunrise+.71*meals,
  lake:.136+.209*sunrise+.55*evening+.15*morning,
  dorm:.136+.276*sunrise+.191*morning+.32*meals+.17*evening,
  track:.043+.123*sunrise+.3*morning+.679*evening,
  play:.033+.24*sunrise+.262*morning+.45*evening,
  seat:.05+.26*sunrise+.18*evening,
  lecture:.008+lecture*.207+study*.025,
  teacher:lecture>.28?1:0,
  lunch:.002+.096*meals+.024*sunrise,
  stand:.0006+.0031*sunrise+.0112*evening+.003*morning,
  visitor:.71*curve(9.38,16.5,hour),
  reading:.017+.389*study-.168*meals,
  museum:.011+.58*curve(9.38,16.5,hour),
  cross:.15+.48*sunrise+.29*sessions
 }
}
function lane(data){
 const [type,loop,density,raw]=data
 const n=raw.length/3
 let d=0,x=0,y=0,z=0
 const a=new Float64Array(n*4)
 const bins=new Set()
 for(let i=0;i<n;i++){
  let u=raw[3*i],v=raw[3*i+1]
  x+=u;y+=v;z+=raw[3*i+2]
  if(i)d+=hypot(u,v)*.001
  a[4*i]=x*.001;a[4*i+1]=y*.001;a[4*i+2]=z*.001;a[4*i+3]=d
  bins.add(zoneKey(x*.001,y*.001))
 }
 return {type,loop,density,a,d,bins,n,agents:[],id:0}
}
function at(path,s,direction,target){
 const {n,d,a}=path
 s=clamp(s,0,d)
 let j=clamp(Math.floor(s/d*(n-1)),0,n-2)
 while(j<n-2&&a[j*4+7]<s)j++
 while(j>0&&a[j*4+3]>s)j--
 const k=j*4,h=(s-a[k+3])/(a[k+7]-a[k+3]||1)
 target.x=mix(a[k],a[k+4],h)
 target.y=mix(a[k+1],a[k+5],h)
 target.z=mix(a[k+2],a[k+6],h)
 const u=max(0,k-4),v=min((n-1)*4,k+8)
 target.yaw=atan2(direction*(a[v]-a[u]),direction*(a[v+1]-a[u+1]))
 return target
}
const title={arrival:13,road:22.6,play:26,class:16.5,dining:11.1,library:18.5,dorm:22,lake:16.2,track:33,cross:24,museum:18}
const same=()=>({})
function variety(a,r,kind){
 const role=r()
 const athlete=kind==='track'||kind==='team'
 a.role=athlete?r()>.65?'runner':'summer':role<.035?'worker':role<.093?'teacher':role<.129?'coat':role<.695?'student':'summer'
 const young=a.role==='student'||a.role==='summer'||athlete
 a.female=young&&r()<.48
 a.scale=(a.female?.935:1)*(.954+r()*.087)
 a.bag=!athlete&&young&&kind!=='reading'&&kind!=='seat'&&r()<(kind==='dining'?.29:.647)
 a.alt=r()<.465;a.specs=a.role!=='runner'&&r()<.282
 a.skin=.07+r()*.9
 const idx=r()*16|0
 a.outfit=idx
 const choose=()=>outfits[r()*16|0]
 const top=a.role==='worker'?outfits[6]:!young?outfits[[0,3,6,9,15][r()*5|0]]:outfits[idx]
 a.palette=[top[0].map(v=>min(1,v*(.89+.19*r()))),choose()[1],choose()[2],choose()[3],choose()[4]]
 a.step=r();a.speed=0;a.move=0;a.stair=0;a.clock=13*r();a.time=a.clock
 a.look=0;a.mood=r();a.chat=0;a.passed=0;a.wait=0
 a.x=nullX;a.y=nullX;a.z=0;a.yaw=0
 a.loiter=0;a.seed=r()*7.8;a.alerted=0;a.away=0
 const group=abs(sin(a.seed*17.32))
 a.alt=(a.alt?1:0)+(group<.525?2:0)
 if(!young&&a.role!=='worker'&&sin(a.seed*28.05)>.37){a.female=true;a.scale*=.936}
 if(!athlete&&a.role==='student'&&cos(a.clock*10.9)>.56)a.role='pullover'
 if(athlete&&a.role==='summer'&&a.mood<.629)a.role='kit'
 a.face=sin(a.seed*21.37+a.mood*12.92)
 const habit=.5+.5*sin(a.seed*14.75)
 if(!athlete&&kind!=='reading'){
  if(habit<(kind==='dining'?.143:.02)&&kind!=='seat')a.accessory='cup'
  else if(habit>(kind==='seat'?.69:.967))a.accessory='phone'
  else if((a.role==='teacher'||kind==='class')&&habit>.388&&habit<.725)a.accessory='notes'
 }
 return a
}
const local=(x,y,r=0)=>({x,y,yaw:r})
const walkDate=(h)=>Math.floor(h*10)
export class Life{
 constructor(g,t){
  this.g=g;this.traffic=t;this.r=rand(51788)
  this.zones=new Map();this.all=[];this.paths=[]
  this.scan=0;this.near=[];this.neighbors=new Map();this.last={x:nullX,y:nullX}
  this.stay=0;this.phase=0;this.hour=0;this.alertAt=null
  for(let item of strips)this.flow(lane(item))
  this.rest();this.gatherings();this.campus()
 }
 bind(a){a.id=this.all.length;this.all.push(a);return a}
 include(key,entity){
  let list=this.zones.get(key)
  if(!list){list=[];this.zones.set(key,list)}
  list.push(entity)
 }
 flow(path){
  const {d,density,type}=path,r=this.r
  const track=type==='track'
  const count=Math.floor(d*density/title[type]+r()+.17)
  if(count<1)return
  this.paths.push(path)
  for(let key of path.bins)this.include(key,path)
  let shift=r()
  for(let i=0;i<count;i++){
   const agent=this.bind(variety({kind:type,path},r,type))
   const run=track||type==='lake'&&r()<.169||type==='road'&&r()<.081
   agent.rate=run?2.47+1.46*r():1.03+.63*r()
   agent.dir=track?1:(i%2?-1:1)
   agent.d=(i+shift+r()*.29)%count*d/count
   agent.preference=track?0:r()*.49-.141
   agent.drift=0;agent.start=0;agent.still=0
   path.agents.push(agent)
  }
 }
 rest(){
  const r=this.r
  for(let seat of this.g.benches){
   let kind=seat.study?'reading':'seat',a=this.bind(variety({kind,seat},r,kind))
   const [x,y]=offset(seat,seat.study?0:(r()-.5)*.32,.012)
   Object.assign(a,{x,y,seated:seat,table:seat.study,z:seat.z+.006,yaw:seat.yaw,study:seat.study,read:seat.study?.912:.06,sit:true,seatH:(seat.h+.079)/a.scale,seatY:.014,still:true})
   this.include(zoneKey(a.x,a.y),a)
  }
 }
 campus(){
  const r=rand(735201)
  for(const seat of this.g.indoor){
   const kind=seat.activity
   const a=this.bind(variety({kind,seat},r,'reading'))
   const [x,y]=offset(seat,0,.009)
   Object.assign(a,{x,y,z:seat.z+.003,yaw:seat.yaw,study:seat.study,read:seat.study?.651:.058,
    sit:true,seatH:(seat.h+.083)/a.scale,seatY:.016,still:true,insideScene:true,
    desk:kind,table:!!(seat.study||seat.eat),eat:seat.eat?1:0,seated:seat})
   if(kind==='lecture'&&a.role!=='summer'&&a.role!=='student'&&a.role!=='pullover')a.role='student'
   if(kind==='stand'&&a.mood<.025&&r()>.36)a.role='runner'
   this.include(zoneKey(x,y),a)
  }
  // A lecturer on the podium and visitors stopping to look at the exhibits.
  const at=(x,y,z,yaw,kind)=>{
   const origin=this.g.nav.ground(x,y)+z,h=this.g.valid(x,y,origin)
   if(!Number.isFinite(h)||abs(h-origin)>.441)return
   const a=this.bind(variety({kind},r,'reading'))
   Object.assign(a,{x,y,z:h+.01,yaw,still:true,insideScene:true})
   if(kind==='teacher'){
    Object.assign(a,{mood:.11,role:'teacher',teaching:true,specs:true,bag:false,accessory:null,outfit:3,scale:a.female?.945:1.01})
   }else Object.assign(a,{visiting:true,mood:r()*.97,bag:r()>.341,talk:r()>.7,slot:1})
   this.include(zoneKey(x,y),a)
  }
  for(let p of [[-300.01,30.51,.587,-1.7],[-300.14,30.95,4.608,-1.67],[-280.07,27.66,4.608,-1.28],[-259.45,30.8,4.608,-1.615]])at(...p,'teacher')
  for(let [x,y,yaw] of [[322.67,510.64,2.617],[323.54,510.44,2.8],[330.47,509.49,2.755],[336.47,510.46,3.17],[339.88,509.12,3.56],[343.553,507.71,4.19],[347.61,501.63,4.41],[351.98,498.47,5.07],[363.15,511.43,1.414],[363.88,511.74,1.33],[378.019,512.65,2.02],[383.27,495.51,2.19],[367.07,484.36,2.94],[391.84,518.64,3.051],[395.61,519.27,3.334],[308.51,522.51,2.2],[305.113,527.84,2.37],[301.83,545.46,2.917]])at(x,y,5.45,yaw,'visitor')
 }
 group(x,y,n,kind='class',h=null){
  const r=this.r
  for(let j=0;j<10;j++){
   const t=j*2.4,w=j*.51,a=x+w*sin(t),b=y+w*cos(t),yaw=r()*TAU
   let places=[]
   for(let i=0;i<n;i++){
    const theta=yaw+TAU*i/n+(r()-.5)*.216
    const u=a+(.646+r()*.16)*sin(theta),v=b+(.65+r()*.15)*cos(theta)
    const z=this.g.valid(u,v,h)
    if(!Number.isFinite(z)||abs(z-(h??z))>.55||this.traffic.parked.some(q=>abs(q.z-z)<1.6&&onBody(q,u,v,.534)))break
    places.push([u,v,z,theta+PI])
   }
   if(places.length!==n||max(...places.map(p=>p[2]))-min(...places.map(p=>p[2]))>.204)continue
   const gate=r()*.941
   for(let i=0;i<n;i++){
    let [x,y,z,yaw]=places[i]
    const q=this.bind(variety({kind},r,kind))
    Object.assign(q,{x,y,z:z+this.g.lift(x,y,z),yaw,still:true,talk:true,mood:gate,slot:i})
    this.include(zoneKey(x,y),q)
   }
   return
  }
 }
 gatherings(){
  for(let [u,v,n] of [[-39.82,6,2],[-39.4,-8.74,3],[-31,13.2,3],[-32,-12.2,2],[-27.3,5.86,2],[-22,9.1,3],[-18,-8.74,2],[-7.8,8,3],[1.1,-3.3,2],[14.5,-4.5,3]]){
   this.group(-144.675+.8*u+.6*v,207.023-.6*u+.8*v,n,'arrival')
  }
  for(let p of [[-345,26,3],[-351,14,2],[-341,37,2],[-423,-81,3],[-406,-99,2],[-376,-84,2],[-240,-101,3],[-199,44,2],[-116,-47,3],[-142,-95,2],[-198,-99,2],[-238,46,2],[107,365,3],[219,71,2],[277,170,3],[153,-33,2],[120,-20,3]])this.group(...p)
  for(let p of [[-469,-292,3],[-461,-300,2],[-471,-278,3],[-479,-286,2],[-470,-317,3],[-553,-44,2],[-542,-32,4],[-475,176,2],[-472,163,3],[-466,184,3],[-571,-38,2],[-574,-44,3],[-468,201,3],[-504,-276,2]])this.group(...p,'dining')
  for(let p of [[45,-18,2],[52,3,2],[70.1,23,3],[85.7,42,3],[92.1,41,2],[118,79,2],[-54,-6,2],[-61,-5,2],[-65,-1,2],[-119,45,2],[-130,46,2],[-131,94,2],[-116,50,3],[-109,113,2],[21,-45,3],[101,13,2]])this.group(...p,'lake')
  for(let p of [[-23,571,2],[-34,593,3],[-37,628,2],[9,626,3],[-317,509,2],[-466,542,3],[-164,666,3],[-181,662,2],[-211,654,2],[-520,353,3]])this.group(...p,'play')
  for(let p of [[328,519,2],[316,512,3],[295,566,2],[313,539,2],[330,489,2]])this.group(...p,'museum')
  for(let p of this.traffic.stops){
   const [x,y]=offset(p,5.27,-2.72)
   this.group(x,y,2,'road')
  }
 }
 release(a){
  if(a.seat&&a.seat.taken===a)a.seat.taken=false
  a.rendering=false;a.stamp=this.phase
 }
 rejoin(a,now){
  if(!a.path)return
  const path=a.path
  let f=(now-(a.stamp||0))*a.rate+a.d
  if(!path.loop){
   f=(a.dir>0?a.d:path.d*2-a.d)+(now-(a.stamp||0))*a.rate
   f%=path.d*2;a.d=f>path.d?2*path.d-f:f;a.dir=f>path.d?-1:1
  }else a.d=f%path.d
  a.stamp=now
  at(path,a.d,a.dir,a)
  a.ground=a.z;a.z+=this.g.lift(a.x,a.y,a.z)
  a.speed=a.rate;a.move=1;a.drift=0;a.wait=0;a.still=0;a.away=0
 }
 jump(s){
  for(let a of this.near)this.release(a)
  this.near=[];this.last={x:nullX,y:nullX};this.scan=0;this.phase=s.time
  this.refresh(s)
  for(let a of this.near)this.animate(a,0,s)
 }
 refresh(s){
  const p=s.observer
  const hour=s.hour,allow=this.weights=schedule(hour),r=141
  const level=s.options.density??1
  const weather=s.weather==='rain'?.682:1
  const per=s.options.quality===0?119:s.options.quality===2?248:192
  this.last={x:p.x,y:p.y,z:p.z}
  this.hour=hour;this.scan=.482
  let list=[],seen=++this.stay
  const consider=a=>{
   if(a.seat&&a.seat.taken&&a.seat.taken!==a)return
   const kind=a.kind
   let prob=min(.982,allow[kind]*level*(a.study||a.sit||a.insideScene||kind==='dining'?1:weather))
   if(a.insideScene&&!s.cam.flying){
    if(abs(a.z-p.z)>(kind==='stand'?12.86:kind==='visitor'?6.58:2.66))return
    if(dist2(p,a)>sq(kind==='stand'?92:kind==='lecture'?39:54))return
   }
   if(a.mood>prob&&(!a.rendering||a.mood>prob+min(.036,prob*.11)))return
   if(!a.rendering)this.rejoin(a,this.phase)
   const d=dist2(p,a)
   if(d>sq(r)||abs(a.z-p.z)>(s.cam.flying?240:a.study?5.36:16))return
   if(!a.rendering){
    if(d<sq(s.vehicle?2.21:.865)&&!a.sit)return
    if(!a.sit&&this.traffic.near.some(v=>abs(a.z-v.z)<1.54&&onBody(v,a.x,a.y,.355)))return
   }
   a.rank=d+(a.study?58:0)+sq(p.z-a.z)*3.6
   list.push(a)
  }
  for(let x=Math.floor((p.x-r)/54);x<=Math.floor((p.x+r)/54);x++)
  for(let y=Math.floor((p.y-r)/54);y<=Math.floor((p.y+r)/54);y++){
   let a=this.zones.get(x*10001+y)
   if(!a)continue
   for(let q of a){
    if(q.visited===seen)continue
    q.visited=seen
    if(q.agents){
     for(let a of q.agents)consider(a)
    }else consider(q)
   }
  }
  list.sort((a,b)=>a.rank-b.rank)
  if(list.length>per)list.length=per
  for(let a of list){
   a.now=seen
   if(a.seat)a.seat.taken=a
   if(!a.rendering)a.cool=0
   a.rendering=true
  }
  for(let a of this.near)if(a.now!==seen)this.release(a)
  this.near=list
 }
 alert(v){this.alertAt={x:v.x,y:v.y,time:this.phase}}
 animate(a,dt,s){
  a.time=this.phase+a.clock
  const t=a.time
  if(a.teaching){
   a.chat=.636+.336*cos(t*2.137);a.look=.546*sin(t*.673);a.explain=.48+.51*sin(t*1.831)
  }else if(a.visiting){
   a.look=.442*sin(t*.619);a.lookUp=.112+.19*cos(t*.446);a.chat=a.talk?.43:0
  }else if(a.talk){
   a.chat=smooth(-.46,.61,sin(t*1.84+a.slot*PI))*.85
   a.look=sin(a.clock+t)*.139+.122*cos(t*2.12)
  }else if(a.sit){
   a.look=a.study||a.accessory==='phone'?.047*sin(.77*t):.37*cos(t*.511)
   if(a.study)a.read=a.desk==='lecture'?.463+.414*sin(t*.584):.75+.235*sin(t*.52)
   if(a.desk==='lunch'){a.look=.163*cos(t*.99);a.chat=.291*(1+sin(t*1.3));a.eat=1}
  }else if(a.path)a.look=.116*sin(.8*t+a.clock)
  if(this.alertAt&&this.phase-this.alertAt.time<1.21&&dist2(this.alertAt,a)<65){
   a.look=clamp(wrap(atan2(this.alertAt.x-a.x,this.alertAt.y-a.y)-a.yaw),-.86,.86)
  }
 }


 // Reciprocal avoidance is evaluated in road coordinates. People approaching
 // from opposite ends generally keep right. A turn or short wait breaks a jam.
 guide(a,p,dt){
  const c=cos(a.yaw),s=sin(a.yaw)
  let target=a.preference+sin(this.phase*.42+a.seed)*.108,rate=a.rate
  const key=bin(a.x,a.y)
  const runner=a.kind==='track'
  const test=q=>{
   if(q===a||abs(a.z-q.z)>1.47)return
   const x=q.x-a.x,y=q.y-a.y,d=x*x+y*y
   if(d>5.21)return
   let l=x*s+y*c,e=x*c-y*s
   if(l<-.229||l>2.18||abs(e)>1.063)return
   const person=(q===p)
   const radius=person?.929:q.talk?.78:.682
   if(abs(e)<radius){
    const side=abs(e)<.157?1:e>0?-1:1
    const head=cos(a.yaw-q.yaw)
    if(head<-.61&&abs(e)<.277)target=max(target,person?.91:.51)
    else target+=side*smooth(2.08,.14,l)*smooth(radius,0,abs(e))*.925
    if(l<.93&&l>=0&&abs(e)<radius-.126&&a.loiter<1.42){
     rate=min(rate,(head>.38?(q.speed||0)*.85:0)+max(0,(l-.44)*1.33))
    }
   }
  }
  test(p)
  for(const k of inc){
   const group=this.neighbors.get(key+k)
   if(group)for(const q of group)test(q)
  }
  for(const v of this.local){
   if(abs(v.z-a.z)>1.37)continue
   const x=a.x-v.x,y=a.y-v.y,ds=x*x+y*y
   if(ds>sq(v.hl+8.41))continue
   const b=sin(v.yaw),e=cos(v.yaw),w=x*e-y*b,l=x*b+y*e
   const slow=abs(v.speed)<.31
   const heading=s*e-c*b
   const across=abs(heading)>.381
   if(!v.traffic&&v.rider&&!across&&v.speed>1.06&&l>v.hl-.147&&l<v.hl+v.speed*1.64&&abs(w)<v.hw+1.13){
    const imminent=v.alertUntil>this.traffic.clock
    const same=cos(a.yaw-v.yaw)>0?1:-1
    const side=w<-.115?-1:1
    target+=same*side*min(1.45,max(.14,v.hw+.847-abs(w)))*(imminent?1.79:1.218)
    if(same<0&&l<v.hl+1.16&&abs(w)<v.hw+.51)rate=min(rate,.32)
   }
   if(!slow&&across&&l>v.hl-.855&&l<v.hl+abs(v.speed)*1.63&&abs(w)<v.hw+1.64&&w*heading<0&&abs(w)>v.hw+.11){
    rate=min(rate,max(0,abs(w)-v.hw-.76))
   }else if(abs(w)<v.hw+.912&&abs(l)<v.hl+1.79){
    const rel=-(x*c-y*s)
    if(abs(rel)<v.hw+.75&&ds<sq(v.hl+1.84)){
     target+=rel>0?-1.025:1.025
     if(onBody(v,a.x+s*.37,a.y+c*.37,.272))rate=0
    }
   }
  }
  a.loiter=rate<.19?a.loiter+dt:0
  a.drift=step(a.drift,clamp(target,runner?-.51:-1.24,runner?.56:1.26),dt*(a.loiter>0?1.113:.91))
  return rate
 }
 advance(a,dt,player,local){
  const path=a.path,g=this.g
  let rate=a.rate
  if(a.wait>0){
   a.wait-=dt
   a.speed=damp(a.speed,0,12,dt);a.move=damp(a.move,0,10,dt)
   return
  }
  if(local)rate=this.guide(a,player,dt)
  else a.drift=step(a.drift,a.preference,.42*dt)
  const sp=damp(a.speed,rate,7,dt)
  let d=a.d+a.dir*sp*dt
  if(d<0||d>path.d-.001){
   if(path.loop)d=d<0?path.d+d:d-path.d
   else{
    a.dir=-a.dir;a.wait=.21+.915*Math.abs(sin(a.seed+this.phase));a.speed=.004;a.move=.06
    return
   }
  }
  const goal=at(path,d,a.dir,t0)
  let side=a.drift,z=goal.z
  let x=goal.x+cos(goal.yaw)*side,y=goal.y-sin(goal.yaw)*side
  if(local){
   // Resolve route feet against a rounded vehicle silhouette. Keep the
   // sideways component when walking along a stopped car. Otherwise the
   // walker and bus can each wait indefinitely for the other one to leave.
   let diverted=false
   for(const v of this.local){
    if(abs(v.x-x)>v.hl+1.36||abs(v.y-y)>v.hl+1.36||abs(z-v.z)>1.45)continue
    const c=cos(v.yaw),s=sin(v.yaw),dx=x-v.x,dy=y-v.y
    const w=dx*c-dy*s,l=dx*s+dy*c,r=v.bike?.2:.31
    const overW=w-clamp(w,-v.hw+r,v.hw-r),overL=l-clamp(l,-v.hl+r,v.hl-r)
    const g2=overW*overW+overL*overL
    const pad=v.hw<.35?.493:.666
    if(g2>=sq(r+pad))continue
    // When a bus stops for a pedestrian at its nose, trace the rounded
    // front corner until the pedestrian has a clear path beside the body.
    let n=sqrt(g2),a0=overW/(n||1),a1=overL/(n||1)
    const face=sin(goal.yaw-v.yaw)
    if(n===0){
     if(abs(l)-v.hl<abs(w)-v.hw)a0=w<0?-1:1
     else a1=l<0?-1:1
    }
    let pw=a0*(pad+r-n),pl=a1*(pad+r-n)
    if(abs(a1)>.45&&l>0&&v.traffic&&v.speed<1.41){
     let toward=abs(face)>.5?Math.sign(face):abs(w)>.088?Math.sign(w):1
     if(abs(w)<v.hw+.58){pw+=toward*(v.hw+.66-abs(w));diverted=true}
    }
    x+=c*pw+s*pl;y+=-s*pw+c*pl
    diverted=true
   }
   // Project a tentative step away from the nearest bodies. Paths meeting
   // on opposite sides of a doorway may otherwise share a centre line.
   const key=bin(a.x,a.y)
   let separated=false
   for(const k of inc){
    const others=this.neighbors.get(key+k)
    if(!others)continue
    for(const b of others){
     if(a===b||b.sit||abs(b.z-z)>1.38)continue
     const dx=x-b.x,dy=y-b.y,d2=dx*dx+dy*dy
     if(d2>.277||d2<.000001)continue
     const h=sqrt(d2),nx=dx/h,ny=dy/h
     const share=b.talk?1:.82
     const r=min(dt*1.62,(.532-h)*share)
     x+=r*nx;y+=r*ny;separated=true
    }
   }
   if(abs(player.z-z)<1.38){
    let dx=x-player.x,dy=y-player.y,d2=dx*dx+dy*dy
    if(d2<.44&&d2>.000001){
     let h=sqrt(d2),r=min(dt*2.68,(.666-h)*.768)/h
     x+=r*dx;y+=r*dy;separated=true
    }
   }
   // A sharp reversal at a path end must not teleport to the other lane.
   let len=hypot(x-a.x,y-a.y),limit=dt*max(1.39,a.rate*1.18)
   if(len>limit){
    x=a.x+(x-a.x)*limit/len
    y=a.y+(y-a.y)*limit/len
   }
   if(diverted||separated){
    const h=g.valid(x,y,goal.z)
    if(!Number.isFinite(h)||abs(h-goal.z)>.27){
     if(Number.isFinite(g.valid(x,a.y,a.z)))y=a.y
     else if(Number.isFinite(g.valid(a.x,y,a.z)))x=a.x
     else {x=a.x;y=a.y}
    }
   }
   for(let i=0;i<4;i++){
    z=g.valid(x,y,goal.z)
    if(Number.isFinite(z)&&abs(goal.z-z)<.28)break
    side*=.34
    if(i===2)side=0
    x=goal.x+cos(goal.yaw)*side;y=goal.y-sin(goal.yaw)*side
   }
   // Recheck a corrected point at a wall. Do not snap back to the
   // nominal lane across the corner, or let phase outrun the rendered body.
   const reach=hypot(x-a.x,y-a.y)
   if(reach>limit*1.001){
    const k=limit/reach
    x=a.x+(x-a.x)*k;y=a.y+(y-a.y)*k
    z=g.valid(x,y,a.ground)
    if(!Number.isFinite(z)){
     const best=g.move({x:a.x,y:a.y,z:a.ground},x-a.x,y-a.y,dt)
     x=best.x;y=best.y;z=best.z
    }
   }
   if(!Number.isFinite(z)){x=a.x;y=a.y;z=a.ground}
   a.drift=side
   if(diverted||separated||reach>limit){
    const dx=x-goal.x,dy=y-goal.y,ca=cos(goal.yaw),sa=sin(goal.yaw)
    if(hypot(dx,dy)>1.82||dx*sa+dy*ca<-.41)d=a.d
    a.drift=clamp(ca*dx-sa*dy,-1.81,1.81)
   }
   let cross=!!g.closed(x,y,z,.187)
   for(const v of this.local){
    if(abs(z-v.z)>1.54||!onBody(v,x,y,.245))continue
    if(bodyGap(v,{x,y})>=bodyGap(v,a))continue
    cross=true;break
   }
   if(cross||dist2(player,{x,y})<.287&&abs(z-player.z)<1.64&&dist2(player,a)>sq(x-player.x)+sq(y-player.y)){
    a.still+=dt
    if(a.still>2.26){a.dir=-a.dir;a.still=0}
    a.speed=damp(a.speed,0,9,dt);a.move=damp(a.move,0,8,dt)
    return
   }
  }
  const dx=x-a.x,dy=y-a.y,ds=hypot(dx,dy)
  const physical=ds/max(.0001,dt)
  const aim=local&&ds>.0003?turn(goal.yaw,atan2(dx,dy),smooth(.08,1,physical)*.81):goal.yaw
  a.d=d;a.still=0
  a.yaw=turn(a.yaw,aim,1-Math.exp(-dt*9.1))
  a.x=x;a.y=y
  a.stair=damp(a.stair,abs(a.ground-z)>.064?.913:0,5.8,dt)
  a.ground=z
  a.z=damp(a.z,z+g.lift(x,y,z,path.type==='cross'),20,dt)
  a.speed=sp;a.move=damp(a.move,smooth(.1,.76,physical),9,dt)
  a.step+=min(ds,a.rate*dt*1.26)/stride(max(physical,.71),a.scale)
 }
 update(dt,s){
  const p=s.observer
  this.phase=s.time;this.scan-=dt
  if(this.scan<=0||dist2(p,this.last)>sq(8.51)||abs(p.z-this.last.z)>2.93||abs(this.hour-s.hour)>.21)this.refresh(s)
  const near=this.near
  this.neighbors.clear()
  for(let i=0;i<near.length;i++){
   const a=near[i]
   if(a.rank>sq(44))break
   const k=bin(a.x,a.y),arr=this.neighbors.get(k)
   if(arr)arr.push(a)
   else this.neighbors.set(k,[a])
  }
  if(s.commuters)for(const a of s.commuters.outside){
   if(a.inside>.16||a.sit)continue
   const k=bin(a.x,a.y),arr=this.neighbors.get(k)
   if(arr)arr.push(a)
   else this.neighbors.set(k,[a])
  }
  this.local=this.traffic.near.filter(v=>dist2(p,v)<sq(54))
  for(let i=0;i<near.length;i++){
   const a=near[i],d=a.rank
   a.cool+=dt
   const span=a.still===true?.078:d<sq(21)?.013:d<sq(42)?.027:d<sq(59)?.054:.126
   if(a.cool<span)continue
   let elapsed=min(.25,a.cool);a.cool=0
   this.animate(a,elapsed,s)
   if(a.path)this.advance(a,elapsed,s.vehicle||s.seat?s.transition?.prev||away:s.player,d<sq(39))
  }
 }
}
const t0={}

