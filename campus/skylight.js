import * as T from './vendor/three.module.js'
// 2 m base volume plus higher-density pockets for occupied floors. The
// consumer never samples a high-resolution slab outside its guard cells.
export function skyField(source){
  const [m,pixels]=source??[{width:1,height:1,depth:1,tiles:[]},new Uint8Array([238])]
  const dome=new T.Data3DTexture(pixels,m.width,m.height,m.depth)
  dome.format=T.RedFormat
  dome.type=T.UnsignedByteType
  dome.magFilter=dome.minFilter=T.LinearFilter
  dome.unpackAlignment=1
  dome.generateMipmaps=false;dome.needsUpdate=true
  const slots=4
  const zone=Array.from({length:slots},()=>new T.Vector4())
  const page=Array.from({length:slots},()=>new T.Vector2())
  const uniforms={dome,zone,page,regions:source?0:-1,probeWeight:1,fixtureWeight:1}
  const list=m.tiles.map(t=>({
    ...t,box:new T.Box3(new T.Vector3(...t.lower),
      new T.Vector3(...t.lower).add(new T.Vector3(224,224,t.z).multiplyScalar(t.step)))
  }))
  function locate(p,u){
     if(!source)return
     let n=0
     for(const t of list){
       if(t.box.distanceToPoint(p)>192)continue
       zone[n].set(...t.lower,1/t.step)
       page[n].set(t.start,t.z)
       if(++n===slots)break
     }
     u.regions.value=n
  }
  return {uniforms,locate}
}
