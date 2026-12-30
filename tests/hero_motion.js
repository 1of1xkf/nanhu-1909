// Deterministic animation probes. Compile with tools/build.py as ESM for Node.
import {rig,pose} from '../src/rig.js'
import {Walker} from '../src/person.js'
import {mat4,positionMatrix,v3,PI,TAU,sin,cos,clamp} from '../src/kit.js'
import {cars,autoPose} from '../src/auto.js'
import {wheelInfo,cyclePose} from '../src/cycles.js'
import {wheelRotation} from '../src/steer.js'
import assert from 'node:assert/strict'
const male=process.argv.includes('--female')?false:true
const scale=male?1:.947
const reportOnly=process.argv.includes('--report')
const round=x=>Math.round(x*1e4)/1e4
function stats(a){
 if(!a.length)return null
 const b=a.slice().sort((x,y)=>x-y)
 return [b[0],b.reduce((x,y)=>x+y,0)/b.length,b[Math.floor(.95*b.length)],b.at(-1)].map(round)
}
const shape=[[-75,17],[-72,14],[-62,11],[-48,9],[-23,8],[1,7],[24,6],[45,5],[68,3],
 [87,2],[108,1],[129,1.6],[149,2.4],[169,5],[188,9],[204,12],[213,16],[217,19]]
 .map(([y,z])=>[y*.001,(z+.25)*.001])
const skeleton=rig(),root=mat4()
const at=(a,i,x,y,z)=>v3(x,y,z).applyMatrix4(a[i])
const gap=(a,b)=>a.distanceTo(b)
const render=s=>{
 s.user=true;s.female=!male;s.scale=scale
 positionMatrix(root,s.x||0,s.y||0,s.z||0,s.yaw||0,s.pitch||0,s.bank||0,s.scale)
 const bones=pose(skeleton,s,root)
 for(const m of bones)assert(m.elements.every(Number.isFinite))
 return bones
}
const blank={x:0,y:0,walk:false,fast:false}
function simulate({kind,frames=240,input,ground=()=>0}){
 const flat={
   lift:()=>0,move:(a,x,y)=>({x:a.x+x,y:a.y+y,z:ground(a.x+x,a.y+y)}),
   floor:ground,closed:()=>false,solid:()=>false,slab:()=>null
 }
 const w=new Walker(flat),cam={yaw:0,pitch:-.1,first:false,flying:false}
 const game={costume:{scale},traffic:{near:[]},people:[],cam,sound:()=>{}}
 w.put({x:0,y:0,z:0,yaw:0})
 let rows=[],last=[]
 for(let f=0;f<frames;f++){
  const i={...blank,...input(f,w,game)}
  if(i.jump)w.jump(game,i,cam.yaw)
  for(let t=0;t<2;t++)w.advance(1/120,i,cam,game)
  const time=(f+1)/60
  const s={...w.role(cam.yaw,cam.pitch),time}
  const a=render(s)
  let legs=[]
  const back=root.clone().invert()
  const hip=at(a,0,0,0,.948),eye=at(a,3,0,.10,1.65)
  for(let n=0;n<2;n++){
   const d=n*2-1,b=4+6*n,j=b+2
   const shoe=at(a,j,d*.099,.1,.001)
   const sole=Math.min(...shape.map(([y,z])=>{
    const p=at(a,j,d*.099,y,z)
    return p.z-ground(p.x,p.y)
   }))
   const ankle=at(a,j,d*.099,0,.092)
   const knee=at(a,b+1,d*.099,0,.52)
   const elbow=at(a,b+4,d*.185,0,1.146)
   const wrist=at(a,b+5,d*.185,0,.88)
   const sh=at(a,b+3,d*.185,0,1.447)
   const pole=(elbow.clone().applyMatrix4(back).x-sh.clone().applyMatrix4(back).x)*d
   const u=(s.step+(n===0?.5:0))%1
   const prev=last[n]
   const slip=prev?gap(shoe,prev.shoe)*60:0
   const peak=prev?Math.max(...[knee,ankle,elbow,wrist,eye,hip].map((v,i)=>gap(v,prev.body[i]))):0
   const swing=wrist.clone().applyMatrix4(back)
   last[n]={shoe,body:[knee,ankle,elbow,wrist,eye,hip]}
   const foot=s.motion?.feet[n]
   legs.push({f,n,u,sole,slip,pole,peak,ankle:ankle.toArray(),knee:knee.toArray(),elbow:elbow.toArray(),wrist:wrist.toArray(),hip:hip.toArray(),eye:eye.toArray(),swing:swing.toArray(),yaw:s.yaw,step:s.step,speed:s.speed,surface:s.stair,turn:s.motion?.turn,
    flying:w.jumping,foot:foot?{...foot,root:s.y,height:s.z,span:s.motion.span}:null})
  }
  rows.push(legs)
 }
 const group=rows.slice(kind==='walk'||kind==='run'||kind==='sprint'?65:0)
 const all=group.flat(),flying=group.filter(r=>r.every(q=>q.sole>.018)).length/group.length
 const sample=all.filter(r=>!r.flying&&r.u>(kind==='walk'?.13:.068)&&r.u<(kind==='walk'?.375:.175))
 return {kind,contact:stats(sample.map(r=>r.sole)),slip:stats(sample.map(r=>r.slip)),flying:round(flying),sole:stats(all.map(r=>r.sole)),elbow:stats(all.map(r=>r.pole)),wristLateral:stats(all.map(r=>Math.abs(r.swing[0]))),delta:stats(all.map(r=>r.peak)),worst:all.reduce((p,q)=>p.peak>=q.peak?p:q).f,...(process.argv.includes('--full')?{rows}:{})}
}
function vehicle(kind){
 const bike=kind in wheelInfo,hand=[],pedals=[],forearm=[],peak=[]
 const last=[]
 for(let i=0;i<=120;i++){
  const steer=.64*Math.sin(i/120*TAU)
  const v={type:kind,speed:4,pedal:i/120*2*TAU,steer,bank:0,pitch:0}
  const s={time:i/60,fit:1,speed:v.speed,scale}
  if(bike)cyclePose(v,s);else autoPose(v,s)
  const a=render(s)
  for(let n=0;n<2;n++){
   const d=n*2-1,b=4+n*6
   const center=at(a,b+5,d*(.185-.032),0,.88-.067)
   const wrist=at(a,b+5,d*.185,0,.88)
   const elbow=at(a,b+4,d*.185,0,1.146)
   const shoulder=at(a,b+3,d*.185,0,1.447)
   forearm.push(gap(shoulder,wrist))
   if(i>0)peak.push(Math.max(gap(last[n][0],wrist),gap(last[n][1],elbow)))
   last[n]=[wrist,elbow]
   if(bike){
    const m=wheelInfo[kind],x=.257*d,y=m.grip+.0056-m.neck
    const p=v3(x*cos(steer)+y*sin(steer),m.neck+y*cos(steer)-x*sin(steer),m.height)
    hand.push(gap(center,p))
    if(m.crank){
     const y=m.crank[1]+.149*d*sin(v.pedal),z=m.crank[2]+.149*d*cos(v.pedal)+.0105
     const shoe=at(a,b+2,d*.099,.082,.0026)
     pedals.push(gap(shoe,v3(.124*d,y,z)))
    }
   }else{
    const m=cars[kind],R=kind==='bus'?.189:.168
    const p=center.clone().sub(v3(...m.dash)).applyMatrix4(wheelRotation(-steer)).applyAxisAngle(v3(1,0,0),.48)
    hand.push(Math.hypot(Math.hypot(p.x,p.z)-R,p.y))
   }
  }
 }
 return {kind,grip:stats(hand),pedal:stats(pedals),shoulderToWrist:stats(forearm),delta:stats(peak)}
}
const gait=[
 simulate({kind:'walk',input:()=>({y:1,walk:true})}),
 simulate({kind:'run',input:()=>({y:1})}),
 simulate({kind:'sprint',input:()=>({y:1,fast:true})}),
 simulate({kind:'transition',input:f=>f<15||f>177?{}:{y:1,walk:f<60,fast:f>105}}),
 simulate({kind:'jump',input:f=>({y:1,fast:true,jump:f===80}),frames:160}),
 simulate({kind:'turn',input:f=>f<50?{y:1}:f<94?{x:1}:f<137?{x:-1}:f<196?{y:1}:{} }),
 simulate({kind:'strafe',input:(f,w,state)=>{state.cam.first=true;return f<67?{x:1}:f<132?{x:-1}:f<178?{x:1,y:1}:{} }}),
 simulate({kind:'retreat',input:(f,w,state)=>{state.cam.first=true;return {y:-1,walk:f<53,fast:f>114}}}),
 simulate({kind:'stairs',input:()=>({y:1,walk:true}),ground:(x,y)=>.147*clamp(Math.floor(y/.365)-1,0,10)}),
 simulate({kind:'downstairs',input:()=>({y:1,walk:true}),ground:(x,y)=>-.147*clamp(Math.floor(y/.365)-1,0,10)})
]
const vehicles=['share','cycle','ebike','car','bus'].map(vehicle)
console.log(JSON.stringify({gait,vehicles,scale}))
if(!reportOnly){
 for(const row of gait.slice(0,3)){
  assert(row.elbow[2]<.121, row.kind+' elbow')
  assert(row.slip[2]<.16,row.kind+' planted sole speed')
  assert(row.sole[0]>-.006,row.kind+' floor')
 }
 for(const row of gait.filter(x=>['retreat','turn','strafe'].includes(x.kind))){
  assert(row.slip[2]<.09,row.kind+' contact stability')
  assert(row.delta[3]<.21,row.kind+' reversal discontinuity')
 }
 for(const v of vehicles){
  assert(v.grip[3]<.016,v.kind+' grasp')
  if(v.pedal)assert(v.pedal[3]<.012,v.kind+' pedal')
 }
}

