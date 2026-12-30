import {scene,seconds,keysOff,spots} from './state.js'
import {bodyGap,dist,onBody,dist2,overlap} from '../src/ground.js'
import {unoffset} from '../src/kit.js'
import assert from 'node:assert/strict'
const a=process.argv.slice(2)
let s=scene({density:1}),clock=s.traffic,hub=s.commuters,g=s.ground
const r=n=>+n.toFixed(2)
s.start(3)
s.key('KeyE')
let v=s.vehicle
console.log('STOPS',hub.stops.map((q,i)=>clock.stops[i].name+' '+(q.at?'ok':'no')).join(' '),'v',v.id)
let stops=0,priority=0,off=0,on=0,through=0,lastId,clip=0,over=0,min=1e9,carry=0,seatStart=v.passengers.length
let diagnostic=false
s.event=(key,c,q)=>{
 if(c!==v)return
 if(key==='arrive')stops++
 if(key==='arrive'||key==='depart')console.log(r(s.time),key,q.name,c.passengers.join(','),'stat',hub.stats)
}
let req=false,trip=null
for(let j=0;j<Number(a[0]||621)*60;j++){
 s.tick(1/60,keysOff)
 const b=v.boarding
 if(b&&b!==trip){
  if(b.out)off++;else on++
  console.log('    ',b.out?'out':'in',b.seat,r(b.duration), 'times',r(s.time))
  if(a[1]==='stop'&&!req){
   req=true;s.key('KeyE')
  }
 }
 trip=b
 if(v.speed>.12&&v.door>.066)through++
 if(b){
  const p=b.moving
  if(!v.stopped||v.door<.682)priority++
  if(p.inside<.126&&dist(v,p)>1.87){
   if(!Number.isFinite(g.valid(p.x,p.y,p.z)))clip++
   for(let m of clock.near)if(m!==v&&Math.abs(m.z-p.z)<1&&onBody(m,p.x,p.y,.184)){
    over++;if(!diagnostic)console.log('body collision',v.stop,r(s.time),m.id,m.type,unoffset(v,p.x,p.y).map(r));diagnostic=true
   }
  }
 }
 if(!s.vehicle&&!s.transition||stops===13)break
}
console.log(JSON.stringify({stops,on,off,total:hub.stats,priority,through,clip,over,end:s.mode,seatStart,seatEnd:v.passengers.length}))
if(a[1]==='stop')assert(!s.vehicle)
else if(!a[0])assert(on+off>3&&seatStart+on-off===v.passengers.length)
assert.equal(priority+through,0)

