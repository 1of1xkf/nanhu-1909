// Export the very same GPU buffers and the foreground animation solver,
// without a second mesh importer. Used by tools/hero_blender.py offline.
import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync} from 'node:zlib'
import {heroSkin} from '../src/heroSkin.js'
import {heroWear} from '../src/heroWear.js'
import {heroHair} from '../src/heroHair.js'
import {heroHelmet} from '../src/heroHelmet.js'
import {heroFrames} from '../src/heroFrames.js'
import {rig,pose} from '../src/rig.js'
import {Walker} from '../src/person.js'
import {mat4,smooth} from '../src/kit.js'

const output=path.resolve('work/hero1909/blender/export')
fs.mkdirSync(output,{recursive:true})
function library(name){
 const js=fs.readFileSync('assets/hero'+name+'.js','utf8').trim()
 const pkg=JSON.parse(js.slice(js.indexOf('=')+1,-1))
 const b=gunzipSync(Buffer.from(pkg.data,'base64'))
 return {index:pkg.index,sets:pkg.sets,atlas:pkg.atlas,ready:new Map(),buf:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
}
const a={dermis:library('Skin'),wear:library('Wear'),groom:library('Hair')}
fs.writeFileSync(path.join(output,'groom.webp'),Buffer.from(a.groom.atlas,'base64'))
function sample(female){
 const scale=female?.947:1
 const flat={lift:()=>0,move:(p,x,y)=>({x:p.x+x,y:p.y+y,z:0}),floor:()=>0,closed:()=>false,solid:()=>false,slab:()=>null}
 const w=new Walker(flat),cam={yaw:0,pitch:-.1,first:false,flying:false}
 const s={costume:{scale},traffic:{near:[]},people:[],cam,sound:()=>{}}
 w.put({x:0,y:0,z:0,yaw:0})
 const bones=rig(),root=mat4(),keys=[]
 for(let i=0;i<300;i++){
  const input={x:0,y:+(i>=33&&i<268),walk:i<105,fast:i>=165,jump:i===214}
  if(input.jump)w.jump(s,input,0)
  for(let t=0;t<2;t++)w.advance(1/120,input,cam,s)
  const actor={...w.role(cam.yaw,cam.pitch),time:i/60,user:true,female,scale,bag:true,role:'student'}
  root.makeTranslation(0,0,(actor.z||0)/scale)
  const result=pose(bones,actor,root)
  const phase=actor.time*.256+.061*Math.sin(actor.time*.704)+.024*Math.sin(actor.time*1.36)-.716
  const dt=(phase-Math.round(phase))*3.9
  const blink=smooth(-.066,-.009,dt)*(1-smooth(.009,.114,dt))
  const run=.891*smooth(1.35,3.27,actor.speed||0)+.109*smooth(3.04,5.1,actor.speed||0)
  keys.push({matrices:result.map(m=>[...m.elements]),blink,run})
 }
 return keys
}
function build(female){
 const pack={female,scale:female?.947:1,parts:{},keys:sample(female)},bin=[]
 let off=0
 function emit(a){
  const v=a.array,bytes=Buffer.from(v.buffer,v.byteOffset,v.byteLength)
  const meta=[off,a.count,a.itemSize,v.constructor.name,a.normalized]
  bin.push(bytes);off+=bytes.length
  return meta
 }
 function part(name,g){
  const attrs={index:emit(g.index)}
  for(const [k,v]of Object.entries(g.attributes))attrs[k]=emit(v)
  pack.parts[name]=attrs
 }
 for(let i=0;i<4;i++){
  part('Face'+i,heroSkin(a,female,0,0,'head',i))
  part('Hair'+i,heroHair(a,female,i,0))
 }
 for(const k of ['hands','arms','calves'])part(k,heroSkin(a,female,0,0,k,0))
 for(const role of ['student','summer','runner','pullover','teacher','coat','kit']){
  part('Cloth_'+role,heroWear(a,female,role,0,'body'))
  part('Pack_'+role,heroWear(a,female,role,0,'bag'))
 }
 part('Helmet',heroHelmet(female))
 part('Frame',heroFrames(female,0))
 part('Lens',heroFrames(female,0,true))
 const base=path.join(output,female?'female':'male')
 fs.writeFileSync(base+'.bin',Buffer.concat(bin))
 fs.writeFileSync(base+'.json',JSON.stringify(pack))
 console.log(base,Object.keys(pack.parts).length,off,pack.keys.length)
}
build(false);build(true)
