import {loadGame,inspectFaults} from './world.js'
import {routes} from '../src/paths.js'
import {makeVehicle,overlap} from '../src/ground.js'
const g=loadGame(),n=g.nav
const count=t=>Object.groupBy(t,a=>a)
const counts=a=>Object.fromEntries(Object.entries(count(a)).map(([k,v])=>[k,v.length]))
const a=g.parked.map(p=>{let f=g.hit(p);return f?(f.kind||f):g.parked.find(q=>q!==p&&overlap(p,q))?'overlap':'ok'})
console.log('parked',g.parked.length,g.matches,counts(a))
console.log('first bad',g.parked.map(v=>[v.id,...v.origin.slice(0,2).map(t=>t|0),a[v.id-1]]).filter(row=>row[3]!=='ok').slice(0,9))
let t=performance.now()
const {fleet,bikes}=routes(g)
console.log('ms',performance.now()-t)
const bus=makeVehicle('bus',0,0,0,0),car=makeVehicle('car',0,0,0,0),cycle=makeVehicle('cycle',0,0,0,0)
for(const [i,r]of fleet.entries()){
 console.log('road',i,JSON.stringify(inspectFaults(g,r,i===0?bus:car)))
 console.log('bike',i,JSON.stringify(inspectFaults(g,r,cycle,i>1?1.44:2.06)))
}
for(const [i,r]of bikes.entries())console.log('campus',i,JSON.stringify(inspectFaults(g,r,cycle)))
for(const p of fleet[0].stops)console.log(p.name,p.s|0,p.x|0,p.y|0,p.yaw.toFixed(2),g.hit(bus,p.x,p.y,p.yaw,p.z)?.kind||'')


for(const [i,r]of [...fleet,...bikes].entries()){
 let slopes=r.nodes.map((n,j)=>Math.abs(n.z-r.nodes[(j+1)%r.nodes.length].z)/r.ds)
 console.log('slope',i,Math.max(...slopes).toFixed(3),'over 14%',slopes.filter(s=>s>.14).length)
}
for(let n of fleet[0].stops){
 let t=[]
 for(let i=4;i<=6;i+=.25){
  let p=fleet[0].sample(n.s+1.9,{},i)
  if(Number.isFinite(g.valid(p.x,p.y,p.z)))t.push(i)
 }
 console.log('stop pole',n.name,t.join(','))
}

