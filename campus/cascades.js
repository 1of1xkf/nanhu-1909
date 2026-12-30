// Static sun caches, split in light space rather than around the gaze.
// Texel alignment is keyed to the world. Rotation and head bob do not cause
// refitting. The short and middle views share an atlas (one sampler).
import * as T from './vendor/three.module.js'
const UP=new T.Vector3(0,0,1)
const lens=(span,depth)=>new T.OrthographicCamera(-span,span,span,-span,.25,depth+.25)
export const shadowUniforms=()=>({
   shade0:null,shade1:null,sun0:new T.Matrix4(),sunM:new T.Matrix4(),sun1:new T.Matrix4(),
   shadowMap0:new T.Vector4(),shadowMapM:new T.Vector4(),shadowStep:new T.Vector3(),shadowGrid:new T.Vector3(),
   cascade:0,shadeObserver:new T.Vector3(),shadowCaster:null
})
export class SunCache{
 constructor(r,u,q,make){
   const [x,y,d]=[[1024,768,1536],[2048,1536,3072],[3072,2048,4096]][q]
   const max=r.capabilities.maxTextureSize
   const s=Math.min(1,max/(x+y))
   const a=Math.floor(x*s),b=Math.floor(y*s),c=Math.min(d,max)
   this.u=u
   const first=make(a+b,a,true),wide=make(c,c,true)
   first.scissorTest=true
   this.textures=[first,wide]
   const nearSpan=[37,34,32][q],midSpan=120,farSpan=1200
   u.shadowMap0.value.set(a/(a+b),1,0,0)
   u.shadowMapM.value.set(b/(a+b),b/a,a/(a+b),0)
   u.shadowStep.value.set(1/(a+b),1/a,1/c)
   u.shadowGrid.value.set(2*nearSpan/a,2*midSpan/b,2*farSpan/c)
   const view=(region,span,depth,matrix,target,origin,size,threshold)=>({
     region,span,depth,cam:lens(span,depth),matrix,target,origin,size,pitch:span*2/size,
     centre:new T.Vector3(0,0,-1e6),threshold:threshold*threshold
   })
   this.views=[
     view(0,nearSpan,320,u.sun0.value,first,0,a,10),
     view(1,midSpan,640,u.sunM.value,first,a,b,38),
     view(2,farSpan,4000,u.sun1.value,wide,0,c,Infinity)
   ]
   u.shadowCaster.value=first.texture
   u.shade0.value=first.depthTexture
   u.shade1.value=wide.depthTexture
 }
 dispose(){for(const t of this.textures)t.dispose()}
 update(engine,p){
   const u=this.u
   u.shadeObserver.value.copy(p)
   let z=Math.max(-10,Math.min(p.z,36))
   const focus=new T.Vector3(p.x,p.y,z)
   for(const part of this.views){
     let target=part.region===2?new T.Vector3(0,0,0):focus
     if(engine.refresh||part.centre.distanceToSquared(target)>part.threshold)this.render(engine,part,target)
   }
 }
 render(engine,part,point){
   const {cam,depth,matrix,target,origin,size,pitch,region,centre}=part
   const {r,sc,cards,river,u}=engine,sun=u.sunDir.value
   centre.copy(point)
   const axisX=new T.Vector3().crossVectors(UP,sun).normalize()
   const axisY=new T.Vector3().crossVectors(sun,axisX)
   const focus=point.clone()
   for(const a of [axisX,axisY,sun]){
     const v=a.dot(focus)
     focus.addScaledVector(a,Math.round(v/pitch)*pitch-v)
   }
   cam.position.copy(focus).addScaledVector(sun,depth*.5)
   cam.up.copy(UP);cam.lookAt(focus);cam.updateMatrixWorld()
   matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   u.cascade.value=region
   target.viewport.set(origin,0,size,size)
   target.scissor.set(origin,0,size,size)
   r.setRenderTarget(target)
   r.clear(region!==2,true,false)
   if(u.skyAlt.value< -1.5)return
   sc.overrideMaterial=engine.lightMat
   cards.overrideMaterial=engine.greenMat
   for(const o of river)o.visible=false
   try{
     r.render(sc,cam)
     if(region!==0)r.render(cards,cam)
   }finally{
     for(const o of river)o.visible=true
     sc.overrideMaterial=null;cards.overrideMaterial=null
   }
 }
}
