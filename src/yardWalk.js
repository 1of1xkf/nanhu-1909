// A four-beat, world-locked walk. Distance along the path, cadence and
// dwell time are independent. No state accumulates, so a replay can seek
// anywhere in time, including either end of a support interval.
import {yardPlaces} from './yardPlaces.js'
import {yardFloor} from './yardGround.js'
const {cos,sin,hypot,atan2,sqrt,abs,min,max,PI}=Math
const wrap=x=>x-2*PI*Math.floor(.5+x/(2*PI))
const mix=(a,b,d)=>a+(b-a)*d
const sat=x=>min(1,max(0,x))
const ease=x=>(x=sat(x),x*x*(3-2*x))
const A=-38*PI/180,C=cos(A),S=sin(A)
const cubic=(a,b,c,d,u)=>b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
function path(keys){
 const line=[],n=keys.length,sub=82
 let arc=0
 for(let j=0;j<=n*sub;j++){
  const t=j/sub,i=Math.floor(t),u=t-i
  const at=k=>cubic(keys[(i+n-1)%n][k],keys[i%n][k],keys[(i+1)%n][k],keys[(i+2)%n][k],u)
  const a=at(0),b=at(1),x=40+a*C-b*S,y=-474+a*S+b*C
  const prev=line[j-1]
  if(prev)arc+=hypot(x-prev.x,y-prev.y)
  line.push({x,y,arc})
 }
 function point(s){
  const d=s-arc*Math.floor(s/arc)
  let l=0,h=line.length-1
  while(l<h-1){
   const m=(l+h)>>1
   if(line[m].arc<=d)l=m;else h=m
  }
  const a=line[l],b=line[h],u=(d-a.arc)/(b.arc-a.arc)
  return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)}
 }
 return {arc,point}
}
// These paths stay on the open soil within the original two visitor fences.
// A youngster follows its mother on the outside of the curve before catching up.
const family=path([[-.392,19.333],[-1.18,19.641],[-2.423,19.028],[-2.77,17.89],
 [-2.27,16.64],[-.975,16.32],[.071,17.052],[.132,18.224]])
const south=path([[6.394,17.121],[5.785,16.041],[6.286,14.732],[8.111,14.566],
 [9.836,15.797],[9.423,17.673],[8.343,18.108],[7.36,17.696]])
const trees=path([[10.233,8.266],[10.44,10.50],[11.996,11.821],[13.651,11.48],
 [14.231,10.505],[13.661,8.477],[12.94,7.393],[11.743,6.56],[10.299,6.961]])
// t0 arrival, cycle time, [hold until, brake to rest, fraction of lap].
const route={
 1:[family,6.52,37.61,[[6.32,10.738,.29],[18.505,24.32,.69],[32.89,37.61,1]]],
 2:[family,6.81,37.61,[[6.16,10.848,.29],[18.687,24.57,.69],[32.756,37.61,1]]],
 5:[south,11.84,41.04,[[8.8,14.93,.299],[22.87,30.065,.655],[34.46,41.04,1]]],
 6:[trees,4.52,45.16,[[.91,8.81,.386],[20.78,25.84,.614],[37.347,45.16,1]]]
}
function pace(data,t){
 const [line,base,period,parts]=data
 let x=(t-base)/period
 x=period*(x-Math.floor(x))
 let distance=0
 for(const [a,b,target] of parts){
  if(x<a)return distance*line.arc
  if(x<b){
   const l=b-a,k=.586,v=x-a
   // Integrated smoothstep: zero velocity and acceleration at both stops.
   const ramp=s=>k*(s*s*s-.5*s*s*s*s)
   const q=v<k?ramp(v/k):v>l-k?l-k-ramp((l-v)/k):v-.5*k
   return line.arc*mix(distance,target,q/(l-k))
  }
  distance=target
 }
 return 0
}
function location(row,id,d){
 const p=row[0].point(d)
 if(id===2){
  const x=p.x-40,y=p.y+474,u=C*x+S*y
  const w=.592*ease((u+1.32)/1.49)
  p.x+=C*w;p.y+=S*w
 }
 return p
}
export function deerPose(id,t){
 const data=route[id]
 if(!data)return yardPlaces[id]
 const d=pace(data,t)-(id===2?1.394:0)
 const p=location(data,id,d)
 const window=id===6?.71:.489
 const a=location(data,id,d-window),b=location(data,id,d+window)
 p.yaw=atan2(b.y-a.y,b.x-a.x)
 return p
}
function speed(id,t){
 const a=deerPose(id,t-.207),b=deerPose(id,t+.207)
 return hypot(b.x-a.x,b.y-a.y)/.414
}
function plant(id,s,at,fore,sign){
 const a=deerPose(id,at),v=speed(id,at)
 const bias=sign*s.pose*(fore?-1:1)*(1-.86*ease(v/.552))
 const x=((fore?.368:-.452)+bias)*s.size
 const y=(fore?.119:.14)*sign*s.size
 const wx=a.x+x*cos(a.yaw)-y*sin(a.yaw)
 const wy=a.y+x*sin(a.yaw)+y*cos(a.yaw)
 return {x:wx,y:wy,z:yardFloor(wx,wy),yaw:a.yaw}
}
// Two-bone solution in the sagittal plane. The wrist flexes towards
// the nose while the hock folds towards the tail. Never mirror a knee
// when a long landing extends a segment to its full length.
function hinge(fore,dx,dz,roll,vertical){
 const tx=fore?.306:-.367,tz=fore?.585:.631
 const ex=fore?.343:-.482,ez=fore?.103:.11
 const mx=fore?.354:-.495,mz=fore?.35:.386
 const l=hypot(tx-mx,tz-mz),m=hypot(mx-ex,mz-ez)
 const ax=dx*(fore?.32:.241)+(fore?.027:.038)*roll
 const az=vertical-.022*roll-.042*dx*dx
 const ux=ex+dx-tx-ax,uz=ez+dz-tz-az
 const dist=hypot(ux,uz)
 const m0=dist-l-m
 const D=.5*(dist+l+m-sqrt(m0*m0+.000702))
 const along=(l*l-m*m+D*D)/(2*D),across=sqrt(max(0,l*l-along*along))*(fore?1:-1)
 const cx=tx+ax+(ux*along-uz*across)/D
 const cz=tz+az+(uz*along+ux*across)/D
 // The hoof stays locked. Share flex with the pastern and soft tissue so
 // the knee does not snap to the opposite tangent on a tight bend.
 const camber=fore?.513:.384
 const predictedX=dx*.602+(fore?.107:-.037)*roll
 const predictedZ=(vertical+dz)*.49-.048*dx*dx
 return [mix(predictedX,cx-mx,camber),mix(predictedZ,cz-mz,camber),ax,az]
}
export function deerStep(id,t){
 const skin=yardPlaces[id],p=deerPose(id,t)
 const z=yardFloor(p.x,p.y)
 const scale=skin.size
 const timeScale=id===2?.598:id===6?.928:id===5?.94:.938
 const u=t/timeScale+id*.283
 const speedWeight=ease(speed(id,t)/(scale*.681))
 const sw=sin(u*2*PI),tw=cos(u*2*PI)
 const level=(.012*sin(u*4*PI+.376)-.014)*speedWeight
 const lateral=tw*.019*speedWeight
 const roll=.0222*sw*speedWeight
 const nod=sin(u*4*PI-.91)*.027*speedWeight
 const heading=wrap(deerPose(id,t+.335).yaw-p.yaw)
 const glance=hypot(deerPose(id,t+.48).x-deerPose(id,t-.48).x,deerPose(id,t+.48).y-deerPose(id,t-.48).y)
 const aim=skin.turn*(1-.855*ease(glance/(scale*.685)))+.752*heading
 const x0=cos(p.yaw),y0=sin(p.yaw)
 const stanceA=[],stanceB=[],stanceC=[]
 for(let i=0;i<4;i++){
  const fore=i<2,sign=(i%2)?-1:1
  const beat=u-(fore?.244:0)-(sign>0?0:.5)
  const phase=beat-Math.floor(beat)
  const stance=id===2?.604:.619
  const footAt=t+(.5*stance-phase)*timeScale
  const a=plant(id,skin,footAt,fore,sign)
  const v=sat((phase-stance)/(1-stance)),w=ease(v)
  const b=w>0?plant(id,skin,footAt+timeScale,fore,sign):a
  const size=hypot(b.x-a.x,b.y-a.y)/scale
  const swing=sin(v*PI)**2*ease(size/.232)
  const lift=swing*(fore?.086:.072)*(.72+.28*sat(size))
  const m=mix(a.x,b.x,w),n=mix(a.y,b.y,w)
  const footYaw=wrap(a.yaw+wrap(b.yaw-a.yaw)*w-p.yaw)
  const dc=(m-p.x)/scale,ds=(n-p.y)/scale
  const dx=dc*x0+ds*y0-(fore?.368:-.452)
  const dy=-dc*y0+ds*x0-(fore?.119:.14)*sign+sign*.009*swing
  const dz=(mix(a.z,b.z,w)-z)/scale+lift
  const pitch=-swing*(fore?.612:.413)*(1.47-v)
  stanceA.push(dx,dy,dz,footYaw)
  stanceB.push(...hinge(fore,dx,dz,swing,level+roll*sign*.121))
  stanceC.push(pitch,sign*sw*speedWeight,swing,0)
 }
 return {x:p.x,y:p.y,yaw:p.yaw,z,aim,stanceA,stanceB,stanceC,
  step:[level,lateral,roll,nod],sway:[speedWeight,sw*speedWeight,tw*speedWeight,1]}
}
