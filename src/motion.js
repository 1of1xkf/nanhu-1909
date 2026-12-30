// The controlled character uses the same inverse-bind matrices as the
// classmates. Only this foreground solve resamples capture at subframes,
// predicts step clearance, constrains the pelvis, and resolves exact grips.
import {v3,mat4,sin,cos,PI,TAU,abs,min,max,mix,smooth,clamp,sqrt} from './kit.js'
import cycles from './data_gait.js'
import {paceBlend,sprintBlend,stepSpan} from './motionPath.js'
import {feet,ankle} from './motionFeet.js'
import {arm} from './motionArms.js'
const sample=[new Float64Array(19),new Float64Array(19)]
const boots=[ankle(),ankle()]
const k={},origin=v3(),target=v3(),pole=v3(),rotation=mat4()

// Periodic cubic interpolation keeps velocity continuous at the clip seam.
function capture(table,t,w,dest,blend){
 const poses=table.poses,N=poses.length,u=(t-Math.floor(t))*N,i=Math.floor(u)
 const A=poses[(i+N-1)%N],B=poses[i],C=poses[(i+1)%N],D=poses[(i+2)%N]
 const f=u-i
 for(let j=0;j<19;j++){
  const a=A[j],b=B[j],c=C[j],d=D[j]
  const v=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  dest[j]=(blend?dest[j]:0)+v*w
 }
}
function motion(s){
 const path=k.motion=s.motion,scale=k.scale=s.scale||1,v=max(0,s.speed||0)/scale
 const vehicle=s.vehicle
 k.ride=vehicle==='cycle'||vehicle==='share'||vehicle==='ebike'
 k.car=vehicle==='car'||vehicle==='bus'
 k.eb=vehicle==='ebike'
 k.fit=s.fit??(vehicle||s.sit?1:0)
 k.pedal=s.pedal||0;k.steer=s.steer||0
 k.time=s.time||0
 k.rest=k.ride?s.restFoot||0:0
 k.phase=s.step||0
 k.activity=path?.activity??s.move??smooth(.02,.74,v)
 k.run=path?.run??paceBlend(v)
 k.sprint=path?.sprint??sprintBlend(v)
 k.stairs=path?.stairs??s.stair??0
 k.side=path?.side??0
 k.forward=path?.forward??1
 k.span=path?.span??stepSpan(v,k.stairs,k.side,k.forward)
 k.rawStride=mix(cycles.walk.stride,cycles.run.stride,k.run)
 k.jump=s.air||0;k.prep=s.prep||0
 const brace=s.jumpT?smooth(.772,.999,s.jumpT):1-smooth(0,.109,s.landTime??1)
 k.settle=(s.land||0)+.274*brace*(1-(s.land||0))
 k.drive=s.jumpRun||0;k.lead=s.lead||1
 k.flight=s.jumpT||0;k.load=k.prep+.88*k.settle
 k.reach=smooth(.09,.47,k.flight);k.release=smooth(.488,.921,k.flight)
 k.climb=s.vault||0
 const over=s.over
 k.vaultPlant=over?smooth(.55,.793,over.height)*smooth(.112,.361,over.u)*(1-smooth(.51,.823,over.u)):0
 k.contact=(s.strike??4)-.083
 k.strike=smooth(-.083,.047,k.contact)*smooth(.342,.13,k.contact)
 k.hoop=s.hoops?.weight?path?.basket||s.hoops:null
 k.read=s.read||0
 if(s.desk==='lecture'){
  // Shift focus between the open page and the front of the room.
  k.read*=.089+1.042*smooth(-.39,.293,sin(k.time*.67)+.36*sin(k.time*1.19))
 }
 k.move=k.activity*(1-k.fit)
 k.relax=(1-k.move)*(1-k.fit)*(1-k.jump)*(1-k.climb)
 k.effort=path?.effort??0
 k.lean=path?.lean??s.skew??0
 k.speed=v
 for(let j=0;j<2;j++){
  const u=k.phase+(j===0?.5:0),out=sample[j]
  if(k.run<1)capture(cycles.walk,u,1-k.run,out,false)
  if(k.run>0)capture(cycles.run,u+.043,k.run,out,k.run<1)
  feet(boots[j],s,k,j,j*2-1,out,u-Math.floor(u))
 }
 if(abs(k.side)>.05&&!k.fit&&!k.climb&&!k.jump){
  // Separate the outsole capsules during a crossover. Move the unloaded
  // leg first to keep the grounded foot at its world-space anchor.
  const [left,right]=boots
  const width=.119*(1-smooth(.185,.354,abs(right.y-left.y)))
  const gap=(width-(right.x-left.x))*smooth(.05,.278,abs(k.side))
  if(gap>0){
   const bias=clamp(.5+1.65*(right.weight-left.weight),0,1)
   left.x-=gap*bias;right.x+=gap*(1-bias)
  }
 }
}
function softMin(a,b,r){
 const h=max(0,r-abs(a-b))
 return min(a,b)-.25*h*h/r
}
function pelvis(m,s,solve){
 const {time:t,phase,move,run,sprint,fit,ride,car,eb,rest,pedal,steer,prep,settle,load,drive,jump,release,climb,vaultPlant,
  stairs,relax,lean,effort,hoop,strike,read}=k
 const path=k.motion,r=sample[1],walk=move*(1-climb)*(1-jump),cycle=phase*TAU
 const shift=relax*(.016*sin(.829*t)+.008*sin(.474*t+.76))
 const breath=sin(1.76*t+.246*sin(.51*t))+.173*sin(3.48*t-.4)
 const twist0=.026*sin(.83*t)+.012*sin(1.792*t+.27)
 const look=path?.look??s.look??0
 let seatedCurve=0
 let hipX=shift+walk*(r[1]*.85+.006*sin(cycle))-.009*lean
 let hipY=.006-.048*load-.024*effort
 let hipZ=.937-.091*prep-.106*settle+drive*(.032*prep+.043*settle)
 hipZ+=walk*(-.017-.023*run+r[0]*1.047-.078*stairs)
 let roll=walk*(r[3]*.809+.01*sin(cycle))+.54*shift-.041*lean
 let yaw=walk*r[2]*.95-.61*shift+(path?.hips||0)
 let flex=.012+walk*((.834*r[6]+.052*sprint)*(.46+.54*k.forward)+.075*stairs)+.088*effort+.254*load+(.196-.144*release)*jump+.454*climb
 let twist=r[4]*walk*.973-k.lead*jump*(.145-.158*release)+twist0*.673-.104*look+(path?.shoulders||0)
 if(fit>0){
  const cycle=ride&&!eb
  const turn=abs(steer),muscle=cycle?smooth(.3,3,k.speed):0
  const wob=sin(pedal)*.024*muscle
  const bow=sin(fit*PI)
  // Keep both shoulders within reach at full steering lock. The outside
  // shoulder comes forward while the rider shifts slightly into the curve.
  hipX=mix(hipX,(s.seatX||0)-.021*rest+(ride?.026*steer+.006*cos(pedal)*muscle:0),fit)
  hipY=mix(hipY,(s.seatY??-.07)+(ride?.011+.025*turn:0),fit)
  hipZ=mix(hipZ,(s.seatH??.535)-.017*rest+.004*cos(2*pedal)*muscle,fit)
  const saloon=s.vehicle==='car'
  const reach=ride?clamp(1-k.scale,0,.077)*smooth(.08,.478,turn):0
  const seated=ride?(eb?.212:.399)+.252*turn+1.8*reach+.013*muscle*sin(2*pedal):saloon?.126:car?.063:s.table?.156+read*.172:.105
  flex=mix(flex,seated,fit)+(saloon?.512:ride?.268:.294)*bow
  if(saloon){
   const duck=smooth(.056,.41,fit)*(1-smooth(.62,1,fit))
   // Roll the back and lower the crown under the curved roof, without
   // moving the driver camera or the dashboard reference frame.
   hipZ-=.108*bow+.078*duck+.016*fit
   hipY-=.085*duck
   seatedCurve=.036*fit+.051*duck
  }
  if(cycle&&s.mount){hipY+=.04*bow;hipZ+=.035*bow}
  yaw=mix(yaw,wob*.39,fit)
  roll=mix(roll,wob+.048*rest,fit)
  twist=mix(twist,wob-(ride?.523:.204)*steer-.067*look,fit)
 }
 if(hoop){
  hipZ+=hoop.lift-.186*hoop.flex
  flex=mix(flex,.096+hoop.flex*.24-.195*max(0,hoop.reach),hoop.weight)
  twist*=1-hoop.weight*.78
 }
 if(vaultPlant>0){
  hipX+=.088*vaultPlant;hipY-=.194*vaultPlant
  hipZ=mix(hipZ,.337-(s.over?.lift||0)/k.scale,vaultPlant)
  flex=mix(flex,1.49,vaultPlant);twist+=.163*vaultPlant
  roll+=.311*vaultPlant;yaw-=.287*vaultPlant
 }
 hipZ-=.116*climb*(1-vaultPlant)+.037*strike
 flex+=.087*strike+.229*(s.pulling||0)
 roll+=.034*strike
 const ang=solve.angles
 const hip=m[0].makeRotationFromEuler(ang.set(-.052*walk-.097*climb,-roll,yaw,'ZXY'))
 // Limit the root BEFORE solving either leg. The lowest weight-bearing
 // ankle determines the cap; a smooth knee margin avoids extension pops.
 const e=hip.elements
 if((fit<.203||s.mount)&&!hoop&&!climb&&!s.jumpT){
  for(let j=0;j<2;j++){
   const side=j===0?-.099:.099,f=boots[j]
   const dx=hipX+side*e[0]-f.x,dy=hipY+side*e[1]-f.y
   const arc=max(stairs,abs(k.side)*.729,-k.forward*.67)*walk
   const length=.8525-.021*arc
   const cap=f.z+sqrt(max(.24,length*length-dx*dx-dy*dy))-e[2]*side
   const support=s.mount&&s.mount!==(j*2-1)
   hipZ=mix(hipZ,softMin(hipZ,cap,.024+.054*arc),max(f.weight,.917*arc)*(support?1:1-smooth(0,.203,fit)))
  }
 }
 k.hipX=hipX;k.hipY=hipY;k.hipZ=hipZ
 const {bind,local}=solve
 bind(hip,0,target.set(hipX,hipY,hipZ))
 local(1,hip,origin)
 origin.z-=seatedCurve*.216
 m[1].makeRotationFromEuler(ang.set(-flex*.701,-.472*roll+lean*.064,yaw*.324+twist*.556,'ZXY'))
 bind(m[1],1,origin)
 local(2,m[1],origin)
 origin.z+=.00245*breath-seatedCurve*.406
 const bank=lean*.134-r[5]*.709*walk+.011*strike+.064*steer*fit-.473*vaultPlant
 m[2].makeRotationFromEuler(ang.set(-flex+.0084*breath,bank,twist,'ZXY'))
 bind(m[2],2,origin)
 local(3,m[2],origin)
 origin.z-=seatedCurve*.378
 const glance=(.067*sin(.736*t)+.031*sin(1.565*t+.32))*relax
 const watch=look+(path?.lead||0)+glance
 const tilt=(path?.tilt??s.lookUp??0)-.444*read+(hoop?.tilt||0)-(s.prop?.tilt||0)
 const steady=fit&&ride?-.206*(s.bank||0):0
 m[3].makeRotationFromEuler(ang.set(-.017-flex*.236-.121*climb+.012*sin(1.88*t)+tilt-1.54*seatedCurve,
  bank*.46+.015*cos(.738*t)+steady,-.787*watch+twist*.279,'ZXY'))
 bind(m[3],3,origin)
}
function secondary(m,s,solve){
 const {jump,flight,load,lean,move,run,effort,phase,fit,ride,pedal,climb,time}=k
 const n=phase*TAU,t=sin(n*2-.71),w=move*(1-jump)*(1-climb)
 const sway=w*cos(n-.321)
 const tail=solve.angles
 // Two delayed secondary pivots, evaluated in the parent frame. The pack
 // travels only a few millimetres relative to its shoulder straps.
 function follow(b,j,rx,ry,rz,z){
  solve.local(b,m[j],origin)
  origin.z+=z
  rotation.makeRotationFromEuler(tail.set(rx,ry,rz,'ZXY'))
  m[b].multiplyMatrices(m[j],rotation)
  solve.bind(m[b],b,origin)
 }
 follow(16,3,-.09-(.115+.05*run)*w*t+.042*sin(time*3.15)+.234*jump*cos(PI*flight)-.156*load+.117*effort,
  -.16*lean+.157*sway+.039*sin(time*2.79),.058*sway,0)
 const flutter=ride&&fit?sin(2*pedal-.387)*fit*.0018:0
 follow(17,2,.009*w*t+.014*jump-.011*load-.009*effort,
  .011*sway+.009*lean,.005*sway,(.0032+.0021*run)*w*t+.0034*jump-.0037*load+flutter)
}
export function heroPose(m,s,root,solve){
 motion(s)
 pelvis(m,s,solve)
 for(let j=0;j<2;j++){
  const i=4+6*j,d=j*2-1,f=boots[j]
  const sweep=d===s.mount&&!k.eb?.841*sin(PI*k.fit):0
  const spread=.083+k.fit*(k.ride?(k.eb?.378:.176):.145)+sweep
  const side=d*(spread+.196*abs(k.side))+k.lean*.07+k.side*.109+.446*k.vaultPlant
  pole.set(side,1,.013)
  if(s.sit&&k.fit>0){
   solve.local(i,m[0],origin)
   const h=f.y-origin.y,v=origin.z-f.z
   // In a cabin the ankle can be almost level with the hip. Keep the knee
   // above the foot by rotating its guide through the seated sagittal plane.
   pole.lerp(target.set(.048*d,max(.064,v),max(.04,h)),smooth(.037,.302,k.fit))
  }
  solve.aim(m,i,m[0],target.set(f.x,f.y,f.z),pole,.428,.428,-d*.049,-d*.039+.36*f.yaw)
  m[i+2].makeRotationFromEuler(solve.angles.set(f.pitch,0,f.yaw,'ZXY'))
  solve.bind(m[i+2],i+2,target)
  arm(m,s,k,j,d,sample[j],solve)
 }
 secondary(m,s,solve)
 for(let i=0;i<18;i++)m[i].premultiply(root)
 return m
}

