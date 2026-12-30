// The original groups remain in the V59 packs so the campus edition and
// navigation mesh never change. This scene replaces just the animal draws.
import * as T from '../campus/vendor/three.module.js'
import {Footprints} from './yardContact.js'
import {deerStep} from './yardWalk.js'
import {birdPose} from './yardBirdWalk.js'
import {yardFloor} from './yardGround.js'
import {forage} from './yardFeed.js'
import {yardPlaces,isYardAnimal} from './yardPlaces.js'
import {guardHair,rosettes,sikaBody} from './yardCoat.js'
import {shapes} from './yardShapes.js'
import {fibres} from './yardFibres.js'
import {sikaHead,headTexture,headShade,headAnim} from './yardHead.js'
import {yardBird,birdTexture,birdShade,birdAnim} from './yardBirds.js'
import vert from './yardVertex.glsl'
import frag from './yardSurface.glsl'
export {isYardAnimal}
const vertex=vert.replace('// @headAnim',headAnim).replace('// @birdAnim',birdAnim)
const beauty=frag.replace('// @headShade',headShade).replace('// @birdShade',birdShade)
const depth='out vec4 pixel;void main(){pixel=vec4(0.);}'
const defaults={color:[1,1,1],uv:[0,0]}
const states={polygonOffset:true,polygonOffsetFactor:1.11,polygonOffsetUnits:1,colorWrite:false}
const tier=(a,lod)=>a+'-'+lod
const scale=[.66,1,1.52]

export class DeerGarden{
 constructor(e,light,mat){
  this.e=e;this.light=light;this.mat=mat;this.enabled=true
  this.scene=new T.Scene()
  this.pads=new Footprints(e,mat);this.scene.add(this.pads.node)
  this.scene.name='鹿园 · 动物'
  this.cache=new Map();this.rows=[]
  this.sun=new T.OrthographicCamera(-3,3,3,-3,.05,12.4)
  this.sun.up.set(0,0,1)
  this.center=new T.Vector3()
  this.texture={yardHair:{value:null},yardSpots:{value:null},yardHeadMap:{value:null},yardBirdMap:{value:null}}
  Object.assign(e.u,this.texture,{
   yardShadow:{value:null},yardVP:{value:new T.Matrix4()},yardResolution:{value:new T.Vector4()}})
  this.queue=new Map()
  for(const [seed,s] of yardPlaces.entries()){
   const type=s.species==='deer'?(s.kind==='stag'?1:s.kind==='fawn'?-1:0):s.species==='peacock'?2:3
   const pass=Object.create(e.u)
   pass.strideA={value:new T.Vector4(0,0,0,0)}
   pass.strideB={value:new T.Vector4(0,0,0,0)}
   for(const key of ['stanceA','stanceB','stanceC'])pass[key]={value:new Float32Array(16)}
   pass.yardRig={value:new T.Vector4(seed,s.turn,s.pose,+s.graze)}
   pass.yardBody={value:new T.Vector4(type,s.slopeX,s.slopeY,.5+.5*Math.sin(seed*4.81+.3))}
   const hair=mat(pass,vertex,light+beauty),cast=mat(pass,vertex,depth,states)
   hair.defaultAttributeValues=cast.defaultAttributeValues=defaults
   if(e.clip)e.useReversed(hair)
   const node=new T.Group()
   node.visible=false;node.matrixAutoUpdate=false
   node.position.set(s.x,s.y,s.groundZ)
   node.rotation.z=s.yaw;node.scale.setScalar(s.size)
   node.name='鹿园 · '+(s.kind||s.species)+' '+seed
   node.updateMatrix()
   this.scene.add(node)
   this.rows.push({s,seed,type,hair,cast,node,lod:-1})
  }
 }
 prefetch(){
  if(this.workerState)return
  if(typeof NHYardWorker!=='string'||typeof Worker==='undefined'){this.workerState='inline';return}
  const started=performance.now()
  let url,task
  const end=state=>{
   task?.terminate()
   this.workerState=state
   this.bakeTime=performance.now()-started
   if(url)URL.revokeObjectURL(url)
  }
  try{
   url=URL.createObjectURL(new Blob([NHYardWorker],{type:'text/javascript'}))
   task=new Worker(url,{name:'Nanhu / 鹿园'})
   this.workerState='preparing'
   task.onerror=ev=>{ev.preventDefault();end('inline')}
   task.onmessage=({data:p})=>{
    if(p.done){end('ready');return}
    if(this.cache.has(p.name))return
    if(p.index){
     const g=new T.BufferGeometry()
     g.setIndex(new T.BufferAttribute(p.index,1))
     for(const [key,a,n,b] of p.attributes)g.setAttribute(key,new T.BufferAttribute(a,n,b))
     g.boundingSphere=new T.Sphere(new T.Vector3(0,0,1),1.85)
     this.cache.set(p.name,g)
    }else{
     const m=new T.DataTexture(p.data,p.width,p.height)
     m.name=p.name;m.wrapS=p.wrapS;m.wrapT=p.wrapT;m.anisotropy=p.anisotropy
     m.generateMipmaps=true;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
     m.needsUpdate=true
     this.texture[p.name].value=m;this.cache.set(p.name,m)
    }
    this.queue.delete(p.name)
   }
   task.postMessage({shapes,fibres})
  }catch{end('inline')}
 }
 materials(){
  return [this.rows[0].hair,this.rows[0].cast,this.pads.node.material]
 }
 request(name,build,now){
  if(this.cache.has(name))return this.cache.get(name)
  if(!now){
   if(this.workerState==='preparing')return
   if(!this.queue.has(name))this.queue.set(name,build)
   return
  }
  const a=build();this.cache.set(name,a);this.queue.delete(name)
  return a
 }
 textures(now){
  for(const [key,make] of [['yardSpots',rosettes],['yardHair',()=>guardHair(fibres)],['yardBirdMap',birdTexture],['yardHeadMap',headTexture]]){
   if(!this.texture[key].value)this.request(key,()=>this.texture[key].value=make(),now)
  }
 }
 model(row,lod,now=true){
  const {s,seed,type}=row
  const make=(name,build)=>{
   return this.request(tier(name,lod),()=>{
    const g=build()
    g.boundingSphere=new T.Sphere(new T.Vector3(0,0,1),1.85)
    return g
   },now)
  }
  if(type<1.5)return [
   make('body'+Number(s.graze),()=>sikaBody(s.graze,lod,shapes)),
   make(s.kind,()=>sikaHead({kind:s.kind,lod,seed:type+1}))
  ]
  return [make(s.species+seed,()=>yardBird({species:s.species,spread:s.spread,lod,seed}))]
 }
 attach(row,lod){
  if(row.lod===lod)return
  const group=row.node
  const geometries=this.model(row,lod)
  geometries.forEach((g,i)=>{
   if(group.children[i])group.children[i].geometry=g
   else{
    const o=new T.Mesh(g,row.hair)
    o.matrixAutoUpdate=false
    group.add(o)
   }
  })
  if(row.s.graze){
   if(!row.feed&&lod<2){
    const food=forage(row.s,row.seed)
    row.feed=new T.Mesh(food,row.hair)
    row.feed.matrixAutoUpdate=false
    group.add(row.feed)
   }
   if(row.feed)row.feed.visible=lod<2
  }
  row.lod=lod
 }
 prepare(p){
  const e=this.e,u=e.u,q=e.q
  const range2=(p.x-48)**2+(p.y+461)**2+p.z*p.z
  this.visible=false;this.closest=null
  u.yardResolution.value.z=0
  if(!this.enabled)return
  if(range2<398**2&&!this.workerState)this.prefetch()
  if(range2>300**2)return
  const reach=scale[q],far=128*reach
  this.textures(range2<(far+33)**2)
  this.pads.geo.instanceCount=0
  let near=Infinity
  for(const row of this.rows){
   const g=row.node,{s,seed:id,type}=row
   if(range2<(far+42)**2){
    const rig=row.hair.uniforms,t=u.phase.value
    if(type>1.5){
     const pose=birdPose(s,id,t)
     const x=s.x+pose.dx,y=s.y+pose.dy
     const sx=(yardFloor(x+.32,y)-yardFloor(x-.32,y))/.64
     const sy=(yardFloor(x,y+.32)-yardFloor(x,y-.32))/.64
     rig.yardBody.value.y=sx;rig.yardBody.value.z=sy
     g.position.set(x,y,yardFloor(x,y))
     g.rotation.z=s.yaw+pose.angle
     rig.strideA.value.fromArray(pose.step);rig.strideB.value.fromArray(pose.sway)
     g.updateMatrix()
    }else if(id===1||id===2||id===5||id===6){
     const pose=deerStep(id,t)
     rig.yardRig.value.y=pose.aim
     g.position.set(pose.x,pose.y,pose.z)
     g.rotation.z=pose.yaw
     rig.strideA.value.fromArray(pose.step);rig.strideB.value.fromArray(pose.sway)
     rig.stanceA.value.set(pose.stanceA)
     rig.stanceB.value.set(pose.stanceB)
     rig.stanceC.value.set(pose.stanceC)
     g.updateMatrix()
    }
   }
   const d=g.position.distanceTo(p)
   g.visible=d<far
   if(d<far+84)this.model(row,2,false)
   if(d<44*reach+53)this.model(row,1,false)
   if(d<11*reach+29)this.model(row,0,false)
   if(!g.visible)continue
   this.visible=true
   const lod=d<7.7*reach*(row.lod===0?1.17:1)?0:d<30*reach*(row.lod===1?1.18:1)?1:2
   this.attach(row,lod)
   this.pads.add(row,d)
   if(d<near){this.closest=row;near=d}
  }
  if(this.queue.size){
   const [key,build]=this.queue.entries().next().value
   this.request(key,build,true)
  }
  if(!this.visible)return
  if(this.pads.geo.instanceCount)this.pads.finish()
  this.distance=near
  // Use a valid comparison texture even at night, on integrated GPUs and
  // in the far pass. Its strength is zero until the local pass completes.
  u.yardShadow.value=u.shade0.value
 }
 draw(camera,z=false){
  if(!this.visible)return
  for(const row of this.rows)if(row.node.visible){
   for(const o of row.node.children)o.material=z?row.cast:row.hair
  }
  this.pads.node.visible=!z&&camera===this.e.eye&&this.pads.geo.instanceCount>0
  this.e.r.render(this.scene,camera)
 }
 localSun(){
  if(!this.visible||this.distance>12)return
  const e=this.e,{r,u,q}=e
  if(q===0||e.lite||u.skyAlt.value<.02)return
  const n=q===1?896:1536,cam=this.sun
  if(!this.map||this.map.width!==n){
   this.map?.dispose()
   const dt=new T.DepthTexture(n,n,T.UnsignedIntType)
   dt.compareFunction=T.LessEqualCompare;dt.minFilter=dt.magFilter=T.LinearFilter
   this.map=new T.WebGLRenderTarget(n,n,{depthTexture:dt,stencilBuffer:false})
   this.map.texture.generateMipmaps=false
  }
  const c=this.center.copy(this.closest.node.position)
  c.z+=1.04
  cam.position.copy(c).addScaledVector(u.sunDir.value,6.12)
  cam.lookAt(c);cam.updateMatrixWorld()
  u.yardShadow.value=this.map.depthTexture
  u.yardVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  u.yardResolution.value.set(1/n,6/n,Math.min(1,(12-this.distance)*.28),0)
  const target=r.getRenderTarget()
  try{
   r.setRenderTarget(this.map);r.clear(false,true,false)
   this.draw(cam,true)
  }finally{r.setRenderTarget(target)}
 }
}
