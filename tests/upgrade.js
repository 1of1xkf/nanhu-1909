// Hard checks for the bridge between an editable campus export and the game.
import {scene,seconds,keysOff,spots} from './state.js'
import {loadGame,inspectFaults} from './world.js'
import {makeVehicle,onBody,overlap} from '../src/ground.js'
import {routes} from '../src/paths.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const version=JSON.parse(fs.readFileSync('campus.current.json','utf8'))
const g=loadGame(),r=routes(g),s=scene()
assert.equal(g.cfg.views.length,version.parity.views)
assert.equal(g.matches,g.parked.length)
assert.equal(g.parked.filter(p=>g.hit(p)||g.parked.some(q=>p!==q&&overlap(p,q))).length,0)
assert.ok(s.commuters.stops.every(h=>h.at))
assert.equal(s.commuters.stops.length,12)
assert.equal(s.ground.doors.length>=4,true)
for(const [i,t]of r.fleet.entries()){
 for(const [type,bias]of [[i?'car':'bus',0],['cycle',i>1?1.44:2.06]]){
  const result=inspectFaults(g,t,makeVehicle(type,0,0,0,0),bias)
  assert.equal(result[2],0,'road sweep '+i+' '+type+' '+JSON.stringify(result).slice(0,200))
 }
}
for(const [i,t]of r.bikes.entries())assert.equal(inspectFaults(g,t,makeVehicle('cycle',0,0,0,0))[2],0,'slow route '+i)
for(const [i,place]of spots.entries()){
 if(place.view!=null&&i===22)assert.ok(g.cfg.views[place.view]?.name.includes('校史馆'))
 s.start(i)
 seconds(s,.23)
 let p=s.focus
 assert.ok(Number.isFinite(s.ground.valid(p.x,p.y,p.z)),place.name+' spawn')
 if(place.ride)assert.equal(s.vehicle?.type,place.ride,place.name)
 if(place.stop!=null)assert.equal(s.nearest?.kind,'bus',place.name)
 assert.ok(Number.isFinite(s.cam.frame.pos.reduce((x,y)=>x+y,0)),place.name+' camera')
}
for(const first of ['first','third']){
 const rows=JSON.parse(fs.readFileSync('work/inside-'+first+'.json','utf8'))
 assert.ok(rows.length>=18)
 for(let row of rows){
  assert.equal(row.goals,row.passed,row.name)
  assert.equal(row.alerts.length,0,row.name)
  assert.equal(row.clip,0,row.name)
 }
}
console.log('OK',version.tag,g.cfg.views.length,'view anchors',spots.length,'starts',g.matches,'parked vehicles',r.fleet.length+r.bikes.length,'routes')
