import assert from 'node:assert/strict'
import {scene,seconds} from './state.js'
import {dist,dist2} from '../src/ground.js'
const s=scene(),all=s.sports.teams
assert.equal(all.length,3)
for(let pitch of all){
 let b=pitch.b,z=pitch.z
 s.start(5,{x:pitch.x,y:pitch.y,z,yaw:pitch.yaw,hour:17})
 let last={...b},far=0,passes=[],fault=0,near=9999,separation=1000
 seconds(s,80,{},60,(s,t,i)=>{
  if(i%4===0){
   if(!Number.isFinite(b.x+b.y+b.z))fault++
   for(let a of pitch.team){
    if(!Number.isFinite(s.ground.valid(a.x,a.y,a.z)))fault++
    for(let q of pitch.team)if(a!==q)separation=Math.min(separation,dist(a,q))
   }
   if(last.passes!==b.passes){
    passes.push(Math.round(dist(last,b)*10)/10);last={...b}
   }
   far=Math.max(far,dist(b,pitch))
  }
 })
 console.log(pitch.id,'passes',b.passes,'length',passes.slice(0,11), 'path faults',fault,'far',far.toFixed(2),'nearest',separation.toFixed(2))
 assert.equal(fault,0);assert(b.passes>9)
 let {x,y}=b
 b.vx=b.vy=b.vz=0;b.last=-1;b.z=z+.11;pitch.kicker=null
 s.start(5,{x:x-.199,y:y-.54,z,yaw:0,hour:17})
 assert.equal(s.nearest?.kind,'ball')
 s.key('KeyE')
 seconds(s,.75)
 console.log('E',b.touches,Math.hypot(x-b.x,y-b.y).toFixed(2))
 assert(b.touches===1&&Math.hypot(x-b.x,y-b.y)>4)
}

