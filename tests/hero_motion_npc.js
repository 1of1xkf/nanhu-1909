// Optional --baseline FILE points at a bundled, pre-upgrade src/rig.js.
// Compare every element of every world*inverseBind matrix, not just vertices
// near the current camera. The same rig pool is used for avatars and crowds.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {scene,seconds} from './state.js'
import {mat4,positionMatrix} from '../src/kit.js'
import {pose,rig,stride} from '../src/rig.js'
import {cyclePose} from '../src/cycles.js'
import {autoPose} from '../src/auto.js'
import {carried} from '../src/belongings.js'

const index=process.argv.indexOf('--baseline')
const old=index>=0?await import(pathToFileURL(process.argv[index+1]).href):null
const world=scene({timeRate:0,density:1,quality:1})
const crowd=world.life.all,shared=rig(),before=old?.rig(),root=mat4()
assert.equal(shared.length,17)
const count=crowd.length
const stats={campus:count,compared:0,actors:0,bones:shared.length,maxDifference:0,nearby:{}}
function check(s){
 assert(!s.user)
 positionMatrix(root,s.x||0,s.y||0,s.z||0,s.yaw||0,s.pitch||0,s.bank||0,s.scale||1)
 const m=pose(shared,s,root)
 assert.equal(m,shared)
 assert.equal(m.length,17)
 const ref=old?.pose(before,s,root)
 for(let b=0;b<17;b++){
  const a=m[b].elements
  for(let k=0;k<16;k++){
   assert(Number.isFinite(a[k]))
   if(ref){
    const error=Math.abs(a[k]-ref[b].elements[k])
    stats.maxDifference=Math.max(stats.maxDifference,error)
    stats.compared++
   }
  }
 }
 if(old)assert.equal(stride(s.speed||0,s.scale),old.stride(s.speed||0,s.scale))
 stats.actors++
}
for(const s of crowd)check(s)
for(const k of [0,1,15,16,5,19,3]){
 world.start(k)
 seconds(world,.51)
 const avatar=pose(shared,{...world.character,user:true},root.identity())
 assert.equal(avatar.length,18)
 assert.equal(world.life.all.length,count)
 stats.nearby[k]=world.people.length
 for(const desc of world.people)check({...desc,prop:carried(desc,world,0)})
}
for(const type of ['cycle','share','ebike','car','bus']){
 for(let i=0;i<57;i++){
  const v={type,steer:.57*Math.sin(i*.47),speed:4,pedal:i*.286,standing:0}
  const q={time:i/30,scale:.947+(i%2)*.053,speed:v.speed}
  check(type==='car'||type==='bus'?autoPose(v,q):cyclePose(v,q))
 }
}
assert(count>0)
assert.equal(stats.maxDifference,0)
console.log(JSON.stringify(stats))

