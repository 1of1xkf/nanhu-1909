// A single, wide rear feed supplies the left, right and centre convex optics.
// It is updated only from the driver's seat. No framebuffer readback.
import * as T from '../campus/vendor/three.module.js'
import {mat4,offset,v3,sin,cos,abs,PI,TAU,min,max,plus,minus,norm,cross} from './kit.js'
export class Mirrors{
 constructor(e){
  this.e=e;this.enabled=false;this.request=false
  this.cam=new T.PerspectiveCamera(61,2.25,.085,6200)
  this.cam.up.set(0,0,1)
  this.last=-100;this.owner=null;this.captures=0
  e.u.behind={value:null};e.u.hasMirror={value:0}
 }
 prepare(s,menu){
  const v=s.vehicle
  this.enabled=!!(v&&s.cam.first&&!s.cam.flying&&!s.transition&&!menu&&
   (s.mode==='drive'||s.mode==='ride'&&v.type==='ebike'))
  if(!this.enabled){
   this.request=false;this.owner=null
   this.e.u.hasMirror.value=0
   return false
  }
  const e=this.e
  const period=1/[9,17,24][e.q]
  this.request=s.time>this.last+period-.0001||v!==this.owner||this.q!==e.q||
     s.time<this.last||Math.abs(v.yaw-this.heading)>.086
  if(!this.request)return false
  this.owner=v;this.q=e.q;this.last=s.time;this.heading=v.yaw
  const h=[96,160,224][e.q]
  if(!this.lens||this.lens.height!==h){
   this.lens?.dispose()
   this.lens=new T.WebGLRenderTarget(h*2.25,h,{depthBuffer:true,stencilBuffer:false})
  }
  const p=offset(v,0,-v.hl-.144,v.bike?1.247:v.type==='car'?1.194:1.756)
  const eye=this.cam
  eye.position.set(p[0],p[1],p[2]+v.groundZ-v.z-v.pitch*v.hl)
  const y=v.yaw+(v.bike?v.steer*.27:0)
  eye.lookAt(p[0]-sin(y),p[1]-cos(y),eye.position.z-.109-v.pitch)
  eye.updateMatrixWorld()
  return true
 }
 draw(renderScene){
  if(!this.request)return
  const e=this.e,u=e.u
  let lake=u.isLake.value,polish=u.polish.value
  u.isLake.value=0;u.polish.value=0
  this.request=false
  u.hasMirror.value=0;u.behind.value=null
  try{
   renderScene(this.cam,this.lens)
   e.actors.draw(this.cam)
   this.captures++
  }finally{
   u.isLake.value=lake;u.polish.value=polish
   u.behind.value=this.lens.texture;u.hasMirror.value=1
  }
 }
}
const signed=(x,k)=>Math.sign(x)*Math.pow(abs(x),k)
// Rounded lens, rubber lip, backing and shell. Local X and Z are screen
// coordinates on the reflective surface; tags 34/35/36 identify optics.
export function mirror(g,c,width,height,yaw,pitch,which,k=.65,depth=.032,body=0x222a2e,slot=15){
 const u=[cos(yaw),sin(yaw),0],v=[-sin(yaw)*sin(pitch),cos(yaw)*sin(pitch),cos(pitch)]
 const n=norm(cross(u,v))
 const pos=(x,y,z)=>c.map((p,i)=>p+x*width*u[i]/2+y*height*v[i]/2+n[i]*z)
 const shade=0x8a9da5,black=0x1b2022
 const N=24,center=g.vert(pos(0,0,.0018),n,shade,[.5,.5],34+which)
 function ring(size,z,col,tag,prev=-1,flat=false){
  const start=g.p.length/3
  for(let i=0;i<N;i++){
   const r=i*TAU/N,x=signed(cos(r),k),y=signed(sin(r),k)
   const normal=flat?n:norm(n.map((j,l)=>j*.28+u[l]*x+v[l]*y))
   g.vert(pos(x*size,y*size,z),normal,col,[x*.5+.5,y*.5+.5],tag)
   let j=(i+1)%N
   if(prev===-2)g.tri(center,start+i,start+j)
   else if(prev>=0)g.quad(prev+i,start+i,start+j,prev+j)
  }
  return start
 }
 ring(1,0,shade,34+which,-2,true)
 const lip=ring(.997,-.0007,black,15,-1,true)
 const edge=ring(1.073,.0028,black,15,lip,true)
 ring(1.102,-.005,black,15,edge)
 let back=ring(1.102,-.005,body,slot)
 back=ring(1.074,-depth*.51,body,slot,back)
 back=ring(.849,-depth*.866,body,slot,back)
 back=ring(.428,-depth,body,slot,back)
 ring(.001,-depth,body,slot,back,true)
}
