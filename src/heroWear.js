// Player-only offline tailoring. Packed vertices use the same attribute and
// bind conventions as Kit, without allocating arrays of JS vectors at runtime.
import * as T from '../campus/vendor/three.module.js'
import {fromBase64} from '../campus/data.js'
import {Kit} from './kit.js'
import {studentPart} from './people.js'
export async function loadWear(assets){
 const {map,index,data,sets}=await new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=new URL('assets/heroWear.js',document.baseURI)
  el.onload=()=>{resolve(globalThis.NanhuWear);delete globalThis.NanhuWear;el.remove()}
  el.onerror=()=>{el.remove();reject(Error('缺少服饰资源 assets/heroWear.js'))}
  document.head.appendChild(el)
 })
 const stream=new Blob([fromBase64(data)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const [buf,image]=await Promise.all([
  new Response(stream).arrayBuffer(),
  createImageBitmap(new Blob([fromBase64(map)],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
 ])
 const weave=new T.Texture(image)
 weave.flipY=false;weave.wrapS=weave.wrapT=T.RepeatWrapping
 weave.anisotropy=4;weave.name='Nanhu · cloth microstructure';weave.needsUpdate=true
 assets.heroUniforms??={}
 assets.heroUniforms.wearTile={value:weave}
 assets.wear={index,buf,sets}
}
function tailored(wear,key){
 const {buf,index,sets}=wear
 const pieces=sets[key].map(id=>index[id])
 const total=pieces.reduce((n,piece)=>n+piece[1],0)
 const count=pieces.reduce((n,piece)=>n+piece[2],0)
 const p=new Float32Array(total*3),normals=new Int8Array(total*3),tint=new Float32Array(total*3),art=new Float32Array(total*3)
 const weights=new Uint8Array(total*4),joints=new Uint8Array(total*4),faces=new Uint16Array(count)
 // Assemble the chosen pieces directly into a single indexed draw. Dyes and
 // numbers remain uniforms. No geometry is touched during palette changes.
 let base=0,offset=0
 for(const [off,n,size] of pieces){
  const bytes=new Uint8Array(buf,off,n*26),normal=new Int8Array(buf,off,n*26)
  const words=new Int16Array(buf,off,n*13)
  for(let i=0,a=0,b=0,x=base*3,y=base*4;i<n;++i,a+=26,b+=13,x+=3,y+=4){
   p[x]=words[b]/32000
   p[x+1]=words[b+1]/32000
   p[x+2]=words[b+2]/32000+.9
   normals[x]=normal[a+6];normals[x+1]=normal[a+7];normals[x+2]=normal[a+8]
   art[x]=words[b+5]/8192;art[x+1]=words[b+6]/8192;art[x+2]=bytes[a+9]
   tint[x]=bytes[a+14]/200;tint[x+1]=bytes[a+15]/200;tint[x+2]=bytes[a+16]/200
   for(let j=0;j<4;j++){joints[y+j]=bytes[a+17+j];weights[y+j]=bytes[a+21+j]}
  }
  const src=new Uint16Array(buf,off+n*26,size)
  for(let i=0;i<size;++i)faces[offset++]=base+src[i]
  base+=n
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
 g.setAttribute('tint',new T.BufferAttribute(tint,3))
 g.setAttribute('art',new T.BufferAttribute(art,3))
 g.setAttribute('bones',new T.BufferAttribute(joints,4))
 g.setAttribute('influence',new T.BufferAttribute(weights,4,true))
 g.setIndex(new T.BufferAttribute(faces,1));g.instanceCount=0
 return g
}
export function heroWear(assets,female,role,lod,part){
 const key=(female?'f':'m')+lod+role+part
 if(assets.wear?.sets?.[key])return tailored(assets.wear,key)
 const g=new Kit(),add=key=>assets.append(g,(female?'female_':'male_')+key+'_0')
 if(part==='bag')return studentPart(assets,female,role,0,'bag')
 const court=role==='runner'||role==='kit'
 const shirt=court?'kit':role==='teacher'?'male_casualsuit03':role==='coat'?'male_casualsuit05':role==='summer'?female?'female_casualsuit01':'male_casualsuit06':role==='pullover'?'male_casualsuit02':'male_casualsuit01'
 add(shirt);add(court?'shoes06':'shoes05')
 return g.geometry()
}
