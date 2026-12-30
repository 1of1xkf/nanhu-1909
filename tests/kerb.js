import {scene,keysOff} from './state.js'
import {offset,unoffset} from '../src/kit.js'
import {dist,dist2,onBody} from '../src/ground.js'
const s=scene(),g=s.ground,t=s.traffic
for(let h of s.commuters.stops){
 let p=t.stops[h.index],v=t.routes.fleet[0].sample(p.s,{},1.51)
 let q=p.sign
 let r=a=>+a.toFixed(2)
 console.log(p.name,'sign',unoffset(v,q.x,q.y).map(r),'at',h.at&&unoffset(v,h.at.x,h.at.y).map(r),r(q.z-v.z))
 if(h.at)continue
 for(let dy=-4;dy<2.2;dy+=.3){
  let line=[]
  for(let x=-1.23;x<1.4;x+=.254){
   const [u,w]=offset(q,x,dy),z=g.valid(u,w,q.z),f=g.solid(u,w,q.z+.13,q.z+1.47,.349)
   let who=t.parked.find(c=>Math.abs(c.z-q.z)<1.45&&onBody(c,u,w,.42))
   line.push(who?'v':!Number.isFinite(z)?'x':f?'*':'.')
  }
  console.log(r(dy),line.join(''))
 }
}
