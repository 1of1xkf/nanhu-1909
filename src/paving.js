// Local finish pass. Leave the V59 palette and imported geometry files intact.
// Only a draw group known to be air-side can opt a triangle into this pass.
import * as T from '../campus/vendor/three.module.js'
import roadShader from './paving.glsl'

const outside=/^(道路·(?!热熔)|步行·|博学楼西广场·|鉴桥·桥心|致远桥·三跨|青春广场·(松苑|菱格)|桥·联通|体育馆·(入口铺地|人字铺装)|体育馆南侧·|东坡球场·场侧|校友公园·水岸平台|北区·附房铺地|不显山·(林下|散铺))/
const types={road:1,tar:2,terracotta:3,granite:4,pavers:5,porcelain:6,single:7,walk:8,rubber:9}
export function roadFinish(e){
 if(e.lite)return
 const m=e.mats[0]
 const program=m.vertexShader.replace(/\r\n/g,'\n'),fragment=m.fragmentShader.replace(/\r\n/g,'\n')
 const main='void main(){',call='surfaceDetail(p,n,range,groundK,albedo,N,rough,metal,microAO);'
 if(!program.includes(main)||!fragment.includes(call)||!fragment.includes('vec3 microfacet('))throw Error('校园版本材质接口已变动，请核对道路材质。')
 // Three's default attribute for all other meshes is zero.
 m.defaultAttributeValues={...m.defaultAttributeValues,pavementCode:[0]}
 m.vertexShader=('in float pavementCode;\nflat out float streetType;\n'+program).replace(main,main+'\n  streetType=pavementCode;')
 m.fragmentShader=fragment.replace('vec3 microfacet(',roadShader+'\nvec3 microfacet(')
   .replace(call,call+'\n   if(streetType>.5 && n.z>.907 && range<93. && reflection<.5) streetFinish(p,n,range,albedo,N,rough,microAO);')
}
export function bindPavement(e,data){
 if(e.lite)return
 const {pbr,finishes,palette}=data.cfg
 const metadata=e.roads={groups:0,points:0,materials:{}}
 e.u.roadRain=e.u.wet
 e.u.roadStrength={value:1}
 for(const g of data.groups){
  if(g.proto||g.kind!==0||!outside.test(g.name))continue
  const attr=g.geo.attributes.site
  if(!attr)continue
  const table=new Uint8Array(palette.length)
  let count=0
  const values=new Uint8Array(attr.count)
  for(let k=0;k<attr.count;k++){
   const index=attr.array[k]&4095
   if(!table[index]){
    const m=palette[index],f=finishes[index],page=pbr[f?.[3]-1]
    // Ignore covers, roadside markings, bushes, painted trim, glass,
    // light fixtures and all indoor floor aliases.
    let id=m&&m[9]===0&&m[11]===0&&m[4]<.02&&m[5]>.999?(types[page]||0):0
    if(id===9&&(!g.name.includes('人行道')&&!g.name.includes('梅苑')&&!g.name.includes('西广场')||Math.max(m[0],m[1],m[2])-Math.min(m[0],m[1],m[2])<.043))id=0
    if(id){
     metadata.materials[index]=page
    }
    table[index]=id||255
   }
   if(table[index]!==255){values[k]=table[index];count++}
  }
  if(!count)continue
  metadata.groups++;metadata.points+=count
  g.geo.setAttribute('pavementCode',new T.BufferAttribute(values,1))
 }
}

