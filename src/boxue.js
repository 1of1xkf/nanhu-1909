// Bo Xue uses the positions and metre scale of the campus pack. No remote
// fonts, floor plans or models are fetched while playing from file://.
import * as T from '../campus/vendor/three.module.js'
const vertex=`
out vec2 st;
out float depth;
void main(){
 st=uv;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(position-cameraPosition),1.);
 #ifdef NANHU_NEAR
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 depth=1.+gl_Position.w;
}`
const fragment=`
uniform sampler2D atlas;
uniform float logK;
in vec2 st;
in float depth;
out vec4 pixel;
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,depth))*logK;
 #endif
 pixel=vec4(texture(atlas,st).rgb,1.);
}`

// A single atlas and indexed mesh even when several corridors are in view.
// The glyphs stay legible after the switch to logarithmic depth on mobile.
function makeSigns(e,signs){
 // A northbound A/B arrow is reversed on the face read southbound.
 const reverse=label=>label.includes('↓')?label.replace(/[↑↓]/g,c=>c==='↑'?'↓':'↑'):label
 const labels=[...new Set(signs.flatMap(([label,,,,,,,back])=>[label,back||reverse(label)]))],slots=new Map()
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const W=204,H=54,C=10
 canvas.width=W*C;canvas.height=H*Math.ceil(labels.length/C)
 for(const [i,label] of labels.entries()){
  const x=i%C*W,y=Math.floor(i/C)*H
  const numeric=/^[ABC]\d/.test(label),arrow=/[↑↓连廊]|^博/.test(label)
  ctx.fillStyle=arrow?'#15534f':numeric?'#13344a':'#314957'
  ctx.fillRect(x,y,W,H)
  ctx.fillStyle=numeric?'#ecc081':'#a3d6ca'
  ctx.fillRect(x+6,y+7,4,H-14)
  ctx.font='600 '+(numeric?40:32)+'px "Segoe UI","Microsoft YaHei UI","PingFang SC",sans-serif'
  ctx.fillStyle='#faf9ee'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(label,x+W*.517,y+H*.46,W-31)
  slots.set(label,[(x+2)/canvas.width,1-(y+H-2)/canvas.height,(x+W-2)/canvas.width,1-(y+2)/canvas.height])
 }
 const positions=[],uv=[],index=[]
 const right={N:[-1,0],S:[1,0],W:[0,-1],E:[0,1]}
 for(const [label,x,y,z,face,w,h,back] of signs){
  const [a,b]=right[face]
  const hanging=w>1.7
  for(const side of hanging?[1,-1]:[1]){
   const i=positions.length/3,[l,t,r,d]=slots.get(side===1?label:back||reverse(label))
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    positions.push(x+side*(u*a*w/2+b*.004),y+side*(u*b*w/2-a*.004),z+v*h/2)
    uv.push(u<0?l:r,v<0?t:d)
   }
   index.push(i,i+1,i+2,i+2,i+3,i)
  }
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.anisotropy=Math.min(e.r.capabilities.getMaxAnisotropy(),4)
 const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{atlas:{value:atlas},logK:e.u.logK}})
 if(e.clip)e.useReversed(mat)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(index)
 const scene=new T.Scene(),mesh=new T.Mesh(geo,mat)
 mesh.name='博学楼门牌与楼层导向'
 scene.add(mesh)
 return scene
}
const band=(x,a,b)=>Math.max(0,a-x,x-b)
function fixed(o){
 o.frustumCulled=false
 o.matrixAutoUpdate=o.matrixWorldAutoUpdate=false
 o.visible=false
 o.count=0
 o.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return o
}

export class Teaching{
 constructor(e,data){
  this.e=e
  this.plan=data.cfg.boxue
  this.rooms=this.plan.rooms
  this.banks=this.plan.banks
  this.active=new Uint8Array(this.rooms.length)
  this.last=new T.Vector3(1e6,1e6,1e6)
  const far=new Map()
  for(const {o,g} of e.directory)if(g.module==='boxue-far')far.set(g.name.split(' 远窗')[0],o)
  this.parts=e.directory.filter(r=>r.g.module==='boxue').map(({o,g})=>({
    o,box:g.geo.boundingBox,far:far.get(g.name.split(' 教学空间')[0]),stair:g.name.includes('折返楼梯')
  }))
  const total=[0,0,0,0]
  for(const b of this.banks)total[b[11]]+=b[6]*b[7]
  this.desks=data.classFurniture.map((geo,i)=>{
   const o=fixed(new T.InstancedMesh(geo,e.mats[0],total[i]))
   o.name=['阶梯课桌','研讨课桌','自习桌椅','报告厅桌椅'][i]
   e.sc.add(o)
   return o
  })
 }
 update(p,force){
  // CampusView can reset visibility after a quality/season change. Also
  // refresh on every stair landing, independent of the outdoor update stride.
  const e=this.e
  if(!force&&this.last.distanceToSquared(p)<.38*.38)return
  this.last.copy(p)
  let changed=false,near=false
  for(const {o,box,far,stair} of this.parts){
   const dz=band(p.z,box.min.z,box.max.z)
   const render=dz<(stair?3.3:4.95)&&box.distanceToPoint(p)<(stair?32:e.q===0?38:54)
   if(render!==o.visible||far&&far.visible===render)changed=true
   o.visible=render
   if(far)far.visible=!render
   near||=render
  }
  if(changed)e.sight.invalidate()
  this.near=near
  if(near&&!this.signs)this.signs=makeSigns(e,this.plan.signs)
  // Never scan the seat instances while walking around campus. Change the
  // four matrices only when entering or leaving the vicinity of a room.
  if(!near&&!this.populated)return
  const {terrain,floor,storey}=this.plan
  const radius=e.q===0?10:16
  let upload=false
  for(let i=0;i<this.rooms.length;i++){
   const r=this.rooms[i]
   if(!r.seats)continue
   const [l,b,u,v]=r.rect,dz=p.z-(terrain+floor+(r.level-1)*storey)
   const dx=band(p.x,l,u),dy=band(p.y,b,v)
   const show=near&&dz>-.54&&dz<storey+.53&&dx*dx+dy*dy<radius*radius?1:0
   if(show!==this.active[i]){this.active[i]=show;upload=true}
  }
  if(!upload)return
  this.populated=false
  for(const m of this.desks)m.count=0
  const transform=new T.Matrix4()
  for(const [id,x,y,z,c,s,n,k,pitch,stride,rise,type] of this.banks){
   if(!this.active[id])continue
   const mesh=this.desks[type]
   for(let j=0;j<k;j++){
    const u=x-j*stride*s,v=y+j*stride*c,h=z+(j>>1)*rise
    for(let i=0;i<n;i++){
     transform.set(c,-s,0,u+i*pitch*c, s,c,0,v+i*pitch*s, 0,0,1,h, 0,0,0,1)
     mesh.setMatrixAt(mesh.count++,transform)
    }
   }
  }
  for(const m of this.desks){
   m.visible=m.count!==0
   if(!m.visible)continue
   this.populated=true
   m.instanceMatrix.clearUpdateRanges()
   m.instanceMatrix.addUpdateRange(0,16*m.count)
   m.instanceMatrix.needsUpdate=true
  }
 }
 draw(camera){
  if(this.near&&camera===this.e.eye)this.e.r.render(this.signs,camera)
 }
}
