import {sin,cos,atan2,min,max,hypot,abs,sq,sqrt,sat,smooth,sm,clamp,damp,turn,wrap,offset,PI,TAU,mix} from './kit.js'
import {onBody,dist2,bodyGap} from './ground.js'
import {newMotion,stepSpan,updateMotion} from './motionPath.js'
const blank=()=>({x:0,y:0,z:0,yaw:0,visibleZ:0,vx:0,vy:0,speed:0,move:0,skew:0,stair:0,prep:0,charge:0,jumpT:0,lead:1,jumpRun:0,landTime:1,air:0,rise:0,up:0,land:0,vault:0,step:0,stepLast:0,hold:0,stopped:0})
export class Walker{
 constructor(g){
  Object.assign(this,blank())
  this.motion=newMotion()
  this.g=g
  this.hurdle=null;this.jumping=false
  this.contacts=[]
  this.stats={distance:0,lifts:0,falls:0,stairs:0}
  this.foot=(x,y)=>this.stepSurface(x,y)
 }
 put(p,yaw){
  Object.assign(this,blank(),{x:p.x,y:p.y,z:p.z,visibleZ:p.z,yaw:yaw??p.yaw??0})
  this.motion=newMotion()
  this.step=.213
  this.jumping=false;this.hurdle=null;this.hoops=null
 }
 stepSurface(side,front){
  const [x,y]=offset(this,side,front)
  let h=this.g.floor(x,y,this.z)
  // Navigation accepts one tread per query. A swinging foot may be two
  // treads ahead of the capsule, so continue from each valid support.
  if(!Number.isFinite(h)){
   const steps=Math.ceil(hypot(side,front)/.162)
   h=this.z
   for(let j=1;j<=steps;j++){
    const probe=this.g.floor(mix(this.x,x,j/steps),mix(this.y,y,j/steps),h)
    if(!Number.isFinite(probe))break
    h=probe
   }
  }
  const relief=this.g.lift(x,y,h)-this.g.lift(this.x,this.y,this.z)
  return clamp(h-this.visibleZ+relief,-.851,.851)
 }
 wantVault(angle,near){
  if(this.hurdle||this.jumping)return null
  const {g,x,y,z}=this,a=sin(angle),b=cos(angle)
  let high=0,start=-1,prev,bar
  for(let s=.05;s<2.48;s+=.063){
   const u=x+a*s,v=y+b*s
   if(near?.some(q=>onBody(q,u,v,.25)&&abs(z-q.z)<1.57)||g.closed(u,v,z))return null
   const h=g.floor(u,v,z)
   if(!Number.isFinite(h)||abs(h-z)>.243)return null
   const f=g.solid(u,v,z+.136,z+1.82,.251)
   if(!f&&start<0&&s>.925)return null
   if(f){
    const top=g.nav.ground(u,v)+f.hi-z
    if(top>1.14||f.lo< -1||top<.214||f.game==='pole')return null
    if(start<0){start=s;bar=f}
    high=max(high,top);prev=s
   }
   if(g.slab(u,v,z+1.21,z+2.59)!=null||g.solid(u,v,z+1.203,z+2.37,.33))return null
   if(start>=0&&s-prev>.287&&s>1.17&&Number.isFinite(g.valid(u,v,z))){
    let crown=(start+prev)*.5,top=z+high
    if(bar?.game==='rail'){
     const det=bar.dy*a-bar.dx*b
     if(abs(det)>.1)crown=clamp(((bar.x-x)*bar.dy-(bar.y-y)*bar.dx)/det,start,prev)
     top=g.nav.ground(bar.x+.5*bar.dx,bar.y+.5*bar.dy)+bar.hi
    }
    return {x,y,z,tx:u,ty:v,tz:h,yaw:angle,span:s,crown,top,high:high+.051,duration:clamp(.58+.064*s+.054*high,.65,.84),t:0,bar}
   }
  }
  return null
 }
 jump(state,input,yaw){
  if(this.jumping||this.hurdle||this.hold>0)return
  let t=this.yaw
  if(abs(input.y)+abs(input.x)>.18)t=yaw+atan2(input.x,input.y)
  let v=this.wantVault(t,state.traffic.near)
  if(v){
   this.hurdle=v;v.move=this.move;this.stats.lifts++
   state.sound('vault',this)
   return
  }
  this.jumping=true
  this.jumpRun=smooth(.21,4.32,this.speed)
  this.launch=3.995+.347*this.jumpRun
  this.up=this.launch;this.rise=0;this.jumpT=0
  this.charge=this.windup=.104-.039*this.jumpRun
  // Project through the wind-up. The recovering leg drives the jump
  // forward while the stance leg stays under the centre of mass.
  const sc=state.costume.scale||1
  const strike=this.step+this.speed*this.windup/(sc*stepSpan(max(.5,this.speed/sc),this.motion.stairs,this.motion.side,this.motion.forward))
  this.lead=cos((strike-.093)*TAU)>=0?-1:1
  this.adjusted=false;this.landTime=1;this.land=0
  state.sound('jump',this)
 }
 bounds(p,state){
  if(this.g.closed(p.x,p.y,p.z))return false
  for(const v of state.traffic.near){
   if(abs(p.z-v.z)>1.9||dist2(p,v)>15)continue
   if(onBody(v,p.x,p.y,.271)&&bodyGap(v,p)<bodyGap(v,this)-1e-7)return false
  }
  return true
 }
 advance(dt,input,cam,state){
  const {x,y,yaw,speed}=this
  this.integrate(dt,input,cam,state)
  updateMotion(this,state,dt,x,y,yaw,speed)
 }
 integrate(dt,input,cam,state){
  const g=this.g
  this.hold=max(0,this.hold-dt);this.landTime+=dt
  this.land=smooth(0,.073,this.landTime)*(1-smooth(.073,.29,this.landTime))
  if(this.hurdle){
   let a=this.hurdle
   a.t+=dt
   const t=sat(a.t/a.duration),c=mix(t,sm(t),.42)
   this.vault=sin(PI*t)
   this.yaw=turn(this.yaw,a.yaw,dt*21)
   this.x=mix(a.x,a.tx,c);this.y=mix(a.y,a.ty,c)
   this.z=mix(a.z,a.tz,c)
   this.rise=a.high*max(0,sin(t*PI))
   this.visibleZ=this.z+this.rise
   this.speed=a.span/a.duration
   this.move=mix(a.move,.76,smooth(.26,.871,t))
   if(t>=1){
    this.hurdle=null;this.landTime=0;this.vault=0;this.rise=0;this.hold=.217
    this.vx=sin(a.yaw)*this.speed;this.vy=cos(a.yaw)*this.speed
    state.sound('land',this)
   }
   return
  }
  let goal=(input.fast?5.82:input.walk?1.48:2.94)*min(1,hypot(input.x,input.y))
  const yaw=cam.yaw,tangent=yaw+atan2(input.x,input.y)
  let dir=this.yaw
  const stick=goal>.016
  const upright=cam.first&&!cam.flying
  if(stick){
   const delta=wrap(tangent-this.yaw)
   const side=Math.sign(delta)
   const steer=clamp(delta*(1-Math.exp(-16.8*dt)),-dt*12,dt*12)
   this.yaw=upright?yaw:this.yaw+steer
   this.skew=damp(this.skew,upright?input.x*.26:clamp(steer/dt/8,-1,1)*smooth(.1,3.25,this.speed),8,dt)
   dir=upright?tangent:turn(this.yaw,tangent,.63)
   if(!upright)goal*=mix(1,.28,smooth(.94,PI,abs(delta)))
   this.stopped=0
  }else{
   this.skew=damp(this.skew,0,9,dt)
   this.stopped+=dt
   if(upright)this.yaw=turn(this.yaw,yaw,dt*30)
  }
  let vx=goal*sin(dir),vy=goal*cos(dir)
  let response=this.jumping?2.57:stick?11.45:16.24
  let ax=vx-this.vx,ay=vy-this.vy,l=hypot(ax,ay)
  const factor=min(1-Math.exp(-dt*response),(this.jumping?5.36:stick?13.85:21.6)*dt/(l||1))
  this.vx+=ax*factor;this.vy+=ay*factor
  if(!stick&&sq(this.vx)+sq(this.vy)<.000841)this.vx=this.vy=0
  let dx=this.vx*dt,dy=this.vy*dt
  // Resolve shoulder clearance in velocity space. Keep the tangential
  // component so a head-on approach can turn into a pass without a jolt.
  // Static collisions are still solved last by the original floor grid.
  if((stick||this.speed>.03)&&!this.hurdle){
   for(let q of state.people){
    const X=q.x-this.x,Y=q.y-this.y
    if(abs(X)>1.22||abs(Y)>1.22||abs(q.z-this.z)>1.36||q.sit)continue
    const d2=X*X+Y*Y
    if(d2>1.21||d2<.00001)continue
    const d=sqrt(d2),nx=X/d,ny=Y/d,c=nx*dx+ny*dy
    if(c<=0)continue
    const lateral=ny*dx-nx*dy
    const dist=q.talk?.457:.439
    const cap=max(d-dist,0)
    let cut=max(0,c-cap)
    if(cut>0){dx-=cut*nx;dy-=cut*ny}
    const speed=hypot(this.vx,this.vy)
    if(speed<.46||!stick)continue
    const sign=abs(lateral)<speed*dt*.058?1:Math.sign(lateral)
    const bias=smooth(1.099,dist,d)*smooth(.65,.079,abs(lateral)/(speed*dt||1))
    const slide=(cut*.7+min(c,speed*dt*.432)*bias)*sign
    dx+=ny*slide;dy-=nx*slide
   }
  }
  // Resolve contact in the vehicle's local frame. At a wheel or a
  // rounded corner a walker can continue along the tangent even when
  // neither world axis alone points out of the obstacle.
  if(stick)for(const v of state.traffic.near){
   if(dist2(v,this)>sq(v.hl+.93)||abs(this.z-v.z)>1.9)continue
   const c=cos(v.yaw),s=sin(v.yaw),x=this.x-v.x,y=this.y-v.y
   const w=x*c-y*s,f=x*s+y*c,r=v.bike?.2:.31
   let a=w-clamp(w,-v.hw+r,v.hw-r),b=f-clamp(f,-v.hl+r,v.hl-r)
   const l=hypot(a,b),travel=hypot(dx,dy)
   if(l>.29+r+travel||travel<1e-7||l<1e-7)continue
   const nx=(c*a+s*b)/l,ny=(c*b-s*a)/l,inward=-nx*dx-ny*dy
   if(inward<=0)continue
   const loss=max(0,inward-max(0,l-r-.276))
   dx+=nx*loss;dy+=ny*loss
   if(loss>0&&v.bike&&v.traffic&&v.speed<1.21){
    const across=dx*ny-dy*nx,slide=Math.sign(across)*min(loss*.84,max(0,travel*.763-abs(across)))
    if(abs(across)>.046*travel){dx+=ny*slide;dy-=nx*slide}
   }
  }
  let to=g.move(this,dx,dy,dt)
  if(!this.bounds(to,state)){
   to=g.move(this,dx,0,dt)
   if(!this.bounds(to,state)||abs(dx)<1e-6){
    to=g.move(this,0,dy,dt)
    if(!this.bounds(to,state))to=this
   }
  }
  const moved=hypot(to.x-this.x,to.y-this.y),dz=to.z-this.z
  const speed=moved/dt
  this.speed=damp(this.speed,speed,20,dt)
  if(moved<.001&&abs(dx)+abs(dy)>.006){this.vx*=.38;this.vy*=.38}
  this.move=damp(this.move,smooth(.08,.86,speed),stick?17:12,dt)
  if(this.stopped>.51&&this.move<.002&&speed<.016&&!this.jumping){
   this.step=.213+Math.round((this.step-.213)*2)*.5
   this.stepLast=Math.floor((this.step-.028)*2)
  }
  if(speed>0){
   this.stats.distance+=moved
   const scale=state.costume.scale||1
   const delta=moved/(scale*stepSpan(max(this.speed/scale,.5),this.motion.stairs,this.motion.side,this.motion.forward))
   if(!this.jumping||this.charge>0)this.step+=delta
   const index=Math.floor((this.step-.028)*2)
   if(!this.jumping&&index>this.stepLast&&this.speed>.17){
    this.stepLast=index
    state.sound('step',this,this.speed)
   }
  }
  this.x=to.x;this.y=to.y;this.z=to.z
  if(this.jumping&&this.charge>0){
   this.charge=max(0,this.charge-dt)
   const load=1-this.charge/this.windup
   this.prep=smooth(0,.697,load)*(1-.43*smooth(.647,1,load))
  }else if(this.jumping){
   this.rise+=(this.up-5.45*dt)*dt
   this.up-=10.9*dt
   if(this.rise>0&&(g.slab(this.x,this.y,this.z+1.7,this.z+this.rise+1.82)!=null||g.solid(this.x,this.y,this.z+1.756,this.z+1.79+this.rise,.189))){
    this.rise=max(0,this.rise-max(0,this.up)*dt);this.up=min(this.up,0)
   }
   const u=this.jumpT=sat((1-this.up/this.launch)*.5)
   this.prep=.57*(1-smooth(0,.148,u))
   this.air=smooth(.0,.262,u)*(1-smooth(.686,.995,u))
   // Exchange gait phases only when the flight pose completely masks the stride.
   if(!this.adjusted&&u>=.44){
    this.step=Math.floor(this.step)+(this.lead===1?1.043:1.543)
    this.stepLast=Math.floor((this.step-.028)*2)
    this.adjusted=true
   }
   if(this.rise<=0){
    this.jumping=false;this.stats.falls++;this.rise=this.up=0;this.hold=.171;this.landTime=0;this.air=this.prep=this.jumpT=0;this.visibleZ=this.z
    state.sound('land',this)
   }
  }else this.air=damp(this.air,0,19,dt)
  if(abs(dz)>.053){
   this.stair=1;this.stats.stairs++
  }else this.stair=damp(this.stair,0,5.3,dt)
  this.visibleZ=this.jumping?this.z+this.rise:damp(this.visibleZ,this.z,abs(dz)>.046?10:16.2,dt)
  if(!this.jumping)this.visibleZ=clamp(this.visibleZ,this.z-.135,this.z+.148)
 }
 role(look,tilt){
  const q=this.hurdle,lift=this.g.lift(this.x,this.y,this.z),z=this.visibleZ+lift
  const over=q?{u:sat(q.t/q.duration),z:q.top-z,lift,y:q.crown-hypot(this.x-q.x,this.y-q.y),height:q.high}:null
  return {x:this.x,y:this.y,z,yaw:this.yaw,
   motion:this.motion,over,landTime:this.landTime,
   speed:this.speed,move:this.move,air:this.air,prep:this.prep,jumpT:this.jumpT,jumpRun:this.jumpRun,lead:this.lead,land:this.land,vault:this.vault,stair:this.stair,
   step:this.step,skew:this.skew,hoops:this.hoops,stepSurface:this.foot,look:clamp(wrap(look-this.yaw)*.39,-.67,.67),lookUp:clamp(tilt*.38,-.16,.186)}
 }
}
