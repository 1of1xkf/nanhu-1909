// Project just the potential polished floor receivers onto the reflection
// texture. Keep the original world-to-UV matrix and texel density. This
// computes a conservative scissor, never a substitute surface or baked image.
const {min,max,abs,floor,ceil}=Math
function tiles(geo,polished){
 const a=geo.index?.array,p=geo.attributes.position?.array,s=geo.attributes.site?.array
 if(!a||!s||!p)return
 const rows=[]
 for(let j=0;j<a.length;j+=3){
  const v=a[j],u=a[j+1],t=a[j+2]
  if(!polished[(s[t]+.5)&4095]&&!polished[(s[u]+.5)&4095]&&!polished[(s[v]+.5)&4095])continue
  const i=v*3,b=u*3,k=t*3
  const x=p[i],y=p[i+1],z=p[i+2],l=p[b],r=p[b+1],d=p[b+2],h=p[k],w=p[k+1],f=p[k+2]
  // Campus surface.glsl computes its geometric normal from derivatives
  // of the world position. Its floor-reflection cutoff is n.z > .987.
  const dx=(r-y)*(f-z)-(d-z)*(w-y),dy=(d-z)*(h-x)-(l-x)*(f-z)
  const dz=(l-x)*(w-y)-(r-y)*(h-x)
  if(dx*dx+dy*dy>dz*dz*.104)continue
  const lz=min(z,d,f)-.037,hz=max(z,d,f)+.037
  const x0=min(x,l,h)-.007,x1=max(x,l,h)+.007
  const y0=min(y,r,w)-.007,y1=max(y,r,w)+.007
  const n=rows.length
  if(n>=6&&rows[n-6]===lz&&rows[n-5]===hz&&rows[n-4]===x0&&rows[n-3]===y0&&rows[n-2]===x1&&rows[n-1]===y1)continue
  rows.push(lz,hz,x0,y0,x1,y1)
 }
 return rows.length?new Float64Array(rows):null
}
// Clip a convex polygon in homogeneous space. Retain the portion in
// front of the eye even when a floor crosses the reflected camera.
function clip(a,b,n,dim,sign){
 let count=0
 let k=(n-1)*3,prev=a[k+2]+sign*a[k+dim]
 for(let i=0;i<n*3;i+=3){
  const d=a[i+2]+sign*a[i+dim]
  if((d>=0)!==(prev>=0)){
   const t=prev/(prev-d)
   for(let z=0;z<3;z++)b[count++]=a[k+z]+(a[i+z]-a[k+z])*t
  }
  if(d>=0){b[count++]=a[i];b[count++]=a[i+1];b[count++]=a[i+2]}
  k=i;prev=d
 }
 return count/3
}
export class PolishFootprint{
 constructor(e){
  this.e=e;this.blocks=[]
  this.a=new Float64Array(42);this.b=new Float64Array(42)
  this.active=true;this.ratio=1;this.skipped=0;this.calls=0
  const pal=e.u.pal.value.image
  if(!pal?.data)return
  const polished=new Uint8Array(pal.width)
  for(let i=0;i<pal.width;i++)polished[i]=Math.round(pal.data[(pal.width*2+i)*4+1])===9?1:0
  for(const {o,g} of e.directory){
   const rows=tiles(g.geo,polished)
   if(!rows)continue
   if(o.isInstancedMesh||g.flow){this.blocks.length=0;return}
   this.blocks.push({box:g.geo.boundingBox,rows})
  }
 }
 bounds(cam,target,lens,low){
  const e=this.e,z=e.u.lakeZ.value,eye=e.eye.position
  if(!this.active||!this.blocks.length||e.u.polish.value<.5)return -1
  this.calls++
  const m=e.u.lakeVP.value.elements,a=this.a,b=this.b
  let left=1,bottom=1,right=-1,top=-1
  const X=m[8]*z+m[12],Y=m[9]*z+m[13],W=m[11]*z+m[15]
  for(const {box,rows:r} of this.blocks){
   if(z<box.min.z-.04||z>box.max.z+.04||box.distanceToPoint(eye)>71)continue
   for(let j=0;j<r.length;j+=6){
    if(z<r[j]||z>r[j+1]||r[j+2]>eye.x+71||r[j+4]<eye.x-71||r[j+3]>eye.y+71||r[j+5]<eye.y-71)continue
    for(let k=0;k<4;k++){
     const x=r[j+(k===0||k===3?2:4)],y=r[j+(k<2?3:5)],i=k*3
     a[i]=m[0]*x+m[4]*y+X
     a[i+1]=m[1]*x+m[5]*y+Y
     a[i+2]=m[3]*x+m[7]*y+W
    }
    let n=clip(a,b,4,0,1)
    if(n)n=clip(b,a,n,0,-1)
    if(n)n=clip(a,b,n,1,1)
    if(n)n=clip(b,a,n,1,-1)
    for(let i=0;i<3*n;i+=3){
     if(a[i+2]<.0001)return -1
     const x=a[i]/a[i+2],y=a[i+1]/a[i+2]
     left=min(left,x);right=max(right,x);bottom=min(bottom,y);top=max(top,y)
    }
   }
  }
  if(right<left||top<bottom){
   this.skipped++;this.ratio=0
   return 0
  }
  // Include the widest normal offset and scatter taps, plus three texels.
  const w=target.width,h=target.height
  const l=max(0,floor((.5+.5*left-.022)*w)-3),r=min(w,ceil((.5+.5*right+.022)*w)+3)
  const d=max(low,floor((.5+.5*bottom-.041)*h)-3),t=min(h,ceil((.5+.5*top+.041)*h)+3)
  if(r-l<2||t-d<2)return -1
  this.ratio=(r-l)*(t-d)/w/h
  target.scissor.set(l,d,r-l,t-d)
  const q=lens.copy(cam.projectionMatrix).elements
  q[0]*=w/(r-l);q[5]*=h/(t-d)
  q[8]=(q[8]*w+l+r-w)/(r-l);q[9]=(q[9]*h+d+t-h)/(t-d)
  return 1
 }
}
