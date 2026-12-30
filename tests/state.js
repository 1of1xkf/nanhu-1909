import fs from 'node:fs'
import {CampusGame,spots,keysOff} from '../src/simulation.js'
import {Life} from '../src/life.js'
export {spots,keysOff}
const get=name=>JSON.parse(fs.readFileSync('work/'+name+'.json','utf8'))
export function scene(opts={},withCrowds=true){
 const inst=get('inst')
 for(const k in inst)inst[k]=new Float32Array(inst[k].flat())
 return new CampusGame({cfg:{navigation:get('nav'),views:get('views'),inst}},{density:1,quality:1,timeRate:6,...opts},withCrowds?Life:null)
}
export function seconds(s,t,input={},hz=60,fn=null){
 for(let i=0;i<t*hz;i++){
  let v=typeof input==='function'?input(i/hz):input
  s.tick(1/hz,{...keysOff,...v})
  if(fn)fn(s,i/hz,i)
 }
}
