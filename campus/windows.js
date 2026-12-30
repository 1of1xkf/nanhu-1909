import * as T from './vendor/three.module.js'

// Opaque exterior glass only. Door leaves and actual interiors continue to be
// drawn by the existing material and any transparent pass behind them.
function useOf(g){
 const name=g.name
 if(Object.keys(g.geo.attributes).length!==2||g.proto||g.kind!==0||g.detail!==0||g.geo.attributes.launch)return 0
 if(g.name==='计算机楼·连廊与内院')return 1
 if(/入口|门厅|门廊|正门|临街门|连廊|走廊|天窗|顶棚|雨棚|洞口|室内|校门|屋面|台阶|楼梯间|梯间|灯牌|采光|题名|过街/.test(name))return 0
 if(g.module==='library')return name.includes('图书馆·')?3:0
 if(g.module==='landmarks')return /^博学楼·[一二三四五]号楼$/.test(name)?1:0
 if(g.module==='sports')return /体育馆.*主结构/.test(name)?5:0
 if(g.module==='dining')return /建筑主体和广场/.test(name)?4:0
 if(g.module!=='buildings')return 0
 if(/苑[0-9一二三四五六七八九十]+号楼|公寓|宿舍/.test(name))return 2
 if(/行健楼|力行楼|医务|医院/.test(name))return 6
 return /学院|教学|实验|楼·学院外墙|信电楼|科学中心/.test(name)?1:0
}

function seed(x,y,z){
 // Integer hash, held constant while the camera and sun move.
 let h=Math.imul(Math.floor(x*1.91),0x1f1f1f1f)^Math.imul(Math.floor(y*1.91),0x5f356495)^Math.imul(Math.floor(z*2.47),0x3d49a11d)
 h=Math.imul(h^(h>>>15),0x2c1b3c6d)
 return (h^(h>>>16))&31
}
function dim(v,n){
 return Math.min(2*n-1,Math.round(v<n*.125?v*8:n+(v-n*.125)*2))
}

export function tagWindows(data){
 const eligible=new Uint8Array(4096)
 data.cfg.palette.forEach((a,i)=>{
   eligible[i]=+(a[9]===1&&a[5]>.998&&a[7]===0&&a[11]===0)
 })
 const hist=[0,0,0,0,0,0,0],touched={}
 let bytes=0,count=0,sharedCorners=0,aligned=0
 const corners=new Int8Array(6)
 for(const g of data.groups){
   const profile=useOf(g)
   if(!profile)continue
   const geo=g.geo,p=geo.attributes.position.array,ids=geo.attributes.site.array,ix=geo.index.array
   let tags=null,next=null,windows=0
   const duplicate=[],extra=[],inserts=[],strips=[]
   // Indexed glazing may share corners with neighbouring panes or the
   // solid reveals. Give only those triangles independent room coordinates.
   const used=new Uint8Array(ids.length)
   for(let j=0;j<ix.length;j++)used[ix[j]]++
   for(let i=0;i+5<ix.length;i+=3){
     const id=ids[ix[i]]
     if(!eligible[id]||id!==ids[ix[i+3]])continue
     let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
     for(let j=i;j<i+6;j++){
       const k=3*ix[j],x=p[k],y=p[k+1],z=p[k+2]
       x0=Math.min(x0,x);x1=Math.max(x1,x)
       y0=Math.min(y0,y);y1=Math.max(y1,y)
       z0=Math.min(z0,z);z1=Math.max(z1,z)
     }
     const dx=x1-x0,dy=y1-y0,h=z1-z0,w=Math.sqrt(dx*dx+dy*dy)
     if(w<.55||w>79||h<.61||h>39)continue
     const axis=dx>=dy?0:1
     const mid=axis===0?(x0+x1)*.5:(y0+y1)*.5
     let mask=0,valid=true,shared=false,a=-1,b=-1
     for(let j=0;j<6;j++){
       const n=ix[i+j],k=n*3,x=p[k],y=p[k+1],z=p[k+2]
       if(Math.min(z-z0,z1-z)>.001||Math.min(x-x0,x1-x)>.001||Math.min(y-y0,y1-y)>.001){valid=false;break}
       const right=p[k+axis]>mid
       if(right){if(b===-1)b=k}else if(a===-1)a=k
       const key=right?b:a
       if(p[key]!==x||p[key+1]!==y){valid=false;break}
       let local=0
       for(let l=0;l<6;l++)local+=+(n===ix[i+l])
       if(used[n]!==local)shared=true
       corners[j]=+right+(z>z0+.05?2:0)
       mask|=1<<corners[j]
     }
     if(!valid||mask!==15)continue
     if(!tags)tags=new Uint16Array(ids.length*2)
     const u=2*(profile*512+axis*256+dim(w,128))
     const v=2*(seed((x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5)*128+dim(h,64))
     if(profile===1&&h>1.42&&(w>=7.68||w<2.35)){
       const record={i,x:p[a],y:p[a+1],dx:p[b]-p[a],dy:p[b+1]-p[a+1],z0,z1,w,h,u,v}
       if(w>=7.68)strips.push(record)
       else inserts.push(record)
     }
     if(shared){
       if(!next)next=new Uint32Array(ix)
       const slots=[-1,-1,-1,-1]
       for(let j=0;j<6;j++){
         const c=corners[j]
         if(slots[c]===-1){
           slots[c]=ids.length+duplicate.length
           duplicate.push(ix[i+j]);extra.push(u+(c&1),v+(c>>1))
         }
         next[i+j]=slots[c]
       }
     }else{
       for(let j=0;j<6;j++){
         const n=2*ix[i+j]
         tags[n]=u+(corners[j]&1);tags[n+1]=v+(corners[j]>>1)
       }
     }
     windows++
     i+=3
   }
   if(tags){
     // No new texture, varying or model data. 'launch' belongs to jets
     // in two other meshes. useOf() rejects any existing attribute.
     if(next){
       const count=ids.length+duplicate.length
       const extend=(from,k)=>{
         const out=new from.constructor(count*k)
         out.set(from)
         for(let i=0;i<duplicate.length;i++)for(let j=0;j<k;j++)
           out[(ids.length+i)*k+j]=from[duplicate[i]*k+j]
         return out
       }
       const newIndex=count>65535?next:new Uint16Array(next)
       geo.setIndex(new T.BufferAttribute(newIndex,1))
       geo.setAttribute('position',new T.BufferAttribute(extend(p,3),3))
       geo.setAttribute('site',new T.BufferAttribute(extend(ids,1),1))
       const all=new Uint16Array(count*2)
       all.set(tags);all.set(extra,tags.length);tags=all
       bytes+=duplicate.length*14+newIndex.byteLength-ix.byteLength
       sharedCorners+=duplicate.length
     }
     // Some lit leaves at the colleges are 2–3 cm in front of a much
     // larger glazed corridor. Reuse that corridor's physical coordinates,
     // so a shut or lit leaf cannot introduce another room behind it.
     const index=geo.index.array
     for(const a of inserts)for(const b of strips){
       if(a.z0<b.z0-.02||a.z1>b.z1+.02||Math.abs(a.dx*b.dy-a.dy*b.dx)>.002*a.w*b.w)continue
       const gap=Math.abs((a.x-b.x)*b.dy-(a.y-b.y)*b.dx)/b.w
       if(gap<.004||gap>.125)continue
       const lo=((a.x-b.x)*b.dx+(a.y-b.y)*b.dy)/b.w
       if(lo<-.03||lo+a.w>b.w+.03)continue
       if(!(tags instanceof Float32Array))tags=new Float32Array(tags)
       for(let j=0;j<6;j++){
         const v=index[a.i+j],k=3*ix[a.i+j]
         tags[2*v]=b.u+Math.min(1,Math.max(0,((p[k]-b.x)*b.dx+(p[k+1]-b.y)*b.dy)/(b.w*b.w)))
         tags[2*v+1]=b.v+Math.min(1,Math.max(0,(p[k+2]-b.z0)/b.h))
       }
       aligned++
       break
     }
     geo.setAttribute('launch',new T.BufferAttribute(tags,2))
     bytes+=tags.byteLength
     count+=windows;hist[profile]+=windows
     touched[g.name]=windows
   }
 }
 return {count,bytes,sharedCorners,aligned,hist,touched}
}
