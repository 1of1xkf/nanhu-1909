// A conservative GPU visibility test for the campus ponds. Read only
// completed queries. Missing results, a rapid turn and a teleport all request
// the reflection, so the first frame is never dependent on a slow readback.
import * as T from './vendor/three.module.js'
const vertexShader=`
attribute vec3 sheet;
varying float depth;
void main(){
  vec3 p=vec3(sheet.xy+position.xy*20.,sheet.z+.76);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
  #ifdef NANHU_NEAR
  gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
  #endif
  depth=1.+gl_Position.w;
}
`
const fragmentShader=`
uniform float logK;
varying float depth;
void main(){
  #ifndef NANHU_NEAR
  gl_FragDepth=log2(max(.00001,depth))*logK;
  #endif
  gl_FragColor=vec4(0.);
}`
export class WaterVisibility{
 constructor(engine){
   const gl=this.gl=engine.r.getContext()
   const parts=engine.cfg.reaches
   if(!parts?.length||!gl.createQuery)return
   const g=new T.InstancedBufferGeometry()
   const plane=new T.PlaneGeometry(1,1)
   g.setAttribute('position',plane.getAttribute('position'))
   g.setIndex(plane.index)
   const sheets=new Float32Array(parts.length*3)
   parts.forEach(([x,y,z],i)=>{sheets[3*i]=x;sheets[3*i+1]=y;sheets[3*i+2]=z})
   this.sheets=sheets
   g.setAttribute('sheet',new T.InstancedBufferAttribute(sheets,3))
   g.instanceCount=parts.length
   // Region overhang anticipates narrow gaps while walking. The query runs
   // against opaque scene depth, just before the real water draw. It never
   // writes colour, stencil or depth, and is left out of light and mirror views.
   const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{logK:engine.u.logK},
       side:T.DoubleSide,depthWrite:false,colorWrite:false})
   if(engine.clip)engine.useReversed(m)
   const test=this.mesh=new T.Mesh(g,m)
   test.renderOrder=3;test.frustumCulled=false;test.visible=false
   engine.sc.add(test)
   for(const o of engine.river)o.renderOrder=4
   const queries=this.queries=[]
   for(let i=0;i<4;i++){
     const q=gl.createQuery()
     if(q)queries.push({q,pending:false,pos:new T.Vector3(),rot:new T.Quaternion(),frame:-1})
   }
   this.frame=0
   this.hit=-100;this.latest=-100
   this.point=new T.Vector3();this.facing=new T.Quaternion()
   test.onBeforeRender=()=>{
     const next=queries.find(x=>!x.pending)
     if(!next)return
     this.active=next
     next.pos.copy(engine.eye.position);next.rot.copy(engine.eye.quaternion)
     next.frame=this.frame;next.pending=true;next.fov=engine.eye.fov;next.aspect=engine.eye.aspect
     gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,next.q)
   }
   test.onAfterRender=()=>{
     if(!this.active)return
     gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
     this.active=null
   }
 }
 visible(camera,refresh){
   const gl=this.gl
   if(!this.mesh)return true
   this.frame++
   for(const node of this.queries){
     if(!node.pending||!gl.getQueryParameter(node.q,gl.QUERY_RESULT_AVAILABLE))continue
     node.pending=false
     if(gl.getQueryParameter(node.q,gl.QUERY_RESULT))this.hit=Math.max(this.hit,node.frame)
     if(node.frame>this.latest){
       this.latest=node.frame;this.point.copy(node.pos);this.facing.copy(node.rot)
       this.fov=node.fov;this.aspect=node.aspect
     }
   }
   const p=camera.position
   if(refresh||this.frame-this.hit<7||this.frame-this.latest>7||this.aspect!==camera.aspect||this.fov!==camera.fov
     ||p.z>26||p.distanceToSquared(this.point)>.8||this.facing.angleTo(camera.quaternion)>.036)return true
   // Stay live on every bank and footbridge even when looking away.
   if(!this.testPos||this.testPos.distanceToSquared(p)>4){
     this.testPos=p.clone()
     this.bank=false
     const a=this.sheets
     for(let i=0;i<a.length;i+=3){
       const x=a[i]-p.x,y=a[i+1]-p.y
       if(x*x+y*y<36*36){this.bank=true;break}
     }
   }
   return this.bank
 }
}
