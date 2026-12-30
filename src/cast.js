import {Kit,mat4,positionMatrix,cos,sin,sq,abs,max,min,hypot,offset,smooth,PI,TAU,rand} from './kit.js'
import {drawLake} from './swans.js'
import {drawAuto,autoPose,busSeats} from './auto.js'
import {drawCycle,cyclePose,helmet} from './cycles.js'
import {showBall} from './field.js'
import {carried,drawHeld} from './belongings.js'
import {contact,props,book} from './setpieces.js'
const root=mat4(),vehicle=mat4()
import {profile as variant,prepareTravelers} from './riders.js'
const cap=(sys,b)=>sys.get('helmet',()=>helmet(new Kit()),32).append(b)
function ped(sys,a,lod,s){
 if(!a.user||a.prop===undefined)a.prop=carried(a,s,lod)
 positionMatrix(root,a.x,a.y,a.z,a.yaw,a.pitch||0,a.bank||0,a.scale||1)
 const b=sys.person(a,root,lod)
 if(a.vehicle==='ebike'&&lod===0&&a.fit!==0&&!(a.user&&sys.hero&&sys.avatarLod<2))cap(sys,b)
 if(a.table&&lod<2)book(sys,a)
 if(a.prop)drawHeld(sys,root,a,lod)
}
function passenger(sys,a,v,z,lod){
 positionMatrix(root,v.x,v.y,z,v.yaw,v.pitch,v.bank,a.scale)
 const b=sys.person(a,root,lod)
 if(v.type==='ebike'&&lod===0)cap(sys,b)
}
import {entryBarriers} from './eastGate.js'
import {daisyBatches} from './meadow.js'
import {clockDials} from './tower.js'
export class Cast{
 constructor(view){
  this.view=view;this.sys=view.actors
  this.entry=entryBarriers(view.directory)
  this.daisies=daisyBatches(view)
  this.clock=clockDials(view)
  this.count=0;this.fleet=0
 }
 configure(c){
  const v=this.view
  this.x=c.pos[0];this.y=c.pos[1];this.z=c.pos[2]
  this.h=sin(c.yaw);this.k=cos(c.yaw);this.p=sin(c.pitch);this.q=cos(c.pitch)
  const aspect=v.eye.aspect||1
  this.cone=Math.cos(Math.atan(Math.tan(c.fov*PI/360)*Math.hypot(aspect,1))+.124)
  this.low=v.q===0
  this.limit=v.q===0?71:v.q===1?108:133
  this.count=0;this.fleet=0
 }
 distance(p,pad=1.4){
  const x=p.x-this.x,y=p.y-this.y,z=p.z+1.026-this.z,d=sq(x)+sq(y)+sq(z)
  if(d>sq(this.limit+pad+14))return 1e5
  const r=Math.sqrt(d)
  if(this.rear&&r<41)return r
  if(r>17&&((this.h*x+this.k*y)*this.q+z*this.p<r*this.cone-pad))return 1e5
  return r
 }
 drawVehicle(v,s){
  const sys=this.sys,bike=v.bike,active=v===s.vehicle,bus=v.type==='bus'
  let d=this.distance(v,bike?1.6:3.43)
  if(!active&&d>(bike?this.limit*.801:this.limit+11))return
  const lod=active?0:d<(this.low?7.5:11.2)?0:d<(this.low?19:bike?25:34)?1:2
  this.fleet++
  const z=v.groundZ+s.ground.lift(v.x,v.y,v.z,true)+.006
  const pitch=v.pitch,bank=v.bank
  positionMatrix(vehicle,v.x,v.y,z,v.yaw,pitch,bank)
  if(bike)drawCycle(sys,v,vehicle,lod)
  else drawAuto(sys,v,vehicle,lod)
  if(d<52)contact(sys,v.x,v.y,z,v.yaw,bike?.94:2.79,bike?2.39:v.meta.length*1.36,bike?.367:.79,v.slope||0,v.camber||0)
  if(v.traffic&&(bike||d<45||bus)){
   let a=v.style||(v.style=variant(v))
   a.time=s.time
   a.speed=v.speed;a.fit=1
   if(v.bike)cyclePose(v,a)
   else autoPose(v,a)
   passenger(sys,a,v,z,active&&s.cam.first?0:d<6.6?0:d<20?1:2)
   this.count++
  }
  if(bus&&v.passengers&&(active||d<37)){
   prepareTravelers(v)
   for(let i=0;i<v.passengers.length;i++){
    let k=v.passengers[i],a={...v.travelers[i]}
    if(active&&k===s.seatIndex&&s.mode==='passenger')continue
    a.time=s.time+k*1.8
    a.look=.285*sin(s.time*.74+i)+.23*cos(s.time*.337+k)
    autoPose(v,a,busSeats[k])
    passenger(sys,a,v,z,active&&(s.cam.first||s.cam.pov===2)?0:d<15?1:2)
    this.count++
   }
  }
 }
 draw(s,c,menu=false){
  const sys=this.sys
  this.entry?.(s,c,menu)
  this.daisies?.(c)
  this.clock?.(s.hour)
  this.configure(c);sys.state=s;sys.begin(s.traffic.near,this,s.vehicle)
  this.rear=this.view.rear?.prepare(s,menu)
  const p=s.character
  const boom=this.view.u.focusBoom.value
  const focus=s.vehicle||p,run=!menu&&!s.cam.flying&&!s.cam.hiddenPlayer
  let dx=focus.x-this.x,dy=focus.y-this.y,dz=focus.z+(s.vehicle&&!s.vehicle.bike?1.04:1.36)-this.z
  let dir=Math.hypot(dx,dy,dz)||.001
  boom.set(dx/dir,dy/dir,dz/dir,run?dir:0)
  if(p.preview){
   p.user=true
   ped(sys,p,0,s)
   contact(sys,p.x,p.y,p.z,p.yaw,.794,1.04,.44)
   sys.commit()
   return
  }
  if(!menu&&this.distance(p)<125){
   // A first-person body still casts a shadow and appears in reflections.
   const transfer=s.transition
   const phase=transfer?(transfer.enter?transfer.u:1-transfer.u):1
   p.veil=s.cam.hiddenPlayer?1:transfer?.mode==='passenger'?smooth(.598,.688,phase):0
   // In a true eye view the passenger sees their actual arms and legs.
   // Hide only the head and objects within the head clearance region.
   if(s.cam.first&&s.cam.hiddenPlayer&&!transfer&&!s.cam.flying&&!s.cam.mixTime)p.veil=-1
   p.user=true;ped(sys,p,0,s)
   if(s.mode==='walk'){
    const a=s.player
    contact(sys,a.x,a.y,a.z+s.ground.lift(a.x,a.y,a.z),p.yaw,.794,1.04,.435-min(.33,a.rise*.51))
   }
  }
  if(s.vehicle)this.drawVehicle(s.vehicle,s)
  const things=s.cam.flying||menu?[...s.traffic.parked,...s.traffic.moving]:s.traffic.near
  for(let i=0;i<things.length;i++){
   const v=things[i]
   if(v!==s.vehicle)this.drawVehicle(v,s)
  }
  for(let a of s.people){
   if(a.kind==='commuter')continue
   let d=this.distance(a)
   if(d>this.limit)continue
   let lod=d<(this.low?6.5:11.2)?0:d<(this.low?19:28)?1:2
   if(d>8&&a.study&&abs(a.z-this.z)>3.7)continue
   let person=a
   if(lod>0){
    person=a.medium||(a.medium={...a,alt:a.alt,bag:a.bag})
    person.x=a.x;person.y=a.y;person.z=a.z;person.yaw=a.yaw;person.time=a.time
    person.step=a.step;person.speed=a.speed;person.move=a.move;person.stair=a.stair
    person.hoops=a.hoops;person.chat=a.chat;person.look=a.look;person.strike=a.strike;person.read=a.read;person.explain=a.explain;person.lookUp=a.lookUp
   }
   let fade=max(smooth(1.29,1.034,d),smooth(.98,.67,Math.hypot(a.x-this.x,a.y-this.y))*smooth(1.99,1.16,abs(a.z+1.09-this.z)))
   if(run&&d<dir+.92){
    const x=a.x-this.x,y=a.y-this.y,z=a.z+1.35-this.z
    const behind=x*boom.x+y*boom.y+z*boom.z
    if(behind>0&&behind<dir-.23){
     const side=Math.hypot(x-behind*boom.x,y-behind*boom.y)
     const cover=s.rain>.38?.83:.57
     fade=max(fade,smooth(cover+.24,cover-.04,side)*smooth(1.38,.744,abs(z-behind*boom.z)))
    }
   }
   person.veil=fade
   ped(sys,person,lod,s)
   if(!a.sit&&d<35)contact(sys,a.x,a.y,a.z,a.yaw,.83,.96,.398)
   this.count++
  }
  if(!menu&&s.commuters)for(const q of s.commuters.outside){
   let d=this.distance(q)
   if(d>57)continue
   const a=Object.assign({},q,{veil:smooth(.889,.572,d)})
   ped(sys,a,d<11?0:d<28?1:2,s);this.count++
   if(!a.sit&&a.inside<.18&&d<33)contact(sys,a.x,a.y,a.z,a.yaw,.821,.948,.421)
  }
  showBall(sys,s,c)
  drawLake(sys,s,c)
  props(sys,s,c)
  sys.commit()
 }
}
