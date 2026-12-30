// Convex support of the existing NPC skin. No LOD, mesh, rig, texture or
// animation changes. A vertex blended from positive weights cannot escape
// the union's axis-aligned bounding box. Cache disjoint bind boxes, one per
// influencing joint, then transform them once per visible instance and pose.
const abs=Math.abs
function envelope(geo){
 const v=geo.attributes.position.array,id=geo.attributes.bones.array,w=geo.attributes.influence.array
 const bounds=[]
 for(let i=0,j=0;i<v.length;i+=3,j+=4){
  for(let u=j;u<j+4;u++){
   if(!w[u])continue
   const joint=id[u]
   const m=bounds[joint]??=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
   for(let k=0;k<3;k++){
    const q=v[i+k]
    m[k]=Math.min(m[k],q);m[3+k]=Math.max(m[3+k],q)
   }
  }
 }
 const templates=[]
 bounds.forEach((m,i)=>{
  // Reach of the original actor vertex shader's facial expression,
  // body variety and captured finger-to-palm motion in bind space.
  const pad=i===9||i===15?.157:.026
  templates.push(16*i,(m[3]+m[0])*.5,(m[4]+m[1])*.5,(m[5]+m[2])*.5,
    (m[3]-m[0])*.5+pad,(m[4]-m[1])*.5+pad,(m[5]-m[2])*.5+pad)
 })
 return new Float32Array(templates)
}
export function updateBounds(b,stride){
 const boxes=b.bindBoxes??=envelope(b.geo)
 const buf=b.atlas.tex.image.data
 if(!b.clipBox||b.clipBox.length<b.count*6)b.clipBox=new Float32Array(b.queue.length*6)
 const a=b.clipBox
 for(let i=0,j=0;i<b.count;i++,j+=6){
  const row=b.queue[i]*stride
  let x=Infinity,y=Infinity,z=Infinity,u=-Infinity,v=-Infinity,w=-Infinity
  for(let k=0;k<boxes.length;k+=7){
   const h=row+boxes[k],cx=boxes[k+1],cy=boxes[k+2],cz=boxes[k+3]
   const dx=boxes[k+4],dy=boxes[k+5],dz=boxes[k+6]
   const px=buf[h]*cx+buf[h+4]*cy+buf[h+8]*cz+buf[h+12]
   const py=buf[h+1]*cx+buf[h+5]*cy+buf[h+9]*cz+buf[h+13]
   const pz=buf[h+2]*cx+buf[h+6]*cy+buf[h+10]*cz+buf[h+14]
   const rx=abs(buf[h])*dx+abs(buf[h+4])*dy+abs(buf[h+8])*dz
   const ry=abs(buf[h+1])*dx+abs(buf[h+5])*dy+abs(buf[h+9])*dz
   const rz=abs(buf[h+2])*dx+abs(buf[h+6])*dy+abs(buf[h+10])*dz
   x=Math.min(x,px-rx);y=Math.min(y,py-ry);z=Math.min(z,pz-rz)
   u=Math.max(u,px+rx);v=Math.max(v,py+ry);w=Math.max(w,pz+rz)
  }
  a[j]=x;a[j+1]=y;a[j+2]=z;a[j+3]=u;a[j+4]=v;a[j+5]=w
 }
}
export function inView(a,i,planes,floor){
 if(a[i+5]<floor)return false
 for(let k=0;k<6;k++){
  const p=planes[k],{x,y,z}=p.normal
  if(x*a[i+(x<0?0:3)]+y*a[i+(y<0?1:4)]+z*a[i+(z<0?2:5)]+p.constant<-.005)return false
 }
 return true
}
