import {scene,seconds,keysOff} from './state.js'
import {unoffset,wrap} from '../src/kit.js'
import {onBody,bodyGap} from '../src/ground.js'
const s=scene()
const r=n=>+n.toFixed(2)
const shot=(v)=>{
 const c=s.cam.frame,a=c.pos,b=unoffset(v,a[0],a[1]),z=a[2]-v.z,inside=z<v.height+.137&&onBody(v,a[0],a[1],.155)
 return [s.time,...b,z,s.cam.actual,wrap(c.yaw-v.yaw),c.pitch,c.fov].map(r).join(' ')+(inside?' cabin':'')
}
s.start(3);s.key('KeyF')
let v=s.vehicle
seconds(s,3.61,keysOff,60,(_,t,i)=>{if(i%9===0)console.log(shot(v))})
s.key('KeyV')
seconds(s,.46,keysOff,60,(_,t,i)=>{if(i%4===0)console.log(shot(v))})
