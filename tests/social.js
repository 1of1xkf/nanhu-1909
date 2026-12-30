import {scene,seconds,keysOff} from './state.js'
import {dist,dist2,bodyGap} from '../src/ground.js'
import fs from 'node:fs'
const r=x=>Math.round(x*1000)/1000
const args=process.argv.slice(2)
let s=scene({density:1,timeRate:0})
const tests=args.length?args.map(v=>v.split('/').map(Number)):[[9,12.15,1,5.7],[0,7.85,1,22.2],[8,15.05,1,12],[7,7.8,1,17],[5,17,2,9],[9,12,0,12],[1,9,0,9],[2,17.3,0,8]]
const all=[]
for(let [i,h,w,t]of tests){
 s.start(i);s.timeOfDay(h);s.life.jump(s)
 const p=s.focus,g=s.ground,origin={x:p.x,y:p.y}
 let body=0,inc=0,min=1.6,floor=0,step=0,instances=0,npc=0,skips=0,worst=0,movers=0,invalid=0,walls={},vhit=0,risk=0,reach=0,narrow=0,prev=new Map(),pairs=new Set()
 let path=[]
 seconds(s,t,{y:w?1:0,fast:w===2},60,(s,tick,j)=>{
  if(j%4!==0)return
  step++
  const near=s.people.filter(q=>dist2(p,q)<24**2&&Math.abs(p.z-q.z)<4.24)
  for(let a=0;a<near.length;a++){
   const q=near[a]
   if(Math.abs(p.z-q.z)<1.3){
    const d=dist(p,q)
    if(d<min){min=d;worst=[r(tick),q.kind,q.sit?'sit':q.talk?'talk':'walk',q.id]}
    if(!s.vehicle&&d<.41)body++
    if(!s.vehicle&&d<.56)narrow++
   }
   if(q.sit)continue
   let u=prev.get(q.id)
   if(u&&u[1]===j-4){
    let u0=dist(u[0],q)*15
    if(u0>Math.max(4.9,q.rate*1.64))skips++
    if(u0>6.4)invalid++
   }
   prev.set(q.id,[{x:q.x,y:q.y},j])
   if(q.speed>.5)movers++
   instances++
   if(!Number.isFinite(g.valid(q.x,q.y,q.z)))floor++
   if(g.closed(q.x,q.y,q.z))reach++
   for(let v of s.traffic.near){
    if(dist2(v,q)>25||Math.abs(v.z-q.z)>1.5)continue
    if(bodyGap(v,q)<.165)vhit++
   }
   for(let b=a+1;b<near.length;b++){
    const other=near[b]
    if(Math.abs(q.z-other.z)>1.5||other.sit)continue
    const d=dist2(q,other)
    if(d<.47*.47)inc++
    if(d<.315*.315){
     npc++;pairs.add(q.id+'/'+other.id)
     const key=[q.kind,other.kind,q.talk?'group':'',other.talk?'group':''].join('-')
     walls[key]=1+(walls[key]||0)
    }
   }
  }
 })
 const data={i,h,w,t,meters:r(dist(p,origin)),p:r(min),who:worst,body,narrow,step,instances,skips,invalid,floor,reach,vhit,inc,npc,pairs:pairs.size,walls,active:r(movers/instances)}
 all.push(data)
 console.log(i,w,r(dist(p,origin)),r(min),JSON.stringify(worst),body+'/'+narrow+'/'+step,'n',instances,'jmp',skips,invalid,'static',floor,reach,'vh',vhit,'near',inc,'inside',npc,pairs.size,JSON.stringify(walls))
}
fs.writeFileSync('work/social.json',JSON.stringify(all,null,1))
