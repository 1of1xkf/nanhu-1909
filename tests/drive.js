import {scene,seconds} from './state.js'
import {unoffset,offset,PI,cos,sin,abs} from '../src/kit.js'
import {onBody,overlap,dist,dist2,bodyGap,gapTo} from '../src/ground.js'
let s=scene()
const arg=process.argv
const runs=arg[2]?JSON.parse(arg[2]):[[1,1.51,'demo',12.4],[1,.11,'',16],[2,.2,'',10],[6,.2,'',17],[4,2,'',14]]
for(const [i,start,move,time]of runs){
 if(move!=='chain')s=scene()
 if(i===0){s.start(0);s.key('KeyE');seconds(s,1.1)}
 else s.start(i)
 s.hour=({demo:9.26,evening:17.19,early:7.85,rain:14,night:20})[move]??s.hour
 seconds(s,start)
 let v=s.vehicle,t=0,last=0,stops=0,safe=0,mileage=0,bad=0,left=0,events=[],times=[],blocked=0
 const round=t=>Math.round(t*100)/100
 let near=(v)=>{
  let out=[]
  for(let q of s.traffic.near){
   if(v===q||dist2(q,v)>29)continue
   const [x,y]=unoffset(v,q.x,q.y)
   if(y<0)continue
   out.push([q.type,q.id,round(x),round(y),round(q.speed),round(gapTo(v,q)),round(q.yaw)])
  }
  for(let q of s.people){
   if(Math.abs(q.z-v.z)>1.5||dist2(q,v)>29)continue
   const [x,y]=unoffset(v,q.x,q.y)
   if(y<0)continue
   out.push([q.kind,q.id,round(x),round(y),round(q.speed),round(bodyGap(v,q)),round(q.yaw)])
  }
  return out
 }
 const x0=v.x,y0=v.y
 s.event=(e,q,speed)=>{if(q===v&&['yield','hit'].includes(e))events.push([e,round(t),round(v.x),round(v.y),round(speed),near(v)])}
 seconds(s,time,k=>{
  t=k
  let x=0
  if(move==='demo'){
   if(k===Math.round(2.81*60)/60)s.key('KeyB')
   x=k>4.516&&k<4.876?.634:k>5.013&&k<5.366?-.642:0
  }
  return {y:1,x,fast:move==='fast'}
 },60,(s,t,i)=>{
  if(s.ground.hit(v))bad++
  if(v.speed<.5&&t>1.5)blocked++
  if(v.safety)safe++
  if(i%30===0)times.push(round(v.speed))
  for(let q of s.traffic.near)if(v!==q&&dist2(v,q)<53&&overlap(q,v))left++
 })
 console.log(i,start,move,'D',round(Math.hypot(v.x-x0,v.y-y0)),'block',round(blocked/60),'yield',round(safe/60),'staticPen',bad,'overlap',left,'impacts',events.length,JSON.stringify(events.slice(0,3)))
 console.log(times.map(x=>x.toFixed(1)).join(' '))
}

