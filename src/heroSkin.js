import * as T from '../campus/vendor/three.module.js'
import {fromBase64} from '../campus/data.js'

async function bitmap(raw,loop=false){
 const bmp=await createImageBitmap(new Blob([fromBase64(raw)],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
 const t=new T.Texture(bmp)
 t.flipY=false;t.anisotropy=loop?2:4
 if(loop)t.wrapS=t.wrapT=T.RepeatWrapping
 t.needsUpdate=true
 return t
}
export async function loadSkin(assets){
 const source=await new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=new URL('assets/heroSkin.js',document.baseURI)
  el.onload=()=>{resolve(globalThis.NanhuSkin);delete globalThis.NanhuSkin;el.remove()}
  el.onerror=()=>{el.remove();reject(Error('缺少角色皮肤 assets/heroSkin.js'))}
  document.head.appendChild(el)
 })
 const {data,index,tex,pores}=source
 const stream=new Blob([fromBase64(data)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const [buf,m,f,normal,hand]=await Promise.all([new Response(stream).arrayBuffer(),bitmap(tex.m),tex.f?bitmap(tex.f):null,bitmap(pores,true),bitmap(tex.hand)])
 Object.assign(assets.heroUniforms,{skinA:{value:m},skinB:{value:f||m},skinMicro:{value:normal},handMap:{value:hand}})
 assets.dermis={buf,index}
}
// The library stays compressed on disk. Convert only the active meshes to
// WebGL buffers. Normals, influences and occlusion are compact integer data.
function unpack(pack,key){
 const {buf,index}=pack
 const [off,N,count,z0]=index[key]
 const b8=new Uint8Array(buf,off,N*40),i8=new Int8Array(buf,off,N*40)
 const u16=new Uint16Array(buf,off,N*20),i16=new Int16Array(buf,off,N*20)
 const p=new Float32Array(N*3),n=new Int8Array(N*3),w=new Uint8Array(N*4),j=new Uint8Array(N*4)
 const a=new Float32Array(N*3),c=new Uint8Array(N*3),d=new Int16Array(N*3),an=new Int8Array(N*3),uv=new Uint16Array(N*3)
 for(let i=0,s=0,t=0,b=0,h=0;i<N;i++,s+=3,t+=4,b+=40,h+=20){
  p[s]=i16[h]/50000;p[s+1]=i16[h+1]/50000;p[s+2]=i16[h+2]/50000+z0
  a[s]=u16[h+5]/65535;a[s+1]=u16[h+6]/65535;a[s+2]=b8[b+9]
  for(let k=0;k<3;k++){
   n[s+k]=i8[b+6+k];c[s+k]=b8[b+14+k];d[s+k]=i16[h+15+k];an[s+k]=i8[b+36+k]
  }
  uv[s]=u16[h+13];uv[s+1]=u16[h+14];uv[s+2]=b8[b+17]*257
  for(let k=0;k<4;k++){j[t+k]=b8[b+18+k];w[t+k]=b8[b+22+k]}
 }
 const g=new T.InstancedBufferGeometry()
 function put(name,buffer,items=3,normalized=false){g.setAttribute(name,new T.BufferAttribute(buffer,items,normalized))}
 put('position',p);put('normal',n,3,true);put('tint',c,3,true);put('art',a)
 put('bones',j,4);put('influence',w,4,true)
 put('skinChart',uv,3,true);put('morphMm',d);put('endNormal',an,3,true)
 if(key.includes('face'))put('rootLight',new Uint8Array(buf,off+N*40+count*2,4*N),4,true)
 if(key.includes('hands')){
  const start=off+N*40+count*2
  put('fistMm',new Int8Array(buf,start,3*N))
  put('fistNormal',new Int8Array(buf,start+3*N,3*N),3,true)
 }
 g.setIndex(new T.BufferAttribute(new Uint16Array(buf,off+N*40,count),1));g.instanceCount=0
 return g
}
export function heroSkin(assets,female,skin,lod,part,feature){
 const pack=assets.dermis,id=female?'f':'m'
 const key=id+(part==='head'?'face'+feature:part)+'_'+lod
 return unpack(pack,key)
}
