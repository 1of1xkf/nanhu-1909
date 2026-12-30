// Low frequency sky occlusion and a contact core at each planted foot.
// The shoe/hoof transform is identical to the shader's. The sun shadow is
// a separate depth pass, so overcast and dusk keep their soft contacts.
import * as T from '../campus/vendor/three.module.js'
import {yardFloor} from './yardGround.js'
const vert=`
in vec4 anchor;
in vec4 span;
in vec2 gradeXY;
out vec2 st;
out float weight;
out float vdepth;
void main(){
 vec2 offset=span.xy*position.x+span.zw*position.y;
 vec3 p=anchor.xyz+vec3(offset,dot(gradeXY,offset));
 st=position.xy;weight=anchor.w;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p-cameraPosition),1.);
 #ifdef NANHU_NEAR
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 vdepth=1.+gl_Position.w;
}
`
const frag=`
in vec2 st;
in float weight;
in float vdepth;
uniform float logK;
out vec4 pixel;
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,vdepth))*logK;
 #endif
 float r=dot(st,st);
 float falloff=max(0.,1.-r);
 float oc=weight*falloff*falloff*(.45+.55*exp(-r*5.5));
 pixel=vec4(.048,.029,.014,oc);
}
`
export class Footprints{
 constructor(e,mat){
  const g=this.geo=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(2,2)
  g.index=q.index;g.attributes.position=q.attributes.position
  for(const [name,sz] of [['anchor',4],['span',4],['gradeXY',2]]){
   const a=new T.InstancedBufferAttribute(new Float32Array(sz*64),sz)
   a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a)
  }
  g.instanceCount=0
  const shader=mat(e.u,vert,frag,{transparent:true,depthWrite:false,blending:T.CustomBlending,
   blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  if(e.clip)e.useReversed(shader)
  this.node=new T.Mesh(g,shader);this.node.name='鹿园 · 接地'
  this.node.matrixAutoUpdate=false;this.node.frustumCulled=false
  this.node.visible=false
 }
 add(row,d){
  if(d>=48)return
  const {s,node,type}=row,rig=row.hair.uniforms
  const x=node.position.x,y=node.position.y,angle=node.rotation.z,sz=s.size
  const c=Math.cos(angle),z=Math.sin(angle)
  const target=this.geo.attributes
  const patch=(ax,ay,foot,width,depth,opacity,wide=false)=>{
   if(opacity<.002)return
   const px=x+(ax*c-ay*z)*sz,py=y+(ax*z+ay*c)*sz
   const u=Math.cos(angle+foot)*sz,v=Math.sin(angle+foot)*sz
   const r=wide?.42:.105,ground=yardFloor(px,py)
   const dr=(yardFloor(px+r,py)-yardFloor(px-r,py))/(2*r)
   const ds=(yardFloor(px,py+r)-yardFloor(px,py-r))/(2*r)
   const idx=this.geo.instanceCount++
   target.anchor.setXYZW(idx,px,py,ground+(wide?.0034:.0019),opacity)
   target.span.setXYZW(idx,u*width,v*width,-v*depth,u*depth)
   target.gradeXY.setXY(idx,dr,ds)
  }
  const fade=Math.min(1,(48-d)/12),near=Math.min(1,Math.max(0,(23-d)/8))
  patch(0,0,0,type===2?.49:.89,type===2?.28:.486,fade*(.196-.088*near),true)
  if(near<.001)return
  if(type>1.5){
   for(let j=0;j<2;j++){
    const h=(j?rig.strideB:rig.strideA).value
    const tall=type===3,b=(tall?.118:.068)*(j?-1:1),a=tall?b:b*.37
    patch(a+h.x+(tall?.056:.024),b+h.y,h.w,tall?.19:.106,tall?.091:.078,
       near*.483*Math.exp(-25*Math.max(h.z,0)))
   }
  }else{
   const steps=rig.stanceA.value,moving=rig.strideB.value.w>.5
   for(let i=0;i<4;i++){
    const side=(i%2)?-1:1,f=i<2
    const dx=moving?steps[i*4]:s.pose*side*(f?-1:1)
    const dy=moving?steps[i*4+1]:0
    const lift=moving?steps[i*4+2]:0,yaw=moving?steps[i*4+3]:0
    patch((f?.368:-.452)+dx+.011,side*(f?.119:.14)+dy,yaw,.137,.091,
       .455*near*Math.exp(-23*Math.max(0,lift)))
   }
   if(s.graze)patch(.948,.161*Math.sin(rig.yardRig.value.y),0,.199,.136,.24*near)
  }
 }
 finish(){
  for(const a of ['anchor','span','gradeXY']){
   const arr=this.geo.attributes[a]
   arr.clearUpdateRanges();arr.addUpdateRange(0,arr.itemSize*this.geo.instanceCount)
   arr.needsUpdate=true
  }
 }
}
