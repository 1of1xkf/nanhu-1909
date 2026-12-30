import * as T from '../campus/vendor/three.module.js'
import {rot,euler,axisX,axisY,axisZ,positionMatrix,pivot,v3,mat4,PI,TAU,sin,cos,atan2,sat,smooth,clamp,mix,abs,hypot,sqrt} from './kit.js'
import {wheelRotation} from './steer.js'
import cycles from './data_gait.js'
import {heroPose} from './motion.js'

// The rest rig faces local +Y. Bone transforms below are world matrices times
// inverse bind matrices, including the parent's current offset and rotation.
const rest=[
 [0,0,.948],[0,0,1.094],[0,0,1.253],[0,.002,1.544],
 [-.099,0,.948],[-.099,0,.52],[-.099,0,.092],[-.185,0,1.447],[-.185,0,1.146],[-.185,0,.88],
 [.099,0,.948],[.099,0,.52],[.099,0,.092],[.185,0,1.447],[.185,0,1.146],[.185,0,.88],
 [0,-.09,1.66],[0,-.135,1.39]
]
const down=v3(0,0,-1),up=v3(0,0,1)
const tmpQ=new T.Quaternion(),tmpM=mat4(),tmpR=mat4()
const a=v3(),b=v3(),delta=v3(),parallel=v3(),tgt=v3(),q=v3(),jnt=v3(),p0=v3(),h0=v3(),h1=v3()
const local=(i,m,out)=>out.fromArray(rest[i]).applyMatrix4(m)
const bind=(m,i,v)=>{const d=q.fromArray(rest[i]).applyMatrix4(m);m.elements[12]+=v.x-d.x;m.elements[13]+=v.y-d.y;m.elements[14]+=v.z-d.z}
function segment(m,i,start,end,twist=0){
 parallel.subVectors(end,start).normalize()
 tmpQ.setFromUnitVectors(down,parallel)
 m.makeRotationFromQuaternion(tmpQ)
 if(twist)m.multiply(tmpR.makeRotationZ(twist))
 bind(m,i,start)
}
function aim(m,i,parent,target,pole,lenA,lenB,twist=0,distal=twist){
 // Analytic pole-vector IK. Prevent a mirrored knee when extending a leg.
 local(i,parent,p0)
 delta.subVectors(target,p0)
 const l=clamp(delta.length(),abs(lenA-lenB)+.001,lenA+lenB-.00018)
 delta.normalize()
 const h=(lenA*lenA-lenB*lenB+l*l)/(2*l),v=sqrt(Math.max(.00001,lenA*lenA-h*h))
 pole.addScaledVector(delta,-delta.dot(pole)).normalize()
 jnt.copy(p0).addScaledVector(delta,h).addScaledVector(pole,v)
 target.copy(p0).addScaledVector(delta,l)
 segment(m[i],i,p0,jnt,twist);segment(m[i+1],i+1,jnt,target,distal)
}
function sample(c,u){
 const x=(u-Math.floor(u))*c.poses.length,i=Math.floor(x)
 return [c.poses[i],c.poses[(i+1)%c.poses.length],x-i]
}
export function stride(v,scale=1){
 const r=smooth(1.51,2.65,v/scale)
 return mix(mix(.70,1.51,smooth(0,1.58,v/scale)),mix(2.13,3.54,sat((v/scale-2.45)/3.26)),r)*scale
}
const sideSamples=[new Float32Array(19),new Float32Array(19)]
function gait(speed,phase){
 const run=smooth(1.51,2.65,speed)
 for(let j=0;j<2;j++){
  let u=phase+(j===0?.5:0)
  const [a,b,m]=sample(cycles.walk,u)
  const [c,d,n]=sample(cycles.run,u+.043)
  const dest=sideSamples[j]
  for(let i=0;i<19;i++)dest[i]=mix(mix(a[i],b[i],m),mix(c[i],d[i],n),run)
 }
 return run
}
export function rig(){return Array.from({length:17},mat4)}
// Only the controlled body has an additional pack pivot. Keep the small
// 17-bone view for instanced students so their stream bandwidth is unchanged.
const avatars=new WeakMap()
function avatarRig(m){
 if(m.length>17)return m
 let body=avatars.get(m)
 if(!body){body=[...m,mat4()];avatars.set(m,body)}
 return body
}
const solver={aim,bind,local,angles:euler()}
export function pose(m,s,root){
 if(s.user)return heroPose(avatarRig(m),s,root,solver)
 const time=s.time||0,scale=s.scale||1,spd=Math.max(0,s.speed||0)/scale,phase=s.step||0
 const run=gait(spd,phase),r=sideSamples[1],l=sideSamples[0]
 const vehicle=s.vehicle,ride=+(vehicle==='cycle'||vehicle==='share'||vehicle==='ebike')
 const car=+(vehicle==='car'||vehicle==='bus'),eb=vehicle==='ebike'
 const fit=s.fit??(vehicle||s.sit?1:0),pedal=s.pedal||0,action=s.action||'',jump=s.air||0,climb=s.vault||0
 const hoop=s.hoops?.weight?s.hoops:null
 const sk=s.skew||0,chat=s.chat||0,read=s.read||0
 const breathe=sin(time*2.03)*.0045,st=s.stair||0
 const prep=s.prep||0,flight=s.jumpT||0,lead=s.lead||1,settle=s.land||0
 const drive=s.jumpRun||0,load=prep+.88*settle
 const reach=smooth(.09,.48,flight),release=smooth(.48,.91,flight)
 const walk=(s.move??smooth(.02,.64,spd))*(1-fit)*(1-jump)*(1-climb)
 const sprint=smooth(3.4,5.7,spd)
 const contact=s.strike??4
 const strike=smooth(-.26,-.071,contact)*smooth(.31,.104,contact)
 let hipZ=.943+walk*(-.023+r[0]*1.11+.022*run)-(.086-.028*drive)*prep-(.105-.034*drive)*settle-.093*st
 let hipY=.005-.041*load,hipX=r[1]*walk*.84
 let roll=walk*(r[3]*.77+.012*sin(phase*TAU)),yaw=walk*r[2]*.85
 let flex=.006+walk*(.052+run*.13)+sprint*.084+.19*load+(.16-.107*release)*jump+.54*climb
 let twist=r[4]*walk*.96-lead*jump*(.15-.166*release)+chat*.12*sin(time*2.2)+.023*sin(time*.92)
 if(fit>0){
  hipZ=mix(hipZ,s.seatH??(ride?(eb?.849:.993):.535),fit)
  hipY=mix(hipY,(s.seatY??-.07),fit)
  hipX=mix(hipX,s.seatX||0,fit)
  const wob=ride&&!eb?sin(pedal)*.028*smooth(.3,3,spd):0
  flex=mix(flex,ride?(eb?.181:.33):car?.067:.14+read*.24,fit)+.34*sin(fit*PI)
  yaw+=wob*.55
  roll=mix(roll,wob,fit)
  twist=mix(twist,wob-.25*(s.steer||0),fit)
 }
 if(hoop){
  hipZ+=hoop.lift-.186*hoop.flex
  flex=mix(flex,.096+hoop.flex*.24-.195*Math.max(0,hoop.reach),hoop.weight)
  twist*=1-hoop.weight*.78
 }
 hipZ-=.11*climb+.037*strike
 flex+=.087*strike+.215*(s.pulling||0)
 roll+=.034*strike
 const hip=m[0].makeRotationFromEuler(euler(-.053*walk-.1*climb,-roll,yaw))
 bind(hip,0,a.set(hipX,hipY,hipZ))
 local(1,hip,h0)
 m[1].makeRotationFromEuler(euler(-flex*.72,-.5*roll+sk*.045,yaw*.34+twist*.52))
 bind(m[1],1,h0)
 local(2,m[1],h0)
 h0.z+=breathe*.55
 m[2].makeRotationFromEuler(euler(-flex+breathe*2,-r[5]*.72*walk+sk*.117,twist))
 bind(m[2],2,h0)
 local(3,m[2],h0)
 const headTurn=(s.look||0)+sin(time*.77)*(.033+.09*chat)+.06*chat*sin(time*2.4)
 m[3].makeRotationFromEuler(euler(-.018-flex*.22-.44*read-.11*climb+(hoop?.tilt||0)-(s.prop?.tilt||0)+.015*sin(time*2.2)+chat*.044*sin(time*4.3)+(s.lookUp||0),sk*.087+.016*cos(time*.73),-.79*headTurn+twist*.35))
 bind(m[3],3,h0)
 pivot(m[16],m[3],rest[16],-.09-.11*walk*sin(phase*TAU*2)+.037*sin(time*3.8)+.24*jump*cos(PI*flight)-.18*load,-.15*sk+.16*walk*cos(phase*TAU)+.062*sin(time*2.8),0)
 const len=stride(spd)
 const cycleLen=mix(cycles.walk.stride,cycles.run.stride,run)
 const footRatio=clamp(len/cycleLen,.55,1.23)
 for(let j=0;j<2;j++){
  const k=4+j*6,d=j*2-1,x=sideSamples[j],leg=phase+(j===0?.5:0),u=leg-Math.floor(leg)
  let fx=d*mix(.105,clamp(x[7],.044,.118),walk)
  let fy=mix(d*.036,x[8]*footRatio,walk)
  let tz=.092+x[9]*walk*(1+sprint*.25),footAngle=clamp(x[10],-1.35,.355)*walk
  // Use an exact displacement during contact. Swing is taken from mocap.
  const end=mix(.523,.254,run),start=mix(.044,.055,run)
  const plant=smooth(.0,start+.036,u)*(1-smooth(end-.05,end+.034,u))
  const groundStride=(mix(.26,.13,run)-u)*len
  fy=mix(fy,groundStride,plant*walk)
  footAngle*=1-.96*plant
  tz=mix(tz,.092,plant)
  if(s.stepSurface&&!fit&&!jump&&!climb){
   const rise=s.stepSurface(fx*scale,fy*scale)/scale
   tz+=rise*mix(.96,.52,walk*(1-plant))
   tz=Math.max(tz,rise+.085)
  }
  if(s.feet)tz+=(s.feet[j]||0)
  if(st)tz+=.135*st*walk*sin(PI*smooth(end,1,u))
  if(jump){
   const front=d===lead,factor=.64+.36*drive
   const strideY=front?.096+.174*reach-.09*release:-.362+.308*release
   const lift=front?.128+.148*reach-.193*release:.092+.112*reach-.068*release
   fy=mix(fy,strideY*factor,jump)
   tz=mix(tz,.092+lift*factor,jump)
   footAngle=mix(footAngle,front?-.33+.282*reach+.117*release:-.855+.624*release,jump)
   fx+=.025*d*jump
  }
  if(climb){
   const air=climb
   fy=mix(fy,d===1?.132:-.32,air)
   tz=mix(tz,d===1?.29+.17*climb:.195+.17*climb,air)
   footAngle=mix(footAngle,d>0?-.074:-.67,air)
   fx+=d*climb*.113
  }
  if(fit>0){
   const active=ride&&!eb
   const motor=ride&&eb
   const crank=pedal+(j===0?PI:0)
   const footDown=ride&&d===-1?s.restFoot||0:0
   const sole=s.soles?.[j]
   const tx=ride?mix(sole?abs(sole[0]):.114,.236,footDown):.126
   const ty=active?.012+sin(crank)*.149:motor?.182:car?.531:.359
   let th=active?.375+cos(crank)*.149:motor?.285:car?.198:.092
   if(s.footH!=null)th=s.footH
   fx=mix(fx,!ride&&sole?sole[0]:(s.seatX||0)+d*tx,fit)
   fy=mix(fy,mix(sole?.[1]??ty,-.04,footDown),fit)
   tz=mix(tz,mix(sole?.[2]??th,.095,footDown),fit)+.09*sin(fit*PI)*(d>0?1:.34)
   footAngle=mix(footAngle,active?-.05+.119*sin(crank):car?.105:0,fit)
   if(ride&&s.mount&&d===s.mount){
    // Swing the far leg over the saddle on a bicycle or through the
    // step-through opening of an electric scooter.
    const sweep=smooth(.019,.432,fit)*smooth(.974,.524,fit)
    fx+=sweep*d*(eb?.113:.167)
    fy+=sweep*(eb?.164:-.388)
    tz+=sweep*(eb?.336:.538)
    footAngle-=sweep*(eb?.15:.535)
   }
  }
  if(hoop){
   fx+=d*.074*hoop.flex
   tz+=hoop.lift;footAngle-=hoop.lift*.83
  }
  if(strike>0&&d>0){
   const kick=smooth(-.151,.087,contact)
   fx=mix(fx,.131,strike)
   fy=mix(fy,-.223+.85*kick,strike)
   tz=mix(tz,.125+.159*kick*kick,strike)
   footAngle=mix(footAngle,-.184+.284*kick,strike)
  }
  // Rotate about the heel or forefoot when the shoe rolls during push-off.
  if(!ride&&!car&&!s.stepSurface)tz=Math.max(tz,.09*cos(footAngle)+(footAngle>0?.058:-.182)*sin(footAngle)+(s.feet?.[j]||0))
  tgt.set(fx,fy,tz)
  aim(m,k,hip,tgt,b.set(d*(.076+fit*(ride?(eb?.42:.187):.102)),1,.02),.428,.428,-d*.042)
  m[k+2].makeRotationFromEuler(euler(footAngle,0,-d*(.108-.073*walk-.081*fit)))
  bind(m[k+2],k+2,tgt)
  // Arms retain captured, asymmetric elbow and shoulder motion. Target grips
  // are supplied by the same steering geometry that draws the handlebars.
  const r0=k+3
  local(r0,m[2],h1)
  const amp=1+.28*sprint
  a.set(d*mix(.056,Math.max(.014,x[13]+.051),walk),mix(-.036,x[14]*amp,walk),mix(-.294,x[15],walk)).normalize().multiplyScalar(.301)
  b.set(d*mix(-.004,x[16],walk),mix(.088,x[17]*amp,walk),mix(-.25,x[18],walk)).normalize().multiplyScalar(.266)
  tgt.copy(h1).add(a).add(b)
  let poleX=d*(.55+run*.28),poleY=-.9,poleZ=-.33
  if(fit>0){
   const v=s.grips?.[j]
   const hand=v||[hipX+d*.132,hipY+.31+(read?.064:0),hipZ+.118+.146*read]
   tgt.lerp(a.fromArray(hand),fit)
   poleX=d*.49;poleY=-.78;poleZ=-.96
  }
  if(load)tgt.lerp(a.set(d*(.268+.037*settle),-.338*prep+(.186+.051*d*lead)*settle,hipZ+.067*load),(.84-.31*drive)*load)
  if(jump){
   // Opposite arm drives the leading knee, both arms open to balance the descent.
   const swing=d!==lead
   const forward=swing?.463-.17*release:-.322+.361*release+.088*(1-drive)
   const height=swing?.517+.058*reach-.298*release:.193+.102*reach-.184*release
   tgt.lerp(a.set(d*(.238+.15*release+(swing?0:.063)),forward,hipZ+height),jump)
   poleZ-=.57*jump
  }
  if(climb)tgt.lerp(a.set(d*.312,.292,hipZ+.03),climb)
  if(s.pulling>0)tgt.lerp(a.set(.169*d,.435,(s.holdHeight||.948)/scale),s.pulling)
  if(s.leading*d>0)tgt.lerp(a.set(.281*d/scale,.39/scale,1.023/scale),Math.abs(s.leading))
  if(s.teaching&&d>0)tgt.lerp(a.set(.237+.14*cos(time*1.77),.404+.064*sin(time*2.2),1.27+.317*(s.explain||0)),.834)
  else if(chat>0&&d>0)tgt.lerp(a.set(.184,.325+.06*sin(time*3.1),1.17+.18*sin(time*2.8)),chat)
  if(s.table&&fit>.17){
   const w=read*(d>0?1:.36)
   tgt.lerp(a.set(d*(.163+.021*cos(time*1.4)*w)/scale,(.34+.021*sin(time*2.63)*w)/scale,(.837+.007*cos(1.72*time)*w)/scale),fit)
  }else if(read>0)tgt.lerp(a.set(d*.154,hipY+.374,hipZ+.24+.021*cos(time*1.7)),read)
  const object=d===1?s.prop:null
  if(object){
   tgt.set(object.x,object.y,object.z)
   poleX=.486;poleY=-.858;poleZ=-.955
  }
  if(hoop){
   const hand=d>0?hoop.right:hoop.left
   tgt.lerp(a.set(hand[0],hand[1],hand[2]+hoop.lift),hoop.weight)
   poleX=d*.72;poleY=-.84+Math.max(0,hoop.reach)*1.56;poleZ=-.91
  }
  aim(m,r0,m[2],tgt,b.set(poleX,poleY,poleZ),.301,.266,-.15*d)
  if(hoop){
   tmpQ.setFromRotationMatrix(m[r0+1])
   const target=euler(1.158+hoop.reach*1.137,-d*.322,-.297*d)
   const Q=new T.Quaternion().setFromEuler(target)
   m[r0+2].makeRotationFromQuaternion(tmpQ.slerp(Q,hoop.weight))
   bind(m[r0+2],r0+2,tgt)
  }else if(object){
   m[r0+2].makeRotationFromEuler(euler(PI*.5+object.rx*.33,object.ry,object.rz))
   bind(m[r0+2],r0+2,tgt)
  }else if(fit>0){
   m[r0+2].makeRotationFromEuler(euler((ride?1.03:car?1.42:1.008)*fit,-.042*d,-d*(ride?1.12:.37)*fit))
   if(ride){
    const u=s.steer||0
    m[r0+2].set(0,-d,0,0, 0,0,-1,0, d,0,0,0, 0,0,0,1)
    m[r0+2].premultiply(tmpR.makeRotationZ(-u))
   }
   if(car)m[r0+2].premultiply(wheelRotation(s.steer||0))
   if(fit<.96){
    tmpQ.setFromRotationMatrix(m[r0+1])
    const Q=new T.Quaternion().setFromRotationMatrix(m[r0+2])
    m[r0+2].makeRotationFromQuaternion(tmpQ.slerp(Q,fit))
   }
   bind(m[r0+2],r0+2,tgt)
  }else{
   m[r0+2].copy(m[r0+1])
   if(run>.1||jump||load){
    const relax=jump*(d===lead?.13:.274)+.061*load
    pivot(tmpM,m[r0+1],rest[r0+2],-.09*run-relax,.076*d*jump,.14*d*run-.142*d*jump)
    m[r0+2].copy(tmpM)
   }
  }
 }
 for(let i=0;i<17;i++)m[i].premultiply(root)
 return m
}

