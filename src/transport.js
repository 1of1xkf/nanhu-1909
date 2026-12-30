import {makeVehicle,overlap,onBody,dist,dist2,gapTo,bodyGap} from './ground.js'
import {routes} from './paths.js'
import {sin,cos,atan2,sat,max,min,abs,hypot,sqrt,sq,smooth,rand,damp,clamp,PI,TAU,wrap,mix,offset,unoffset,turn,sm} from './kit.js'

// Metres, radians, seconds. The last two columns are steering angle at
// crawling speed and comfortable lateral acceleration, in m/s².
const control={
 share:[5.1,6.43,2.21,5.22,1.03,.43,.73,4.49],
 cycle:[5.8,8.33,2.47,6.37,1.07,.39,.73,4.86],
 ebike:[7.41,9.5,3.29,6.94,1.59,.54,.68,5.29],
 car:  [13.8,18.3,4.26,9.12,5.16,.52,.584,6.83],
 bus:  [9.6,12.62,2.67,7.17,4.58,.58,.56,4.65]
}
const carPaint=[0xeaece5,0x78848d,0x404b54,0x38627a,0xc3b6a7,0x94453b,0x49494e,0xd3d9e0]
const bikePaint=[0xb2cfc5,0xf3e4ca,0xc8dcea,0x426176,0xcb8b90,0xbab7ca]
const parking=[
 // Local X east / Y north. Spaces at the edge of a plaza or road, clear
 // of through traffic and convenient when starting without a vehicle.
 ['ebike',-177.7,229.1,2.19],['share',-176.89,230.22,2.19],
 ['cycle',-176.14,231.27,2.19],['car',-190.25,220.07,-2.52,0x586975],
 ['ebike',-125.86,36.91,.01],['cycle',-127.05,36.88,.01],
 ['share',-127.97,36.9,.01],['ebike',-119.56,-48.21,1.583],
 ['ebike',45,-47,-.085],['share',44,-47,-.085],
 ['cycle',87,33,.67],['ebike',85.8,34,.67,0xe8dcc5],
 ['ebike',151,-33,-.67],['share',149.68,-34,-.67],
 ['car',171.6,-88,.662,0xbcc5c6],['car',362,-174,-.92],
 ['ebike',-426.6,-88.98,1.575],['share',-427,-90.14,1.575],
 ['cycle',-427,-91.14,1.575],['car',-439.34,-59.92,-.02],
 ['ebike',-464,-292,-1.6],['car',-453.1,-351.6,-3.11,0x933c34],
 ['share',-354.32,17,-.01],['ebike',-348.72,17,-.01],
 ['ebike',-461.3,166.2,-2.45],['share',-462.3,166.88,-2.45],
 ['share',83.47,564.2,.61],['ebike',82.52,565,.61],['car',82.08,591,.636],
 ['share',313,585.2,-1.66],['cycle',313,586.22,-1.66],['ebike',313,587.24,-1.66],
 ['ebike',-236.7,494.44,1.61],['share',-236.7,493.44,1.61],
 ['car',-226,482,1.67,0x54646c],['car',-287,-347,1.57],
 ['ebike',-253,-94.5,1.57],['share',-253,-95.5,1.57]
]
const choose=(a,r)=>a[Math.floor(a.length*r())]
const advance=(x,y,r)=>x+clamp(y-x,-r,r)
function tilt(g,v,dt,accel,turnVelocity){
 const pitch=v.pitch,bank=v.bank
 g.incline(v)
 const bike=v.bike
 const lean=clamp(Math.atan(turnVelocity*v.speed/9.81),-.49,.49)
 const rest=bike&&!v.traffic&&!v.rider?(1-(v.fit||0))*.108:0
 const bankTarget=v.camber*(bike?.19:1)+(bike?lean*.8:-lean*.084)-rest
 v.bank=damp(bank,bankTarget,bike?6.34:7.64,dt)
 v.pitch=damp(pitch,v.slope+clamp(accel,-7,6)*(bike?.0025:.0043)+v.bump*.014,11,dt)
 v.groundZ=damp(v.groundZ,v.z,24,dt)
 v.bump=damp(v.bump,0,6.8,dt)
}
const spin=(v,d,dt,power)=>{
 v.wheel=(v.wheel+d/v.meta.r)%TAU
 if(!v.bike||v.type==='ebike')return
 const rpm=power&&d>0?min(d/dt/(v.type==='share'?.72:.87),9.48):0
 v.cadence=damp(v.cadence||0,rpm,10,dt)
 v.pedal=(v.pedal+v.cadence*dt)%TAU
}
function safeDrop(g,v,near){
 let blocked=g.hit(v)
 if(blocked)return false
 return !near.some(q=>q!==v&&overlap(q,v,.24))
}
export class Transport{
 constructor(g){
  this.g=g;this.r=rand(1909)
  this.routes=routes(g);this.parked=g.parked;this.moving=[];this.buses=[];this.near=[];this.focus={x:0,y:0}
  this.stops=this.routes.fleet[0].stops
  this.clock=0;this.query=0;this.uid=1001;this.event=(...details)=>{}
  this.stationSigns()
  this.loadParking()
  this.populate()
 }
 stationSigns(){
  const path=this.routes.fleet[0],g=this.g
  for(const p of this.stops){
   let q
   // Where the footway pinches (south of Bo 5), keep the post and
   // the queue clear of the wall without moving the line of travel.
   site:for(let edge of [4.76,4.23,3.836,3.651])for(let k of [0,2.4,-3.4,5,-6.5,8,-8,14,-13]){
    let s=p.s+k
    const test=path.sample(s+2.26,{},edge),walk=path.sample(s+1.07,{},min(3.76,edge-.09))
    const h=g.valid(test.x,test.y,test.z),t=g.valid(walk.x,walk.y,walk.z)
    if(Number.isFinite(h+t)&&!g.solid(test.x,test.y,h+.06,h+2.4,.222)){
     p.s=s;path.sample(s,p);test.z=h;q=test;break site
    }
   }
   if(!q)q=path.sample(p.s+2.3,{},4.49)
   p.sign=q
   g.rail(q.x,q.y,q.yaw,.092,.14,q.z,2.68,'pole')
  }
 }
 add(type,x,y,yaw,color,extra=0,ignore=null,check=null){
  const g=this.g
  for(let i=0;i<=(extra?104:0);i++){
   const t=i*2.399963,d=extra*sqrt(i/104)
   const a=x+cos(t)*d,b=y+sin(t)*d
   const h=g.valid(a,b)
   if(!Number.isFinite(h))continue
   const car=makeVehicle(type,a,b,h,yaw,color,this.uid)
   if(!safeDrop(g,car,this.parked)||!safeDrop(g,car,this.moving)||ignore&&onBody(car,ignore.x,ignore.y,.475))continue
   if(check&&!check(car))continue
   this.uid++
   this.parked.push(car);g.incline(car)
   if(car.bike)car.bank=-.108
   return car
  }
  return null
 }
 loadParking(){
  for(const spec of parking){
   const [type,x,y,yaw,color]=spec
   const v=this.add(type,x,y,yaw,color,2.9)
   if(v)v.extra=true
  }

 }
 place(type,path,d,lane,speed,color,slot){
  const p=path.sample(d,{},lane)
  let v=makeVehicle(type,p.x,p.y,p.z,p.yaw,color,this.uid++)
  Object.assign(v,{traffic:true,route:path,d,lane,target:speed,desired:lane,speed,wait:0,hold:0,stop:-1,stopped:false,wander:0,stuck:0,slot,driver:this.r()*1000|0,roll:0,extra:0,request:false,farDt:0})
  this.g.incline(v);this.moving.push(v)
  if(type==='bus'){
   this.buses.push(v)
   this.assignStop(v)
   v.passengers=[1,3,4,5,6].filter((a,i)=>i<2||this.r()>.28)
  }
  return v
 }
 assignStop(v){
  v.stop=this.stops.findIndex(p=>p.s>v.d+.003)
  if(v.stop<0)v.stop=0
  v.stopped=false;v.hold=0;v.wait=0
 }
 populate(){
  const {fleet,bikes}=this.routes,r=this.r
  for(let i=0;i<7;i++)this.place('bus',fleet[0],fleet[0].norm(this.stops[1].s-54+i*fleet[0].len/7),0,8.75,null,i)
  let slot=7
  function fill(sys,t,count,lane,cyclists){
   for(let i=0;i<count;i++){
    const k=cyclists?choose(['share','cycle','ebike','ebike','share','ebike','cycle'],r):'car'
    const paint=k==='car'?choose(carPaint,r):k==='ebike'?choose(bikePaint,r):k==='share'&&r()>.51?0xe1ac37:null
    const speed=(k==='car'?7.15:k==='ebike'?4.64:3.34)+r()*(cyclists?1.9:3.27)
    for(let j=0;j<8;j++){
     const d=t.norm((i+.55+(r()-.5)*.93)*t.len/count),edge=t.offset?t.offset(d):lane
     const pos=t.sample(d,{},edge)
     if(sys.moving.some(v=>dist2(v,pos)<sq(v.bike&&cyclists?4.8:10.7))||sys.parked.some(v=>dist2(v,pos)<sq(v.bike?1.5:4)))continue
     sys.place(k,t,d,edge,speed,paint,slot++)
     break
    }
   }
  }
  for(let i=0;i<fleet.length;i++){
   const p=fleet[i]
   fill(this,p,i<2?13:9,0,false)
   fill(this,p,i<2?29:21,i>1?1.49:2.045,true)
  }
  for(let [i,path] of bikes.entries())fill(this,path,i<2?21:13,0,true)
 }
 queryAround(p,r=130){
  let out=this.near;out.length=0
  for(const list of [this.parked,this.moving]){
   for(const v of list)if(dist2(p,v)<r*r)out.push(v)
  }
  this.focus.x=p.x;this.focus.y=p.y
  return out
 }
 // Bus approached at a stop. A call can bring another service vehicle from
 // farther along the loop, never teleporting the attended or controlled one.
 summon(i,owner,instant=false){
  const p=this.stops[i],t=this.routes.fleet[0]
  let chosen=null,ahead=Infinity,reserve=null,best=-1,nearest=null,nearestD=Infinity
  // A previous visit may have ended with the same shuttle parked here.
  // Return that unit to service before placing any other vehicle in the bay.
  if(instant){
   const stopped=this.buses.find(v=>!v.traffic&&!v.rider&&dist2(v,p)<sq(9.81))
   if(stopped){
    const k=this.parked.indexOf(stopped)
    if(k>=0)this.parked.splice(k,1)
    this.moving.push(stopped)
    Object.assign(stopped,{traffic:true,driver:stopped.offDuty??stopped.id,lightMode:0,
      steer:0,bank:0,request:false,locked:false,boarding:null})
    nearest=stopped;nearestD=-1
   }
  }
  for(const v of this.buses){
   if(v===owner||!v.traffic)continue
   const a=t.delta(v.d,p.s)
   if(a<ahead){ahead=a;chosen=v}
   let l=dist2(v,p)
   if(l<nearestD){nearestD=l;nearest=v}
   if(l>best){best=l;reserve=v}
  }
  if(!instant&&chosen&&ahead<102){
   chosen.called=i
   return chosen
  }
  let v=instant&&nearestD<sq(72)?nearest:reserve
  let s=t.norm(p.s-(instant?0:92))
  if(!instant){
   // Keep a called bus out of the camera frustum and away from other traffic.
   for(let j=0;j<22;j++){
    let d=t.norm(s-j*12.3),u=t.sample(d)
    if(dist2(u,this.focus)<sq(123)||this.moving.some(q=>q!==v&&dist2(u,q)<sq(11)))continue
    s=d;break
   }
  }
  if(!v)v=this.place('bus',t,s,0,8.75,null,0)
  Object.assign(v,{d:s,visitedBay:instant,lane:instant?1.51:0,speed:instant?0:8.75,door:instant?1:0,doorTarget:instant?1:0,stop:i,stopped:instant,wait:instant?15:0,hold:0,called:i,stuck:0,extra:0,farDt:0,brake:instant})
  t.sample(s,v,v.lane);v.groundZ=v.z;this.g.incline(v)
  v.swivel=0;v.escapeUntil=0;v.holdLane=0;v.overtake=null;v.lastStop=null
  if(instant)this.freeBay(v)
  return v
 }
 freeBay(p){
  // Called only under the location-change fade. Never move a car in view.
  for(let q of this.moving){
   if(q===p||dist2(q,p)>sq(10))continue
   let test={...q}
   for(let j=0;j<18;j++){
    let next=q.route.norm(q.d+26+j*11.34)
    q.route.sample(next,test,q.desired)
    if(this.moving.some(t=>t!==q&&dist2(test,t)<sq(q.bike?4.63:9.7)))continue
    q.d=next;q.lane=q.desired;q.extra=0;q.swivel=0;q.holdLane=0;q.stuck=0;q.overtake=null
    q.route.sample(q.d,q,q.lane);q.groundZ=q.z
    if(q.type==='bus'){this.assignStop(q);q.door=q.doorTarget=0;q.speed=q.target}
    break
   }
  }
 }
 take(v){
  if(!v.traffic)return
  const k=this.moving.indexOf(v)
  if(k>=0)this.moving.splice(k,1)
  if(!this.parked.includes(v))this.parked.push(v)
  v.traffic=false;v.doorTarget=0;v.offDuty=v.driver;v.driver=null;v.request=false
 }
 renderLight(v,dark){
  v.lights=v.lightMode===1||v.lightMode===0&&dark&&(!!v.traffic||v.rider)
 }
 // Match the speed of a slower vehicle before contact. This is only an
 // emergency throttle and brake limiter. It never steers or follows a road.
 followingCap(v,s,rain,people){
  if(s<0)return Infinity
  const c=cos(v.yaw),f=sin(v.yaw),bike=v.bike,reach=max(3.8,s*1.31+.061*s*s)
  const accel=(bike?4.77:5.69)*(1-.152*rain)
  let cap=Infinity
  const clip=(gap,speed,pad)=>{
   const d=max(0,gap-pad),a=max(0,speed)
   cap=min(cap,a+1.25*d,sqrt(a*a+2*accel*d))
  }
  for(const q of this.near){
   if(q===v||!q.traffic||abs(v.z-q.z)>1.6||dist2(v,q)>sq(v.hl+reach+4))continue
   const dx=q.x-v.x,dy=q.y-v.y,along=f*dx+c*dy
   if(along<0)continue
   const x=c*dx-f*dy,delta=q.yaw-v.yaw,k=cos(delta),j=sin(delta)
   const gap=along-v.hl-q.hl*abs(k)-q.hw*abs(j)
   const width=v.hw+q.hw*abs(k)+q.hl*abs(j)
   if(gap>reach||abs(x)>width+.122)continue
   if(gap<-.37&&abs(x)>width+.024)continue
   if(abs(j)>.58&&x*j>0&&abs(x+q.speed*j*max(0,gap)/max(.5,s))>width+.262)continue
   clip(gap,q.speed*k,bike?.346:.721)
  }
  for(const q of people||[]){
   if(q.sit||abs(q.z-v.z)>1.5||dist2(v,q)>sq(v.hl+reach+2))continue
   const x=q.x-v.x,y=q.y-v.y,ax=x*f+y*c
   if(ax<v.hl-.236)continue
   const gap=ax-v.hl-.248
   if(gap>reach)continue
   const w=x*c-y*f
   if(abs(w)>v.hw+1.35)continue
   const j=sin(q.yaw-v.yaw)*(q.speed||0),k=cos(q.yaw-v.yaw)*(q.speed||0)
   const t=clamp(gap/max(.55,s),0,.837)
   const side=w+j*t
   if(abs(w)>v.hw+.307&&abs(side)>v.hw+.455)continue
   if(gap>.76&&abs(side)>v.hw+.542&&w*j>.087)continue
   clip(gap,k,bike?.405:.693)
  }
  return cap
 }
 // Ride to the free edge of the lane when a faster rider rings their bell.
 courtesy(v,viewer){
  if(!v.bike||!viewer?.meta||viewer.traffic||viewer.speed<1.55||abs(viewer.z-v.z)>1.63||dist2(viewer,v)>sq(22))return
  const [side,along]=unoffset(viewer,v.x,v.y)
  if(along<.17||along>max(6,viewer.speed*1.86+1.61)||abs(side)>viewer.hw+v.hw+.355)return
  const same=cos(viewer.yaw-v.yaw)
  if(same<.7||v.speed>viewer.speed-.18)return
  const ring=viewer.alertUntil>this.clock
  if(!ring&&viewer.bike&&along>6.41)return
  for(const sign of side<-.32?[-1,1]:[1,-1]){
   const shift=sign*(v.hw+viewer.hw+(ring?.63:.53))-side
   const move=clamp(v.extra+shift,-1.99,1.67)
   if(abs(move-v.extra)<.08||abs(side+move-v.extra)<viewer.hw+v.hw+.32)continue
   let clear=true
   for(let ds of [1.42,3.55,6.3]){
    const lane=v.route.offset?v.route.offset(v.d+ds):v.desired
    const q=v.route.sample(v.d+ds,{},lane+move)
    if(this.g.hit(v,q.x,q.y,q.yaw,q.z)||this.near.some(u=>u!==v&&u!==viewer&&dist2(u,q)<25&&gapTo(v,u,q.x,q.y,q.yaw)<.544)){clear=false;break}
   }
   if(!clear)continue
   v.swivel=move;v.holdLane=max(v.holdLane||0,1.58+(ring?2.34:1.67));break
  }
 }
 // Smooth lateral steering and a bicycle model integrated about the centre
 // of the axle pair. Distance controls wheel angle and pedal phase.
 drive(v,input,dt,rain,people){
  const [top,sprint,power,friction,backward,drag,lock,grip]=control[v.type]
  const bike=v.bike
  let s=v.speed,pre=s,dir=input.y
  if(v.door>.012&&dir){v.doorTarget=0;dir=0}
  const limit=input.fast?sprint:top
  const brake=input.brake||opposite(dir,s)
  let decel=friction*(1-rain*.174)
  if(!brake&&dir<-.12&&s<.09){
   v.reverseWait=(v.reverseWait||0)+dt
   if(v.reverseWait>.17)s=advance(s,backward*dir,(bike?1.8:2.6)*dt)
   else s=0
  }else{
   if(dir>=0)v.reverseWait=0
   if(brake)s=advance(s,0,dt*decel)
   else if(dir>.062){
    let maxDrive=limit*abs(dir)
    let rate=power*(1-.56*sat(s/limit)**2)+(input.fast?.53:0)
    s=advance(s,maxDrive,(s>maxDrive?.65:rate)*dt)
   }else s=advance(s,0,(drag+.0082*sq(s))*dt)
  }
  v.safety=false
  if(!brake&&s>.001){
   const gap=this.followingCap(v,s,rain,people)
   if(s>gap){
    v.safety=true
    s=advance(pre,gap,decel*dt)
   }
  }
  if(abs(s)>.06&&!brake&&!v.safety)s-=v.slope*dt*(bike?6.96:2.74)
  s=clamp(s,-backward,sprint*1.072)
  const curve=Math.atan(v.base*grip*(1-rain*.153)/(1.51+sq(s)))
  const lim=min(lock,.011+curve),st=clamp(input.x,-1,1)
  v.steer=damp(v.steer,st*lim,(st===0?11:7.4)*(bike?1.22:1),dt)
  const angle=Math.atan(.5*Math.tan(v.steer))
  let rotation=s*sin(angle)*2/v.base
  const yaw=v.yaw+rotation*dt,dir0=yaw+angle,ds=s*dt
  const x=v.x+ds*sin(dir0),y=v.y+ds*cos(dir0),z=this.g.floor(x,y,v.z)
  let hit=(!Number.isFinite(z)||this.g.hit(v,x,y,yaw,z))
  const ox=v.x,oy=v.y,oz=v.z,h=v.yaw
  if(!hit&&abs(ds)>.000001){
   v.x=x;v.y=y;v.yaw=yaw;v.z=z
   for(let q of this.near){
    if(v===q||dist2(v,q)>49)continue
    if(overlap(v,q,.012)&&gapTo(v,q)<gapTo(v,q,ox,oy,h)){hit=q;break}
   }
   if(!hit)for(const q of people||[]){
    if(abs(z-q.z)>1.6||dist2(v,q)>21||q.sit||!onBody(v,q.x,q.y,.243))continue
    if(bodyGap(v,q)<bodyGap(v,q,ox,oy,h)){hit='person';break}
   }
   if(hit){v.x=ox;v.y=oy;v.z=oz;v.yaw=h}
  }
  if(hit){
   if(abs(s)>1.02&&this.clock>(v.hitAt||-1)+.52){
    v.hitAt=this.clock;v.bump=-min(1.8,abs(s)*.23)
    this.event(hit==='person'?'yield':'hit',v,abs(s))
   }
   s=0;rotation=0
  }
  v.speed=s
  v.brake=!!(brake||hit||s<pre-.045||v.safety&&s<pre-.004)
  v.impact=!!hit
  spin(v,hit?0:ds,dt,dir>0&&!brake)
  tilt(this.g,v,dt,(s-pre)/dt,rotation)
 }


 // Predict the free gap in the longitudinal direction. Holding at a stop
 // has priority over following. Slow traffic can shift lanes only where a
 // real clear, supported escape strip exists.
 avoid(v,player,people,desired,dt){
  const c=cos(v.yaw),s=sin(v.yaw),bike=v.bike
  const reach=v.hl+max(5.2,v.speed*1.46+sq(v.speed)*.073)
  let limit=desired,need=0,leader=null,closest=1e5,side=0
  for(let i=-1;i<this.near.length;i++){
   const q=i===-1?player:this.near[i]
   if(!q||q===v||abs(v.z-q.z)>1.66)continue
   const dx=q.x-v.x,dy=q.y-v.y,ax=s*dx+c*dy
   if(ax<.025||ax>reach+3)continue
   const e=c*dx-s*dy
   let gap,wide,dot,speed=0
   if(q===player){
    gap=ax-v.hl-.39;wide=v.hw+.61
    // Look ahead to the instant the front bumper reaches a pedestrian's
    // path. Braking only after their centre was in the lane could trap
    // both parties at the front wheel, especially in the lunch rush.
    const cross=(q.vx||0)*c-(q.vy||0)*s
    if(abs(cross)>.53&&ax>v.hl-.41&&e*cross<0){
     const along=(q.vx||0)*s+(q.vy||0)*c
     const time=clamp((gap+.38)/max(1.56,v.speed-along),0,1.92)
     if(abs(e+time*cross)<wide+.2){
      const stop=max(0,gap-.67+min(0,along*time))
      limit=min(limit,sqrt((bike?5.81:6.95)*stop),stop*1.24)
     }
    }
   }else{
    const r=abs(sin(q.yaw-v.yaw))
    dot=cos(q.yaw-v.yaw)
    wide=v.hw+q.hw*abs(dot)+min(q.hl*r,1.38)+.26
    speed=max(0,q.speed*dot)
    gap=ax-v.hl-q.hl*abs(dot)-q.hw*r
    if(dot<-.5&&abs(e)>v.hw+q.hw+.09)continue
   }
   if(abs(e)>wide||gap>reach||gap>closest)continue
   // Motorists keep a braking gap to a moving leader. An opposing traffic
   // line does not pull a stopped vehicle into a crossing.
   const free=gap-(bike?.38:.84)
   const safe=sqrt(max(0,sq(speed)+2*(bike?2.85:3.6)*free))
   limit=min(limit,safe,max(0,free*.93+speed))
   if(free<.05&&speed<.31)limit=0
   closest=gap;side=e;leader=q
  }
  if(people){
   for(let j=0;j<people.length;j++){
    const q=people[j]
    if(q.sit||abs(q.z-v.z)>1.54)continue
    const dx=q.x-v.x,dy=q.y-v.y,ax=s*dx+c*dy
    if(ax<0||ax>reach||ax>closest+v.hl)continue
    const e=c*dx-s*dy
    if(abs(e)>v.hw+.487)continue
    const gap=ax-v.hl-.51
    limit=min(limit, max(0,gap-.34)*1.26)
    closest=gap;side=e;leader=q
   }
  }
  // Choose a passing side only when the lane is blocked, not when a car
  // in front is about to pull away. Return progressively once clear.
  if(leader&&!(leader===player&&player.speed>.36)&&(!leader.path||v.stuck>1.25)&&(!leader.traffic||leader.stopped||v.stuck>.47)&&closest<(bike?6.5:11.5)&&(!v.stopped&&!(v.type==='bus'&&v.stopDist<11))){
   let pad=v.hw+(leader.hw||.33)+.48
   let t=v.extra+side
   const step=leader.traffic&&cos(leader.yaw-v.yaw)<-.56?1:t>-.24||v.desired>1?-1:1
   for(let sign of [step,-step]){
    let deviation=clamp(t+pad*sign,-(v.bike?2.55:2.95),bike?1.26:2.2)
    if(abs(deviation-t)<pad-.105)continue
    const base=v.route.offset?v.route.offset(v.d+closest+v.hl):v.desired
    const q=v.route.sample(v.d+closest+v.hl,{},base+deviation)
    if(this.g.hit(v,q.x,q.y,q.yaw,q.z))continue
    let clear=true
    for(let u of this.near){
     if(u===v||u===leader)continue
     if(dist2(u,q)<sq(v.hl+u.hl+1)&&gapTo(v,u,q.x,q.y,q.yaw)<.345){clear=false;break}
    }
    if(clear){
     v.swivel=deviation;v.holdLane=max(v.holdLane||0,min(4.2,(v.hl+(leader.hl||.48)+4.6)/max(v.speed,3)));v.overtake=leader
     break
    }
   }
  }
  v.holdLane=max(0,(v.holdLane||0)-dt)
  if(v.overtake){
   const q=v.overtake
   const a=(q.x-v.x)*s+(q.y-v.y)*c
   if(a>-(v.hl+(q.hl||.38)+1.17)&&abs(a)<17&&abs((q.x-v.x)*c-(q.y-v.y)*s)<5.4)v.holdLane=max(v.holdLane,.58)
   else v.overtake=null
  }
  if(v.holdLane>0)need=v.swivel
  if(v.escapeUntil>this.clock)need=v.escape
  if(v.type==='bus'&&v.stopDist<13&&v.stuck<1.4)need*=smooth(2,13,v.stopDist)
  v.extra=advance(v.extra,need,min(bike?1.28:1.49,(bike?.56:.32)+v.speed*.32+v.stuck*.43)*dt)
  return limit
 }
 perform(v,dt,close,subject,pedestrian,people,night){
  const path=v.route,bike=v.bike,bus=v.type==='bus'
  const preSpeed=v.speed,prevYaw=v.yaw
  let top=v.target
  const at=path.sample(v.d+2.5+top*.74)
  const bend=abs(wrap(at.yaw-v.yaw))
  top=min(top,sqrt((bike?2.1:2.8)*(top*.74+2.5)/max(.016,bend)))
  let off=path.offset?path.offset(v.d):v.desired,remain=Infinity
  if(bus){
   v.signIndex=this.stops[(v.stop+(v.stopped?1:0))%this.stops.length].index
   let p=this.stops[v.stop]
   remain=path.delta(v.d,p.s)
   v.stopDist=remain
   if(v.stopped){
    const waitHere=subject&&subject!==v&&dist2(subject,v)<22&&!subject.type
    if(waitHere&&v.hold<11){v.hold+=dt;v.wait=max(v.wait,2.12)}
    if(v.locked||v.boarding)v.wait=max(v.wait,2.24)
    if(v.wait>.93&&v.wait-dt<=.93)this.event('close',v)
    v.wait-=dt
    v.speed=0;v.brake=true;v.doorTarget=+(v.wait>.93)
    v.door=advance(v.door,v.doorTarget,dt*1.32)
    if(v.wait<=0&&v.door<.01){
     v.stopped=false;v.lastStop=v.stop;v.stop=(v.stop+1)%this.stops.length
     v.hold=0;v.request=false;v.called=null
     this.event('depart',v,p)
    }
    return
   }
   if(v.lastStop!=null){
    const d=path.delta(this.stops[v.lastStop].s,v.d)
    off+=1.51*(1-smooth(.5,16,d))
   }
   off+=1.51*smooth(26,3.5,remain)
   top=min(top,sqrt(4.26*remain),.37+remain*1.36)
  }
  if(close){
   if(v.bike&&this.clock>=(v.courtesyCheck||0)){
    this.courtesy(v,subject)
    v.courtesyCheck=this.clock+.183
   }
   top=this.avoid(v,pedestrian,people,top,dt)
  }
  else v.extra=0
  // A pair of stopped cycles can leave a gap narrower than a torso.
  // A rider with the pedestrian at their front wheel puts a foot down
  // and rolls back gently. The normal occupancy tests also apply in
  // reverse, including to the rider waiting behind them.
  let yieldStep=0
  if(close&&bike&&pedestrian&&abs(pedestrian.z-v.z)<1.5&&v.speed<.28&&v.stuck>.17){
   const dx=pedestrian.x-v.x,dy=pedestrian.y-v.y,c=cos(v.yaw),s=sin(v.yaw)
   const lateral=abs(dx*c-dy*s),nose=dx*s+dy*c-v.hl
   if(lateral<v.hw+.544&&nose>-.365&&nose<.737){
    yieldStep=min(.84,(v.stuck-.17)*3.21,(.76-nose)*3.62)*dt
    v.extra=v.lane-off;v.holdLane=0;v.overtake=null;top=0
   }
  }
  const oldLane=v.lane
  v.lane=advance(v.lane,off+v.extra,dt*2.05)
  v.speed=advance(v.speed,top,(v.speed<top?(bike?1.45:bus?1.76:2.17):top<.01?6.76:4.16)*dt)
  if(close&&top<.02&&v.speed<1.1)v.speed=0
  let ds=min(remain,(preSpeed+v.speed)*.5*dt),arriving=false
  if(yieldStep>0)ds=-yieldStep
  if(bus&&remain-ds<=.054){
   ds=remain;v.speed=0;arriving=true
  }
  v.brake=v.speed<preSpeed-.014||v.stopped
  const x=v.x,y=v.y,z=v.z,old=v.d
  v.d=arriving?this.stops[v.stop].s:path.norm(v.d+ds)
  path.sample(v.d,v,v.lane)
  if(close){
   if(yieldStep===0&&abs(v.extra)>.004&&this.g.hit(v)){
    v.lane=oldLane;v.extra=v.lane-off;v.holdLane=0
    path.sample(v.d,v,v.lane)
   }
   let blocked=yieldStep>0&&this.g.hit(v)||pedestrian&&abs(pedestrian.z-v.z)<1.5&&onBody(v,pedestrian.x,pedestrian.y,.35)&&bodyGap(v,pedestrian)<bodyGap(v,pedestrian,x,y,prevYaw)
   if(!blocked&&people)for(const q of people){
    if(q.sit||abs(q.z-v.z)>1.54||!onBody(v,q.x,q.y,.228))continue
    if(bodyGap(v,q)<bodyGap(v,q,x,y,prevYaw)-.00001){blocked=true;break}
   }
   for(const q of this.near){
    if(q===v||dist2(q,v)>47||!overlap(v,q,.035))continue
    const side=cos(v.yaw)*(q.x-x)-sin(v.yaw)*(q.y-y)
    if(abs(side)>.33||v.stuck>.19){
     const sign=abs(side)<.23?(v.id>q.id?1:-1):Math.sign(side)
     const diff=clamp(v.hw+q.hw+.494-abs(side),.27,.98)
     v.escape=clamp(v.extra-sign*diff,-(v.bike?2.6:2.8),v.bike?1.25:2.26)
     v.escapeUntil=this.clock+1.32
    }
    if(gapTo(v,q)<gapTo(v,q,x,y,prevYaw)-1e-7){
     blocked=true;break
    }
   }
   if(blocked){
    arriving=false
    v.x=x;v.y=y;v.z=z;v.d=old;v.yaw=prevYaw;v.lane=oldLane;v.extra=oldLane-off;v.brake=true;v.speed=0;ds=0
   }
   let rot=clamp(wrap(v.yaw-prevYaw)/dt,-1.66,1.66)
   const delta=v.lane-oldLane
   let steer=Math.atan(v.base*rot/max(1.1,v.speed))+.15*clamp(delta/dt,-1,1)
   v.steer=damp(v.steer,clamp(steer,-.5,.5),8,dt)
   const h=this.g.floor(v.x,v.y,v.z)
   if(Number.isFinite(h))v.z=h
   tilt(this.g,v,dt,(v.speed-preSpeed)/dt,rot)
   spin(v,ds,dt,!v.brake)
  }else{v.groundZ=v.z;v.bank=0;v.pitch=0;v.steer=0}
  if(arriving){
   v.stopped=true;v.wait=v.called===v.stop?10.6:6.2;v.brake=true
   v.doorTarget=1;v.extra=0
   this.event('arrive',v,this.stops[v.stop])
  }
  v.stuck=v.speed<.01&&!v.stopped?v.stuck+dt:0
 }
 merge(v){
  // A distant traveller can catch up to another car without full simulation.
  // Move it back on the strip before it crosses the high-detail boundary.
  const path=v.route
  for(let k=1;k<=9;k++){
   const d=path.norm(v.d-k*(v.bike?2.57:6.13))
   const lane=path.offset?path.offset(d):v.desired
   let p=path.sample(d,{},lane)
   if(this.near.some(q=>v!==q&&dist2(q,p)<64&&gapTo(v,q,p.x,p.y,p.yaw)<.9))continue
   if(this.g.hit(v,p.x,p.y,p.yaw,p.z))continue
   Object.assign(v,p,{d,lane,extra:0,stuck:0,overtake:null,holdLane:0,groundZ:p.z,speed:v.target*.64})
   if(v.type==='bus')this.assignStop(v)
   break
  }
 }
 update(dt,state,focus){
  const {player:p,vehicle:active,mode,people,dark}=state
  this.clock+=dt
  if(!(this.query-->0)||dist2(focus,this.focus)>64){this.query=10;this.queryAround(focus,154)}
  let viewer=active||p,obstacle=state.transition?.walking?state.transition.approach.point:state.transition&&!state.transition.enter?state.transition.prev:active?null:p
  for(const v of this.moving){
   let close=dist2(v,focus)<sq(131)||v===active||dist2(v,viewer)<sq(54)
   if(!close){v.inRange=false;v.farDt+=dt;if(v.farDt<.21)continue;dtFast(this,v,v.farDt,viewer,dark);v.farDt=0;continue}
   if(v.inRange===false&&!v.stopped&&v!==active){
    if(this.near.some(q=>q!==v&&dist2(q,v)<49&&overlap(q,v,.73)))this.merge(v)
   }
   v.inRange=true;v.farDt=0
   this.renderLight(v,dark)
   this.perform(v,dt,true,viewer,obstacle,people,dark)
  }
  for(let v of this.near){
   if(v.traffic)continue
   this.renderLight(v,dark)
   if(!v.doorTarget&&v.door>.99)this.event('close',v)
   v.door=advance(v.door,v.doorTarget,(v.type==='bus'?1.28:2.65)*dt)
   if(!v.rider&&v.bike)v.bank=damp(v.bank,-.108*(1-(v.fit||0)),9,dt)
  }
 }
}
function dtFast(self,v,dt,sub,dark){
 self.renderLight(v,dark)
 self.perform(v,dt,false,sub,null,null,dark)
}
function opposite(dir,s){return dir<-.035&&s>.04||dir>.035&&s<-.049}

