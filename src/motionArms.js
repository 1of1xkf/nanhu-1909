// Retarget CMU arm markers into the character frame. A grip constrains the
// palm first, then derives a wrist target using the measured hand offset.
import * as T from '../campus/vendor/three.module.js'
import {PI,v3,mat4,sin,cos,smooth,mix,clamp,abs} from './kit.js'
import {wheelInfo} from './cycles.js'
import {cars} from './auto.js'
import {wheelRotation} from './steer.js'
import {bodyFrame} from './motionFeet.js'

const A=v3(),B=v3(),wrist=v3(),pole=v3(),shoulder=v3(),target=v3()
const orient=mat4(),spin=mat4(),qa=new T.Quaternion(),qb=new T.Quaternion()

// A hand in the bind pose has its thumb towards +Y and fingers pointing
// down. After pronation the same grasp closes around an axis along -d*X.
function palmDown(d,yaw){
 orient.set(0,-d,0,0, 0,0,-1,0, d,0,0,0, 0,0,0,1)
 orient.premultiply(spin.makeRotationZ(yaw))
}
function grasp(s,k,d){
 const {ride,steer,scale}=k
 if(ride){
  const m=wheelInfo[s.vehicle]
  const x=d*.257,y=m.grip+.0056-m.neck
  target.set((x*cos(steer)+y*sin(steer))/scale,
   (m.neck+y*cos(steer)-x*sin(steer))/scale,m.height/scale)
  palmDown(d,-steer-d*.08573)
  if(s.board){
   bodyFrame(target,s.board)
   orient.premultiply(spin.makeRotationZ(s.board.a))
  }
 }else{
  // The steering ring is tilted, and the grip is slightly above the two
  // side spokes. Steering rotates the point AND the tangent of the rim.
  const m=cars[s.vehicle],radius=s.vehicle==='bus'?.189:.168
  const angle=.365,turn=wheelRotation(steer)
  target.set(d*radius*cos(angle),0,radius*sin(angle))
  orient.makeRotationX(-.48)
  target.applyMatrix4(orient).applyMatrix4(turn).add(A.fromArray(m.dash)).multiplyScalar(1/scale)
  orient.multiply(spin.makeRotationY(-d*angle)).multiply(spin.makeRotationX(PI*.5)).premultiply(turn)
  if(s.board&&s.vehicle==='car'){
   bodyFrame(target,s.board)
   orient.premultiply(spin.makeRotationZ(s.board.a))
  }
 }
 // Position the grip centre, not the carpal joint, over the cylinder.
 target.sub(A.set(-d*.032,0,-.067).applyMatrix4(orient))
}
function seated(s,k,d){
 const {ride,car,fit,read,time,scale,hipX,hipY,hipZ}=k
 let weight=fit
 if(ride||car){
  if(s.board)weight=ride?(d===s.mount?smooth(.294,.823,fit):smooth(.016,.526,fit)):s.vehicle==='bus'?fit:smooth(.337,.954,fit)
  grasp(s,k,d)
 }else if(s.table){
  const page=read*(d>0?1:.38),meal=Boolean(s.eat)
  const sweep=sin(time*1.383+d*.447)
  target.set(d*((meal?.216:.142)+.014*sweep*page)/scale,
   ((meal?.297:.338)+.018*sin(2.016*time)*page)/scale,
   ((meal?.837:.844)+.004*cos(1.72*time)*page)/scale)
  palmDown(d,d*(.274+.067*sweep*page))
  orient.multiply(spin.makeRotationX(-.03))
 }else{
  target.set(hipX+d*(.129+.016*d),hipY+.297+.021*d,hipZ+.097+.005*sin(time*1.33+d))
  palmDown(d,.301*d)
  orient.multiply(spin.makeRotationX(-.14))
 }
 wrist.lerp(target,weight)
 pole.lerp(A.set(d*(ride?.332:car?.391:.276),-.72,-.952),weight)
 return weight
}
function item(p,d){
 const sticks=p.item==='sticks'
 if(sticks){
  const lift=clamp(-p.ry/.48,0,1)
  orient.makeRotationX(PI*(.544+.273*lift)).multiply(spin.makeRotationZ(-.39))
 }else{
  orient.makeRotationZ(p.rz).multiply(spin.makeRotationX(p.rx)).multiply(spin.makeRotationY(p.ry))
  orient.multiply(spin.makeRotationX(PI*.5))
 }
 target.set(p.x-.008,p.y+.063,p.z+.007)
 target.sub(A.set(-d*.032,0,-.067).applyMatrix4(orient))
}

export function arm(m,s,k,j,d,x,solve){
 const {time,run,sprint,move,fit,drive,settle,prep,load,jump,lead,reach,release,climb,vaultPlant,hipZ,hoop}=k
 const {aim,bind,local}=solve
 const r=7+6*j
 local(r,m[2],shoulder)
 const lazy=sin(time*.863+d*.658)*k.relax,carry=sin(time*1.78+d*.571)*k.relax
 // Use the direction from shoulder to elbow as the IK pole. Preserving
 // the measured forearm direction independently avoids a chicken-wing
 // pose even when the CMU wrist is at the end of its backswing.
 const amp=1+.104*sprint
 const ease=1-.099*k.stairs-.21*abs(k.side)
 const clearance=mix(.037,.027,run)
 const aX=clamp(.96*x[13]+clearance,.027,.104)
 A.set(d*mix(.061+.004*lazy,aX,move),
  mix(-.037+.011*d+.008*carry,(x[14]*mix(1.37,1.,run)-.029)*amp*ease,move),
  mix(-.293,x[15],move)).normalize().multiplyScalar(.301)
 B.set(d*mix(.005+.005*carry,x[16]+.003*run,move),
  mix(.081+.007*lazy,(x[17]-.027*(1-run))*amp*ease,move),
  mix(-.254,x[18],move)).normalize().multiplyScalar(.266)
 wrist.copy(shoulder).add(A).add(B)
 pole.copy(A).multiplyScalar(1/.301)
 let orientation=0,pronation=0
 if(fit>0){
  orientation=seated(s,k,d)
  pronation=orientation*(s.vehicle&&!k.ride?.025:.984)
 }
 if(load>0){
  wrist.lerp(target.set(d*(.25+.054*settle),-.311*prep+(.188+.061*d*lead)*settle,hipZ+.113*load),(.793-.612*drive)*load)
 }
 if(jump){
  const front=d!==lead
  const y=mix(.382+.064*reach-.171*release+.035*d,front?.454-.172*release:-.318+.327*release,drive)
  const z=mix(.284+.225*reach-.278*release+.031*d,front?.49+.059*reach-.285*release:.176+.107*reach-.165*release,drive)
  const spread=mix(.243+.105*reach,.228+.139*release+(front?0:.048),drive)
  wrist.lerp(target.set(d*spread,y,hipZ+z),jump)
 }
 if(load||jump){
  // The elbow bends behind a low hand and below a raised hand. Rotating
  // the guide with the target avoids a pole flip during the takeoff swing.
  const y=wrist.y-shoulder.y,z=wrist.z-shoulder.z
  pole.lerp(A.set(d*.108,z,-y).normalize(),smooth(0,.267,load+jump))
 }
 if(climb){
  const planted=d<0&&vaultPlant>0
  const reach=clamp(s.over?.y??.155,-.27,.474)/k.scale
  const z=(s.over?.z??0)/k.scale
  wrist.lerp(A.set(d*.322,.25,hipZ+.038),climb)
  pole.lerp(A.set(.363*d,-.733,-.72),climb)
  if(planted){
   wrist.lerp(A.set(-.265,reach-.067,z+.05),vaultPlant)
   palmDown(d,.071);pronation=orientation=vaultPlant
   pole.lerp(A.set(-.655,-.5,.2),vaultPlant)
  }else if(d>0){
   wrist.lerp(A.set(.552,-.12,hipZ+.291),vaultPlant)
  }
 }
 if(s.pulling>0){
  wrist.lerp(A.set(.169*d,.435,(s.holdHeight||.948)/k.scale),s.pulling)
  pole.lerp(A.set(.3*d,-.616,-.89),s.pulling)
 }
 if(s.leading*d>0){
  wrist.lerp(A.set(.281*d/k.scale,.39/k.scale,1.023/k.scale),abs(s.leading))
  pole.lerp(A.set(.3*d,-.616,-.89),abs(s.leading))
 }
 if(d>0&&s.stepwell>.184&&s.stepwell<.453){
  // Catch the forward yellow rail while stepping onto the second tread.
  const t=s.stepwell,w=smooth(.184,.284,t)*(1-smooth(.339,.453,t))
  bodyFrame(target.set(.788/k.scale,1.472/k.scale,1.247/k.scale),s.board)
  orient.makeRotationZ(s.board.a+PI*.5-.381).multiply(spin.makeRotationX(PI*.5))
  target.sub(A.set(-.032,0,-.067).applyMatrix4(orient))
  wrist.lerp(target,w)
  pole.lerp(A.set(.388,-.854,-.31),w)
  orientation=w
 }
 if(d>0&&(s.prop||s.grasp)){
  const prop=s.prop||s.grasp
  item(prop,d)
  const w=s.itemGrip??(prop.item==='sticks'?smooth(.792,.999,fit):1)
  wrist.lerp(target,w)
  // When eating the raised hand comes close to shoulder height. Keep
  // the elbow in front and below it throughout the trip to the mouth.
  pole.lerp(A.set(.086,wrist.z-shoulder.z,shoulder.y-wrist.y).normalize(),w)
  orientation=w
  pronation*=1-w
 }
 if(hoop){
  const hand=d>0?hoop.right:hoop.left
  wrist.lerp(A.set(hand[0],hand[1],hand[2]+hoop.lift),hoop.weight)
  pole.lerp(A.set(d*.152,wrist.z-shoulder.z,shoulder.y-wrist.y).normalize(),hoop.weight)
  orient.makeRotationFromEuler(solve.angles.set(1.158+hoop.reach*1.137,-d*.322,-.297*d,'ZXY'))
  orientation=hoop.weight
 }
 // Spread pronation across sleeve, forearm and wrist, avoiding a half-turn
 // of the skin in the last few millimetres before the hand.
 aim(m,r,m[2],wrist,pole,.301,.266,d*(-.112+.382*pronation),d*(-.115+1.112*pronation))
 const hand=m[r+2].copy(m[r+1])
 const soften=.068*run+jump*(d===lead?.143:.225)+.076*load+.024*lazy
 hand.multiply(spin.makeRotationX(-soften))
 hand.multiply(spin.makeRotationZ(d*(.123*run-.125*jump+.062*lazy)))
 if(orientation>0){
  qa.setFromRotationMatrix(hand);qb.setFromRotationMatrix(orient)
  hand.makeRotationFromQuaternion(qa.slerp(qb,orientation))
 }
 bind(hand,r+2,wrist)
}

