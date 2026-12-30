// Locomotion state belongs to the controlled walker, not to the renderer.
// This keeps a planted foot in the world across camera, shadow and mirror passes.
import {sin,cos,abs,hypot,smooth,clamp,damp,wrap,mix,sat} from './kit.js'

export const paceBlend = v=>smooth(1.52,2.69,v)
export const sprintBlend = v=>smooth(3.02,5.76,v)
export const stanceEnd = (run,sprint,side=0)=>
 mix(.565,.31-.063*sprint,run)-(.112-.031*sprint)*abs(side)**1.37
// On descent place the heel nearer the hips. Reaching a full level stride
// ahead on a steep flight would force the pelvis down after the foot.
export const strikeAhead = (run,sprint,stairs=0,grade=0)=>
 mix(.239,.117-.021*sprint,run)-(grade<0?.118*(1-.79*run)*stairs:0)
export const footWidth = (run,sprint)=>.078-.013*run-.003*sprint
export function stepSpan(v,stairs=0,side=0,forward=1){
 const run=paceBlend(v)
 const level=mix(.65+.789*smooth(0,1.53,v),2.015+1.189*sat((v-2.55)/3.27),run)
 return level*(1-.27*stairs)*(1-(.39-.118*run)*abs(side)-.147*Math.max(-forward,0))
}
// Bias each foot toward its own side during a shuffle. One leg reaches
// away while the other closes, without planting across the centreline.
export function shuffle(d,side,span,end,u){
 const width=abs(side)
 if(width<.001)return 0
 const phase=.5*end-u+smooth(end,1,u)
 // Carry the stance with the full root velocity. A shorter lateral support
 // interval keeps the recovering leg clear of the foot that bears weight.
 const reach=Math.min(.182,.5*end*span-.027)
 return side*phase*span+d*reach*width
}
const foot=()=>({unload:0,planted:false,x:0,y:0,yaw:0,dx:0,dy:0,angle:0,phase:0,arc:false,from:0,to:0,mid:0,at:0,shift:0,tx:0,ty:0})
export const newMotion=()=>({
 ready:false,feet:[foot(),foot()],forward:1,side:0,span:1,
 run:0,sprint:0,turn:0,lean:0,effort:0,activity:0,stairs:0,
 stairHold:0,ahead:0,grade:0,phaseLock:0,
 look:0,tilt:0,hips:0,shoulders:0,lead:0,basket:null,cover:null
})

// A real stance is not a linear interpolation between two mocap samples.
// Capture the plant in world metres at heel strike. Allow the planted leg to
// yield during a fast reversal, then fade its last offset through toe-off.
function pinFoot(f,p,d,u,scale,h,k,state,dt){
 const {activity:move,run,sprint,span,side,forward}=state
 const end=stanceEnd(run,sprint,side)
 const front=strikeAhead(run,sprint,state.stairs,state.grade)
 const along=(front-u)*span*move
 const x=d*mix(.108,footWidth(run,sprint),move)+move*shuffle(d,side,span,end,u)
 const y=.036*d*(1-move)+along*forward+.083*d*side*move
 const angle=-d*mix(.105,.069-.03*run,move)
 const contact=u<=end&&!p.vault&&!p.jumpT
 if(f.arc){
  const dy=((f.tx-p.x)*h+(f.ty-p.y)*k)/scale
  f.shift=clamp(dy-y-(contact?0:span*forward*move),-.139,.139)
 }
 if(f.unload)f.unload=Math.min(1,f.unload+dt*7.94)
 if(contact){
  if(!f.planted||u<f.phase-.2){
   f.unload=0
   const landing=y+(f.arc?f.shift:0)
   f.x=p.x+(k*x+h*landing)*scale
   f.y=p.y+(k*landing-h*x)*scale
   f.yaw=p.yaw-angle
  }
  const a=(f.x-p.x)/scale,b=(f.y-p.y)/scale
  const bx=k*a-h*b,by=h*a+k*b
  const dx=bx-x,dy=by-y
  // Relax impossible targets when an abrupt turn would cross the legs.
  const w=smooth(.035,.481,move)
  const limit=Math.max(.138+.033*run,.431-.502*hypot(bx,by))
  const bearing=wrap(p.yaw-f.yaw)
  const gap=hypot(dx,dy)
  // During a change of direction, lift before repositioning a stranded
  // shoe. Releasing a loaded foot only by distance used to drag it across
  // the ground before it could start the recovery swing.
  if(!f.unload&&!p.fit&&abs(side)>.22&&move>.34&&gap>limit*.975&&gap<limit+.064)f.unload=dt*7.94
  const release=f.unload?smooth(.106,.926,f.unload):smooth(limit,limit+.196,gap)
  const weight=w*(1-release)*(1-smooth(1.772,2.463,abs(bearing)))
  f.angle=clamp(wrap(bearing-angle),-.723,.723)*weight
  // On a planted turn swivel about the metatarsals. Every extra degree
  // beyond the comfortable ankle range is taken by the unwinding body.
  const minX=.042-.136*smooth(.184,.735,abs(side))
  f.dx=(Math.max(minX,d*bx)*d-x+.1*(sin(angle+f.angle)-sin(bearing)))*weight
  f.dy=(dy+.1*(cos(bearing)-cos(angle+f.angle)))*weight
 }else if(!f.planted&&u<f.phase-.2){
  f.unload=f.dx=f.dy=f.angle=0
 }
 // Store the supporting heights in absolute world space once per swing.
 // Re-sampling the far end every frame would move a landing target up or
 // down a whole step as soon as the prediction straddles a tread.
 if(u<end-.101||state.stairs<.006||!p.stepSurface||move<.064||p.jumping||p.hurdle){
  f.arc=false
 }else if(!f.arc){
  const origin=p.visibleZ+p.g.lift(p.x,p.y,p.z)
  const oldX=f.planted?(f.x-p.x)*k-(f.y-p.y)*h:0
  const oldY=f.planted?(f.x-p.x)*h+(f.y-p.y)*k:0
  const landingX=(x+span*side*move)*scale
  const landingY=(front+1-u)*span*forward*scale
  f.from=origin+Math.max(p.stepSurface(oldX,oldY-.07*scale),p.stepSurface(oldX,oldY+.21*scale))
  // On a staircase search a few centimetres either side of the predicted
  // heel strike. Prefer a full tread over balancing on a riser edge.
  // The imported library tread is only 253 mm deep, less than the shoe.
  // Going up, let the heel overhang. Descending, leave the toe free.
  const lo=state.grade>0?.037:-.092,hi=state.grade>0?.231:.104
  let heel=p.stepSurface(landingX,landingY+lo*scale)
  let toe=p.stepSurface(landingX,landingY+hi*scale)
  f.shift=0
  if(abs(toe-heel)>.044&&forward>.78&&u<.827){
   for(let n=1;n<=4;n++){
    const dy=.032*n
    const a=p.stepSurface(landingX,landingY+(hi-dy)*scale)
    if(abs(heel-a)<.044){f.shift=-dy;toe=a;break}
    const b=p.stepSurface(landingX,landingY+(dy+lo)*scale)
    if(abs(toe-b)<.044){f.shift=dy;heel=b;break}
   }
  }
  const dest=landingY+f.shift*scale
  f.tx=p.x+landingX*k+dest*h
  f.ty=p.y+dest*k-landingX*h
  f.at=Math.max(end-.101,u)
  f.to=origin+Math.max(p.stepSurface(landingX,dest-.081*scale),p.stepSurface(landingX,dest+.219*scale))
  const mid=(oldY+dest)*.5+(state.grade>0?.198:-.073)*scale
  const actual=origin+p.stepSurface((oldX+landingX)*.5,mid)
  f.mid=clamp(actual-(f.from+f.to)*.5,-.108,.108)
  f.arc=true
 }
 f.planted=contact
 f.phase=u
}

// Court logic can exchange catch, gather and release markers in one tick.
// Respect ordinary ball velocity and cap only the discontinuity at handoff.
function ballHands(m,h,dt){
 if(!h?.weight){m.basket=null;return}
 if(!m.basket){
  m.basket={...h,left:[...h.left],right:[...h.right]}
  return
 }
 const b=m.basket
 const approach=(a,z,v)=>a+clamp(z-a,-dt*v,dt*v)
 b.weight=smooth(0,1,h.weight);b.lift=h.lift;b.flex=h.flex
 b.tilt=approach(b.tilt,h.tilt,4.72)
 b.reach=approach(b.reach,h.reach,5.82)
 for(let j=0;j<3;j++){
  b.left[j]=approach(b.left[j],h.left[j],3.39)
  b.right[j]=approach(b.right[j],h.right[j],3.91)
 }
}

// Reach for the handle before showing the open canopy. Its cached target
// remains for the return stroke after sprinting or entering a covered area.
export function coverPose(a,state,carried){
 const m=a.motion
 if(a.eat>0)a.itemGrip=smooth(.792,.999,a.fit)
 if(!m||(!m.cover&&state.rain<.22))return a
 const prop=carried({...a,user:true},state,0)
 a.prop=prop
 const open=prop?.item==='umbrella'
 if(!open&&!m.cover)return a
 const hold=m.cover??(m.cover={time:state.time,u:0,prop:null})
 const dt=clamp(state.time-hold.time,0,.076)
 hold.time=state.time
 hold.u=sat(hold.u+dt*(open?5.74:-6.29))
 if(open)hold.prop=prop
 if(hold.u<=0&&!open){m.cover=null;return a}
 if(a.eat)return a
 a.itemGrip=smooth(.03,.988,hold.u)
 a.grasp=hold.prop
 if(!open||hold.u<.898)a.prop=null
 return a
}

export function updateMotion(p,state,dt,x0,y0,yaw0,speed0){
 const m=p.motion,scale=state.costume.scale||1,cam=state.cam||p
 if(p.hoops||m.basket)ballHands(m,p.hoops,dt)
 const dx=p.x-x0,dy=p.y-y0,h=sin(p.yaw),k=cos(p.yaw)
 const v=p.speed/scale
 const rate=wrap(p.yaw-yaw0)/dt
 const advance=h*dx+k*dy,across=k*dx-h*dy
 const distance=hypot(advance,across)
 const effort=clamp((p.speed-speed0)/(11.2*scale*dt),-1,1)
 const bank=clamp(rate*.156,-1,1)
 const look=clamp(wrap(cam.yaw-p.yaw)*.39,-.67,.67)
 const tilt=clamp((cam.pitch||0)*.38,-.16,.186)
 if(!m.ready){m.look=look;m.tilt=tilt;m.ready=true}
 // The eye leads the body. A separate hip response leaves the torso free
 // to unwind without delaying the camera or the movement input itself.
 m.turn=damp(m.turn,bank,13.2,dt)
 m.hips=damp(m.hips,clamp(.038*rate,-.35,.35),12.1,dt)
 m.shoulders=damp(m.shoulders,clamp(-.027*rate,-.251,.251),16.9,dt)
 m.lead=damp(m.lead,clamp(.088*rate,-.568,.568),22,dt)
 m.look=damp(m.look,look,9.4,dt)
 m.tilt=damp(m.tilt,tilt,13.6,dt)
 m.lean=damp(m.lean,bank*smooth(.36,3.39,v),8.8,dt)
 m.effort=damp(m.effort,effort,11.15,dt)
 m.activity=damp(m.activity,p.move,18.6,dt)
 const strafe=distance>.00001?clamp(across/distance,-1,1):0
 const front=distance>.00001?clamp(advance/distance,-1,1):1
 m.side=damp(m.side,strafe,17,dt)
 m.forward=damp(m.forward,front,17,dt)
 if(p.stair>.938)m.stairHold=.318
 m.stairHold=Math.max(0,m.stairHold-dt)
 m.ahead-=dt
 if(m.ahead<=0&&distance>.00001&&!p.jumping&&!p.hurdle){
  m.ahead=.042
  const rise=p.stepSurface?p.stepSurface(.978*strafe,.978*front):0
  if(Number.isFinite(rise)&&abs(rise)>.056){
   m.stairHold=.334
   m.grade=Math.sign(rise)
  }
 }
 m.stairs=damp(m.stairs,m.stairHold>0?1:0,m.stairHold>0?14:5.5,dt)
 m.span=stepSpan(Math.max(.5,v),m.stairs,m.side,m.forward)
 m.run=damp(m.run,paceBlend(v),16.8,dt)
 m.sprint=damp(m.sprint,sprintBlend(v),15.7,dt)
 const u=p.step-Math.floor(p.step)
 if(p.jumping||p.hurdle)m.phaseLock=0
 else m.phaseLock=Math.min(1,m.phaseLock+dt*7.5)
 pinFoot(m.feet[0],p,-1,u>=.5?u-.5:u+.5,scale,h,k,m,dt)
 pinFoot(m.feet[1],p,1,u,scale,h,k,m,dt)
}

// The approach, step-through and seat-lowering clips share a distance
// accumulator. Reversing the choreography on exit does not run gait backwards.
export function transferPose(t,a,state,base){
 const p=state.player,fit=a.fit||0
 const track=t.track??(t.track={
  x:t.enter?p.x:a.x,y:t.enter?p.y:a.y,yaw:t.enter?p.yaw:a.yaw,
  step:t.enter?p.step:.213,speed:t.enter?p.speed:0,time:state.time-1/120,
  motion:t.enter?{...p.motion,feet:p.motion.feet.map(f=>({...f}))}:newMotion()
 })
 const dt=state.time-track.time,scale=a.scale||1
 a.motion=track.motion
 if(dt>1e-6){
  const gap=hypot(a.x-track.x,a.y-track.y)
  const f=t.enter?t.u:1-t.u
  const aisle=t.ref.type==='bus'?1-smooth(.648,.763,f):1
  const departure=aisle*(t.enter?1:smooth(.014,.28,f))
  const walking=(1-smooth(.068,.613,fit))*departure
  const speed=clamp(gap/dt,0,2.67)*walking
  a.speed=damp(track.speed,speed,17.7,dt)
  a.move=smooth(.03,.772,a.speed)*walking
  a.step=track.step+clamp(gap,0,.061)*walking/(stepSpan(Math.max(.5,a.speed/scale),0,a.motion.side,a.motion.forward)*scale)
  updateMotion(a,state,dt,track.x,track.y,track.yaw,track.speed)
  if(departure<1){
   const m=a.motion
   m.activity=Math.min(m.activity,departure)
   m.phaseLock=Math.min(m.phaseLock,departure)
   m.effort*=departure;m.hips*=departure;m.shoulders*=departure;m.lead*=departure
  }
  if(!t.walking&&t.approach?.point.leading)a.leading=t.approach.point.leading*(1-smooth(.012,.246,f))
  track.x=a.x;track.y=a.y;track.yaw=a.yaw;track.time=state.time
  track.step=a.step;track.speed=a.speed
 }else{
  a.step=track.step;a.speed=track.speed;a.move=a.motion.activity
 }
 if(base){
  const dx=(base.x-a.x)/scale,dy=(base.y-a.y)/scale,angle=wrap(a.yaw-base.yaw)
  a.board={x:dx*cos(a.yaw)-dy*sin(a.yaw),y:dx*sin(a.yaw)+dy*cos(a.yaw),z:(base.z-a.z)/scale,
   c:cos(angle),s:sin(angle),a:angle}
 }
 return a
}

