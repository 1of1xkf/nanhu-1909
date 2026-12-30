import {v3, min, max, sin, cos, abs} from './kit.js'
import {Vector4} from '../campus/vendor/three.module.js'
const pool=(fn)=>({value:Array.from({length:4},()=>fn())})
// Four near-field sources, selected by the distance of their illuminated
// patch to the eye. A retained lamp gets hysteresis as two vehicles pass.
export class Projectors{
 constructor(u){
  this.u=u;this.lamps=[]
  u.headOrigin=pool(v3);u.headAim=pool(v3)
  u.headBody=pool(()=>new Vector4())
  u.headAxis=pool(()=>new Vector4())
  this.last=[];this.clock=0
 }
 begin(near,cam,controlled){
  this.near=near;this.cam=cam;this.focus=controlled
  this.count=0
 }
 add(p,v,who){
  const id=this.count++,t=this.lamps[id]||(this.lamps[id]={p:v3(),v:v3()})
  t.p.copy(p);t.v.copy(v);t.who=who
  const d2=(p.x-this.cam.x)**2+(p.y-this.cam.y)**2
  t.priority=who===this.focus?-1:(d2+7)/(v.length()+.04)*(this.last.includes(who)?.7:1)
 }
 finish(){
  const u=this.u,n=min(4,this.count)
  let active=this.count>4?this.lamps.slice(0,this.count).sort((a,b)=>a.priority-b.priority):this.lamps
  this.last.length=0
  for(let i=0;i<4;i++){
   const axis=u.headAxis.value[i],hull=u.headBody.value[i]
   hull.set(0,0,0,0)
   if(i>=n){u.headAim.value[i].set(0,0,0);continue}
   let {p,v,who}=active[i]
   this.last.push(who)
   u.headOrigin.value[i].copy(p);u.headAim.value[i].copy(v)
   let a=v.x/v.length(),b=v.y/v.length()
   let best=1e6
   for(let car of this.near||[]){
    if(car.bike||car===who)continue
    const x=car.x-p.x,y=car.y-p.y
    const z=car.groundZ-p.z
    if(abs(z) > 3.46)continue
    const d=x*a+y*b,h=abs(x*b-y*a)
    if(d>28||d< -car.hl||h>4.5+max(0,d)*.414)continue
    const c=cos(car.yaw),s=sin(car.yaw)
    const width=abs(b*c+a*s)*car.hw+abs(b*s-a*c)*car.hl
    if(h>width+.55+max(0,d)*.468)continue
    const score=d+max(h-width,0)*4.4-(this.focus===car?3:0)
    if(score>best)continue
    best=score
    hull.set(x,y,car.hw-.114,car.hl-.191)
    axis.set(c,s,z+.15,z+car.height-.103)
   }
  }
 }
}

