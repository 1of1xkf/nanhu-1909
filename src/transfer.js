// Validate a short walk around the parked vehicle before the door opens.
// This is a local animation constraint: free-roaming input has no destination.
import {sin,cos,abs,min,max,smooth,mix,hypot,damp,sq,offset,unoffset,atan2,turn,PI,clamp} from './kit.js'
import {onBody,dist2,dist,bodyGap,gapTo} from './ground.js'
import {stride} from './rig.js'
const body=(o,x,y,yaw=o.yaw)=>{
 const q=offset(o,x,y)
 return {x:q[0],y:q[1],z:q[2],yaw}
}
function reachable(s,v,a,b){
 const n=Math.ceil(dist(a,b)/.162)
 const ground=s.ground,others=s.traffic.near
 const startGap=bodyGap(v,a)
 let last=a.z
 for(let j=1;j<=n;j++){
  let t=j/n,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t)
  let z=ground.valid(x,y,last)
  if(!Number.isFinite(z)||abs(z-last)>.239||abs(v.z-z)>.382||ground.closed(x,y,z))return false
  if(onBody(v,x,y,.263)&&bodyGap(v,{x,y})<startGap-.002)return false
  for(const q of others){
   if(q===v||q.traffic||abs(q.z-z)>1.5||abs(q.x-x)>q.hl+.874||abs(q.y-y)>q.hl+.874)continue
   if(onBody(q,x,y,.217)&&bodyGap(q,{x,y})<bodyGap(q,a)-.035)return false
  }
  last=z
 }
 b.z=last
 return true
}
// A pair of handlebars in a dense rack can be less than 35 cm from
// the next bicycle. Wheel it along its own axis into the aisle, then
// come round on the clear side. Probe wheels and footsteps independently.
function aislePose(rack,move,bend){
 // Pivot about the rear axle while walking the handlebar into the aisle.
 const arm=rack.arm||.507,yaw=rack.yaw+bend
 return body(body(rack,0,move-arm,yaw),0,arm,yaw)
}
function turnInAisle(g,v,nearby,nodes,sw,shift,distance){
 if(shift> -1.29)return null
 const elbow={...v,arm:v.base*.48}
 const free=p=>{
  const z=p.z=g.floor(p.x,p.y,v.z)
  return Number.isFinite(z)&&abs(z-v.z)<.246&&!g.hit(v,p.x,p.y,p.yaw,z)&&
    !nearby.some(a=>gapTo(v,a,p.x,p.y,p.yaw)<.06)
 }
 for(const reach of [1.837,1.574]){
  let add=[],distanceSoFar=distance,last=nodes.at(-1),center
  for(let k=1;k<=26;k++){
   const t=k/26,bend=-sw*reach*t
   center=aislePose(elbow,shift,bend)
   if(!free(center))break
   const curve=smooth(0,.267,t)
   const q=body(center,sw*mix(.696,.572,curve),mix(-.118,-.057,curve))
   q.z=g.valid(q.x,q.y,v.z)
   if(!Number.isFinite(q.z)||abs(q.z-v.z)>.236||g.closed(q.x,q.y,q.z))break
   if(nearby.some(a=>onBody(a,q.x,q.y,.235)))break
   distanceSoFar+=dist(last,q)
   add.push({...q,pull:shift,bend,d:distanceSoFar,leading:-sw*curve})
   last=q
  }
  if(add.length!==26)continue
  // Leave a clear launch along the handlebar direction.
  let clear=true
  for(let x=.12;x<2.57;x+=.12)if(!free(body(center,0,x))){clear=false;break}
  if(!clear)continue
  nodes.push(...add)
  return {end:distanceSoFar,arm:elbow.arm}
 }
 return null
}
function rollOut(s,v,prev,sign,side){
 const g=s.ground
 const nearby=s.traffic.near.filter(a=>a!==v&&dist2(a,v)<sq(8)&&abs(a.z-v.z)<1.41)
 for(const d of [sign,-sign]){
  const start=body(v,side*.095,d*1.125,v.yaw+(d>0?PI:0))
  if(dist(prev,start)>3.24||!reachable(s,v,prev,start))continue
  let safe=0
  for(let j=1;j<=19;j++){
   const shift=d*j*.148,p=body(v,0,shift)
   const z=g.floor(p.x,p.y,v.z)
   if(!Number.isFinite(z)||abs(z-v.z)>.256||g.hit(v,p.x,p.y,v.yaw,z))break
   if(nearby.some(a=>gapTo(v,a,p.x,p.y,v.yaw)<.029))break
   safe=abs(shift)
  }
  if(safe<.74)continue
  for(const pull of [min(safe,1.733),min(2.113,safe),min(2.71,safe),min(1.192,safe),min(.83,safe)]){
   for(const sw of [side,-side]){
    let len=dist(prev,start)
    const nodes=[{...prev,d:0},{...start,d:len,pull:0,back:1}],r0=len
    let last=start
    for(let k=1;k<=22;k++){
     const t=k/22,motion=d*pull*smooth(0,.764,t)
     const u=sw*.696*smooth(.16,.769,t)+side*.095*(1-smooth(.065,.535,t))
     const f=mix(d*1.125,-.118,smooth(.495,.996,t))
     const q=body(v,u,motion+f,v.yaw)
     q.z=g.valid(q.x,q.y,v.z)
     if(!Number.isFinite(q.z)||abs(v.z-q.z)>.227||g.closed(q.x,q.y,q.z))break
     if(nearby.some(a=>onBody(a,q.x,q.y,.219)))break
     let step=dist(last,q)
     if(step<.00001)step=.00001
     len+=step
     nodes.push({...q,d:len,pull:motion,back:smooth(.761,.384,t)})
     last=q
    }
    if(nodes.length<24)continue
    const point={...prev,move:0,speed:0,step:s.player.step,skew:0,stair:0}
    const pivot=turnInAisle(g,v,nearby,nodes,sw,d*pull,len)
    if(pivot)len=pivot.end
    return {nodes,length:len,duration:len/(pivot?1.427:1.647)+.108,elapsed:0,point,door:nodes.at(-1),ix:1,
      rack:{x:v.x,y:v.y,z:v.z,yaw:v.yaw,wheel:v.wheel,start:r0,sign:d,pulled:0,arm:pivot?.arm}}
   }
  }
 }
 return false
}
export function approach(s,v,prev){
 const bus=v.type==='bus',bike=v.bike,seat=v.kind==='seat'
 if(seat)return null
 const [x,y]=unoffset(v,prev.x,prev.y),side=x<0?-1:1
 if(bus&&x>=1.199&&x<=3.24&&abs(y-1.12)<.83)return null
 if(!bus&&!bike&&x<-1.11&&x> -1.856&&y<.29&&y>-.819)return null
 if(bike&&abs(x)>.396&&abs(x)<1.06&&abs(y+.127)<.57)return null
 let door=bus?body(v,1.962,1.053,v.yaw-PI*.5):bike?body(v,side*.679,-.151):body(v,-1.379,-.283,v.yaw+.623)
 const rel=dist(prev,door)
 if(rel<.382)return null
 let shortest=null,best=1e3
 const route=(...vias)=>{
  let a=prev,nodes=[prev],length=0
  for(let q of [...vias,door]){
   const delta=dist(a,q)
   if(delta<.029)continue
   length+=delta
   if(length>=best||!reachable(s,v,a,q))return
   a=q;nodes.push({...q,d:length})
  }
  if(length<best&&length>.017){shortest=nodes;best=length}
 }
 route()
 if(!shortest){
  // Both ends are tested so a bollard or the bumper of another parked
  // vehicle can rule out one side without blocking the other.
  for(let k of [1,-1])for(let pad of [.391,.64]){
   const r=v.hw+pad,front=k*(v.hl+pad)
   const a=body(v,side*r,front)
   const b=body(v,(bus?1:bike?side:-1)*r,front)
   route(a,b);route(b)
   route(body(v,.01,front),b)
   route(body(v,(bus?1:bike?side:-1)*r,y))
  }
 }
 if(!shortest&&bike){
  door=body(v,-side*.655,-.151)
  route()
  for(let k of [1,-1]){
   const a=body(v,-side*.682,k*1.238)
   route(a);route(body(v,side*.682,k*1.238),a)
  }
  if(!shortest)return rollOut(s,v,prev,y<0?-1:1,side)
 }
 if(!shortest)return false
 const v0=best>3.3?2.797:best>1.525?2.144:1.704
 const duration=best/v0+.158
 const point={...prev,move:0,speed:0,step:s.player.step,skew:0,stair:0}
 shortest[0].d=0
 return {nodes:shortest,length:best,duration,elapsed:0,point,door:shortest.at(-1),ix:1,v0}
}
export function walkIn(s,t,dt){
 const a=t.approach,q=a.point
 a.elapsed=min(a.duration,a.elapsed+dt)
 const now=a.elapsed,u=now/a.duration
 const m=min(.174,a.duration*.234),r=min(now,a.duration-now)
 let d=(now< m?.5*now*now/m:now>a.duration-m?a.duration-m-.5*sq(a.duration-now)/m:now-.5*m)*a.length/(a.duration-m)
 while(a.ix<a.nodes.length-1&&d>a.nodes[a.ix].d)a.ix++
 const p=a.nodes[a.ix-1],b=a.nodes[a.ix]
 const f=clamp((d-p.d)/(b.d-p.d),0,1)
 const x=mix(p.x,b.x,f),y=mix(p.y,b.y,f)
 const delta=hypot(x-q.x,y-q.y)
 const h=s.ground.floor(x,y,mix(p.z,b.z,f))
 let heading=turn(atan2(b.x-p.x,b.y-p.y),a.door.yaw,smooth(.733,.969,u))
 // Anticipate a corner without cutting across the validated clearance
 // path. This only steers the walking pose, never the obstacle test.
 const next=a.nodes[a.ix+1]
 if(next&&!a.rack){
  const angle=atan2(next.x-b.x,next.y-b.y)
  heading=turn(heading,angle,.53*smooth(.488,0,b.d-d))
 }
 if(a.rack&&d>a.rack.start-.3){
  const rack=a.rack,car=t.ref
  const shift=mix(p.pull||0,b.pull||0,f)
  const bend=mix(p.bend||0,b.bend||0,f)
  const {x:cx,y:cy,yaw}=aislePose(rack,shift,bend)
  car.x=cx;car.y=cy;car.yaw=yaw;car.z=car.groundZ=s.ground.floor(cx,cy,car.z)
  car.wheel=rack.wheel+(shift+.172*abs(bend))/car.meta.r
  car.steer=Math.sign(bend)*.59*smooth(0,.36,abs(bend))*smooth(1,.911,u)
  car.bank=damp(car.bank,0,9,dt)
  rack.pulled=shift
  const weight=smooth(rack.start-.265,rack.start+.14,d)
  const back=weight*mix(p.back||0,b.back||0,f)
  const grip=body(car,0,rack.sign*.569)
  heading=turn(heading,atan2(grip.x-x,grip.y-y),back)
  q.pulling=back;q.holdHeight=rack.sign>0?1.041:.863
  q.leading=mix(p.leading||0,b.leading||0,f)
  if(bend)heading=car.yaw+q.leading*.143*smooth(1,.937,u)
 }
 const yaw=turn(q.yaw,heading,1-Math.exp(-dt*16.2))
 q.yaw+=clamp(yaw-q.yaw,-dt*7.69,dt*7.69)
 q.x=x;q.y=y;q.z=Number.isFinite(h)?h:mix(p.z,b.z,f)
 q.speed=delta/(dt||1);q.move=smooth(0,.134,r)
 const k=q.step
 q.step+=delta/stride(max(q.speed,.53),s.costume.scale)
 if(Math.floor(k*2)!==Math.floor(q.step*2))s.sound('step',q,q.speed)
 if(now<a.duration)return true
 t.walking=false;t.origin=s.cam.frame
 t.prev={...q,yaw:a.door.yaw}
 if(!t.ref.bike&&!t.ref.traffic)t.ref.doorTarget=1
 s.sound(t.ref.bike?'mount':'door',t.ref)
 return false
}

