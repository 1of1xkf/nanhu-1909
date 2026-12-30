// Deterministic source-level test for the yard. Run with Node 22 or newer.
import assert from 'node:assert/strict'
import {deerStep} from '../src/yardWalk.js'
import {birdPose} from '../src/yardBirdWalk.js'
import {yardFloor} from '../src/yardGround.js'
import {yardPlaces,isYardAnimal} from '../src/yardPlaces.js'
import {shapes} from '../src/yardShapes.js'
import {fibres} from '../src/yardFibres.js'
assert.equal(yardPlaces.length,13)
assert.ok(isYardAnimal('鹿园·梅花鹿')&&isYardAnimal('鹿园·孔雀与鸵鸟'))
assert.ok(!isYardAnimal('鹿园·绿网')&&!isYardAnimal('鹿园·场地与围栏'))
assert.equal(Buffer.from(fibres,'base64').length,512*512*4)
for(const lods of shapes){
 assert.equal(lods.length,3)
 let last=Infinity
 for(const [n,source] of lods){
  const buf=Buffer.from(source,'base64')
  const count=buf.length-n*10
  assert.ok(count%6===0&&count>0&&count<last&&n<65536)
  for(let j=10*n;j<buf.length;j+=2)assert.ok(buf.readUInt16LE(j)<n)
  last=count
 }
}
const {sin,cos,hypot,abs}=Math, hz=60
for(const id of [1,2,5,6,10,11,12]){
 const s=yardPlaces[id],bird=id>7,scale=s.size
 const frame=t=>bird?birdPose(s,id,t):deerStep(id,t)
 const ref=frame(6.4451)
 let p,prev=[],arc=0,slip=0,peak=0,air=0,stopped=0
 for(let j=0;j<=hz*65;j++){
  const a=frame(j/hz)
  const x=bird?s.x+a.dx:a.x,y=bird?s.y+a.dy:a.y,yaw=bird?s.yaw+a.angle:a.yaw
  assert.ok(Number.isFinite(x+y+yaw+yardFloor(x,y)))
  if(p){
   const d=hypot(x-p.x,y-p.y)
   arc+=d
   peak=Math.max(peak,d*hz)
   if(d<1e-8)stopped++
  }
  p={x,y}
  for(let f=0;f<(bird?2:4);f++){
   const side=f%2?-1:1,fore=f<2,span=id===10?.068:.118
   const [dx,dy,dz]=bird?(f?a.sway:a.step):a.stanceA.slice(4*f,4*f+3)
   const u=scale*(dx+(bird?side*span*(id===10?.37:1):fore?.368:-.452))
   const v=scale*(dy+side*(bird?span:fore?.119:.14))
   const xx=x+cos(yaw)*u-sin(yaw)*v,yy=y+sin(yaw)*u+cos(yaw)*v
   const up=bird?dz>0:a.stanceC[4*f+2]>0
   if(!up&&prev[f]&&!prev[f].up)slip=Math.max(slip,hypot(xx-prev[f].xx,yy-prev[f].yy))
   if(up)air++
   prev[f]={xx,yy,up}
  }
 }
 assert.ok(slip<1e-7&&arc>6&&peak<1.6&&stopped>hz&&air>hz,[id,slip,arc,peak,stopped,air].join(','))
 assert.deepEqual(frame(6.4451),ref)
 console.log('Pass',id,'distance',arc.toFixed(2),'m, max',peak.toFixed(2),'m/s, stance drift',slip.toExponential(2),'m')
}
