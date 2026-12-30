// Textures stay resident on the GPU. The CPU needs the compressed source
// again only for context recovery, which uses a fresh load of the local
// packs. Keep navigation, coverage, light tables, geometry and target data.
export class AssetResidency{
 constructor(engine,data,student){
  this.stats={bytesUploaded:0,buffers:0,disposed:{}}
  const map=data.maps
  const stat=this.stats
  const cold=(name,texture,onFree)=>{
   if(!texture?.isTexture||texture.isRenderTargetTexture||texture.onUpdate)return
   texture.onUpdate=()=>{
    const im=texture.image
    let bytes=0
    if(im?.data&&ArrayBuffer.isView(im.data)){
     bytes=im.data.byteLength
     im.data=null
    }else if(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap){
     bytes=im.width*im.height*4
     im.close()
    }else if(im instanceof HTMLCanvasElement){
     bytes=im.width*im.height*4
     im.width=im.height=1
    }else return
    if(onFree)onFree()
    stat.bytesUploaded+=bytes
    stat.disposed[name]=bytes
    stat.buffers++
    texture.onUpdate=null
   }
  }
  // The DOM, HUD, audio and the generated artwork for changing signs
  // have separate lifetimes. Only these read-only samplers are eligible.
  for(const k of ['day','norm','distant','ambient','floorContact','sky','night','leafField'])cold(k,map[k])
  cold('dome',engine.u.dome.value,()=>{if(data.radiance)data.radiance[1]=null})
  cold('student',student.tex)
  for(const [key,u] of Object.entries(student.heroUniforms||{}))cold('player.'+key,u.value)
 }
}

