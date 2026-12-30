import {scene,seconds,keysOff} from './state.js'
import {unoffset,offset} from '../src/kit.js'
import fs from 'node:fs'
const args=process.argv.slice(2)
const s=scene({timeRate:0},args.includes('--life')),g=s.ground,n=g.nav
const rnd=n=>+n.toFixed(3)
for(const [i,sec,pivot,width]of [[0,25,2.18,.09],[9,6,-2.06,.76],[10,21,-1.09,.42],[11,16,2.676,.68]]){
 const d=i===0?g.doors[0]:i===9?g.doors.at(-1):null
 let init=null
 for(let k=-5;k<=5;k++){
  s.start(i)
  s.cam.yaw=s.player.yaw=pivot+k*width/10
  const p=s.player,prev={x:p.x,y:p.y}
  if(!init)init=[prev.x,prev.y,s.cam.yaw]
  let nearest=99,riseMax=0,block=0,first=0,close=99
  for(let j=0;j<sec*32;j++){
   s.tick(1/32,{...keysOff,y:1})
   if(d)nearest=Math.min(nearest,Math.hypot(d.x-p.x,d.y-p.y))
   if(p.speed<1&&j>20){
    if(!block)first=j/32
    if(++block>20)break
   }else block=0
   close=Math.min(close,s.cam.actual)
   riseMax=Math.max(riseMax,p.z-g.nav.ground(p.x,p.y))
  }
  console.log(i,rnd(s.cam.yaw),'meters',rnd(Math.hypot(p.x-prev.x,p.y-prev.y)),'at',rnd(p.x),rnd(p.y),'rel/max',rnd(p.z-g.nav.ground(p.x,p.y)),rnd(riseMax),'stop',rnd(first),'door',rnd(nearest),'camera',rnd(close))
 }
}
