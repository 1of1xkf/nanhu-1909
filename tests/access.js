import {scene,seconds,keysOff} from './state.js'
import {offset,unoffset,PI} from '../src/kit.js'
import {onBody,bodyGap,dist,dist2} from '../src/ground.js'
import {approach} from '../src/transfer.js'
import assert from 'node:assert/strict'
let s=scene({density:.62}),g=s.ground,T=s.traffic
const rnd=x=>Math.round(x*100)/100
const plans={}
for(const v of T.parked){
 T.queryAround(v)
 let q=plans[v.type]??={fleet:0,options:0,valid:0,direct:0,failed:0,unusable:[]}
 q.fleet++
 let possible=0
 for(let k=0;k<14;k++){
  const a=k*2*PI/14
  let [x,y]=offset(v,(v.hw+.76)*Math.cos(a),(v.hl+.73)*Math.sin(a))
  if(!Number.isFinite(g.valid(x,y,v.z))||T.near.some(a=>a!==v&&onBody(a,x,y,.316)))continue
  q.options++
  const plan=approach(s,v,{x,y,z:v.z,yaw:v.yaw})
  if(plan===false){q.failed++;continue}
  possible++
  q.valid++
  if(!plan)q.direct++
 }
 if(!possible)q.unusable.push(v.id)
}
for(const k in plans){let q=plans[k];console.log(k,q.fleet,q.options,q.valid,q.failed,'none',q.unusable.length,q.unusable.slice(0,9))}
const trial=(i,hz,start,offset0,key='KeyE')=>{
 s=scene({density:.62});g=s.ground;T=s.traffic
 s.start(i)
 let v=s.vehicle
 if(start){
  s.release()
  const [x,y]=offset(v,...offset0)
  const q=g.spawn(x,y,v.z)
  s.player.put(q,v.yaw)
  s.cam.reset(v.yaw)
  T.queryAround(q)
 }
 const show=()=>{s.tick(1/hz,keysOff)}
 show()
 let nearest=s.nearest?.text
 s.key(key)
 let t=s.transition,plan=t?.approach?.length
 v=t?.ref||v
 if(!t){console.log('No plan',i,start,offset0,nearest,s.mode);return}
 let elapsed=0,pre=null,peak=0,min=99,cam0=null,maxD=0,notes=[]
 for(let j=0;j<7*hz&&s.transition;j++){
  show()
  let a=s.character
  if(t.walking){
   if(pre)peak=Math.max(peak,dist(pre,a)*hz)
   min=Math.min(min,bodyGap(v,a))
   pre=a
  }
  const cam=s.cam.frame.pos
  if(cam0)maxD=Math.max(maxD,Math.hypot(...cam.map((a,i)=>a-cam0[i])))
  cam0=cam;elapsed+=1/hz
  if(j%Math.round(hz*.35)===0)notes.push([rnd(elapsed),rnd(v?.door||0),rnd(t.u),t.walking?1:0].join('/'))
 }
 console.log(i,start,offset0||'-',nearest,s.mode,'d',rnd(plan||0),'time',rnd(elapsed),'walk',rnd(peak),'margin',rnd(min),'delta',rnd(maxD),'key',key)
 assert(!s.transition)
 if(start)assert(s.mode==='drive'||s.mode==='ride')
}
for(let l of [[4,60,1,[1.889,0]],[4,60,1,[1.77,-.38]],[4,60,1,[0,3.27]],[4,60,1,[-1.85,-.14]],[4,60,1,[-1.85,1.31]],[4,60,0],[0,60,0],[3,60,0],[3,60,0,null,'KeyF'],[6,60,1,[1.01,.557]],[1,60,1,[.16,1.64]]])trial(...l)
for(let type of ['car','ebike','share','cycle','bus']){
 s=scene()
 s.start(0)
 let msg=s.setVehicle(type)
 if(!msg)seconds(s,8)
 console.log('drop',type,s.mode,s.vehicle?.type,msg)
}
