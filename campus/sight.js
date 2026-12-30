import * as T from './vendor/three.module.js'

// Keep small groups intact. Large batches include disconnected parking lots,
// kerbs and tree belts whose original group bounds can span the whole site.
const PAGE=512*3
function pages(geo) {
 const idx=geo.index.array,pos=geo.attributes.position.array,b=geo.boundingBox
 if(idx.length<PAGE*12||Math.max(b.max.x-b.min.x,b.max.y-b.min.y)<21)return null
 const cells=[],p=new T.Vector3()
 for(let start=0;start<idx.length;start+=PAGE){
   const end=Math.min(idx.length,start+PAGE)
   const box=new T.Box3()
   for(let i=start;i<end;i++)box.expandByPoint(p.fromArray(pos,3*idx[i]))
   cells.push({start,end,box,live:[true,true]})
 }
 return {cells,mesh:[null,null]}
}
function subset(g) {
 const geo=new T.BufferGeometry()
 geo.attributes=g.attributes
 geo.boundingBox=g.boundingBox;geo.boundingSphere=g.boundingSphere
 geo.setIndex(new T.BufferAttribute(new g.index.array.constructor(g.index.count),1).setUsage(T.DynamicDrawUsage))
 return geo
}
// A cached pass remains conservative for a short step or a small turn. A
// plane normal changes by no more than the camera angle in radians. Bound
// that term over every point of the box using its maximum L1 displacement.
const DRIFT=.32,TURN=.026
function inside(box,frustum,origin){
 const a=box.min,b=box.max
 const slack=TURN*(Math.max(Math.abs(a.x-origin.x),Math.abs(b.x-origin.x))+
      Math.max(Math.abs(a.y-origin.y),Math.abs(b.y-origin.y))+
      Math.max(Math.abs(a.z-origin.z),Math.abs(b.z-origin.z)))
 for(let i=0;i<6;i++){
   const plane=frustum.planes[i],n=plane.normal
   if(n.x*(n.x<0?a.x:b.x)+n.y*(n.y<0?a.y:b.y)+n.z*(n.z<0?a.z:b.z)+plane.constant+slack<0)return false
 }
 return true
}
function screen(frustum,m,camera){
 frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 // Allow for the millimetre coordinate packing and float shader arithmetic.
 for(const plane of frustum.planes)plane.constant+=DRIFT+.08
}

// Called only during the two colour passes. Restore the untouched geometry,
// transforms and count before shadow draws, UI picking and the next frame.
export class Sight {
 constructor(directory,forest,usePages=true){
   this.static=[]
   for(const {o,g} of directory){
     if(!g.flow&&g.name!=='松苑·U1818·双色圆牌')this.static.push({o,geo:g.geo,pages:usePages?pages(g.geo):null})
   }
   // Preserve draw order for translucent canopies in both passes.
   this.instances=forest.filter(({o})=>!o.material.transparent).map(({o,box})=>({o,box,views:[{},{}],bounds:[],matrices:o.instanceMatrix,n:0}))
   this.frustum=new T.Frustum()
   this.matrix=new T.Matrix4()
   this.passes=[0,1].map(()=>({valid:false,origin:new T.Vector3(),rotation:new T.Quaternion(),lens:new T.Matrix4(),
     hidden:[],clipped:[],filtered:[]}))
 }
 invalidate(){
   for(const state of this.passes)state.valid=false
 }
 begin(camera,minZ){
   const f=this.frustum,k=minZ===-Infinity?0:1
   const s=this.current=this.passes[k],{origin,rotation,lens}=s
   if(s.valid&&s.level===minZ&&lens.equals(camera.projectionMatrix)&&
      origin.distanceToSquared(camera.position)<=DRIFT*DRIFT&&rotation.angleTo(camera.quaternion)<=TURN){
     for(const o of s.hidden)o.visible=false
     for(const r of s.clipped)r.o.geometry=r.pages.mesh[k]
     for(const rec of s.filtered){
       rec.o.instanceMatrix=rec.views[k].mask;rec.o.count=rec.views[k].n
     }
     return
   }
   s.hidden.length=s.clipped.length=s.filtered.length=0
   s.level=minZ;s.valid=true
   origin.copy(camera.position);rotation.copy(camera.quaternion);lens.copy(camera.projectionMatrix)
   screen(f,this.matrix,camera)
   for(const record of this.static){
     const {o,geo,pages:p}=record
     if(!o.visible)continue
     if(geo.boundingBox.max.z<minZ||!inside(geo.boundingBox,f,origin)){
        o.visible=false;s.hidden.push(o);continue
     }
     if(!p)continue
     let used=0,changed=false
     for(const part of p.cells){
       const keep=part.box.max.z>=minZ&&inside(part.box,f,origin)
       if(keep)used+=part.end-part.start
       if(keep!==part.live[k]){changed=true;part.live[k]=keep}
     }
     if(used===0){o.visible=false;s.hidden.push(o);continue}
     if(used===geo.index.count)continue
     const split=p.mesh[k]??(p.mesh[k]=subset(geo))
     if(changed){
       const a=geo.index.array,b=split.index
       let n=0
       for(const {start,end,live} of p.cells)if(live[k]){
         b.array.set(a.subarray(start,end),n);n+=end-start
       }
       b.clearUpdateRanges();b.addUpdateRange(0,n);b.needsUpdate=true
       split.setDrawRange(0,n)
     }
     o.geometry=split
     s.clipped.push(record)
   }
   for(const rec of this.instances){
     const {o,matrices,box,bounds}=rec
     if(!o.visible||o.count<1)continue
     if(o.boundingSphere===null)o.computeBoundingSphere()
     const a=matrices.array
     if(rec.version!==matrices.version){
       for(let i=0;i<o.count;i++){
         const b=bounds[i]??(bounds[i]=new T.Box3())
         b.copy(box).applyMatrix4(this.matrix.fromArray(a,i*16))
       }
       rec.version=matrices.version
     }
     const pass=rec.views[k],flags=pass.flags??(pass.flags=new Uint8Array(a.length/16))
     let n=0,dirty=pass.version!==matrices.version
     for(let i=0;i<o.count;i++){
       const b=bounds[i],kept=+(b.max.z>=minZ&&inside(b,f,origin))
       if(flags[i]!==kept){flags[i]=kept;dirty=true}
       n+=kept
     }
     if(!n){o.visible=false;s.hidden.push(o);continue}
     if(n===o.count)continue
     if(!pass.mask||pass.mask.count<n){
       // Only a fraction of all campus plantings are near the observer.
       const capacity=Math.min(matrices.count,Math.max(32,2**Math.ceil(Math.log2(n))))
       pass.mask=new T.InstancedBufferAttribute(new Float32Array(capacity*16),16).setUsage(T.DynamicDrawUsage)
       dirty=true
     }
     const mask=pass.mask
     if(dirty){
       const b=mask.array
       let at=0
       for(let i=0;i<o.count;i++)if(flags[i]){
          for(let j=0;j<16;j++)b[at++]=a[i*16+j]
       }
       mask.clearUpdateRanges();mask.addUpdateRange(0,at);mask.needsUpdate=true
       pass.version=matrices.version
     }
     rec.n=o.count;pass.n=n
     o.instanceMatrix=mask;o.count=n
     s.filtered.push(rec)
   }
 }
 end(){
   const {hidden,clipped,filtered}=this.current
   for(const r of filtered){r.o.instanceMatrix=r.matrices;r.o.count=r.n}
   for(const r of clipped)r.o.geometry=r.geo
   for(const o of hidden)o.visible=true
 }
}
