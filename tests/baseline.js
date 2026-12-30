import {CampusView} from '../campus/engine.js'
import {loadWorld} from '../campus/data.js'
import {Nav} from '../campus/nav.js'
const args=new URLSearchParams(location.search),lite=args.has("lite")
const e=new CampusView(document.querySelector("canvas"),null,lite)
async function boot(){
 const [d]=await Promise.all([loadWorld(()=>{},lite),e.prime()])
 e.connect(d)
 let nav=new Nav(d.cfg.navigation)
 const jump=(id,extra={})=>{
   const v=d.cfg.views[id], [x,y,z]=v.target.map((a,i)=>a-v.pos[i])
   const c={pos:v.pos,yaw:Math.atan2(x,y),pitch:Math.atan2(z,Math.hypot(x,y)),fov:60,...extra}
   if(extra.hour!=null)e.setClock(extra.hour)
   e.draw(c,12);return c
 }
 e.setQuality(+(args.get("q")??1)); e.setClock(15.6)
 const bench=async(id,duration=2400,extra={})=>{
   const c=jump(id,extra),frames=[],costs=[]
   let t0=performance.now(),t1=t0
   const ctr=e.r.info.render
   for(let i=0;i<360;i++){
     await new Promise(requestAnimationFrame)
     const now=performance.now()
     if(i>5){frames.push(now-t1);costs.push([ctr.calls,ctr.triangles])}else t0=now
     t1=now
     if(now-t0>=duration&&i>9)break
     c.yaw+=.002;e.draw(c,now*.001)
   }
   frames.sort((a,b)=>a-b)
   return [id,frames.length,Math.round(10000*frames.length/(t1-t0))*.1,frames[Math.floor(frames.length*.95)].toFixed(1),costs.at(-1),e.u.isLake.value,e.u.polish.value]
 }
 Object.assign(window,{e,d,nav,jump,bench,ready:true})
 jump(12)
}
boot().catch(e=>{window.failed=e.toString();console.error(e)})
