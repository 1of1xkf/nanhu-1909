// Integrate the real campus simulation and the player solve at 60 Hz.
// Marker distances are in world metres. Nothing is written into save data.
import assert from 'node:assert/strict'
import {scene,seconds,keysOff} from './state.js'
import {v3,offset,unoffset,positionMatrix,mat4} from '../src/kit.js'
import {pose,rig} from '../src/rig.js'
import {carried} from '../src/belongings.js'
const female=process.argv.includes('--female')
const s=scene({female,timeRate:0,density:1,quality:1}),p=s.player,g=s.ground
const root=mat4(),skeleton=rig()
const frames=[],summary=[]
const round=v=>+v.toFixed(5)
const reportOnly=process.argv.includes('--report')
const range=values=>[Math.min(...values),Math.max(...values)].map(round)
// Y, X, half width and outsole base in millimetres (hero_wear.py:last).
const shoe=[[-75,103,0,17],[-72,103,19,14],[-62,103,34,11],[-48,102,42,9],[-23,102,47,8],
 [1,102,49,7],[24,103,50,6],[45,104,51,5],[68,105,54,3],[87,105,57,2],[108,103,59,1],
 [129,102,58,1.6],[149,99,56,2.4],[169,95,52,5],[188,94,44,9],[204,95,31,12],
 [213,95,18,16],[217,95,0,19]]

function frame(){
 const a={...s.character,user:true}
 if(a.prop===undefined)a.prop=carried(a,s,0)
 positionMatrix(root,a.x,a.y,a.z,a.yaw,a.pitch||0,a.bank||0,a.scale)
 const m=pose(skeleton,a,root)
 assert(m.length===18&&m.every(q=>q.elements.every(Number.isFinite)))
 const at=(b,x,y,z)=>v3(x,y,z).applyMatrix4(m[b])
 const q={hip:at(0,0,0,.948),head:at(3,0,.014,1.795)}
 for(let i=0;i<2;i++){
  const d=i*2-1,b=4+6*i
  q['knee'+i]=at(b+1,d*.099,0,.52)
  q['ankle'+i]=at(b+2,d*.099,0,.092)
  q['elbow'+i]=at(b+4,d*.185,0,1.146)
  q['wrist'+i]=at(b+5,d*.185,0,.88)
  q['palm'+i]=at(b+5,d*.153,0,.813)
 }
 const v=s.vehicle,record={q,mode:s.mode,fit:a.fit,prop:a.prop?.item,z:p.z,step:a.step}
 if(s.location===19&&p.speed>1.3&&a.stepSurface){
  for(let i=0;i<2;i++){
   const t=(a.step+(i===0?.5:0))%1
   if(t<.119||t>.378)continue
   let clearance=1e6
   for(const [y,x,width,z] of shoe)for(const side of [-.62,0,.62]){
    const v=at(i?12:6,(x+width*side)*(i?1:-1)*.001,y*.001,(z+.25)*.001)
    const floor=a.z+a.stepSurface(...unoffset(a,v.x,v.y))
    clearance=Math.min(clearance,v.z-floor)
   }
   record.clearance=clearance
  }
 }
 if(v?.type==='bus'&&a.stepwell>=.285&&a.stepwell<.338){
  const c={...v,z:v.groundZ+g.lift(v.x,v.y,v.z,true)+.006}
  record.rail=q.palm1.distanceTo(v3(...offset(c,.788,1.472,1.247)))
 }
 if(v?.type==='car'){
  const x=unoffset(v,q.head.x,q.head.y)[0]
  if(x>-.804&&x<0)record.roof=q.head.z-v.groundZ-g.lift(v.x,v.y,v.z,true)-.006
 }
 const over=a.over
 if(over&&over.u>=.37&&over.u<=.51){
  const d=unoffset(bar,q.palm0.x,q.palm0.y)
  record.vaultReach=Math.hypot(d[1],q.palm0.z-bar.z-.692)-.052
 }
 frames.push(record)
}
function run(n,input=keysOff){
 for(let i=0;i<n;i++){s.tick(1/60,input);frame()}
}
function start(id){
 s.start(id);seconds(s,.44)
 frames.length=0
}
function finish(kind,extra={}){
 const max={},steps=[]
 for(let i=1;i<frames.length;i++){
  let delta=0
  for(const [key,point] of Object.entries(frames[i].q)){
   const type=key.replace(/\d/g,''),gap=point.distanceTo(frames[i-1].q[key])
   max[type]=Math.max(max[type]||0,gap)
   delta=Math.max(delta,gap)
  }
  steps.push(delta)
 }
 for(const k in max)max[k]=round(max[k])
 steps.sort((a,b)=>a-b)
 const record={kind,frames:frames.length,p95:round(steps[Math.floor(steps.length*.95)]),max,...extra}
 if(kind.startsWith('stairs-')){
  const heights=frames.map(r=>r.clearance).filter(Number.isFinite).sort((a,b)=>a-b)
  assert(heights.length>70)
  record.soleRange=range(heights)
  record.soleP95=round(heights[Math.floor(.95*heights.length)])
  record.samples=heights.length
  record.outside2cm=heights.filter(v=>Math.abs(v)>.02).length
  if(!reportOnly)assert(record.outside2cm===0,JSON.stringify(record))
 }
 summary.push(record)
 const maxTravel=kind==='sprint-jump-stop'||kind==='rain-stop'?.236:.192
 if(!reportOnly)assert(steps.at(-1)<maxTravel,JSON.stringify(record))
}
function toggle(key,n){
 s.key(key);run(n)
 assert(!s.transition)
}
function seat(kind,at){
 start(at)
 if(kind!=='lecture'){
  const distance=q=>Math.hypot(q.x-p.x,q.y-p.y,3*(q.z-p.z))
  const spots=g.indoor.concat(g.benches).filter(q=>!q.edge&&(kind==='meal'?q.eat:q.study))
  for(const b of spots.sort((a,b)=>distance(a)-distance(b)).slice(0,36)){
   const exit=s.exitAt(b)
   if(!exit)continue
   p.put(exit,b.yaw);s.cam.reset(b.yaw);s.tick(1/60)
   if(s.nearest?.kind==='seat')break
  }
 }
 assert.equal(s.nearest?.kind,'seat')
 const initial={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
 let cycles=0,meal=[]
 for(let n=0;n<2;n++){
  if(n&&s.nearest?.kind!=='seat'){
   p.put(initial);s.cam.reset(initial.yaw);s.tick(1/60)
   frames.length=0
  }
  frame();toggle('KeyE',kind==='meal'?380:105)
  assert.equal(s.mode,'seat')
  if(kind==='meal'){
   for(const r of frames)if(r.fit===1&&r.prop==='sticks')meal.push(r.q.elbow1.z-r.q.head.z)
  }
  toggle('KeyE',76);assert.equal(s.mode,'walk')
  cycles++
 }
 if(kind==='meal'){
  assert(meal.length>300)
  assert(Math.max(...meal)<-.12)
 }
 finish(kind,{cycles,...(meal.length?{elbowBelowCrown:range(meal)}:{})})
}

for(const [kind,id] of [['car',4],['ebike',1],['share',6]]){
 start(id);frame()
 const mode=s.mode
 toggle('KeyE',127);assert.equal(s.mode,'walk')
 toggle('KeyE',165);assert.equal(s.mode,mode)
 const heights=frames.map(r=>r.roof).filter(Number.isFinite)
 const extra=heights.length?{maxCrownAboveChassis:round(Math.max(...heights))}:{}
 if(heights.length&&!reportOnly)assert(Math.max(...heights)<1.36)
 finish(kind,extra)
}
start(0);frame()
assert.equal(s.setVehicle('cycle'),'')
run(310);assert.equal(s.mode,'ride')
toggle('KeyE',125);assert.equal(s.mode,'walk')
finish('cycle')

for(const [mode,key] of [['passenger','KeyE'],['drive','KeyF']]){
 start(3);frame();toggle(key,230)
 assert.equal(s.mode,mode)
 const rail=frames.map(r=>r.rail).filter(Number.isFinite)
 assert(rail.length>3)
 if(!reportOnly)assert(Math.max(...rail)<.015)
 finish('bus-'+mode,{rail:range(rail)})
}
seat('lecture',15)
seat('meal',16)
seat('study',20)

start(0)
const bar=g.props.find(q=>q.kind==='rail')
const [x,y]=offset(bar,0,-.62)
p.put(g.spawn(x,y,bar.z),bar.yaw);s.cam.reset(bar.yaw);s.tick(1/60)
frame()
s.key('Space');assert(p.hurdle);run(85)
assert(!p.hurdle)
const touch=frames.map(r=>r.vaultReach).filter(Number.isFinite)
assert(touch.length>3)
if(!reportOnly)assert(Math.max(...touch)<.055)
finish('vault',{palmToRail:range(touch)})

start(19);frame()
const climb={...keysOff,y:1,walk:true}
const height=p.z,rises=p.stats.stairs
run(304,climb)
const landing=p.z,n=p.stats.stairs-rises
assert(landing-height>2.2&&n>=15)
finish('stairs-up',{treads:n,rise:round(landing-height)})
p.put({...p},p.yaw+Math.PI);s.cam.reset(p.yaw);s.tick(1/60)
frames.length=0
frame();run(260,climb)
assert(landing-p.z>2.2)
finish('stairs-down',{treads:p.stats.stairs-rises-n,rise:round(p.z-landing)})

start(5);frame()
run(60,{...keysOff,y:1,fast:true})
s.key('Space',{...keysOff,y:1,fast:true})
assert(p.jumping);run(66,{...keysOff,y:1,fast:true})
assert(!p.jumping);run(44)
finish('sprint-jump-stop')

start(21);frame()
const hoop=s.sports.training[1]
const previous=hoop.stats.user
let asked=false,shot=false
for(let i=0;i<492;i++){
 if(i>39&&!asked&&s.nearest?.text==='招手要球'){
  s.key('KeyE');asked=true
 }
 if(i>164&&!shot&&hoop.owner===p&&hoop.stage==='dribble'){
  s.cam.yaw=Math.atan2(hoop.x-p.x,hoop.y-p.y)
  s.key('KeyE');shot=true
 }
 run(1)
}
assert(asked&&shot&&hoop.stats.user>previous)
finish('basketball')

start(5);frame()
// Feed the same time cue written by Pitch.tap without changing the ball.
s.sports.kickTime=s.time
run(45)
finish('kick')

start(5);frame()
s.weather='rain'
run(80)
run(51,{...keysOff,y:1,fast:true})
run(61)
finish('rain-stop')
console.log(JSON.stringify({female,summary}))

