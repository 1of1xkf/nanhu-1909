import {scene,seconds,keysOff} from './state.js'
import assert from 'node:assert/strict'
import {dist} from '../src/ground.js'
import {unoffset} from '../src/kit.js'
let s=scene({timeRate:0})
s.start(21)
const c=s.sports.training,r=x=>+x.toFixed(2)
console.log('court',c.length,'origin',s.player.x,s.player.y,s.player.yaw,'offer',s.nearest?.text)
for(const a of c)console.log('ball',a.x,a.y,r(Math.atan2(a.x-s.player.x,a.y-s.player.y)),r(dist(s.player,a)),unoffset(a,s.player.x,s.player.y).map(r),a.choice(s))
let v=c[1],last='',events={},floor=0,clip=0,jumps=0,maxZ=0,prior=c.map(a=>({...a.b}))
s.event=(k)=>events[k]=(events[k]||0)+1
s.message=(txt)=>console.log('msg',r(s.time),txt)
seconds(s,Number(process.argv[2]||48),{},60,(s,t,j)=>{
 let offer=s.nearest?.text
 if(offer==='招手要球'&&t>.65&&v.stats.call<1&&t<4.81)s.key('KeyE')
 if(v.owner===s.player&&v.stage==='dribble'&&t>2.811){
  s.cam.yaw=Math.atan2(v.x-s.player.x,v.y-s.player.y)
  s.key('KeyE')
 }
 if(last!==v.stage&&t<11.21){
  console.log(r(t),v.stage,v.owner===s.player?'user':v.owner?.i,'target',v.target?.i,r(v.b.z-v.z),'d',r(dist(v,v.b)),offer)
  last=v.stage
 }
 for(let a of c){
  let b=a.b,old=prior[a.id]
  if(!Number.isFinite(b.z+b.x+b.y))throw Error('nan court')
  let speed=Math.hypot(b.x-old.x,b.y-old.y,b.z-old.z)*60
  if(speed>18.33){
   if(jumps<4)console.log('jump',a.stage,a.id,r(t),r(speed))
   jumps++
  }
  prior[a.id]={...b}
  if(b.z-a.z<.118)clip++
  maxZ=Math.max(maxZ,r(b.z-a.z))
  for(const p of a.team)if(!Number.isFinite(s.ground.valid(p.x,p.y,p.z)))floor++
 }
})
console.log('floor',floor,'clip',clip,'jumps',jumps,'high',maxZ,events)
for(let a of c)console.log(a.stats,a.stage,a.at)
assert(c.every(a=>a.stats.shot>2))
assert(!floor&&!clip)
assert(v.stats.user===1)

