import {Transport} from '../src/transport.js'
import {loadGame} from './world.js'
import {overlap,dist2} from '../src/ground.js'
const g=loadGame(),t=new Transport(g),v=t.buses[0]
console.log('moving',t.moving.length,'static',t.parked.length)
if(process.argv[2])console.log(t.parked.filter(v=>v.id>=1001).map(v=>[v.id, v.type, v.x.toFixed(2),v.y.toFixed(2),v.z.toFixed(2),v.yaw.toFixed(3)].join(' ')).join('\n'))
let count=0,failed=0,wrong=0,standing=0,distance=0,inside=0,stalls=0,over=0
let state={player:v,vehicle:v,people:[],dark:false}
t.event=(e,q,site)=>{
 if(q===v&&e==='arrive'){console.log('arrival',site.name,t.clock.toFixed(1),q.speed, Math.sqrt(dist2(v,site)).toFixed(3));count++}
}
let begin=performance.now()
for(let i=0;i<30*660;i++){
 t.update(1/30,state,v)
 distance+=v.speed/30
 if(v.stuck>4)stalls++
 if(i%6===0){
  if(g.hit(v))failed++
  let cur=t.near.filter(q=>q!==v&&dist2(q,v)<10*10&&overlap(q,v))
  if(cur.length>0){over++;console.log("over",i/30,v.x,v.y,v.speed,cur.map(q=>[q.id,q.type,q.x,q.y,q.speed,q.extra]))}
  if(v.stopped&&v.wait>2&&v.door>.95)standing++
  if(!v.stopped&&v.door>.1)wrong++
  for(let q of t.near)if(q.traffic&&dist2(q,v)<55*55&&g.hit(q))inside++
 }
 if(i>=600&&v.stuck>3){console.log("stuck",i,v.x,v.y,v.extra,v.yaw,v.speed, t.near.filter(q=>q!==v&&dist2(q,v)<90).map(q=>[q.type,q.x,q.y,q.speed,q.extra,q.holdLane,q.overtake?.id,q.id,q.lane,q.yaw,q.stuck]));break}
 if(count===13)break
}
console.log({count,failed,wrong,stalls,over,inside,standing,distance,time:t.clock,ms:performance.now()-begin})

