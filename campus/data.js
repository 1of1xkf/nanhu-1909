import * as T from './vendor/three.module.js'
import {drawing} from './illustrations.js'
const decoder=new TextDecoder('utf-8')
const file=(name)=>new URL('assets/'+name,document.baseURI).href
export const pause=()=>new Promise(r=>setTimeout(r,0))
function readScript(id){
  return new Promise((resolve,reject)=>{
    const el=document.createElement('script')
    el.src=file(id+'.js')
    el.onload=()=>{const raw=globalThis.__nanhuChunk;globalThis.__nanhuChunk=undefined;el.remove();resolve(raw)}
    el.onerror=()=>{el.remove();reject(Error('没有读取到 '+id+'。请将网页和 assets 文件夹一起完整解压。'))}
    document.body.appendChild(el)
  })
}
export function fromBase64(src){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(src)
  const b=atob(src),c=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++)c[i]=b.charCodeAt(i)
  return c
}
async function decodePack(src,zip,len){
  let bytes=fromBase64(src)
  if(zip){
    if(!globalThis.DecompressionStream)throw Error('浏览器缺少离线数据解压功能，请用新版 Edge 或 Chrome 打开。')
    const gz=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes=new Uint8Array(await new Response(gz).arrayBuffer())
  }
  if(bytes.byteLength!==len)throw Error('场景数据长度异常，请重新解压整个文件夹。')
  const l=new DataView(bytes.buffer).getUint32(0,true)
  return [JSON.parse(decoder.decode(bytes.subarray(4,l+4))),bytes.subarray(l+4)]
}
function column(src,offset,count,width,out,stride,start,div=1){
  let accum=0
  const a=offset,b=a+count,c=b+count,d=c+count
  if(width===4){
    for(let i=0,j=start;i<count;i++,j+=stride){
      const diff=src[a+i]|src[b+i]<<8|src[c+i]<<16|src[d+i]<<24
      accum=(accum+diff)|0;out[j]=accum*div
    }
    return d+count
  }
  for(let i=0,j=start;i<count;i++,j+=stride){
    accum=(accum+(src[a+i]|src[b+i]<<8))&65535;out[j]=accum
  }
  return c
}
function geometry(g,data){
  let p=g.offset
  const coords=new Float32Array(3*g.n),ids=new Uint16Array(g.n)
  p=column(data,p,g.n,4,coords,3,0,1/4096)
  p=column(data,p,g.n,4,coords,3,1,1/4096)
  p=column(data,p,g.n,4,coords,3,2,1/8192)
  p=column(data,p,g.n,2,ids,1,0)
  const ix=g.n<65536?new Uint16Array(g.t):new Uint32Array(g.t)
  p=column(data,p,g.t,ix.BYTES_PER_ELEMENT,ix,1,0,1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(coords,3))
  geo.setAttribute('site',new T.BufferAttribute(ids,1))
  if(g.flow){
    const jets=new Float32Array(data.slice(p,p+8*g.n).buffer)
    geo.setAttribute('launch',new T.BufferAttribute(jets,2))
  }
  geo.setIndex(new T.BufferAttribute(ix,1))
  if(g.name.startsWith('荷叶')||g.name==='涧岸·湖心岛散石'||g.name.startsWith('青春乐队·')||g.name.startsWith('光明使者·'))geo.computeVertexNormals()
  geo.boundingBox=new T.Box3(new T.Vector3(...g.lo),new T.Vector3(...g.hi))
  geo.boundingSphere=geo.boundingBox.getBoundingSphere(new T.Sphere())
  return geo
}
function canvas(w,h=w){
  const o=document.createElement('canvas');o.width=w;o.height=h
  return o.getContext('2d',{willReadFrequently:true,alpha:true})
}
function textureArray(maps,images,dim,flip=true){
  const surface=canvas(dim)
  if(flip){surface.translate(0,dim);surface.scale(1,-1)}
  const area=dim*dim*4
  const buffer=new Uint8Array(maps.length*area)
  maps.forEach((name,i)=>{
    const im=images.get(name)
    if(!im){
      const v=buffer.subarray(area*i,area*(i+1))
      if(name?.startsWith('n.')){
        const set32=new Uint32Array(v.buffer,v.byteOffset,v.length/4)
        set32.fill(0xffff8080)
      }else v.fill(255)
      return
    }
    surface.clearRect(0,0,dim,dim)
    surface.drawImage(im,0,0,dim,dim)
    buffer.set(surface.getImageData(0,0,dim,dim).data,i*area)
    im.close?.()
    if(name.startsWith('n.p.')){
      // Colour + conductive fraction; GL normal XY + roughness + AO.
      // Repack in bytes after JPEG decode to avoid canvas premultiplication.
      const source=images.get('orm.'+name.slice(2))
      surface.drawImage(source,0,0,dim,dim)
      const channels=surface.getImageData(0,0,dim,dim).data
      const c=(i-1)*area+3,n=i*area+2
      for(let j=0;j<area;j+=4){
        buffer[c+j]=channels[j+2]
        buffer[n+j]=channels[j+1]
        buffer[n+j+1]=channels[j]
      }
      source.close()
    }
  })
  const a=new T.DataArrayTexture(buffer,dim,dim,maps.length)
  a.anisotropy=2;a.magFilter=T.LinearFilter;a.minFilter=T.LinearMipmapLinearFilter
  a.generateMipmaps=true;a.wrapS=a.wrapT=T.RepeatWrapping;a.needsUpdate=true
  return a
}
function mapTex(im,fallback=0,repeat=false){
  if(!im){const o=canvas(2);o.fillStyle=fallback?'white':'black';o.fillRect(0,0,2,2);im=o.canvas}
  const tex=new T.Texture(im)
  tex.flipY=false;tex.needsUpdate=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  if(repeat)tex.wrapS=T.RepeatWrapping
  return tex
}
function groundMap(im,depth){
  if(!im)return mapTex(null,1)
  const w=im.width,h=im.height,ctx=canvas(w,192)
  if(depth&&(depth.width!==w||depth.height!==h))throw Error('岸线与地面贴图尺寸不匹配')
  const stride=depth?2:1,buf=new Uint8Array(w*h*stride)
  // Copy in strips. A 4096² RGBA browser canvas per pass would create
  // additional 64 MiB surfaces and ImageData copies at load time.
  for(const [j,source] of (depth?[im,depth]:[im]).entries()){
    for(let y=0;y<h;y+=192){
      const n=Math.min(192,h-y)
      ctx.drawImage(source,0,y,w,n,0,0,w,n)
      const pix=ctx.getImageData(0,0,w,n).data
      for(let i=0,k=y*w*stride+j;i<pix.length;i+=4,k+=stride)buf[k]=pix[i]
    }
    source.close()
  }
  ctx.canvas.width=0
  const tex=new T.DataTexture(buf,w,h,depth?T.RGFormat:T.RedFormat)
  tex.needsUpdate=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
  return tex
}
// A single R8 texture. Keep per-storey aliases runtime-only: packed
// positions, indices and original material IDs remain byte-for-byte intact.
function contactTexture(cfg,body,small){
  const p=cfg.contacts
  const contactUV=new Float32Array(48*3)
  let bytes=new Uint8Array(1),w=p?.width||1,h=p?.height||1
  if(p){
    if(body.length-p.offset!==p.width*p.height||p.uv.length>24)throw Error('室内阴影图集长度异常。')
    contactUV.set(p.uv.flat())
    if(small){
      // Quarter the single-channel footprint on touch devices.
      bytes=new Uint8Array((w*h)/4)
      let dst=0
      for(let y=0;y<h;y+=2){
        for(let i=p.offset+y*w,end=i+w;i<end;i+=2)
          bytes[dst++]=(body[i]+body[i+1]+body[i+w]+body[i+w+1]+2)>>2
      }
      w>>=1;h>>=1
    }else bytes=body.slice(p.offset)
  }
  const floorContact=new T.DataTexture(bytes,w,h,T.RedFormat)
  floorContact.magFilter=T.LinearFilter
  floorContact.minFilter=T.LinearMipmapLinearFilter
  floorContact.generateMipmaps=true
  floorContact.needsUpdate=true
  return {floorContact,contactUV}
}
function tagFloors(g,p){
  if(!p||g.kind!==0||g.proto)return
  const rows=p.receivers[g.module+'|'+g.name]
  if(!rows)return
  const attr=g.geo.attributes, ids=attr.site.array, pos=attr.position.array
  for(const [base,slot,z0,z1] of rows){
    for(let i=0;i<ids.length;i++){
      const z=pos[i*3+2]
      if(ids[i]===base&&z>=z0&&z<=z1)ids[i]=slot
    }
  }
}
function makeTextures(cfg,images,small){
  // Share the exact navigation height samples with the material palette.
  const z=cfg.navigation.terrain
  if(z.cols!==295||z.rows!==295)throw Error('地形网格尺寸与着色器不一致')
  const rows=5+Math.ceil(z.z.length/16384)
  const material=new Float32Array(16384*rows)
  for(let i=0;i<z.z.length;i++)material[65536+i]=z.z[i]*z.unit
  // 40 x 48 sparse tile lookup in the last row before the lamp records.
  for(const [x,y,i,j] of cfg.shallows.tiles){
    if(!small)material.set([i,j,1/4096,8],(rows-1)*16384+((y+24)*40+x+16)*4)
  }
  const finishes=cfg.finishes.slice()
  const palette=cfg.palette.slice()
  for(const [base,id] of cfg.contacts?.slots||[]){
    const copy=palette[base].slice()
    copy[11]=id+2
    palette.push(copy)
    finishes.push(finishes[base])
  }
  palette.forEach((p,i)=>{for(let j=0;j<12;j++)material[(j>>2)*16384+i*4+(j&3)]=p[j]})
  if(!small)finishes.forEach((f,i)=>{
    for(let j=0;j<4;j++)material[49152+i*4+j]=f[j]
    if(f[3]>0)material[32768+i*4]=f[4]
  })
  const pal=new T.DataTexture(material,4096,rows,T.RGBAFormat,T.FloatType);pal.needsUpdate=true
  const mapnames=cfg.mapnames
  const plates=(cfg.drawings||[]).map(id=>'graphic.'+id)
  for(const id of cfg.drawings||[])images.set('graphic.'+id,drawing(id,small?256:512))
  const day=textureArray([...mapnames.map(n=>'d.'+n),...plates],images,small?256:512)
  for(const id of plates)images.delete(id)
  const series=small?[]:cfg.pbr.flatMap(key=>['c.p.'+key,'n.p.'+key])
  const norm=textureArray(['n.water','n.pool',...series],images,small?256:768)
  if(!small)norm.anisotropy=4
  const names=Object.keys(cfg.foliage)
  const distant=textureArray(names.map(n=>'leaf.'+n),images,small?256:512)
  names.forEach((n,i)=>cfg.foliage[n].index=i)
  const field=canvas(4096,1024)
  for(const [key,y] of [['clouds',0],['clear',896]]){
    const pic=images.get(key);field.drawImage(pic,0,y);pic.close()
  }
  const sky=mapTex(field.canvas,0,true)
  const night=mapTex(images.get('night'))
  const ambient=groundMap(images.get('ground'),small?null:images.get('shallows'))
  const leafField=mapTex(images.get('leafField'))
  return {pal,day,norm,distant,sky,night,ambient,leafField}
}
export { geometry,decodePack }
export async function loadWorld(progress,small){
  if(!globalThis.__nanhuFiles)throw Error('没有找到资源清单。请保留 assets 目录，解压后再打开。')
  const files=globalThis.__nanhuFiles,total=files.reduce((n,f)=>n+f.bytes,0)
  const groups=[],images=new Map()
  let cfg,contacts,radiance,loaded=0
  for(const rec of files){
    progress(.035+loaded/total*.8,rec.id==='site'?'校准地形与步道':rec.zip?'组装校园建筑':'铺设材质与树冠')
    if((rec.id==='radiance'||rec.id.startsWith('finish_'))&&(small||!globalThis.WebGL2RenderingContext)){
      loaded+=rec.bytes;continue
    }
    const [meta,body]=await decodePack(await readScript(rec.id),rec.zip,rec.raw)
    if(rec.id==='radiance'){
      if(body.length!==meta.width*meta.height*meta.depth)throw Error('天光数据与场景不匹配')
      radiance=[meta,body]
    }else if(rec.id==='site'){
      cfg=meta
      contacts=contactTexture(cfg,body,small)
      const arr=new Float32Array(body.slice(0,cfg.contacts?.offset??body.length).buffer)
      for(const k in cfg.inst){const [o,n]=cfg.inst[k];cfg.inst[k]=arr.subarray(o/4,o/4+8*n)}
    }else if(rec.zip){
      for(const g of meta){g.geo=geometry(g,body);tagFloors(g,cfg.contacts);groups.push(g)}
    }else{
      await Promise.all(meta.map(async([n,o,len,type])=>{
        if(small&&n==='shallows')return
        const pic=await createImageBitmap(new Blob([body.subarray(o,o+len)],{type}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
        images.set(n,pic)
      }))
    }
    loaded+=rec.bytes
    await pause()
  }
  progress(.863,'整理光照与倒影');await pause()
  const maps={...makeTextures(cfg,images,small),...contacts}
  return {cfg,groups,maps,radiance,plan:images.get('guide'),pathArt:images.get('paths')}
}
