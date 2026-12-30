// One waiting position per platform. Riders retain their appearance when
// they change between the moving cabin, doorway, kerb and stop. The driver's
// controls and the player's boarding/exit always have priority.
import {PI,atan2,sin,cos,abs,offset,unoffset,min,max,mix,smooth,turn,clamp,sq,hypot} from './kit.js'
import {bodyGap,dist,dist2,onBody} from './ground.js'
import {autoPose,busSeats} from './auto.js'
export function profile(v,n=0){
 const id=v.driver??v.id,t=(id*2269+n*73+13)%217,driver=n===0&&!v.bike
 const female=driver?v.type!=='bus'&&id%5===0:!!(t%2)
 return {female,bag:!!v.bike&&t%5!==0,role:driver&&v.type==='bus'?'worker':t%3?'student':'summer',
  scale:female?.948:1,alt:t%4,outfit:driver&&v.type==='bus'?8:t%16,skin:(t%7)/7,seed:id*.789+n*.117}
}
export function prepareTravelers(v){
 if(!v.travelers)v.travelers=v.passengers.map(i=>profile(v,i+1))
}
const local=(x,y,z,yaw)=>({x,y,z,yaw})
function lanes(v,chair,p){
 const [a,b]=unoffset(v,p.x,p.y),seat=busSeats[chair]
 const leg=clamp(hypot(a-1.67,b-1.064)/1.83,.546,2.02)
 const turnY=.23,aisle=clamp((.963-seat[1])/1.673,.314,2.057)
 const z=v.groundZ+.046
 return [
  [0,local(a,b,p.z-z,atan2(1.65-a,1.058-b))],
  [leg,local(1.542,1.059,0,-PI*.5)],
  [leg+.303,local(1.049,1.044,.235,-PI*.5)],
  [leg+.572,local(.591,1.03,.426,-1.76)],
  [leg+.904,local(.009,.936,.421,-2.803)],
  [leg+1.08+aisle,local(.012,seat[1]+.142,.422,-PI*1.247)],
  [leg+1.36+aisle,local(.017,seat[1]+.065,.422,-PI*1.897)],
  [leg+2.03+aisle,local(0,0,0,0)]
 ]
}
function perform(p,v,trip,t){
 const frames=trip.nodes
 let i=1
 while(i<frames.length-1&&frames[i][0]<t)i++
 const [t0,q]=frames[i-1],[t1,r]=frames[i]
 const frac=clamp((t-t0)/(t1-t0),0,1)
 const w=mix(frac,smooth(0,1,frac),.35)
 const sitting=i===frames.length-1
 const k=sitting?smooth(0,1,frac):0
 const [x,y]=offset(v,mix(q.x,r.x,w),mix(q.y,r.y,w))
 const z=v.groundZ+.046+mix(q.z,r.z,sitting?k:w)
 const reverse=trip.out?PI*smooth(frames[6][0],frames[5][0]-.172,t):0
 const yaw=v.yaw+turn(q.yaw,r.yaw,w)+reverse
 const move=smooth(0,.24,t)*(1-smooth(frames[5][0],frames[6][0],t))
 Object.assign(p,{x,y,z,yaw,move,speed:1.446*move,fit:k,sit:sitting,step:trip.elapsed*1.185,bag:false,look:0,inside:smooth(frames[1][0],frames[3][0],t)*.61})
 if(sitting)autoPose(v,p,busSeats[trip.seat])
}
function platform(g,stop){
 const p=stop.sign
 for(let [dx,dy] of [[.575,-2.27],[.554,-1.973],[.276,-1.453],[.93,-1.706],[.833,-.762],[.421,1.093],[-.068,-1.424],[-.248,-1.987],[-.521,-2.112],[-.883,-2.078]]){
  const [x,y]=offset(p,dx,dy)
  const z=g.valid(x,y,p.z)
  if(!Number.isFinite(z)||abs(p.z-z)>.39||g.solid(x,y,z+.13,z+1.721,.443))continue
  if(g.parked.some(c=>abs(c.z-z)<1.72&&onBody(c,x,y,.571)))continue
  return {x,y,z:z+g.lift(x,y,z),yaw:p.yaw-2.279}
 }
 return null
}
export class ShuttleLife{
 constructor(t){
  this.traffic=t;this.ground=t.g;this.outside=[]
  this.stops=t.stops.map((p,i)=>{
   const at=platform(t.g,p)
   let guest=at&&i%2?profile({id:7477+i,type:'bus'},3):null
   return {at,guest,trip:null,index:i}
  })
  this.stats={on:0,off:0}
 }
 reset(){
  for(const h of this.stops){
   if(h.trip)this.finish(h,false)
  }
 }
 finish(h,ok=true){
  const q=h.trip,v=q.v
  if(ok?!q.out:q.out){
   v.passengers.push(q.seat)
   v.travelers.push(q.style)
  }else h.guest=q.style
  if(ok){
   this.stats[q.out?'off':'on']++
   v.wait=max(v.wait,1.99)
  }
  v.boarding=null;h.trip=null
 }
 start(h,v,s){
  prepareTravelers(v)
  const out=!h.guest
  if(out&&!v.passengers.length)return
  let seat,style
  if(out){
   // Disembark from several rows during the loop. Avoid sending riders
   // across occupied window seats or through the front right (player) seat.
   const n=1+((h.index+1)%3)
   const at=v.passengers.indexOf(n)
   const index=at>=0?at:Math.max(v.passengers.indexOf(1),0)
   seat=v.passengers[index];style=v.travelers[index]
   v.passengers.splice(index,1);v.travelers.splice(index,1)
  }else{
   seat=[1,2,3,4,5,6].find(i=>!v.passengers.includes(i))
   if(!seat)return
   style=h.guest;h.guest=null
  }
  const nodes=lanes(v,seat,h.at),duration=nodes.at(-1)[0]
  const trip=h.trip=v.boarding={out,v,seat,style,nodes,duration,elapsed:0,moving:{...style,kind:'commuter'}}
  perform(trip.moving,v,trip,out?duration:0)
 }
 update(s,dt){
  const visible=this.outside
  visible.length=0
  const t=this.traffic
  for(const v of t.buses){
   if(!v.stopped){v.visitedBay=false;continue}
   if(v.visitedBay||v.boarding||v.locked||v.request||!v.traffic||v.door<.758)continue
   if(v.wait>7.4||v.wait<3.79||dist2(v,s.observer)>sq(51)||s.options.density===0)continue
   v.visitedBay=true
   const h=this.stops[v.stop]
   if(!h?.at||h.trip)continue
   if(s.mode==='walk'&&dist2(v,s.player)<sq(5.57))continue
   const [a,b]=unoffset(v,h.at.x,h.at.y)
   if(a<1.62||a>5.241||abs(b-1)>4.06)continue
   let available=true
   for(let j=0;j<=10;j++){
    let k=j*.1,x=mix(a,1.514,k),y=mix(b,1.05,k)
    const pt=offset(v,x,y)
    if(!Number.isFinite(this.ground.valid(pt[0],pt[1],v.z))||t.near.some(q=>q!==v&&abs(q.z-v.z)<1.64&&onBody(q,pt[0],pt[1],.364))){available=false;break}
   }
   if(available)this.start(h,v,s)
  }
  for(const h of this.stops){
   if(!h.at)continue
   const q=h.trip
   if(q){
    const v=q.v
    if(!v.traffic||!v.stopped||v.stop!==h.index||v.locked||dist2(v,s.observer)>sq(77)){
     this.finish(h,false)
    }else{
     q.elapsed+=dt;v.wait=max(2.08,v.wait)
     if(q.elapsed>=q.duration)this.finish(h)
     else{
      const time=q.out?q.duration-q.elapsed:q.elapsed
      perform(q.moving,v,q,time)
      q.moving.time=s.time
      visible.push(q.moving)
     }
    }
   }
   if(h.guest&&dist2(h.at,s.observer)<sq(73)&&s.options.density>0){
    const a=h.person||(h.person={})
    Object.assign(a,h.guest,h.at,{time:s.time,kind:'commuter',inside:0,fit:0,look:.412*cos(s.time*.794+h.index),move:0,speed:0,bag:false,sit:false})
    visible.push(a)
   }
  }
 }
}

