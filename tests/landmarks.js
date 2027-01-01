// Run in Node 22+ via tools/build.run_node, after baking the landmarks.
// Read actual packed data, not the older gameplay JSON tests' snapshot.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {packed} from '../src/landmarkData.js'
import {gradeAndPlant} from '../src/landmarks.js'
import {CampusGame,spots,keysOff} from '../src/simulation.js'
import {Life} from '../src/life.js'
import {makeVehicle,overlap} from '../src/ground.js'
import {routes} from '../src/paths.js'
import {inspectFaults} from './world.js'
function read(s){
 const b=gunzipSync(Buffer.from(s,'base64'))
 const k=b.readUInt32LE()+4
 return [JSON.parse(b.toString('utf8',4,k)),b.subarray(k)]
}
const [cfg,body]=read(readFileSync('assets/site.js','utf8').split('"')[1])
const [q]=read(packed)
for(let [n,[o,k]] of Object.entries(cfg.inst)){
 cfg.inst[n]=new Float32Array(body.buffer.slice(body.byteOffset+o,body.byteOffset+o+k*32))
}
const original=cfg.navigation.terrain.z.slice()
const baseline=new CampusGame({cfg:structuredClone(cfg)},{density:1,quality:1,timeRate:6})
// This is the one parking slot moved out of the gate approach. Restore its
// actual position from the original V59 game (after parking corrections).
const oldSlot=baseline.ground.parked.find(p=>p.id===1016)
assert(oldSlot&&Math.hypot(oldSlot.x-378.16,oldSlot.y+187)<.08)
Object.assign(oldSlot,{x:360.3595279610792,y:-172.6445247962502,z:-2.7776,yaw:-.92})
gradeAndPlant(cfg,q)
const s=new CampusGame({cfg},{density:1,quality:1,timeRate:6},Life),g=s.ground,nav=g.nav
const {cos,sin,hypot,PI,abs,min,max}=Math
const rad=52.5*PI/180
const gate=(x,y)=>[338.51+cos(rad)*x-sin(rad)*y,-162.665+sin(rad)*x+cos(rad)*y]
const lib=(x,y)=>[-144.675+.8*x+.6*y,207.023-.6*x+.8*y]
const report={dem:q.dem.length,trunks:q.metrics.buxian.trunks.length,groups:q.groups.length,lights:q.lights.length,starts:[],walk:[],routes:[],interactions:[]}
let issues=0
function issue(...args){if(issues++<24)console.error(...args)}
assert(!nav.data.siteRise(-232,-412)&&!nav.data.siteRise(-145,-425))
for(let i=0;i<original.length;i++){
 if(nav.data.terrain.z[i]!==original[i]){
  const x=i%295*8-1176,y=Math.floor(i/295)*8-1176
  assert(x>=-224&&x<=-160&&y>=-464&&y<=-368,'unexpected change to DEM')
 }
}
function path(name,pts,step=.062){
 let n=0,errs=0,mx=0,len=0,minZ=Infinity,maxZ=-Infinity,peakRate=0,z,last=0
 for(let i=1;i<pts.length;i++){
  let [a,b]=pts[i-1],[c,d]=pts[i],l=hypot(c-a,d-b),div=Math.ceil(l/step)
  for(let j=(i===1?0:1);j<=div;j++){
   let x=a+(c-a)*j/div,y=b+(d-b)*j/div,h=g.valid(x,y,z)
   if(!Number.isFinite(h)){
    if(!errs)issue(name,'obstruction',x,y,z,h)
    errs++;z=undefined;continue
   }
   if(n&&z!==undefined){mx=Math.max(mx,abs(h-z));peakRate=max(peakRate,abs(h-z)/(l/div))}
   maxZ=max(maxZ,h);minZ=min(minZ,h)
   z=h;n++
  }
  len+=l
 }
 report.walk.push({name,length:+len.toFixed(2),samples:n,faults:errs,range:[+minZ.toFixed(3),+maxZ.toFixed(3)],maxStep:+mx.toFixed(4),peakGrade:+peakRate.toFixed(3)})
}
// West entrance of Lixing. Walk up from grade and back down, using the
// previous height at each step so a gap in support cannot pass unnoticed.
const lx=(x,y)=>[-595+cos(27*PI/180)*x+sin(27*PI/180)*y,-617-sin(27*PI/180)*x+cos(27*PI/180)*y]
const lettering=q.metrics.lixing.inscription
assert.equal(lettering.length,3)
for(const [i,[x,y,z]] of lettering.entries()){
 assert(hypot(x-lx(107.117,30.37)[0],y-lx(107.117,30.37)[1])<.005)
 assert(abs(z-[29.0706,26.0006,22.9206][i])<.002)
}
path('力行楼西侧露台往返',[[101.1,36.5],[101.1,49.27],[109.6,49.27],[109.6,37.52],[108.6,37.52],[108.6,49.29],[101.08,49.29],[101.08,36.45]].map(p=>lx(...p)),.04)
const terrace=report.walk.at(-1)
if(terrace.range[1]-terrace.range[0]<4.95||terrace.maxStep>.16)issue('terrace support',terrace)
path('力行楼门前人行道',[[95.4,32.98],[104.35,32.98],[104.35,35.8]].map(p=>lx(...p)))
path('力行楼前庭通行',[[100,64],[150,64]].map(p=>lx(...p)))
path('力行楼架空连廊下方',[[122,59],[122,48]].map(p=>lx(...p)))
path('不显山至亭前',[[-210.91,-370.08],[-207.86,-371.19],[-205.87,-373.08],[-205.12,-377.06],[-204.53,-382.12],[-201.82,-387.2],[-199.28,-393.75],[-195.84,-398.88],[-193.09,-401.61],[-190.21,-406.81],[-187.74,-409.63],[-187.,-411.4],[-187,-422.05]])
path('亭前台阶',[[-187,-421.9],[-187,-426]])
path('亭后台阶',[[-187,-445],[-187,-428.16]])
for(const side of [-1,1])path('绕石桌 '+side,[[-187,-425.6],[-187,-425.89],[-187+side*.94,-426.09],[-187+side*.94,-427.91],[-187,-428.11],[-187,-428.4]])
path('图书馆下广场至钟楼',[[-40,-40],[-8,-40],[10.16,-40.79],[14.22,-46.3],[20.982,-51.69],[27.66,-56.38],[28.493,-61.402]].map(p=>lib(...p)))
path('报告厅西侧',[[-159.17,140.1],[-159.17,108.12]])
path('报告厅南侧',[[-156.1,107.73],[-136,107.73],[-133.9,107.66]])
path('图书馆大台阶',[[-37,0],[-17.3,0],[-12,0],[-.35,0]].map(p=>lib(...p)))
for(let x of [-19.258,-18.234,18.234,19.258])path('东门人行闸 '+x,[gate(x,-13.2),gate(x,6.9)])
for(const x of [-14.32,-10.78,10.78,14.32])path('东门车道 '+x,[gate(x,-20.2),gate(x,9)])
// Compare fixed parking first. Selecting riding presets moves a vehicle
// onto the route by design, which would invalidate an unoccupied-route test.
const ra=routes(baseline.ground),rb=routes(g)
function compare(ta,tb,type,bias=0){
 const measure=(h,t)=>inspectFaults(h,t,makeVehicle(type,0,0,0,0),bias)
 const a=measure(baseline.ground,ta),b=measure(g,tb)
 if(JSON.stringify(a)!==JSON.stringify(b))issue('route change',type,a,b)
 report.routes.push({type,length:b[0],overlapBefore:a[2],overlapAfter:b[2],existing:b[3]})
}
for(const [i,t]of rb.fleet.entries()){
 compare(ra.fleet[i],t,i?'car':'bus');compare(ra.fleet[i],t,'cycle',i>1?1.44:2.06)
}
for(const [i,t] of rb.bikes.entries())compare(ra.bikes[i],t,'cycle')
for(const [i,p] of spots.entries()){
 s.start(i)
 for(let k=0;k<12;k++)s.tick(1/60,keysOff)
 const a=s.focus
 if(!Number.isFinite(g.valid(a.x,a.y,a.z))||!s.cam.frame.pos.every(Number.isFinite))issue('invalid start',i,p.name)
 if(i>=26&&hypot(s.player.x-p.x,s.player.y-p.y)>.033)issue('spawn moved',p.name)
 report.starts.push(p.name)
}
for(const [x,y,z] of q.metrics.southSeats){
 const seat=g.benches.find(b=>hypot(b.x-x,b.y-y)<.042)
 assert(seat)
 s.start(28,{x:x+sin(seat.yaw)*1.28,y:y+cos(seat.yaw)*1.28,z,yaw:seat.yaw+PI})
 const tick=()=>{for(let i=0;i<66;i++)s.tick(1/60,keysOff)}
 s.key('KeyE');tick()
 const sit=s.mode==='seat'&&s.seat===seat&&s.character.sit
 s.key('KeyE');tick()
 const walk=s.mode==='walk'&&Number.isFinite(g.valid(s.player.x,s.player.y,s.player.z))
 if(!sit||!walk)issue('invalid bench',x,y,sit,walk,s.nearest?.kind)
 report.interactions.push({x,y,sit:!!sit,walk})
}
let park=g.parked.filter(v=>g.hit(v)||g.parked.some(q=>v!==q&&overlap(v,q)))
if(park.length)issue('parked',park.slice(0,5).map(v=>[v.x,v.y,v.z,v.type]))
report.cars=g.parked.length;report.parkedIssues=park.length
// Inventory pre-authored NPC lanes in the four work areas at near-player radius.
const invalid=[]
let samples=0,origins=0
for(const p of s.life.paths){
 let errs=0,first,old=0
 for(let k=0;k<p.a.length;k+=4){
  const [x,y,z]=p.a.subarray(k,k+3)
  const ex=(x-338.51)*cos(rad)+(y+162.665)*sin(rad),ey=(y+162.665)*cos(rad)-(x-338.51)*sin(rad)
  const active=abs(ex)<24&&abs(ey)<30||x>-228&&x<-150&&y<-360&&y>-475||x>-205&&x<-132&&y<215&&y>103||x>-495&&x<-413&&y>-673&&y<-554
  if(!active)continue
  samples++
  const h=g.valid(x,y,z),b=baseline.ground.valid(x,y,z-nav.data.siteRise(x,y))
  if(!Number.isFinite(b))old++
  if(!Number.isFinite(h)){
   if(!first)first=[x,y,z,ex,ey].map(v=>+v.toFixed(2))
   errs++
  }
 }
 origins+=old
 if(errs)invalid.push([p.type,errs,first])
}
report.walkers={samples,baselineInvalidAtNewPoints:origins,invalid}
if(invalid.length)issue('pedestrian origin',invalid.length)
console.log('NPC differences',JSON.stringify(report.walkers).slice(0,986))
report.issues=issues
const file=process.argv[2]||'work/landmark-test.json'
writeFileSync(file,JSON.stringify(report,null,2))
console.log('Landmarks',file,JSON.stringify({issues,paths:report.walk.length,checked:report.walk.reduce((a,b)=>a+b.samples,0),starts:report.starts.length,parked:report.cars,routes:report.routes.length}))
assert.equal(issues,0)
