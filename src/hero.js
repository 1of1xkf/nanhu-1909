// Only the controllable avatar uses the close shaders. It still shares the
// existing animation atlas, culling, rear-view, lake and depth conventions.
import * as T from '../campus/vendor/three.module.js'
import {heroWear,loadWear} from './heroWear.js'
import {heroHair,loadHair} from './heroHair.js'
import {heroHelmet} from './heroHelmet.js'
import {heroFrames,lensShader} from './heroFrames.js'
import {heroSkin,loadSkin} from './heroSkin.js'
import vert from './heroVertex.glsl'
import wearV from './heroWearV.glsl'
import hairV from './heroHairV.glsl'
import skinV from './heroSkinV.glsl'
import frag from './heroSurface.glsl'
import wear from './heroWear.glsl'
import hair from './heroHair.glsl'
import skin from './heroSkin.glsl'
import {smooth} from './kit.js'

export async function loadHero(assets,options={}){
 assets.heroUniforms={}
 await Promise.all([loadSkin(assets),loadHair(assets,options),loadWear(assets)])
 return assets
}
export function heroProgram(sys,common,mat){
 const u=sys.engine.u
 Object.assign(u,sys.assets.heroUniforms,{
  handCurl:{value:new T.Vector2()},heroAction:{value:new T.Vector4()},groomLayer:{value:0},heroMotion:{value:new T.Vector4()},heroPose:{value:new T.Vector4()},heroEye:{value:new T.Vector4()},
 })
 const material=mat(u,vert.replace('// @parts',[wearV,hairV,skinV].join('\n')),
             common+'\n'+frag.replace('// @parts',[wear,hair,skin].join('\n')))
 Object.assign(material.defaultAttributeValues,{skinChart:[0,0,0],rootLight:[1,1,1,1],fistMm:[0,0,0],fistNormal:[0,0,1],morphMm:[0,0,0],endNormal:[0,0,1]})
 // Preserve the underlying skin coverage selector in the offscreen
 // target. Only the RGB contribution of the clear lens is blended.
 sys.lens=mat(u,material.vertexShader,lensShader,{transparent:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 sys.lens.defaultAttributeValues=material.defaultAttributeValues
 if(sys.engine.clip)sys.engine.useReversed(sys.lens)
 return material
}
export function heroRange(sys,actor,root){
 const camera=sys.viewpoint
 if(!camera||actor.preview)return 0
 const e=root.elements
 const range=Math.hypot(camera.x-e[12],camera.y-e[13],camera.z-e[14]-1.29)
 // LOD hysteresis avoids reselecting a different mesh on every footfall.
 if(range>(sys.avatarLod===2?15:17.5))return 2
 if(actor.veil<0||range<(sys.avatarLod===0?2.78:2.35))return 0
 return 1
}
export function drawHero(sys,actor,root,lod,id,feature,grip){
 const {female=false,role='student',bag=true,specs=false,alt=0}=actor
 sys.heroId=id
 const style=alt&3
 const sport=role==='runner'||role==='kit'
 const skin=sport?2:role==='summer'?1:0
 const u=sys.engine.u,t=actor.time||0,step=actor.step||0
 const drive=actor.vehicle?smooth(.12,8,Math.abs(actor.speed||0))*.36:smooth(.10,4.95,actor.speed||0)
 u.heroMotion.value.set(t,drive,step-Math.floor(step),actor.skew||actor.bank||0)
 const moving=!actor.vehicle&&!actor.prop&&!actor.grasp&&!actor.sit&&!actor.stepwell
 const run=moving?(.891*smooth(1.35,3.27,actor.speed||0)+.109*smooth(3.04,5.1,actor.speed||0))*(1.-.69*(actor.vault||0)):0.
 const swing=.016*Math.sin(step*6.28318531)+.009*Math.cos(t*2.61)
 const read=actor.read||0,steady=actor.vehicle?.17:1
 const gazeY=(actor.lookUp||0)*.69-.096*read+steady*(.014*Math.tanh(6.3*Math.cos(t*1.136+.3))+.0064*Math.cos(.67*t))
 const calm=actor.preview?.815:Math.max(.0,.53-.32*drive-.33*read)
 const mouth=calm*(.68+.25*Math.sin(t*.562)+.07*Math.sin(t*1.34))
 u.heroAction.value.set(run,swing,mouth,0.)
 // Match contact to the same interval as the individual wrist IK.
 const close=d=>{
  if(d>0&&actor.stepwell!=null&&actor.stepwell<.5)return smooth(.184,.284,actor.stepwell)*(1.-smooth(.339,.453,actor.stepwell))
  if(actor.itemGrip!=null)return d>0?actor.itemGrip*.937:0.
  if(actor.prop)return d>0?.937:0.
  if(!actor.vehicle){
   const rest=.134+.019*Math.sin(t*1.63+d)+.079*drive+d*swing*.73
   return rest+(.81-rest)*run
  }
  if(!actor.board)return grip
  if(actor.vehicle==='car')return smooth(.42,.952,grip)
  if(actor.vehicle==='bus')return smooth(.34,.99,grip)
  return d===actor.mount?smooth(.38,.83,grip):smooth(.14,.58,grip)
 }
 u.handCurl.value.set(close(-1),close(1))
 u.heroPose.value.set(grip,actor.land||0,actor.air||actor.vault||0,actor.fit||0)
 u.heroEye.value.set(gazeY,actor.preview?1:0,style,role==='student'?0:skin||3)
 if(u.groomPack)u.groomPack.value=bag?1:0
 if(u.groomHelmet)u.groomHelmet.value=actor.vehicle==='ebike'&&actor.fit!==0?1:role==='runner'?2:0
 const rig=costumeMeshes(sys,actor,lod,feature)
 for(const b of rig){
  b.hideEye=b.head&&actor.veil<-.5
  b.add(id,false)
 }
 // The shared sun cascade has a texel width of 2.4 to 6.5 cm: use the
 // fitted silhouette only, never render individual lashes into that map.
 if(sys.engine.u.skyAlt.value>=-1.5){
   sys.part(female,role,1,'body').cast(id)
   sys.part(female,role,1,'hair',style).cast(id)
   if(bag)sys.part(female,role,1,'bag').cast(id)
 }
}

// Keep both detail tiers of the selected character. Repeated outfit changes
// must not pin every unused hairstyle and tailored garment in the driver.
function trim(sys){
 const limit=(sys.engine.lite?12:21)*1048576
 if(sys.fittingBytes<=limit)return
 const idle=[]
 for(const b of sys.batches.values()){
  if(b.playerBytes&&b.heroAge<sys.fittingGeneration&&!b.count)idle.push(b)
 }
 idle.sort((a,b)=>a.heroAge-b.heroAge)
 for(const b of idle){
  if(sys.fittingBytes<=limit)break
  sys.fittingBytes-=b.playerBytes
  sys.batches.delete(b.key)
  sys.scene.remove(b.mesh)
  if(b.edge)sys.scene.remove(b.edge)
  const ready=sys.assets.groom.ready
  for(const [k,g]of ready)if(g===b.geo)ready.delete(k)
  b.geo.dispose()
 }
}
function costumeMeshes(sys,actor,lod,feature){
 const {female=false,role='student',bag=true,specs=false,alt=0}=actor
 const assets=sys.assets,style=alt&3,sport=role==='runner'||role==='kit'
 const skin=sport?2:role==='summer'?1:0
 const helmet=actor.vehicle==='ebike'&&actor.fit!==0
 let slot=sys.fitting
 if(!slot||slot.helmet!==helmet||slot.female!==female||slot.role!==role||slot.bag!==bag||slot.specs!==specs||slot.style!==style||slot.feature!==feature){
  sys.fittingGeneration=(sys.fittingGeneration||0)+1
  slot=sys.fitting={helmet,female,role,bag,specs,style,feature,levels:[],since:performance.now()}
 }
 if(slot.levels[lod])return slot.levels[lod]
 const list=slot.levels[lod]=[]
 const base='hero'+Number(female)+'_'+lod+'_'
 const add=(part,make)=>{
   const key=base+part
   let batch=sys.batches.get(key)
   if(!batch){
     batch=sys.get(key,make,1)
     batch.mesh.material=part==='lens'?sys.lens:part.startsWith('hair')?sys.groom:sys.hero
     const g=batch.geo
     batch.playerBytes=g.index.array.byteLength
     for(const a of Object.values(g.attributes))batch.playerBytes+=a.array.byteLength
     sys.fittingBytes=(sys.fittingBytes||0)+batch.playerBytes
     if(part.startsWith('hair')&&!lod&&sys.fringe){
      const edge=batch.edge=new T.Mesh(batch.geo,sys.fringe)
      edge.name=key+'_transmission';edge.matrixAutoUpdate=false
      edge.visible=false;edge.frustumCulled=false;edge.renderOrder=1
      sys.scene.add(edge)
     }
     batch.playerSolid=part!=='lens'
     batch.head=/^(hair|face|specs|lens|helmet)/.test(part)
   }
   batch.heroAge=sys.fittingGeneration
   list.push(batch)
 }
 add('hands',()=>heroSkin(assets,female,skin,lod,'hands',0))
 if(skin)add('arms',()=>heroSkin(assets,female,skin,lod,'arms',0))
 if(sport)add('calves',()=>heroSkin(assets,female,skin,lod,'calves',0))
 add('clothes'+role,()=>heroWear(assets,female,role,lod,'body'))
 if(bag)add('pack'+role,()=>heroWear(assets,female,role,lod,'bag'))
 add('face'+feature,()=>heroSkin(assets,female,skin,lod,'head',feature))
 add('hair'+style,()=>heroHair(assets,female,style,lod))
 if(helmet)add('helmet'+feature,()=>heroHelmet(female,lod,feature))
 if(specs){
  add('specs',()=>heroFrames(female,lod))
  add('lens',()=>heroFrames(female,lod,true))
 }
 trim(sys)
 return list
}

// Exercise the shader and VBO upload path with a four-pixel target.
// Compile the clear lens before the first click. Never allocate another
// scene-size target, and never block on a GPU finish or pixel readback.
export function warmHero(sys,actor,boot=false){
 if(!sys?.hero||sys.heroId==null||!sys.fitting)return
 if(!boot&&(sys.fitting.warm||performance.now()-sys.fitting.since<186))return
 const e=sys.engine,r=e.r,prev=r.getRenderTarget()
 const scene=new T.Scene(),level=actor.features&3
 const target=sys.primeSurface??=new T.WebGLRenderTarget(4,4)
 const add=b=>{
  const m=new T.Mesh(b.geo,b.mesh.material)
  m.frustumCulled=false;m.matrixAutoUpdate=false
  b.geo.instanceCount=1
  if(b.indices.array[0]!==sys.heroId){
   b.indices.array[0]=sys.heroId;b.indices.needsUpdate=true
  }
  scene.add(m)
 }
 if(boot){
  for(const b of costumeMeshes(sys,{...actor,specs:true},0,level))add(b)
  costumeMeshes(sys,actor,0,level)
 }else for(const b of costumeMeshes(sys,actor,1,level))add(b)
 try{
  r.setRenderTarget(target);r.clear(true,true,false)
  r.render(scene,e.eye)
 }finally{r.setRenderTarget(prev)}
 sys.fitting.warm=true
}
