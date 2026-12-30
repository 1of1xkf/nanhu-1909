import fs from 'node:fs'
import {CampusGame,keysOff} from '../src/simulation.js'
import {Life} from '../src/life.js'
import {overlap,dist2,onBody} from '../src/ground.js'
const get=name=>JSON.parse(fs.readFileSync('work/'+name+'.json'))
let inst=get('inst')
for(const k in inst)inst[k]=new Float32Array(inst[k].flat())
const s=new CampusGame({cfg:{navigation:get('nav'),views:get('views'),inst}},{timeRate:6,density:Number(process.argv[3]||1)},Life)
let t=s.traffic
const dt=1/(Number(process.argv[2])||60)
const duration=Number(process.argv[4]||640)
let count=0,f=0,arrival=0,blocked=0,bad=0,inline=0,worst=0,loopOK=0,doors=0,miss=0
let last=-1,near=0,warm=0,begin=performance.now()
function detail(v){
 let cars=t.near.filter(q=>v!==q&&dist2(q,v)<83)
 let people=s.people.filter(q=>dist2(q,v)<64)
 return [v.id,v.x.toFixed(1),v.y.toFixed(1),v.wait,v.stop,v.extra,v.lane, v.speed.toFixed(2), v.stopped, cars.map(c=>[c.id,c.type,(c.x-v.x).toFixed(1),(c.y-v.y).toFixed(1),c.stuck?.toFixed(2),c.speed.toFixed(1),c.yaw,c.lane,c.extra,c.escape,c.overtake?.id,c.d]),people.map(c=>[c.id,c.kind,(c.x-v.x).toFixed(1),(c.y-v.y).toFixed(2),c.speed.toFixed(1),c.yaw,c.drift,c.preference,c.dir,c.loiter,c.still])]
}
if(process.argv[5]==="call"){
 for(let dur of [9.1,4.3,6.59,4.76,5.2,1.74,2.55]){
  for(let i=0;i<dur/dt;i++)s.step(dt,keysOff)
  s.start(3)
  console.log('CALL',s.time.toFixed(1),JSON.stringify(detail(t.buses.find(q=>q.wait===15))))
 }
}else s.start(3)
s.key('KeyE')
const v=s.vehicle
s.hour=Number(process.argv[6]||19.8)
s.event=(e,q,p)=>{
 if(e==='arrive'&&q===v){
   count++;console.log('arrival',p.name,s.time.toFixed(1),s.people.length,Math.round(performance.now()-begin))
 }
}
for(let j=0;j<duration/dt;j++){
 s.step(dt,keysOff)
 if(!s.vehicle){console.log('left vehicle');break}
 if(v.stuck>2.25&&!v.stopped){
  if(!blocked)console.log('stuck',s.time.toFixed(1),JSON.stringify(detail(v)))
  blocked++;if(v.stuck>13){console.log('freeze',s.time.toFixed(1),JSON.stringify(detail(v)));break}
 }
 if(j%6===0){
  if(!v.stopped&&v.door>.01)doors++
  if(s.ground.hit(v))bad++
  for(let q of t.near)if(v!==q&&dist2(v,q)<45&&overlap(q,v)){
   if(!f)console.log('overlap',s.time.toFixed(1),JSON.stringify(detail(v)))
   f++
  }
  for(let q of s.people)if(Math.abs(q.z-v.z)<1.5&&onBody(v,q.x,q.y,.17)){
   if(!inline)console.log('ped',s.time.toFixed(1),q.kind,q.x-v.x,q.y-v.y)
   inline++
  }
  worst=Math.max(worst,v.stuck||0)
  if(count>=12)break
 }
}
console.log(JSON.stringify({count,blocked,bad,overlap:f,inline,worst,doors,sim:s.time,ms:performance.now()-begin}))
