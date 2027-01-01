// Run after baking, using tools.build.run_node. ENU in-game navigation,
// actual player / bicycle ticks and both live NPC and parked vehicle sets.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {packed} from '../src/landmarkData.js'
import {gradeAndPlant} from '../src/landmarks.js'
import {world} from '../src/paths.js'
import {CampusGame,spots,keysOff} from '../src/simulation.js'
import {Life} from '../src/life.js'
import {makeVehicle} from '../src/ground.js'
function unpack(x){
 const b=gunzipSync(Buffer.from(x,'base64')),i=b.readUInt32LE()+4
 return [JSON.parse(b.toString('utf8',4,i)),b.subarray(i)]
}
const [cfg,body]=unpack(readFileSync('assets/site.js','utf8').split('"')[1])
const [patch]=unpack(packed)
for(const [k,[p,n]] of Object.entries(cfg.inst)){
 const off=body.byteOffset+p
 cfg.inst[k]=new Float32Array(body.buffer.slice(off,off+32*n))
}
const before=new CampusGame({cfg:structuredClone(cfg)},{density:1,quality:1})
const walkCfg=structuredClone(cfg)
gradeAndPlant(walkCfg,structuredClone(patch))
gradeAndPlant(cfg,patch)
const sim=new CampusGame({cfg},{density:1,quality:1},Life)
const g=sim.ground
const {hypot,atan2,abs,cos,sin,PI}=Math
const a=38*PI/180,c=cos(a),s=sin(a)
const worldXY=([u,v])=>[u*c+v*s,v*c-u*s]
const local=(x,y)=>[x*c-y*s,y*c+x*s]
const fmt=ar=>ar.map(v=>+v.toFixed(2))
const start=spots.findIndex(s=>s.name==='好学楼')
assert.equal(start,30)
assert.equal(cfg.views.find(x=>x.name==='好学楼').module,'buildings')
assert.equal(world.map.find(row=>row[3]==='g_base_lab')[1],'好学楼')
assert.equal(world.map.find(row=>row[3]==='g_frontier')[1],'前沿科学中心')
assert.ok(patch.metrics.haoxue.removed>70000)
assert.equal(patch.metrics.haoxue.frontBays,35)
assert.deepEqual(patch.metrics.haoxue.heights,[33.2,28.8])
assert.equal(patch.groups.filter(g=>g.name==='好学楼·西侧玻璃连廊').length,1)
const issues=[]
const issue=(...row)=>{if(issues.length<16)console.log(...row);issues.push(row)}
let samples=0,lanes=0,oldErrors=0,maxStep=0
for(const path of sim.life.paths){
 for(let k=0;k<path.a.length;k+=4){
   const [x,y,z]=path.a.subarray(k,k+3)
   const [u,v]=local(x,y)
   if(u<225||u>381||v<238||v>379)continue
   lanes++
   if(!Number.isFinite(before.ground.valid(x,y,z))){oldErrors++;continue}
   if(!Number.isFinite(g.valid(x,y,z)))issue('pedestrian',path.type,fmt([u,v,z]))
 }
}
const routes={
 arcade:[[246,320],[291,320]],
 court:[[291,320],[291,292],[316,289],[346,289],[378,290]],
 north:[[246,348],[265.45,348],[246,348]],
 service:[[287.94,372.5],[287.94,364.64],[287.94,372.5]],
 portal:[[269.89,320],[269.89,310.77]],
 portico:[[260.04,313.42],[260.04,366]],
 south:[[259.99,253],[259.99,313.7]],
 turn:[[250,366.86],[323.9,367.04]]
}
for(const [name,line] of Object.entries(routes)){
 let height
 for(let i=1;i<line.length;i++){
   const [x,y]=worldXY(line[i-1]),[u,v]=worldXY(line[i])
   const n=Math.ceil(hypot(x-u,y-v)/.045)
   for(let j=0;j<=n;j++){
     const a=x+(u-x)*j/n,b=y+(v-y)*j/n,h=g.valid(a,b,height)
     samples++
     if(!Number.isFinite(h)){issue('blocked',name,fmt(local(a,b)));break}
     if(height!=null)maxStep=Math.max(maxStep,abs(h-height))
     height=h
   }
 }
}
assert(maxStep<.245)
for(const p of [[258.57,354.31],[258.57,326.22],[280.86,328.47],[258.04,299.61],[266.1,347],[253.02,352.69]]){
 if(Number.isFinite(g.valid(...worldXY(p)))) issue('column, trunk or wall not solid',p)
}
// Include full physics, with an actual character and a steerable shared bike.
const walkSim=new CampusGame({cfg:walkCfg},{density:0,quality:1,timeRate:0})
function travel(startUV,endUV,type){
 const [x,y]=worldXY(startUV),[u,v]=worldXY(endUV),yaw=atan2(u-x,v-y)
 const len=hypot(u-x,v-y),controls={...keysOff,y:1}
 const z=walkSim.ground.valid(x,y)
 walkSim.start(start,{x,y,z,yaw,hour:16,first:true})
 if(type){
   // Isolate the road geometry from randomly passing cars.
   walkSim.traffic.moving.length=0
   const vehicle=makeVehicle(type,x,y,z,yaw)
   vehicle.rider=true;vehicle.fit=1
   walkSim.vehicle=vehicle;walkSim.mode='ride'
 }
 let miss=Infinity,span=0
 for(let j=0;j<(len+7)*41;j++){
   walkSim.tick(1/60,controls)
   const p=walkSim.focus
   miss=hypot(p.x-u,p.y-v)
   span=hypot(p.x-x,p.y-y)
   if(miss<.149||span>len+1)break
 }
 if(miss>.19)issue('travel',type,startUV,endUV,miss,fmt(local(walkSim.focus.x,walkSim.focus.y)))
 console.log(type||'foot',startUV,endUV,'metres',span.toFixed(1),'miss',miss.toFixed(3))
}
travel([247.11,320],[290.63,320])
travel([290.63,320],[247.11,320])
travel(...routes.portal)
travel([249.17,348.02],[265.42,348.02])
travel([244.05,377.45],[343.49,377.45],'share')
travel([234.01,282.33],[238.012,372.77],'ebike')
console.log(JSON.stringify({samples,maxStep,lanes,oldErrors,issues:issues.length}))
assert.equal(issues.length,0)
