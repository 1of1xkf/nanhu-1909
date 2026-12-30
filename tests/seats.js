import {scene,seconds,keysOff,spots} from './state.js'
import {dist,dist2} from '../src/ground.js'
import {offset} from '../src/kit.js'
const s=scene(),g=s.ground
const counts=q=>q.reduce((a,{kind,name,activity})=>{let k=activity||kind;a[k]=(a[k]||0)+1;return a},{})
const rnd=x=>+x.toFixed(2)
console.log('bind',counts(g.indoor),g.benches.length,s.life.all.length,'teachers',s.life.all.filter(q=>q.teaching).map(q=>[q.x,q.y]))
for(let i of [0,7,9,8,15,16,17,18,19,20,10,11]){
 s.start(i);seconds(s,.46)
 let p=s.player
 const near=s.people.filter(q=>dist(q,p)<28&&Math.abs(q.z-p.z)<2.66)
 const seats=g.indoor.concat(g.benches).filter(q=>!q.edge&&Math.abs(q.z-p.z)<.66)
 const q=seats.sort((a,b)=>dist2(a,p)-dist2(b,p))[0]
 const b=s.nearest
 console.log(i,'Z',rnd(p.z-g.nav.ground(p.x,p.y)),rnd(p.yaw),s.people.length,counts(near),s.nearest?.text,q?.name,q&&rnd(dist(q,p)))
 if(i===8)seconds(s,9.1,{y:1})
 if(s.nearest?.kind==='seat'){
  s.key('KeyE');seconds(s,1)
  let a=s.seat,v=s.cam
  console.log(' SIT',i,a.name,[a.x,a.y,a.z,a.yaw,v.actual,v.yaw,v.pitch].map(rnd),'hidden',v.hiddenPlayer)
  s.key('KeyE');seconds(s,1)
  console.log(' OUT',s.mode,'dist',rnd(dist(p,a)), 'valid',Number.isFinite(g.valid(p.x,p.y,p.z)))
 }
}
let ads={}
for(let q of g.benches.concat(g.indoor)){
 if(q.edge)continue
 s.traffic.queryAround(q)
 let out=s.exitAt(q)
 let a=ads[q.name]||(ads[q.name]=[0,0,0,0,0])
 a[0]++
 if(!out)a[1]++
 else{
  if(dist(q,out)>1.7)a[2]++
  if(dist(q,out)<1.19)a[3]++
  if(dist(q,out)>2.4)a[4]++
 }
}
console.log(ads)
