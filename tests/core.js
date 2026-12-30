import {CampusGame,spots,keysOff} from '../src/simulation.js'
import fs from 'node:fs'
const get=name=>JSON.parse(fs.readFileSync('work/'+name+'.json'))
let inst=get('inst')
for(const k in inst)inst[k]=new Float32Array(inst[k].flat())
const s=new CampusGame({cfg:{navigation:get('nav'),views:get('views'),inst}})
const show=()=>console.log(s.mode,s.nearest?.text,s.focus.x.toFixed(2),s.focus.y.toFixed(2),s.focus.z.toFixed(2),s.cam.actual.toFixed(2),s.character.fit,s.cam.yaw.toFixed(2))
const tick=(t,k={})=>{for(let i=0;i<60*t;i++){s.tick(1/60,{...keysOff,...k});if(!Number.isFinite(s.cam.frame.pos.reduce((a,b)=>a+b)+s.cam.yaw))throw Error('invalid camera')}}
console.log(s.ground.matches,s.ground.benches.length,s.ground.props.length)
for(let i=0;i<spots.length;i++){
 s.start(i);tick(.24);show()
 if(i===3||i===0){s.key('KeyE');tick(3);show();if(i===3){tick(5);show();s.key('KeyE');tick(45);show()}}
 if(i===1||i===4){tick(5,{y:1});show();s.key('KeyV');tick(1,{brake:true});show();s.key('KeyE');tick(2);show()}
}
s.start(0,{x:-183.075,y:235.823,yaw:Math.atan2(.8,-.6),hour:14.7});tick(25.5,{y:1})
show()
console.log('library',s.player.stats)
for(let v of s.ground.props){
 let yaw=v.yaw
 let x=v.x-Math.sin(yaw)*.837,y=v.y-Math.cos(yaw)*.837
 s.start(0,{x,y,yaw,hour:11})
 s.key('Space');tick(1.07);show()
}
console.log(s.player.stats)
