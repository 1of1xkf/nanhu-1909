import {scene,seconds,keysOff} from './state.js'
import {offset,unoffset,PI} from '../src/kit.js'
import {dist,bodyGap,onBody,overlap,gapTo} from '../src/ground.js'
const s=scene({},false),g=s.ground,T=s.traffic
for(let i of [6,8,23,47,55,70,81,101,113,204,339,410,468]){
 let v=T.parked[i-1]
 console.log(i,v.type,[v.x,v.y,v.z,v.yaw].map(q=>+q.toFixed(2)),T.parked.filter(q=>q!==v&&dist(v,q)<2.49).map(q=>[q.id,...unoffset(v,q.x,q.y).map(a=>+a.toFixed(2)),+(q.yaw-v.yaw).toFixed(2)]))
}
let bad=0,over=0,span=0
for(let v of T.parked){
 if(g.hit(v))bad++
 for(let q of T.parked)if(q!==v&&dist(q,v)<2.93&&overlap(v,q)){over++;span=Math.max(span,-gapTo(v,q))}
}
console.log('hit',bad,over,span)
