// Follow the renderer's spatial bins. Its normal grass cut-off (48 m on
// balanced) still applies. Keep the real petals at eye level and for photos.
export function daisyBatches(view){
 const near=view.forest?.find(r=>r.o.name==='不显山·黄花')
 const far=view.forest?.find(r=>r.o.name==='不显山·黄花远景')
 if(!near||!far)return
 const a=near.coords,b=new Float32Array(a.length),d=new Float32Array(a.length)
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
 for(let j=0;j<a.length;j+=8){
  x0=Math.min(x0,a[j]);x1=Math.max(x1,a[j])
  y0=Math.min(y0,a[j+1]);y1=Math.max(y1,a[j+1])
  z0=Math.min(z0,a[j+2]);z1=Math.max(z1,a[j+2])
 }
 const empty=b.subarray(0,0)
 near.coords=far.coords=empty
 let quality=-1,px=0,py=0,pz=0
 return c=>{
  const [x,y,z]=c.pos
  if(x<x0-83||x>x1+83||y<y0-83||y>y1+83||z<z0-83||z>z1+83){
   if(quality!==-1){near.coords=far.coords=empty;quality=-1}
   return
  }
  if(quality===view.q&&(px-x)**2+(py-y)**2+(pz-z)**2<4)return
  px=x;py=y;pz=z;quality=view.q
  const radius=quality===2?21:quality===1?12.5:10.2
  let n=0,m=0
  for(let j=0;j<a.length;j+=8){
   const l=(a[j]-x)**2+(a[j+1]-y)**2+(a[j+2]-z)**2
   if(l<radius*radius){for(let i=0;i<8;i++)b[n++]=a[j+i]}
   else{for(let i=0;i<8;i++)d[m++]=a[j+i]}
  }
  near.coords=b.subarray(0,n)
  far.coords=d.subarray(0,m)
 }
}
