// The default cast still uses the shared 4K costume page and original hair.
// Only the selected player receives this separate groom and strand texture.
import * as T from '../campus/vendor/three.module.js'
import {fromBase64} from '../campus/data.js'
import {studentPart} from './people.js'

export async function loadHair(assets,options={}){
 const {data,index,atlas}=await new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=new URL('assets/heroHair.js',document.baseURI)
  el.onload=()=>{
   resolve(globalThis.NanhuGroom)
   delete globalThis.NanhuGroom
   el.remove()
  }
  el.onerror=()=>{el.remove();reject(Error('缺少发型数据 assets/heroHair.js'))}
  document.head.appendChild(el)
 })
 const compressed=new Blob([fromBase64(data)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const [buf,bmp]=await Promise.all([
  new Response(compressed).arrayBuffer(),
  createImageBitmap(new Blob([fromBase64(atlas)],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
 ])
 const tex=new T.Texture(bmp)
 tex.name='Nanhu · groom fibre data'
 tex.anisotropy=4;tex.flipY=false;tex.needsUpdate=true
 assets.heroUniforms??={}
 assets.heroUniforms.groomTexture={value:tex}
 assets.heroUniforms.groomHelmet={value:0}
 assets.heroUniforms.groomPack={value:1}
 assets.groom={buf,index,ready:new Map()}
 // Keep alternate cuts as compact 20-byte vertices in CPU memory. The
 // menu can prime a pair without committing any VRAM before first draw.
 assets.preloadHair=async(female=false,style=0)=>{
  heroHair(assets,female,style,0)
  heroHair(assets,female,style,1)
 }
 await assets.preloadHair(!!options.female,options.alt&3)
}

export function heroHair(assets,female,style,lod){
 const groom=assets.groom
 const key=(+female)+'_'+(style|0)+'_'+(lod|0)
 if(!groom?.index[key])return studentPart(assets,female,'student',0,'hair',style)
 const {buf,index,ready}=groom
 if(ready.has(key))return ready.get(key)
 const [off,n,count]=index[key]
 const signed16=new Int16Array(buf,off,n*10),u16=new Uint16Array(buf,off,n*10)
 const signed8=new Int8Array(buf,off,n*20),u8=new Uint8Array(buf,off,n*20)
 const pos=new Float32Array(n*3),normal=new Int8Array(n*3),color=new Uint8Array(n*3),art=new Float32Array(n*3)
 const joints=new Uint8Array(n*4),weights=new Uint8Array(n*4)
 // Same attribute layout as Kit.geometry(), decoded straight to typed arrays
 // to avoid temporary per-strand vectors when changing hairstyles.
 for(let i=0,p=0,j=0,k=0;i<n;i++,p+=3,j+=4,k+=20){
  const s=k>>1
  pos[p]=signed16[s]/80000
  pos[p+1]=signed16[s+1]/80000
  pos[p+2]=signed16[s+2]/80000+1.6
  normal[p]=signed8[k+6];normal[p+1]=signed8[k+7];normal[p+2]=signed8[k+8]
  // Atlas UVs stay in (0,1). Their integer part stores the octahedral
  // tangent, avoiding another vertex attribute on all non-hair materials.
  art[p]=u16[s+5]/65535+u8[k+18]
  art[p+1]=u16[s+6]/65535+u8[k+19]
  art[p+2]=u8[k+9]
  color[p]=u8[k+14];color[p+1]=u8[k+15];color[p+2]=u8[k+16]
  joints[j]=3;joints[j+1]=style===0?16:2
  weights[j]=255-u8[k+17];weights[j+1]=u8[k+17]
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 g.setAttribute('tint',new T.BufferAttribute(color,3,true))
 g.setAttribute('art',new T.BufferAttribute(art,3))
 g.setAttribute('bones',new T.BufferAttribute(joints,4))
 g.setAttribute('influence',new T.BufferAttribute(weights,4,true))
 g.setIndex(new T.BufferAttribute(new Uint16Array(buf,off+n*20,count),1))
 g.instanceCount=0
 ready.set(key,g)
 return g
}
