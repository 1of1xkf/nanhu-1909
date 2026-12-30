import fs from 'node:fs'
import {Ground,makeVehicle,overlap,dist} from '../src/ground.js'
import {routes} from '../src/paths.js'
const get=name=>JSON.parse(fs.readFileSync('work/'+name+'.json'))
export function loadGame(){
 const inst=get('inst')
 for(const k in inst)inst[k]=new Float32Array(inst[k].flat())
 return new Ground({cfg:{navigation:get('nav'),views:get('views'),inst}})
}
export function inspectFaults(g,path,v,offset=0,dist=.37){
 let errs=[],bad=0,last=null,issue='',num=0,badLen=0
 for(let s=0;s<path.len;s+=dist){
  path.sample(s,v,path.offset?path.offset(s):offset)
  v.z=g.floor(v.x,v.y,v.z)
  let a=g.hit(v)||g.parked.find(q=>Math.abs(q.x-v.x)<5&&overlap(q,v))
  if(a){
   badLen+=dist
   let err=a.kind?(a.kind[0]+a.index):a.id?'park'+a.id:a
   if(last==null||s-last>dist*1.5){
    errs.push([Math.round(s),Math.round(v.x),Math.round(v.y),v.z.toFixed(2),1,err]);bad++
   }else errs[errs.length-1][4]++
   last=s
  }
 }
 return [Math.round(path.len),Math.round(badLen),bad,errs]
}
