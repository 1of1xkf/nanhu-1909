// Hero shoes use the measured outsole profile, not the ankle joint, as
// their contact frame. X is right, Y is forward, Z is up, all in metres.
import {PI,sin,cos,min,max,abs,smooth,mix,clamp,atan2} from './kit.js'
import {stanceEnd,strikeAhead,footWidth,shuffle} from './motionPath.js'
import {wheelInfo} from './cycles.js'
import clips from './data_gait.js'
// tools/hero_wear.py:last, sampled along the outsole centreline (Y,Z).
const profile=[-.075,.017,-.072,.014,-.062,.011,-.048,.009,-.023,.008,.001,.007,.024,.006,
 .045,.005,.068,.003,.087,.002,.108,.001,.129,.0016,.149,.0024,.169,.005,
 .188,.009,.204,.012,.213,.016,.217,.019]
export const ankle=()=>({x:0,y:0,z:.092,pitch:0,yaw:0,weight:0,shift:0})

// Distance from ankle to the lowest point and horizontal roll correction
// about that same point. The heel and toe do not share a pivot.
function sole(out,pitch){
 const s=sin(pitch),c=cos(pitch)
 let z=-1,shift=0
 for(let j=0;j<profile.length;j+=2){
  const y=profile[j],h=.092-profile[j+1]
  const v=h*c-y*s
  if(v>z){z=v;shift=y*(c-1)+h*s}
 }
 out.shift=shift
 return z+.001
}
function floor(a,s,k,swing,u,d){
 const {scale,stairs,activity:move}=k
 const X=a.x*scale,Y=a.y*scale,h=-sin(a.yaw),v=cos(a.yaw)
 const f=s.stepSurface
 const c=cos(a.pitch),r=sin(a.pitch)
 const heelY=-.075*c+.075*r,tipY=.217*c+.073*r
 const heel=f(X+heelY*h*scale,Y+heelY*v*scale)/scale
 const tip=f(X+tipY*h*scale,Y+tipY*v*scale)/scale
 const delta=tip-heel
 let ground
 if(abs(delta)<.046){
  a.pitch+=atan2(delta,.285)
  ground=heel+.256*delta
 }else{
  // A single high sample can be the lip of the next tread. Compute the
  // clearance of the corresponding end only, including its current pitch.
  ground=max(heel,tip)
 }
 const support=sole(a,a.pitch)
 const plant=k.motion?.feet[d>0?1:0]
 if(plant?.arc){
  // Both endpoints are in the same moving root frame. Anticipate the next
  // tread before the toe reaches the riser and retain the previous tread
  // until the heel has completely cleared it on the way down.
  const takeoff=(plant.from-s.z)/scale,landing=(plant.to-s.z)/scale
  const t=(u-plant.at)/(1-plant.at)
  const progression=landing>takeoff?smooth(.114,.877,t):smooth(.341,.963,t)
  const lift=mix(takeoff,landing,progression)+plant.mid*4*progression*(1-progression)/scale
  a.z=max(support+ground,max(a.z,support)+lift+stairs*move*swing*.029)
 }else{
  a.z=max(a.z,support)+ground
 }
}

function marker(clip,u){
 const t=u*clip.poses.length,i=Math.floor(t)
 return mix(clip.poses[i][8],clip.poses[i+1][8],t-i)
}
function travel(t,w){
 return mix(marker(clips.walk,t),marker(clips.run,t+.043),w)
}
// Join measured midswing to the metric stance with matched velocities.
// Blending positions alone causes a forward kick during the last 10%.
function joinSwing(u,a,b,y0,y1,v0,v1){
 const d=b-a,f=(u-a)/d
 return y0+(y1-y0)*f*f*(3-2*f)+d*f*(1-f)*(v0*(1-f)-v1*f)
}
function trackY(a,k,x,u,end,front,heel,toe){
 const {run,span}=k
 const ratio=clamp(span/k.rawStride,.43,1.16)
 const take=end+.172,land=.827
 if(u<=end)return (front-u)*span-a.shift
 if(u>=take&&u<=land)return x[8]*ratio
 const t=u<take?take:land
 const y=travel(t,run)*ratio
 const velocity=(travel(t+.011,run)-travel(t-.011,run))*ratio/.022
 if(u<take){
  sole(a,-toe)
  return joinSwing(u,end,t,(front-end)*span-a.shift,y,-span,velocity)
 }
 sole(a,heel)
 return joinSwing(u,t,1,y,front*span-a.shift,velocity,-span)
}

function road(a,s,k,j,d,x,u){
 const {run,sprint,activity:move,motion,side,forward}=k
 const end=stanceEnd(run,sprint,side),front=strikeAhead(run,sprint,k.stairs,motion?.grade)
 const swing=smooth(end,end+.163,u)*(1-smooth(.82,1,u))
 const rise=smooth(end,end+.123,u)*(1-smooth(.786,1,u))
 const rollAt=min(end-.057,mix(.397,.19-.012*sprint,run))
 const toe=mix(.421,.588+.078*sprint,run)*(1-.496*k.stairs)
 const heel=mix(.222,.068-.08*sprint,run)*(1-.756*k.stairs)
 let pitch=heel*(1-smooth(0,.093-.016*run,u))-toe*smooth(rollAt,end,u)
 if(u>.76)pitch=heel
 const steps=k.stairs*(1-.53*run)
 a.pitch=mix(pitch,clamp(x[10],-1.632,.33)*(1-.69*steps),swing)*move
 const back=max(0,-forward),lateral=abs(side)
 const sideways=max(lateral,back)
 // Backpedalling lands on the ball of the foot. Match toe angle and
 // angular velocity across phase zero instead of snapping the heel up.
 const ball=-.081-.015*run
 const reverse=u<=end?ball*(1-smooth(0,.072,u))+.132*smooth(rollAt,end,u):
  mix(.132,-.187,smooth(end,end+.184,u))+(.187+ball)*smooth(.761,1,u)
 a.pitch=mix(a.pitch,reverse*move,back)*(1-.921*smooth(.046,.742,lateral))
 const pin=motion?.feet[j],lock=pin?(1-smooth(end,end+.135+.065*lateral,u))*motion.phaseLock:0
 a.yaw=-d*mix(.105,.069-.03*run,move)+(pin?.angle||0)*lock
 const base=sole(a,a.pitch)
 const roll=a.shift*(1-swing)
 let f=trackY(a,k,x,u,end,front,heel,toe)*move
 if(steps&&u>end){
  const down=motion?.grade<0
  const t=(u-end)/(1-end)
  const pass=down?smooth(0,.876,t):smooth(.065,1,t)
  const stairY=(front-u+pass)*k.span-roll
  f=mix(f,stairY*move,steps)
 }
 const width=mix(footWidth(run,sprint),clamp(x[7]+.012,.057,.108),swing*.88)
 // A crossover and a retreat have shorter recovery than a forward run.
 // Keep the toe roll in the shoe frame, independent of travel direction.
 const sidewaysY=(front-u+smooth(end,1,u))*k.span*move
 const shift=shuffle(d,side,k.span,end,u)*move
 a.x=d*mix(.108,width,move)+shift+roll*sin(a.yaw)+(pin?.dx||0)*lock
 a.y=.036*d*(1-move)+forward*mix(f+roll*move,sidewaysY,sideways)-roll*mix(move,1,sideways)*cos(a.yaw)+(pin?.dy||0)*lock+.083*d*side*move
 if(lateral>.07)a.x=d*max(.042-.136*smooth(.184,.735,lateral)*lock,d*a.x)
 if(pin?.arc&&pin.shift)a.y+=pin.shift*smooth(max(.556,pin.at),.879,u)
 const raw=.092+x[9]*(1-.203*run+.31*sprint)
 const lift=mix(max(.023,raw-base+.009),.049,max(steps,sideways*.77))
 a.z=base+rise*move*lift
 const hop=pin?.unload?sin(PI*pin.unload)*move:0
 a.z+=hop*.064*(1-rise)
 a.weight=(1-swing)*(1-hop)
 if(s.stepSurface&&!s.jumpT&&!s.vault)floor(a,s,k,rise,u,d)
}

function air(a,s,k,d){
 const {jump,lead,drive,reach,release,climb}=k
 if(jump){
  const front=d===lead,amount=.54+.46*drive
  const advance=front?.129+.17*reach-.106*release:-.329+.238*release
  const lift=front?.092+.17*reach-.184*release:.081+.131*reach-.117*release
  a.x=mix(a.x,d*(.116+.024*drive),jump)
  a.y=mix(a.y,advance*amount,jump)
  a.z=mix(a.z,.092+lift*amount,jump)
  a.pitch=mix(a.pitch,front?-.26+.22*reach+.173*release:-.858+.561*release,jump)
  a.weight*=1-jump
 }
 if(climb){
  const u=s.over?.u??.5,plant=k.vaultPlant
  const front=d>0
  a.x=mix(a.x,d*.194+plant*.204,climb)
  a.y=mix(a.y,front?.347-.25*u:-.372+.328*u,climb)
  a.z=mix(a.z,(front?.319:.248)+.08*climb-.099*plant,climb)
  a.pitch=mix(a.pitch,front?-.17:-.691,climb)
  a.weight*=1-climb
 }
}

// Transfer a point from the moving machine frame to the walking root.
export function bodyFrame(p,b){
 if(!b)return p
 const x=p.x,y=p.y
 p.x=b.x+x*b.c-y*b.s;p.y=b.y+x*b.s+y*b.c;p.z+=b.z
 return p
}
const mountPoint={x:0,y:0,z:0}
// The shuttle has a 349 mm top tread, then a raised aisle. Use its local
// floor, not the street mesh below the bus, for the boarding steps. The
// same curve runs out through the doorway in reverse on disembarkation.
function stairwell(a,s,k,d){
 const t=s.stepwell,b=s.board,sc=k.scale
 const w=smooth(.105,.199,t)*(1-smooth(.441,.533,t))
 if(!w)return
 const right=d>0
 const first=right?smooth(.151,.265,t):smooth(.226,.349,t)
 const next=right?smooth(.313,.415,t):smooth(.374,.49,t)
 const toe=sin(PI*first)+sin(PI*next)
 const x=mix(mix(right?1.889:1.571,right?.966:.643,first),right?.34:.023,next)
 const height=mix(.016,right?.349:.462,smooth(0,.766,first))
 mountPoint.x=x/sc
 mountPoint.y=(1.017+.093*d)/sc
 mountPoint.z=.092+(mix(height,.462,next)+toe*.126)/sc
 bodyFrame(mountPoint,b)
 a.x=mix(a.x,mountPoint.x,w);a.y=mix(a.y,mountPoint.y,w);a.z=mix(a.z,mountPoint.z,w)
 a.pitch=mix(a.pitch,-.153*toe,w)
 a.yaw=mix(a.yaw,b.a+PI*.5-d*.061,w)
 a.weight=mix(a.weight,1-.59*toe,w)
}
function vehicle(a,s,k,j,d){
 const {ride,car,eb,pedal,fit,scale,rest}=k
 const entry=s.board
 const phase=pedal+(j===0?PI:0)
 const lift=sin(PI*fit)
 const sole0=s.soles?.[j]
 let x,y,z,pitch=0
 if(ride){
  if(eb){
   x=.104*d/scale;y=.081/scale;z=.232/scale+.091
  }else{
   const crank=wheelInfo[s.vehicle].crank
   pitch=-.053+.087*sin(phase)-.029*cos(phase)
   x=d*.124/scale
   y=(crank[1]+.149*sin(phase))/scale-.082*cos(pitch)-.0894*sin(pitch)
   z=(crank[2]+.0105+.149*cos(phase))/scale-.082*sin(pitch)+.0894*cos(pitch)
  }
  if(rest&&d<0){
   const angle=eb?-.072:-.579
   x=mix(x,-.242/scale,rest)
   y=mix(y,(eb?-.028:-.148)/scale,rest)
   z=mix(z,sole(a,angle)+(s.roadOffset||0),rest)
   pitch=mix(pitch,angle,rest)
  }
 }else if(sole0){
  x=sole0[0];y=sole0[1]
  pitch=car?(d>0?.238:.088):0
  z=sole0[2]-.093/scale+sole(a,pitch)
 }else{
  x=(s.seatX||0)+d*.121
  y=(s.seatY||0)+.384+.049*d
  pitch=d<0?-.023:.015
  z=s.footH??sole(a,pitch)
 }
 const swing=ride&&d===s.mount
 const saloon=s.vehicle==='car'
 let blend=entry?(ride?(swing?smooth(.092,.882,fit):smooth(.46,.98,fit)):saloon?smooth(0,.142,fit):fit):fit
 // Support the body on the near foot before the far one swings over.
 // This is deliberately independent of the left-foot kickstand pose.
 const brace=entry&&ride&&!swing?smooth(.048,.251,fit)*(1-smooth(.75,.989,fit)):0
 if(brace){
  const toe=eb?-.072:-.29
  x=mix(x,d*.353/scale,brace)
  y=mix(y,-.109/scale,brace)
  z=mix(z,sole(a,toe)+(s.roadOffset||0),brace)
  pitch=mix(pitch,toe,brace)
  blend=max(blend,brace)
 }
 if(entry&&saloon){
  // Step through the open driver's door one foot at a time. The ankle
  // passes above the rocker panel before dropping onto the cabin floor.
  const over=d>0?smooth(.028,.641,fit):smooth(.375,.964,fit)
  x=mix((d>0?-1.026:-1.174)/scale,x,over)
  y=mix((d>0?.142:.122)/scale,y,over)
  z=mix(.092,z,over)+sin(PI*over)*(.229/scale)
  pitch*=over
 }
 if(entry&&(ride||saloon)){
  mountPoint.x=x;mountPoint.y=y;mountPoint.z=z
  bodyFrame(mountPoint,entry)
  x=mountPoint.x;y=mountPoint.y;z=mountPoint.z
 }
 a.x=mix(a.x,x,blend)
 a.y=mix(a.y,y,blend)
 a.z=mix(a.z,z,blend)
 a.pitch=mix(a.pitch,pitch,blend)
 a.yaw=mix(a.yaw,ride?0:-d*.089,blend)
 if(swing){
  const over=smooth(.063,.43,fit)*(1-smooth(.561,.904,fit))
  a.x+=d*over*(eb?.048:.068)
  a.y+=over*(eb?.169:-.536)
  a.z=mix(a.z,eb?.514:1.022/scale,over)
  a.pitch-=over*(eb?.068:.362)
  a.yaw+=d*(eb?.351:.541)*over
 }else if(entry&&!ride&&!saloon)a.z+=.062*lift
 a.weight=max(a.weight*(1-fit),brace)
}
export function feet(a,s,k,j,d,x,u){
 road(a,s,k,j,d,x,u)
 if(s.stepwell&&s.stepwell<.533)stairwell(a,s,k,d)
 if(k.jump||k.climb)air(a,s,k,d)
 if(k.fit>0)vehicle(a,s,k,j,d)
 if(k.hoop){
  a.x+=d*.074*k.hoop.flex
  a.z+=k.hoop.lift;a.pitch-=k.hoop.lift*.83
  a.weight=0
 }
 if(k.strike>0&&d>0){
  const kick=smooth(-.151,.087,k.contact)
  a.x=mix(a.x,.131,k.strike)
  a.y=mix(a.y,-.223+.794*kick,k.strike)
  a.z=mix(a.z,.125+.159*kick*kick,k.strike)
  a.pitch=mix(a.pitch,-.184+.284*kick,k.strike)
  a.weight*=1-k.strike
 }
 return a
}

