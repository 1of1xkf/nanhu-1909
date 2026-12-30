import {solar,anchor,coefficients} from './solar.js'
import {WaterVisibility} from './waterVisibility.js'
import * as T from './vendor/three.module.js'
import {Glazing} from './glazing.js'
import {Sight} from './sight.js'
import {SunCache,shadowUniforms} from './cascades.js'
import {Understory} from './understory.js'
import {closeLeaves} from './crown.js'
import {lightTextures} from './lighting.js'
import world from './world.glsl'
import coverVertex from './understory.glsl'
import screen from './screen.glsl'
import frag from './surface.glsl'
import {skyField} from './skylight.js'
import radiance from './skylight.glsl'
import shallows from './shore.glsl'
import finishes from './finishlayer.glsl'
import glassShader from './glazing.glsl'
import foliage from './foliage.glsl'
const surface=foliage+'\n'+radiance+'\n'+frag.replace('// @finishes',finishes+'\n'+shallows).replace('/* GLASS_FUNCTIONS */',glassShader)
import shadow from './shadow.glsl'
import air from './air.glsl'
import cloud from './sky.glsl'
import finish from './finish.glsl'

const UP=new T.Vector3(0,0,1)
const CITY=6200
const LAKE=-1.05
// Select a local reflection plane from the dominant reach in the viewing
// direction. Each entry is weighted by actual water area. Shallow weirs do
// not reflect the distant library at the level of the upper lotus pond.
function reflectionLevel(rows,p,dir,previous){
 if(!rows?.length)return LAKE
 let sum=0,level=0,best=0,z=LAKE
 for(let i=0;i<rows.length;i++){
   const a=rows[i],dx=a[0]-p.x,dy=a[1]-p.y,dz=a[2]-p.z
   if(dz>-.015)continue
   const dot=dx*dir.x+dy*dir.y+dz*dir.z
   if(dot<0)continue
   const d2=dx*dx+dy*dy+dz*dz
   const w=a[3]*Math.pow(dot*dot/Math.max(d2,1),1.8)/((d2+34)*(d2+22))
   if(w>best){z=a[2];best=w}
 }
 if(!best)return previous
 for(let i=0;i<rows.length;i++){
   const a=rows[i],dx=a[0]-p.x,dy=a[1]-p.y,dz=a[2]-p.z
   if(Math.abs(a[2]-z)>.26||dz>-.015)continue
   const dot=(dx*dir.x+dy*dir.y+dz*dir.z)
   if(dot<=0)continue
   const d2=dx*dx+dy*dy+dz*dz
   const w=a[3]*Math.pow(dot*dot/Math.max(d2,1),1.8)/((d2+34)*(d2+22))
   sum+=w;level+=w*a[2]
 }
 return sum>0?level/sum:z
}
const sq=x=>x*x
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const arrayOf=(n,f)=>Array.from({length:n},(_,i)=>f(i))
// The mirror buffer is reused inside each storey. Regions come from actual
// tile / floorboard outlines so looking down a stair or lightwell still works.
export function reflectionFloor(planes,p){
 const inside=ring=>{
   let odd=false
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
     const a=ring[i],b=ring[j]
     if((a[1]>p.y)!==(b[1]>p.y)&&p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0])odd=!odd
   }
   return odd
 }
 for(const floor of planes||[]){
   const b=floor.bounds,h=p.z-floor.z
   if(h<.12||h>floor.extent||p.x<b[0]||p.y<b[1]||p.x>b[2]||p.y>b[3])continue
   if(inside(floor.shape[0])&&!floor.shape.some((ring,i)=>i>0&&inside(ring)))return floor
 }
 return null
}
function depthRT(w,h,isShadow=false,samples=0,floating=false){
 const d=new T.DepthTexture(w,h,floating?T.FloatType:T.UnsignedIntType)
 if(isShadow){
   d.compareFunction=T.LessEqualCompare
   d.magFilter=d.minFilter=T.LinearFilter
 }
 const rt=new T.WebGLRenderTarget(w,h,{depthTexture:d,samples})
 rt.texture.generateMipmaps=false
 return rt
}
function fixed(o){
  o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false
  return o
}
function direction(yaw,pitch){
 return new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch))
}
function billboards(n){
 const geo=new T.InstancedBufferGeometry()
 const q=new T.PlaneGeometry(1,1)
 geo.index=q.index;geo.attributes.position=q.attributes.position
 for(const key of ['stem','crown']){
   const a=new T.InstancedBufferAttribute(new Float32Array(n*4),4)
   a.setUsage(T.DynamicDrawUsage);geo.setAttribute(key,a)
 }
 geo.instanceCount=0
 return geo
}
function pose(dst,j,p,i){
 const s=Math.sin(p[i+3]),c=Math.cos(p[i+3]),a=p[i+4],b=p[i+5]
 dst[j]=a*c;dst[j+1]=a*s;dst[j+2]=0;dst[j+3]=0
 dst[j+4]=-b*s;dst[j+5]=b*c;dst[j+6]=0;dst[j+7]=0
 dst[j+8]=0;dst[j+9]=0;dst[j+10]=p[i+6];dst[j+11]=0
 dst[j+12]=p[i];dst[j+13]=p[i+1];dst[j+14]=p[i+2];dst[j+15]=1
}
const makeMaterial=(uniforms,vertexShader,fragmentShader,params={})=>new T.ShaderMaterial({
 glslVersion:T.GLSL3,side:T.DoubleSide,uniforms,vertexShader,fragmentShader,defaultAttributeValues:{normal:[0,0,0],launch:[0,0],shootAnchor:[0,0,0]},...params
})
function plane(mat){
 const o=new T.Mesh(new T.PlaneGeometry(2,2),mat);o.frustumCulled=false
 const sc=new T.Scene();sc.add(o);return sc
}
export class CampusView {
 constructor(canvas,data,lite){
   this.canvas=canvas;this.lite=lite
   const use={antialias:false,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:false}
   const gl=canvas.getContext('webgl2',use)
   if(!gl)throw Error('未找到 WebGL 2 图形支持，请用开启硬件加速的新版 Edge 或 Chrome 重新打开。')
   this.gpu=gl.getParameter(gl.RENDERER)
   this.r=new T.WebGLRenderer({canvas,context:gl,...use})
   this.r.autoClear=false;this.r.info.autoReset=false
   this.r.debug.onShaderError=(ctx,p,v,f)=>{
     const err=[ctx.getProgramInfoLog(p),ctx.getShaderInfoLog(v),ctx.getShaderInfoLog(f)].join(' ')
     console.error(err);this.issue=err
   }
   this.sc=new T.Scene();this.sc.matrixAutoUpdate=false
   this.cards=new T.Scene();this.cards.matrixAutoUpdate=false
   this.eye=new T.PerspectiveCamera(53,1,.085,CITY);this.eye.up.copy(UP)
   this.twin=this.eye.clone()
   this.lens=new T.Camera()
   const u=this.u={}
   this.mats=[
     makeMaterial(u,world,air+'\n'+surface,!lite?{defines:{GLAZING:1}}:{}),
     makeMaterial(u,world,air+'\n'+surface,{defines:{PASS_ALPHA:1},transparent:true,forceSinglePass:true,depthWrite:false}),
     makeMaterial(u,world,air+'\n'+surface,{defines:{WATER_ONLY:1}})
   ]
   this.green=makeMaterial(u,world,air+'\n'+surface,{defines:{IMPOSTOR:1}})
   this.lightMat=makeMaterial(u,world,shadow)
   this.greenMat=makeMaterial(u,world,shadow,{defines:{IMPOSTOR:1}})
   this.sky=plane(makeMaterial(u,screen,air+'\n'+cloud,{depthTest:false,depthWrite:false}))
   this.finish=plane(makeMaterial(u,screen,finish,{depthTest:false,depthWrite:false}))
   if(!lite)this.coverMaterial=makeMaterial(u,coverVertex,air+'\n'+surface,{defines:{UNDERGROWTH:1}})
   // Reverse floating-point depth only inside the two perspective passes.
   // The shadow atlases and glass probes keep their independent projection.
   this.clip=new URLSearchParams(location.search).get('z')==='log'?null:gl.getExtension('EXT_clip_control')
   if(this.clip){
     const modes=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,gl.SAMPLES)
     if(![...modes].some(x=>x>=Math.min(4,this.r.capabilities.maxSamples)))this.clip=null
   }
   if(this.clip){
     for(const m of [...this.mats,this.green,this.coverMaterial,this.finish.children[0].material])if(m)this.useReversed(m)
   }
   if(data)this.connect(data)
 }
 useReversed(m){
   m.defines={...m.defines,NANHU_NEAR:this.eye.near.toFixed(6),NANHU_FAR:CITY.toFixed(1)}
   m.depthFunc=T.GreaterEqualDepth
 }
 // Submit the real shader programs as soon as the canvas is available.
 // A single material can have separate static and instanced vertex layouts.
 // Let the browser compile while the mesh packs and maps are being decoded.
 async prime(){
   const r=this.r,sc=new T.Scene(),geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
   const add=(mat,instanced=false)=>sc.add(instanced?new T.InstancedMesh(geo,mat,1):new T.Mesh(geo,mat))
   for(const mat of [this.mats[0],this.mats[1],this.lightMat]){add(mat);add(mat,true)}
   for(const mat of [this.mats[2],this.green,this.greenMat,this.coverMaterial])if(mat)add(mat)
   const offscreen=new T.WebGLRenderTarget(4,4)
   try{
     r.setRenderTarget(offscreen)
     const ready=r.compileAsync(sc,this.eye)
     r.compile(this.sky,this.lens)
     r.setRenderTarget(null)
     r.compile(this.finish,this.lens)
     await ready
   }finally{
     r.setRenderTarget(null)
     for(const o of sc.children)if(o.isInstancedMesh)o.dispose()
     sc.clear();offscreen.dispose();geo.dispose()
   }
 }
 connect(data){
   this.cfg=data.cfg
   const lite=this.lite,gl=this.r.getContext()
   this.lightField=skyField(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)>=896&&gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)>=16?data.radiance:null)
   const attrs={
     ...this.lightField.uniforms,
     sunPath:new T.Vector3(),moonPath:new T.Vector3(),scattering:new T.Vector4(),skyAlt:0,
     rootShade:new Float32Array(12*4),
     slidePage:null,screens:new T.Vector4(-1,-1,-1,-1),
     ...data.maps,mode:0,illum:0,fogPower:1,phase:0,autumn:0,focus:1,quality:1,reflection:0,isLake:0,polish:0,
     sunDir:new T.Vector3(),sunColor:new T.Vector3(),skyColor:new T.Vector3(),hazeColor:new T.Vector3(),
     orientation:new T.Matrix3(),halfLens:new T.Vector2(),texel:new T.Vector2(),
     ...shadowUniforms(),
     lakeZ:LAKE,lakeImage:null,lakeVP:new T.Matrix4(),source:null,depths:null,logK:1/Math.log2(CITY+1),...lightTextures(data.cfg.lights,data.maps.pal)
   }
   const u=Object.assign(this.u,Object.fromEntries(Object.entries(attrs).map(([k,value])=>[k,{value}])))
   if(!lite)this.glazing=new Glazing(data,u,foliage)
   this.hallYear=2026
   this.directory=[];this.forest=[];this.river=[]
   for(const g of data.groups){
     const mat=this.mats[g.kind]
     let o
     if(g.proto){
       const coords=data.cfg.inst[g.name],n=coords.length/8
       o=fixed(new T.InstancedMesh(g.geo,mat,n))
       o.count=0;o.frustumCulled=false
       o.instanceMatrix.setUsage(T.DynamicDrawUsage)
       const profile=data.cfg.foliage[g.name],box=g.geo.boundingBox
       // Account for the maximal crown variation and wind in the frustum test.
       this.forest.push({coords,o,kind:g.category,profile,detail:g.detail,
         box:profile?box.clone().expandByScalar(g.category==='tree'?.94:.13):box})
     }else{
       o=fixed(new T.Mesh(g.geo,mat))
       const season=g.name==='松苑·U1818·2025折灯'?2025:g.name==='松苑·U1818·2026圆灯'?2026:0
       this.directory.push({o,g,season})
       if(g.kind===2){this.river.push(o);o.renderOrder=-1}
     }
     o.name=g.name;this.sc.add(o)
   }
   this.sight=new Sight(this.directory,this.forest,!lite)
   if(!lite&&data.cfg.coverTags)this.groundCover=new Understory(data,u,()=>this.coverMaterial,air+'\n'+surface)
   if(this.groundCover)closeLeaves(this.forest,this.groundCover.scene,this.mats[0])
   const cap=this.forest.reduce((s,r)=>r.profile?s+r.coords.length/8:s,0)
   this.billboard=fixed(new T.Mesh(billboards(cap),this.green));this.billboard.frustumCulled=false
   this.cards.add(this.billboard)
   this.waterView=new WaterVisibility(this)
   this.lastPos=new T.Vector3(0,0,99999);this.lastLight=new T.Vector3(0,0,99999)
   this.sunCache=null;this.q=-1;this.time=-1;this.clockHour=null;this.changeSerial=0
   this.setTime(0);this.setQuality(lite?0:1)
 }
 setHallYear(year){
   if(![2025,2026].includes(year)||year===this.hallYear)return
   this.hallYear=year;this.lastPos.z=99999;this.refresh=true
 }
 setSeason(value){
   const next=clamp(Number(value)||0,0,1)
   if(next===this.u.autumn.value)return
   this.u.autumn.value=next;this.lastPos.z=99999;this.lastMirror=-1
   if(this.clockHour!==null)this.setClock(this.clockHour)
   this.refresh=true
 }
 applySun(s,index=null){
   const t=coefficients(this.cfg.air,s),u=this.u
   this.sun=s;this.time=index??t.index;this.changeSerial++
   u.sunDir.value.fromArray(t.dir);u.sunColor.value.fromArray(t.sun)
   u.skyColor.value.fromArray(t.ambient);u.hazeColor.value.fromArray(t.haze)
   u.illum.value=t.lamp;u.mode.value=t.mode;u.fogPower.value=t.fog
   u.sunPath.value.fromArray(t.solar);u.moonPath.value.fromArray(t.moon)
   u.scattering.value.set(t.page,t.night,t.twilight,t.evening);u.skyAlt.value=t.alt
   this.refresh=true;this.lastLight.z=99999
 }
 setTime(v){
   if(v===this.time&&this.clockHour===null)return
   this.clockHour=null
   this.applySun(anchor(v),v)
 }
 setClock(value){
   if(!Number.isFinite(value))return
   this.clockHour=clamp(value,0,24)
   this.applySun(solar(this.clockHour,this.u.autumn.value))
 }
 setQuality(q){
   if(q===this.q)return
   this.q=q;this.u.quality.value=q
   this.sunCache?.dispose()
   this.sunCache=new SunCache(this.r,this.u,q,depthRT)
   this.resize()
   this.refresh=true;this.lastPos.z=99999
 }
 resize(){
   let w=Math.max(1,Math.round(this.canvas.clientWidth)),h=Math.max(1,Math.round(this.canvas.clientHeight))
   const pixels=[1080000,2304000,4950000][this.q]
   const ratio=Math.min(window.devicePixelRatio||1,[1,1.45,2][this.q],Math.sqrt(pixels/(w*h)))*[.83,1,1.075][this.q]
   const aspect=w/h
   w=Math.max(4,Math.round(w*ratio));h=Math.max(4,Math.round(h*ratio))
   this.eye.aspect=aspect;this.twin.aspect=aspect
   this.r.setSize(w,h,false)
   this.target?.dispose();this.mirror?.dispose()
   const aa=Math.min([0,2,4][this.q],this.r.capabilities.maxSamples)
   this.target=depthRT(w,h,false,aa,!!this.clip)
   const r=[.35,.52,.75][this.q]
   this.mirror=this.clip?depthRT(Math.floor(w*r),Math.floor(h*r),false,0,true):new T.WebGLRenderTarget(Math.floor(w*r),Math.floor(h*r))
   this.u.texel.value.set(1/w,1/h)
   this.u.source.value=this.target.texture
   this.u.depths.value=this.target.depthTexture
   this.lastMirror=-1
 }
 updateGeometry(p,force=false){
   const step=[5.,3.6,2.7][this.q]
   if(!force && this.lastPos.distanceToSquared(p)<sq(step))return
   this.lastPos.copy(p)
   this.sight.invalidate()
   this.groundCover?.update(p,this.q,this.u.autumn.value)
   const scale=[.69,1,1.42][this.q]
   const limits=[Infinity,410*scale,128*scale,103*scale]
   const cp=this.billboard.geometry
   const stem=cp.attributes.stem,crown=cp.attributes.crown
   let j=0
   const roots=[]
   for(const r of this.directory){
     r.o.visible=(!r.season||this.hallYear===r.season)&&(r.g.detail===0||r.g.geo.boundingBox.distanceToPoint(p)<=limits[r.g.detail])
   }
   for(const r of this.forest){
     const {coords:a,o,profile:f,kind,close}=r,v=o.instanceMatrix.array
     if(close)close.count=0
     const tree=kind==='tree',shrub=kind==='bush',tiny=kind==='grass'
     let near=scale*(tree?111:shrub?44:tiny?48:Math.max(50,Math.min(380,98+14*(r.box.max.z-r.box.min.z))))
     let far=tree?Infinity:shrub?scale*265:near
     const reading=r.o.name.startsWith('室内微距·')
     if(reading)far=[7.8,8.7,9.2][this.q]
     if(!f)near=far
     const a2=near*near,b2=far*far
     let count=0
     for(let i=0;i<a.length;i+=8){
       let x=a[i],y=a[i+1],z=a[i+2]
       if(reading&&Math.abs(z-p.z)>2.4)continue
       let d=sq(x-p.x)+sq(y-p.y)+sq(z-p.z)
       if(d>b2)continue
       if(tree&&d<sq(23.))roots.push([d,x,y,z,Math.max(.36,.61*(a[i+4]+a[i+5]))])
       if(d<=a2){
         pose(v,count*16,a,i)
         if(close&&this.q>0&&d<sq(18.)&&close.count<48&&a[i+6]*close.geometry.userData.lowest>2.62)
           pose(close.instanceMatrix.array,16*close.count++,a,i)
         count++
       }else if(f){
         let flip=(i&8)?-1:1
         let tone=.95+.11*Math.sin(y*12.+x)
         stem.setXYZW(j,x,y,z+f.z0*a[i+6],(f.guild??0)+tone*.125)
         crown.setXYZW(j,f.w*.5*(a[i+4]+a[i+5]),f.h*a[i+6],f.index,flip)
         j++
       }
     }
     o.count=count;o.visible=count>0
     if(close){
       close.visible=close.count>0
       if(close.visible){close.instanceMatrix.needsUpdate=true;this.groundCover.scene.visible=true}
     }
     if(count>0){o.instanceMatrix.clearUpdateRanges();o.instanceMatrix.addUpdateRange(0,count*16);o.instanceMatrix.needsUpdate=true}
   }
   roots.sort((a,b)=>a[0]-b[0])
   const nearby=this.u.rootShade.value
   nearby.fill(0)
   for(let i=0;i<Math.min(12,roots.length);i++){
     const [_,x,y,z,r]=roots[i]
     nearby.set([x,y,z,1./(r*r)],4*i)
   }
   cp.instanceCount=j
   for(const a of [stem,crown]){a.addUpdateRange(0,j*4);a.needsUpdate=true}
 }

 scene(camera,target){
   const u=this.u
   let y=Math.tan(Math.PI/360*camera.fov)
   u.halfLens.value.set(camera.aspect*y,y)
   u.orientation.value.setFromMatrix4(camera.matrixWorld)
   this.r.setRenderTarget(target);this.r.clear(true,true,true)
   this.r.render(this.sky,this.lens)
   if(this.eye.position.z<80){
     this.sight.begin(camera,u.reflection.value?u.lakeZ.value-.12:-Infinity)
     try{this.r.render(this.sc,camera)}finally{this.sight.end()}
   }else this.r.render(this.sc,camera)
   this.r.render(this.cards,camera)
   const cover=this.groundCover?.scene
   if(cover?.visible)this.groundCover.draw(this.r,camera,u.reflection.value?u.lakeZ.value-.12:-Infinity)
 }
 draw(c,t){
   const u=this.u,r=this.r
   r.info.reset()
   const eye=this.eye
   eye.position.set(c.pos[0],c.pos[1],c.z??c.pos[2])
   const p=eye.position
   const dir=direction(c.yaw,c.pitch)
   eye.fov=c.fov;eye.updateProjectionMatrix();eye.lookAt(p.clone().add(dir));eye.updateMatrixWorld()
   this.updateGeometry(p)
   this.lightField.locate(p,u)
   u.phase.value=t
   this.sunCache.update(this,p)
   const nearLake=p.x>-561&&p.x<724&&p.y>-717&&p.y<738&&p.z>-5.81&&p.z<300
   const floor=reflectionFloor(this.cfg.polished,p)
   this.glazing?.draw(this,dir,floor)
   const showPonds=nearLake&&!floor&&dir.z<.78&&!(this.q===0&&this.lite&&p.z>110.)
   const mirror=(!!floor&&dir.z<.78)||(showPonds&&this.waterView.visible(eye,this.refresh))
   u.isLake.value=mirror&&!floor?1:0
   u.polish.value=mirror&&floor?1:0
   // Wind changes the water normals in the main pass. Reflected geometry
   // normally follows camera motion. Sample wind and cloud drift while stationary too.
   const key=mirror?[p.x,p.y,p.z,c.fov,c.yaw,c.pitch,this.q,this.changeSerial,eye.aspect].join(','):null
   const clip=this.clip
   if(clip){
     clip.clipControlEXT(clip.LOWER_LEFT_EXT,clip.ZERO_TO_ONE_EXT)
     r.state.buffers.depth.setClear(0)
   }
   try{
   if(mirror&&(this.refresh||this.lastMirror!==key||(!floor&&this.q>0&&Math.abs(t-this.lastRipples)>(this.q===2?.155:.33)))){
     this.lastRipples=t
     this.lastMirror=key
     this.mirrorPasses=(this.mirrorPasses||0)+1
     let twin=this.twin
     // Keep a border of real scene colour for distorted water samples.
     twin.fov=floor?c.fov:360/Math.PI*Math.atan(1.072*Math.tan(c.fov*Math.PI/360))
     twin.updateProjectionMatrix()
     u.lakeZ.value=floor?.z??reflectionLevel(this.cfg.reaches,p,dir,this.lastFloor?LAKE:u.lakeZ.value)
     this.lastFloor=floor
     twin.position.copy(p);twin.position.z=u.lakeZ.value*2.-p.z
     dir.z=-dir.z
     twin.lookAt(twin.position.clone().add(dir));twin.updateMatrixWorld()
     u.lakeVP.value.multiplyMatrices(twin.projectionMatrix,twin.matrixWorldInverse)
     u.lakeImage.value=null;u.reflection.value=1
     for(const o of this.river)o.visible=false
     this.scene(twin,this.mirror)
     for(const o of this.river)o.visible=true
     u.lakeImage.value=this.mirror.texture;u.reflection.value=0
   }else u.lakeImage.value=mirror?this.mirror.texture:null
   this.refresh=false
   const proxy=this.waterView.mesh
   if(proxy)proxy.visible=!!showPonds&&p.z<=26
   try{this.scene(eye,this.target)}finally{if(proxy)proxy.visible=false}
   }finally{
     if(clip){
       clip.clipControlEXT(clip.LOWER_LEFT_EXT,clip.NEGATIVE_ONE_TO_ONE_EXT)
       r.state.buffers.depth.setClear(1)
     }
   }
   r.setRenderTarget(null)
   r.render(this.finish,this.lens)
   if(this.issue)throw Error('图形驱动无法编译场景着色器。'+this.issue.slice(0,140))
 }
}
