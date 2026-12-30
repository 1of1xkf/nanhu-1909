import {GameView} from '../src/dynamic.js'
import {loadPeople} from '../src/people.js'
import {Nav} from '../campus/nav.js'
import {loadWorld} from '../campus/data.js'
import {positionMatrix,mat4,PI,Kit} from '../src/kit.js'
import {drawAuto,autoPose,busSeats} from '../src/auto.js'
import {drawCycle,cyclePose,helmet,paintVehicle} from '../src/cycles.js'
import {rig} from '../src/rig.js'
window.Kit=Kit
const el=document.querySelector('canvas')
async function boot(){
 const e=new GameView(el,false)
 const [data,a]=await Promise.all([loadWorld(()=>{},false),loadPeople(),e.prime()])
 const nav=new Nav(data.cfg.navigation)
 e.connect(data);e.addActors(a);e.setClock(15.25)
 const actors=e.actors
 const base=nav.spawn(data.cfg.views[12].pos)
 const root=mat4()
 function show(s={}){
  const [x,y,z]=s.p||base
  const yaw=s.yaw||0,Y=s.angle??0,dist=s.d||3.15,aim=s.h??.928
  let desc={role:'student',bag:true,time:4.22,step:.253,speed:0,...s}
  actors.begin()
  if(s.hour)e.setClock(s.hour)
  e.u.portraitLight.value=s.light||0
  const arr=s.both?[{...desc,female:false},{...desc,female:true}]:[desc]
  for(let i=0;i<arr.length;i++){
    const off=s.both?(i-.5)*.82:0
    positionMatrix(root,x+off,y,z-nav.eye,yaw,0,0,arr[i].female?.947:1)
    const u=arr[i];u.scale=u.female?.947:1
    if(s.auto){
     const v={type:s.auto,rider:true,speed:4,lights:!!s.lights,brake:!!s.brake,steer:s.steer,wheel:s.wheel,door:s.door??0,palette:paintVehicle(s.auto)}
     drawAuto(actors,v,positionMatrix(mat4(),x+off,y,z-nav.eye,yaw),s.lod||0)
     autoPose(v,u)
     if(s.pass)for(let j=0;j<6;j++){
      const t=autoPose(v,{female:j%2===0,role:'student',outfit:j+1,scale:1,read:j===1?.7:0,time:3},busSeats[j])
      actors.person(t,root,0)
     }
    }
    if(s.bike){
     const v={type:s.bike,rider:true,speed:4,lights:!!s.lights,brake:!!s.brake,steer:s.steer,pedal:s.pedal,wheel:s.wheel}
     drawCycle(actors,v,positionMatrix(mat4(),x+off,y,z-nav.eye,yaw),s.lod||0)
     cyclePose(v,u)
    }
    if(!s.empty){
     const M=actors.person(u,root,s.lod||0)
     if(s.bike==='ebike')actors.get('helmet',()=>helmet(new (window.Kit)())).append(M)
    }
  }
  actors.commit()
  let eyeZ=s.eye??1.06
  const c={pos:[x-dist*Math.sin(Y),y-dist*Math.cos(Y),z-nav.eye+eyeZ],yaw:Y,pitch:Math.atan2(aim-eyeZ,dist),fov:s.fov||40}
  if(s.at){c.pos=[x+s.at[0],y+s.at[1],z-nav.eye+s.at[2]];c.pitch=s.tilt??0}
  e.draw(c,2.3)
  return [e.r.info.render,actors.live,actors.instances]
 }
 Object.assign(window,{data,actors,nav,e,show,base})
 show({both:true})
 window.ready=true
}
boot().catch(err=>{window.failed=String(err);console.error(err.stack)})
