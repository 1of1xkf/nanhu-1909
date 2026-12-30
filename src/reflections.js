// A reflection is stored with its own world->texture projection. Retaining
// that matrix lets camera rotation reuse the old mirror exactly until the
// guard band is exhausted. Translation, level and lighting break the cache.
import {v3,mat4,abs,sq,max,min} from './kit.js'
import {Quaternion} from '../campus/vendor/three.module.js'
import {Sight} from '../campus/sight.js'
import {PolishFootprint} from './polishFootprint.js'
export class ReflectionBudget{
 constructor(engine){
  this.e=engine;this.eye=v3();this.rot=new Quaternion();this.projection=mat4()
  this.rendered=0;this.requests=0;this.last=-1;this.gridAt=v3(0,0,-999)
  this.range=0;this.debugFull=false;this.guarded=true;this.crop=true
  this.cropped=mat4();this.probe=Object.create(engine.twin);this.probe.projectionMatrix=this.cropped
  // A small overscan keeps the projected indoor floor fully covered
  // during a third-person orbit. Keep outdoor and full-quality lenses.
  const mirror=engine.twin,project=mirror.updateProjectionMatrix.bind(mirror)
  mirror.updateProjectionMatrix=()=>{
   if(this.guarded&&engine.actors?.crowded&&engine.u.polish?.value>.5&&engine.q===1){
    const f=mirror.fov
    mirror.fov=360/Math.PI*Math.atan(1.13*Math.tan(f*Math.PI/360))
    project()
    mirror.fov=f
   }else project()
  }
 }
 install(){
  const e=this.e,begin=e.sight.begin.bind(e.sight)
  if(!e.lite)this.floorMask=new PolishFootprint(e)
  // Only use the reduced lens for object selection. Shading, blur taps
  // and the relation between a tile and its reflection remain identical.
  e.sight.begin=(c,z)=>begin(c===e.twin&&this.useCrop?this.probe:c,z)
 }
 strip(camera,target){
  const e=this.e
  target.scissorTest=this.useCrop=false
  if(!this.crop||!e.actors?.crowded||e.u.polish.value<.5||e.q!==1)return
  // A reflected floor sample must be above the mirror horizon. Include the
  // full 68 m material reach, the camera motion budget, texture displacement,
  // both sides of the soft lobe and a three-texel guard. Water is unchanged.
  const h=e.u.lakeZ.value-camera.position.z
  const proj=camera.projectionMatrix,py=proj.elements[5]
  const angle=Math.asin(Math.min(1,Math.max(-1,-camera.matrixWorld.elements[10])))
  if(h<.08||Math.abs(angle)>1.22)return
  const limit=Math.atan2(h,70)-angle
  const edge=py*Math.tan(Math.min(1.4,limit))
  const y=Math.floor((.5+.5*edge-.041)*target.height)-3
  const result=this.floorMask?.bounds(camera,target,this.cropped,max(0,y))
  if(result===0)return false
  if(result===1){
   target.scissorTest=this.useCrop=true
   return
  }
  if(y<12||y>target.height-6)return
  const share=(target.height-y)/target.height
  target.scissor.set(0,y,target.width,target.height-y)
  target.scissorTest=this.useCrop=true
  const m=this.cropped.copy(proj).elements
  // y' = (y_ndc - y0 / height) / visible_fraction.
  m[5]/=share;m[9]=(m[9]+1.-share)/share
 }
 rangeToWater(p){
  if(this.gridAt.distanceToSquared(p)>4){
   this.gridAt.copy(p)
   const arr=this.e.waterView?.sheets
   let nearest=Infinity
   if(arr)for(let j=0;j<arr.length;j+=3){
    const x=arr[j]-p.x,y=arr[j+1]-p.y
    nearest=min(nearest,x*x+y*y)
   }
   this.range=arr?Math.sqrt(nearest):0
  }
  return this.range
 }
 accept(camera,t){
  const e=this.e,{u,q}=e,now=u.phase.value
  const p=camera.position,delta=now-this.last
  this.requests++
  // A lake level is a weighted fit across reaches. Even on the same
  // plane the final division varies by a few ULPs between camera poses.
  const floor=u.polish.value>.5,guarded=!!(this.guarded&&floor&&q===1&&e.actors?.crowded)
  if(!this.debugFull&&delta>=0&&!e.refresh&&this.q===q&&this.floor===floor&&this.wasGuarded===guarded&&this.serial===e.changeSerial&&this.texture===t&&abs(this.z-u.lakeZ.value)<(floor?.0001:.008)&&this.aspect===camera.aspect){
   const d=floor?0:this.rangeToWater(p)
   const far=d>43
   const stable=guarded
   const hz=floor?[18,stable?24:30,60][q]:far?[8,12,21][q]:[19,30,60][q]
   const step=floor?[.15,stable?.373:.089,.046][q]:far?[1.21,.78,.42][q]:[.449,.263,.142][q]
   const turn=floor?[.031,stable?.081:.026,.016][q]:min(.044,.000922*camera.fov)
   if(delta+.00012<1/hz&&p.distanceToSquared(this.eye)<sq(step)&&this.rot.angleTo(camera.quaternion)<turn&&abs(camera.fov-this.fov)<(floor?.28:1.37)){
    u.lakeVP.value.copy(this.projection)
    return false
   }
  }
  this.last=now;this.floor=floor;this.wasGuarded=guarded;this.q=q;this.serial=e.changeSerial;this.z=u.lakeZ.value;this.texture=t
  this.eye.copy(p);this.rot.copy(camera.quaternion);this.projection.copy(u.lakeVP.value)
  this.fov=camera.fov;this.aspect=camera.aspect;this.rendered++
  return true
 }
}


// A rear feed is 216-504 pixels wide. Use an independent frustum so it
// cannot replace the main view's mesh visibility cache or water query.
// Retain road marks, traffic, people, canopy, building shells and sky.
export class RearView {
 constructor(e){
  this.e=e
  this.sight=new Sight(e.directory,e.forest,false)
  this.last=v3(0,0,-99999);this.skip=[]
  this.draws=0;this.triangles=0
 }
 render(camera,target){
  const e=this.e,{u,r}=e
  const y=Math.tan(camera.fov*Math.PI/360)
  u.halfLens.value.set(camera.aspect*y,y)
  u.orientation.value.setFromMatrix4(camera.matrixWorld)
  r.setRenderTarget(target);r.clear(true,true,true);r.render(e.sky,e.lens)
  const p=camera.position
  const proxy=e.waterView.mesh,active=proxy?.visible
  if(proxy)proxy.visible=false
  if(!e.lastPos.equals(this.last)||this.q!==e.q||this.serial!==e.changeSerial||e.refresh){
   this.sight.invalidate()
   this.last.copy(e.lastPos);this.q=e.q;this.serial=e.changeSerial
  }
  this.sight.begin(camera,-Infinity)
  const hidden=this.skip
  try{
   const radius=[47,72,98][e.q]
   for(const {o,g} of e.directory){
    if(!o.visible||!g.detail)continue
    if(g.detail>1||g.geo.boundingBox.distanceToPoint(p)>radius){
     o.visible=false;hidden.push(o)
    }
   }
   for(const {o,kind} of e.forest){
    if(o.visible&&(kind==='grass'||o.name.startsWith('室内微距·'))){
     o.visible=false;hidden.push(o)
    }
   }
   const begin=r.info.render.triangles
   r.render(e.sc,camera)
   r.render(e.cards,camera)
   this.draws++;this.triangles+=r.info.render.triangles-begin
  }finally{
   for(const o of hidden)o.visible=true
   hidden.length=0;this.sight.end()
   if(proxy)proxy.visible=active
  }
 }
}

