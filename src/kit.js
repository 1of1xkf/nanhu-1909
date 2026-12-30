// Metric mesh construction kit for the articulated vehicles, bags and street props.
// Axes: rider's right, front, up. Materials with negative or zero slot use sRGB.
import * as T from '../campus/vendor/three.module.js'
export const PI=Math.PI, TAU=2*PI
export const {sin,cos,atan2,hypot,sqrt,abs,min,max}=Math
export const sat=t=>Math.max(0,Math.min(1,t)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,t)=>a+(b-a)*t, lerp=mix
export const sm=t=>(t=sat(t),t*t*(3-2*t)), smooth=(a,b,x)=>sm((x-a)/(b-a)), damp=(x,y,k,dt)=>mix(x,y,1-Math.exp(-k*dt))
export const wrap=x=>x-TAU*Math.floor((x+PI)/TAU), turn=(f,g,t)=>f+wrap(g-f)*sat(t)
export const sq=x=>x*x
export function rand(seed=1){let a=seed|0;return ()=>((a=(Math.imul(a,1664525)+1013904223)|0)>>>0)/4294967296}
export const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),mat4=()=>new T.Matrix4()
export const xyz=(x,y,z)=>[x,y,z],pt=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const plus=(a,b)=>a.map((v,i)=>v+b[i]), minus=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s)
export const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
export const norm=a=>mul(a,1/(hypot(...a)||1))
export function srgb(c){
 if(Array.isArray(c))return c
 if(typeof c==='string')c=parseInt(c.replace('#',''),16)
 return [(c>>16)/255,(c>>8&255)/255,(c&255)/255]
}
export const offset=(p,r=0,f=0,h=0)=>[p.x+r*cos(p.yaw)+f*sin(p.yaw),p.y+f*cos(p.yaw)-r*sin(p.yaw),p.z+h]
export const unoffset=(p,x,y)=>[(x-p.x)*cos(p.yaw)-(y-p.y)*sin(p.yaw),(y-p.y)*cos(p.yaw)+(x-p.x)*sin(p.yaw)]
export const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
export const euler=(rx=0,ry=0,rz=0)=>new T.Euler(rx,ry,rz,'ZXY')
export const rot=(rx=0,ry=0,rz=0)=>new T.Matrix4().makeRotationFromEuler(euler(rx,ry,rz))
export function pivot(base,i,origin,rx=0,ry=0,rz=0){
 const r=rot(rx,ry,rz)
 const [x,y,z]=origin,e=r.elements
 r.setPosition(x-e[0]*x-e[4]*y-e[8]*z,y-e[1]*x-e[5]*y-e[9]*z,z-e[2]*x-e[6]*y-e[10]*z)
 if(i)base.copy(i).multiply(r);else base.copy(r)
 return base
}
export function positionMatrix(a,x,y,z,yaw=0,pitch=0,bank=0,scale=1){
 a.makeRotationFromEuler(euler(pitch,bank,-yaw))
 if(scale!==1)a.scale(v3(scale,scale,scale))
 return a.setPosition(x,y,z)
}
// "slot" selects a cloth or painted panel colour in the actor palette.
// 10 body, 11 contrast, 12 trim, 13 bag, 14 reflective, 15 rubber, 16 glass,
// 17 headlight, 18 tail lamp, 19 brake lamp, 20 print, 21 instrument, 22 unlit.
export class Kit {
 constructor(){this.p=[];this.n=[];this.color=[];this.meta=[];this.joints=[];this.weights=[];this.index=[];this.b=0;this.slot=0;this.detail=1;this.xform=null}
 bone(b=0){this.b=b;return this}
 material(i=0){this.slot=i;return this}
 at(transform){this.xform=transform;return this}
 vert(p,n,c,uv=[0,0],slot=this.slot,b=this.b,w=null){
  const i=this.p.length/3
  if(this.xform){
    p=v3(...p).applyMatrix4(this.xform).toArray()
    n=v3(...n).transformDirection(this.xform).toArray()
  }
  this.p.push(...p);this.n.push(...n);this.color.push(...srgb(c))
  this.meta.push(uv[0],uv[1],slot)
  if(typeof b==='number')this.joints.push(b,0,0,0)
  else this.joints.push(...b)
  if(w)this.weights.push(...w);else this.weights.push(1,0,0,0)
  return i
 }
 tri(a,b,c){this.index.push(a,b,c)}
 quad(a,b,c,d){this.index.push(a,b,d,b,c,d)}
 panel(a,b,c,d,col,slot=this.slot,uv=[0,0,1,1]){
  const n=norm(cross(minus(b,a),minus(d,a))),[u,v,x,y]=uv
  this.quad(this.vert(a,n,col,[u,y],slot),this.vert(b,n,col,[x,y],slot),this.vert(c,n,col,[x,v],slot),this.vert(d,n,col,[u,v],slot))
  return this
 }
 // Box with a true rounded bevel. Face tessellation is limited to the edges.
 box(center,size,c,r=0,slot=this.slot){
  const half=mul(size,.5),s=half.map(h=>Math.max(.00001,h-r))
  r=Math.min(...half,r)
  const div=r>.0001?3:1
  for(let k=0;k<3;k++)for(const sign of [-1,1]){
   const i=(k+1)%3,j=(k+2)%3,base=this.p.length/3
   for(let y=0;y<=div;y++)for(let x=0;x<=div;x++){
    const v=[0,0,0];v[k]=half[k]*sign
    const comp=(t,g)=>t===0?-half[g]:t===div?half[g]:t===1?-s[g]:s[g]
    v[i]=comp(x,i)*sign;v[j]=comp(y,j)
    let pos=v,n=[0,0,0];n[k]=sign
    if(div>1){
     const inner=v.map((a,h)=>clamp(a,-s[h],s[h]))
     n=norm(minus(v,inner));pos=plus(inner,mul(n,r))
    }
    this.vert(plus(center,pos),n,c,[x/div,1-y/div],slot)
    if(x&&y){
     const a=base+(y-1)*(div+1)+x-1
     this.quad(a,a+1,a+div+2,a+div+1)
    }
   }
  }
  return this
 }
 ball(center,rad,c,N=10,M=7,slot=this.slot){
  const r=typeof rad==='number'?[rad,rad,rad]:rad
  let base=this.p.length/3
  for(let j=0;j<=M;j++){
   const th=(j/M-.5)*PI
   for(let i=0;i<N;i++){
    const a=i*TAU/N,x=cos(a)*cos(th),y=sin(a)*cos(th),z=sin(th)
    this.vert(plus(center,[r[0]*x,r[1]*y,r[2]*z]),norm([x/r[0],y/r[1],z/r[2]]),c,[i/N,1-j/M],slot)
    if(j){
     const k=base+(j-1)*N+i,l=base+(j-1)*N+(i+1)%N
     this.quad(k,l,l+N,k+N)
    }
   }
  }
  return this
 }
 rod(a,b,r,c,N=8,r2=r,slot=this.slot,caps=true){
  const d=minus(b,a),len=hypot(...d)
  if(len<1e-7)return this
  const z=mul(d,1/len),x=norm(cross(abs(z[2])<.87?[0,0,1]:[0,1,0],z)),y=cross(z,x)
  const base=this.p.length/3
  for(let i=0;i<N;i++){
   const t=TAU*i/N,n=plus(mul(x,cos(t)),mul(y,sin(t))),normal=norm(plus(n,mul(z,(r-r2)/len)))
   const v=plus(a,mul(n,r)),w=plus(b,mul(n,r2))
   this.vert(v,normal,c,[i/N,1],slot);this.vert(w,normal,c,[i/N,0],slot)
   if(caps){this.vert(v,mul(z,-1),c,[0,0],slot);this.vert(w,z,c,[0,0],slot)}
  }
  for(let i=0;i<N;i++){
   const j=base+i*(caps?4:2),k=base+(i+1)%N*(caps?4:2)
   this.quad(j,k,k+1,j+1)
   if(caps&&i&&i<N-1){this.tri(base+2,k+2,j+2);this.tri(base+3,j+3,k+3)}
  }
  return this
 }
 line(path,r,c,N=7,slot=this.slot){
  const pts=path
  let prev=null,base=this.p.length/3
  for(let j=0;j<pts.length;j++){
   const u=pts[j],z=norm(minus(pts[min(j+1,pts.length-1)],pts[max(0,j-1)]))
   const x=norm(cross(prev||(abs(z[2])<.85?[0,0,1]:[0,1,0]),z)),y=cross(z,x)
   prev=y
   for(let i=0;i<N;i++){
    const a=i/N*TAU,n=plus(mul(x,cos(a)),mul(y,sin(a)))
    this.vert(plus(u,mul(n,Array.isArray(r)?r[j]:r)),n,c,[i/N,j/(pts.length-1)],slot)
    if(j){
     const p=base+(j-1)*N+i,q=base+(j-1)*N+(i+1)%N
     this.quad(p,q,q+N,p+N)
    }
   }
  }
  return this
 }
 ring(center,axis,R,r,c,N=28,M=7,slot=this.slot,start=0,end=TAU){
  const z=norm(axis),x=norm(cross(abs(z[2])<.8?[0,0,1]:[0,1,0],z)),y=cross(z,x)
  const base=this.p.length/3
  for(let j=0;j<=N;j++){
   const t=mix(start,end,j/N),n=plus(mul(x,cos(t)),mul(y,sin(t)))
   for(let i=0;i<M;i++){
    const a=TAU*i/M,dir=plus(mul(n,cos(a)),mul(z,sin(a)))
    this.vert(plus(center,plus(mul(n,R),mul(dir,r))),dir,c,[j/N,i/M],slot)
    const p=base+j*M+i,q=base+j*M+(i+1)%M
    if(j)this.quad(p-M,p,q,q-M)
   }
  }
  return this
 }
 // Solid surface through section rings. Use numbered rows for bodywork and fabric.
 loft(rows,c,N=24,slot=this.slot,exponent=1,axis=2){
  const base=this.p.length/3,ps=[]
  const power=a=>Math.sign(a)*Math.pow(abs(a),exponent)
  for(const [x,y,z,rx,ry] of rows){
   let ring=[]
   for(let i=0;i<N;i++){
    const a=i*TAU/N,dx=power(cos(a))*rx,dy=power(sin(a))*ry
    ring.push(axis===2?[x+dx,y+dy,z]:axis===1?[x+dx,y,z-dy]:[x,y+dx,z+dy])
   }
   ps.push(ring)
  }
  for(let j=0;j<ps.length;j++)for(let i=0;i<N;i++){
   const u=ps[j],dx=minus(u[(i+1)%N],u[(i+N-1)%N]),dy=minus(ps[min(j+1,ps.length-1)][i],ps[max(j-1,0)][i])
   this.vert(u[i],norm(cross(dx,dy)),typeof c==='function'?c(i,j):c,[i/N,j/(rows.length-1)],slot)
   if(j){
    const p=base+j*N+i,q=base+j*N+(i+1)%N
    this.quad(p-N,q-N,q,p)
   }
  }
  return this
 }
 geometry(){
  const g=new T.InstancedBufferGeometry()
  const put=(key,arr,n)=>g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
  put('position',this.p,3);put('normal',this.n,3);put('tint',this.color,3)
  put('art',this.meta,3)
  g.setAttribute('bones',new T.Uint8BufferAttribute(this.joints,4))
  g.setAttribute('influence',new T.Uint8BufferAttribute(this.weights.map(x=>Math.round(x*255)),4,true))
  g.setIndex(this.index);g.instanceCount=0
  return g
 }
}
