// Sika body: two continuous anatomical sculpts, independent grizzle and spots.
// Source metres, +X rostral, +Z dorsal. The eight deer share six buffers.
import * as T from '../campus/vendor/three.module.js'
import {TAU,cos,sin,smooth,rand} from './kit.js'

function bytes(s){
 const s0=atob(s),a=new Uint8Array(s0.length)
 for(let i=0;i<s0.length;i++)a[i]=s0.charCodeAt(i)
 return a
}
function tile(a,w,h,repeat){
 const map=new T.DataTexture(a,w,h)
 map.generateMipmaps=true;map.needsUpdate=true
 if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4
 return map
}
export function guardHair(fibres){
 const tex=tile(bytes(fibres),512,512,true)
 tex.name='sika / guard hairs & undercoat'
 return tex
}
export function rosettes(){
 // Four different hand-directed fields. Sample one per flank. The nearest
 // row follows the spine, breaking into loose clusters over the haunches.
 const w=1024,h=512,buf=new Uint8Array(w*h*4)
 for(let c=0;c<4;c++){
  const r=rand(19090+c*33497)
  function dab(x,y,rx,ry,gain){
   const px=(x+.68)/1.24*w,py=(y+.23)/.652*h
   const u=rx*w/1.24,v=ry*h/.652
   const a=r()*TAU,b=r()*TAU,skew=(r()-.5)*.38
   for(let j=Math.max(0,Math.floor(py-v*1.68));j<=Math.min(h-1,py+v*1.68);j++)
    for(let i=Math.max(0,Math.floor(px-u*1.68));i<=Math.min(w-1,px+u*1.68);i++){
     const dz=(j-py)/v,dx=(i-px)/u+skew*dz
     const d=Math.sqrt(dx*dx+dz*dz)+.087*sin(4*dz+a+3*dx)+.098*sin(2*dz+b-4*dx)+.071*sin(9*dz+a+2*dx)
     const value=1-smooth(.45,1.23,d)
     const k=(j*w+i)*4+c
     buf[k]=Math.max(buf[k],Math.round(255*gain*value))
    }
  }
  for(const [ym,x1,x2,n,jitter,rx,ry,gain] of [
   [.308,-.494,.332,14,.018,.019,.011,.90],
   [.235,-.549,.358,14,.038,.021,.016,.91],
   [.163,-.563,.377,13,.044,.022,.017,.93],
   [.097,-.508,.299,11,.043,.022,.018,.89],
   [.024,-.488,.173,9,.043,.018,.015,.81],
   [-.046,-.435,.127,7,.033,.017,.012,.71],
   [-.102,-.419,-.21,4,.014,.013,.010,.53]]){
   const step=(x2-x1)/n
   for(let j=0;j<n;j++){
    const x=x1+(j+.5+.654*(r()-.5))*step
    const s=.58+.77*r()
    const y=ym+(r()-.5)*jitter*1.35+.019*sin((x+.189)*7)+.019*smooth(-.04,.37,x)
    if(r()>.95&&ym<.14)continue
    dab(x,y,rx*s,ry*(.61+.39*s),gain*(.71+.28*r()))
    if(r()<.109)dab(x+.022,y+.013,.010*s,.009,.59)
   }
  }
 }
 const map=tile(buf,w,h,false);map.name='sika / four flank patterns'
 return map
}

export function sikaBody(low,lod,shapes){
 const [n,str]=shapes[+low][lod],raw=bytes(str),b=new DataView(raw.buffer)
 const face=new Uint16Array(raw.buffer,10*n)
 const tips=[10600,600,0][lod],capacity=n+1536+3*tips
 const pos=new Float32Array(3*capacity),nor=new Float32Array(3*capacity)
 const part=new Float32Array(4*capacity)
 const faces=new Uint16Array(face.length+3*tips+9600)
 faces.set(face)
 let count=n,ix=face.length
 for(let i=0;i<n;i++){
  const j=i*10
  for(let d=0;d<3;d++){
   pos[3*i+d]=b.getInt16(j+2*d,true)*.00005
   nor[3*i+d]=b.getInt8(j+6+d)/127
  }
  part[4*i]=1;part[4*i+1]=raw[j+9]/255
 }
 // Split tapered hoof capsules; rear dewclaws have their own contact edge.
 // Rings, in order: height, forward offset, lateral offset, two half axes.
 function loft(rows,id,steps){
  const first=count
  for(let j=0;j<rows.length;j++){
   const [z,x,y,rx,ry]=rows[j]
   const prev=rows[Math.max(0,j-1)],next=rows[Math.min(rows.length-1,j+1)]
   const span=next[0]-prev[0]
   for(let i=0;i<steps;i++){
    const a=TAU*i/steps,X=cos(a),Y=sin(a)
    const nx=X/rx,ny=Y/ry
    const nz=-(nx*(next[1]-prev[1]+(next[3]-prev[3])*X)+ny*(next[2]-prev[2]+(next[4]-prev[4])*Y))/span
    const inv=1/Math.hypot(nx,ny,nz)
    pos.set([x+X*rx,y+Y*ry,z],3*count)
    nor.set([nx*inv,ny*inv,nz*inv],3*count)
    part.set([id,id===2?.9:1,X,Y],4*count)
    if(j){
     const k=i===steps-1?count+1-steps:count+1
     faces.set([count-steps,k-steps,count,k-steps,k,count],ix);ix+=6
    }
    count++
   }
  }
  for(let j=1;j<steps-1;j++){
   faces.set([first,first+j+1,first+j,count-steps,count-steps+j,count-steps+j+1],ix);ix+=6
  }
 }
 for(const side of [-1,1])for(const back of [false,true]){
  const x=back?-.452:.368,y=(back?.14:.119)*side
  for(const claw of [-1,1]){
   const at=(dx,dy,z,w,h)=>[z,x+dx,y+dy*claw,w,h]
   loft([at(.008,.014,-.001,.035,.013),at(.011,.015,.004,.043,.016),
    at(.013,.015,.014,.043,.015),at(.009,.014,.027,.039,.014),
    at(.003,.012,.041,.032,.013),at(-.006,.011,.052,.025,.013),
    at(-.009,.009,.061,.016,.01)],2,[12,8,6][lod])
   if(lod<2)loft([at(-.051,.014,.075,.002,.003),at(-.045,.013,.081,.006,.006),
     at(-.042,.012,.091,.009,.009),at(-.035,.012,.103,.009,.009)],2,7)
  }
 }
 loft([[.817,-.672,.006,.001,.002],[.836,-.671,.006,.017,.022],
   [.896,-.665,.003,.029,.044],[.96,-.639,.002,.043,.052],
   [1.004,-.601,0,.046,.045],[1.031,-.557,0,.038,.036],
   [1.049,-.526,0,.006,.014]],3,[20,12,7][lod])
 // Rooted, tapered tufts. Distribution follows the projected anatomy.
 // Pigment is evaluated in bind space so the fringe matches the body.
 const r=rand((low?497:310)+lod)
 for(let i=0;i<tips;i++){
  const j=3*Math.floor(r()*n)
  const x=pos[j],y=pos[j+1],z=pos[j+2]
  const throat=low?x>.553:z>1.095
  if(!throat&&z<.51&&r()<.83)continue
  const nx=nor[j],ny=nor[j+1],nz=nor[j+2]
  const fuzz=r()
  const tx=(throat?(low?-.464:-.56):-.81)+(r()-.5)*.42
  const ty=(r()-.5)*.62
  const tz=(throat?(low?.81:-.842):z<.72?-1:-.56)+(r()-.5)*.57
  const projection=nx*tx+ny*ty+nz*tz
  const dx=tx-projection*nx,dy=ty-projection*ny,dz=tz-projection*nz
  const g=Math.sqrt(dx*dx+dy*dy+dz*dz)
  if(g<.12)continue
  const leg=!throat&&z<.57
  const width=(.00025+.00068*fuzz)*(leg?.49:1)/g
  const rise=(.0011+.0045*fuzz*fuzz)*(throat?1.54:leg?.37:.87)
  const len=(.004+.012*r())*(throat?1.32:leg?.57:1)/g
  const wx=(ny*dz-nz*dy)*width,wy=(nz*dx-nx*dz)*width,wz=(nx*dy-ny*dx)*width
  const tint=.736+r()*.55
  for(let t=-1;t<=1;t++){
   const h=t===0?rise:-.00029,a=t===0?len:0
   pos.set([x+nx*h+dx*a+wx*t,y+ny*h+dy*a+wy*t,z+nz*h+dz*a+wz*t],count*3)
   nor.set([nx,ny,nz],count*3)
   part.set([4,part[4*(j/3)+1],tint,t===0?1:0],count*4)
   faces[ix++]=count++
  }
 }
 if(ix>faces.length||count>capacity)throw Error('鹿园网格溢出')
 const g=new T.BufferGeometry()
 const att=(name,a,s)=>g.setAttribute(name,new T.BufferAttribute(a.subarray(0,count*s),s))
 att('position',pos,3);att('normal',nor,3);att('detail',part,4)
 g.setIndex(new T.BufferAttribute(faces.subarray(0,ix),1))
 return g
}
