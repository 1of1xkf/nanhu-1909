import * as T from '../campus/vendor/three.module.js'
import {loadHero,heroProgram,heroRange,drawHero} from './hero.js'
export {loadHero}
import {HeroLight} from './heroLight.js'
import {DeerGarden,isYardAnimal} from './yard.js'
import {updateBounds,inView} from './skinBounds.js'
import {InteriorDepth} from './interiorDepth.js'
import {RoomPlanes} from './roomPlanes.js'
import {Teaching} from './boxue.js'
import {CampusView} from '../campus/engine.js'
import air from '../campus/air.glsl'
import surface from '../campus/surface.glsl'
import vertex from './actors.glsl'
import baseColor from './actorColor.glsl'
import drops from './glass.glsl'
import portraitShader from './portrait.glsl'
const color=drops+'\n'+portraitShader+'\n'+baseColor
import {v3,mat4,srgb,clamp,smooth,TAU,PI} from './kit.js'
import {studentPart,outfits} from './people.js'
import {rig,pose} from './rig.js'
import {patchWeather} from './weather.js'
import {makeSigns} from './paint.js'

const WIDTH=104
import headlamps from './beam.glsl'
import {Mirrors} from './rear.js'
import {ReflectionBudget,RearView} from './reflections.js'
import {enableCuts} from './cuts.js'
import {Projectors} from './projectors.js'
import {installWakes} from './swans.js'
import {roadFinish,bindPavement} from './paving.js'
// Fade only the leaves physically between the orbit camera and its subject.
// Geometry farther behind the student remains solid even at maximum zoom.
const trimLeaves=`
 if((leaf||extra.z==-2.||extra.z< -2.5)&&reflection<.5&&focusBoom.w>0.&&range<focusBoom.w+1.){
   float t=dot(p-cameraPosition,focusBoom.xyz);
   if(t>0.&&t<focusBoom.w-.055){
    float side=length(p-cameraPosition-focusBoom.xyz*t);
    float width=mix(.618,.932,smoothstep(.08,3.3,t));
    float visible=smoothstep(width*.67,width*1.125,side)*smoothstep(.18,.89,range);
    if(visible<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
   }
 }
`
const dyn=`uniform mat4 dynamicVP;
uniform vec4 dynamicBox;
uniform float dynamicGrid;
float movingShadow(vec3 p,vec3 n,float s,float travel){
 if(travel>22.||s<.018)return s;
 vec3 pt=(dynamicVP*vec4(p+dynamicGrid*(n*.52+sunDir*.27),1.)).xyz*.5+.5;
 pt.xy=pt.xy*dynamicBox.xy+dynamicBox.zw;
 float oc=shadePCF(shade0,pt,shadowStep.xy,.76,false);
 return min(s,mix(.025+.975*oc,1.,smoothstep(16.,22.,travel)));
}
`
const depthShader=`in vec2 uv0;
flat in float tag;
uniform sampler2D costumes;
out vec4 pixel;
void main(){
 if(tag==16.||tag==25.||tag==26.||tag==37.||tag==38.)discard;
 if((tag==4.||tag==9.||tag==39.||tag==3.||tag==2.)&&texture(costumes,uv0).a<.3)discard;
 pixel=vec4(0.);
}
`
const declarations=surface.slice(surface.indexOf('uniform sampler2D shadowCaster;'),surface.indexOf('float levelAt'))
const shades=surface.slice(surface.indexOf('float shadePCF'),surface.indexOf('// @finishes')).replace(/\r\n/g,'\n')
const spots=surface.slice(surface.indexOf('vec3 spots'),surface.indexOf('// Standing and slow-moving'))
function spliceShadows(src){
 const i=src.indexOf('float sunlight('),j=src.indexOf('return s;\n}',i)
 if(i<0||j<0)throw Error('校园光照接口发生变化，请检查接入。')
 return src.slice(0,i)+dyn+src.slice(i,j)+'return movingShadow(p,n,s,travel);\n}'+src.slice(j+11)
}
const lighting=air+'\nprecision highp sampler2DShadow;\n'+declarations+'\n'+spliceShadows(shades)+'\n'+spots+'\n'+headlamps+'\n'
const actorFragment=lighting+color
// All actor passes supply their own GLSL 3 inputs and write their own
// coverage. Give Three a single program for a shader pair even when the
// draw state changes between opaque, multisampled and blended surfaces.
const actorHeader=`precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
precision highp usampler2D;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
`
const actorInputs=actorHeader+`in vec3 position;
in vec3 normal;
uniform mat4 projectionMatrix;
`
const createMat=(u,v,f,opts={})=>new T.RawShaderMaterial({
 uniforms:u,glslVersion:T.GLSL3,
 vertexShader:v.startsWith(actorHeader)?v:actorInputs+v,
 fragmentShader:f.startsWith(actorHeader)?f:actorHeader+f,
 side:T.DoubleSide,forceSinglePass:true,...opts
})
const whites=Array.from({length:5},()=>[1,1,1])
const identity=mat4()
// All garments on one student share a row. This replaces a separate
// full-capacity texture upload and uniform rebind for each mesh family.
class PoseAtlas{
 constructor(u){
  this.uniform=u.skeletons
  this.count=0;this.grow(256)
 }
 grow(n){
  const tex=this.tex,arr=new Float32Array(WIDTH*n*4)
  if(tex)arr.set(tex.image.data)
  const previous=this.bounds
  this.bounds=new Float32Array(n*4)
  if(previous)this.bounds.set(previous)
  this.mask=new Uint8Array(n)
  this.tex=new T.DataTexture(arr,WIDTH,n,T.RGBAFormat,T.FloatType)
  this.uniform.value=this.tex
  this.capacity=n
  tex?.dispose()
 }
 write(bones,palette=whites,state=null,inside=0,grip=0,face=null,radius=1.61){
  if(this.count===this.capacity)this.grow(this.capacity*2)
  const id=this.count++,row=id*WIDTH*4,arr=this.tex.image.data
  for(let j=0;j<bones.length;j++)arr.set(bones[j].elements,row+j*16)
  const root=bones[0].elements,j=id*4
  this.bounds[j]=root[12]+root[8]*.93
  this.bounds[j+1]=root[13]+root[9]*.93
  this.bounds[j+2]=root[14]+root[10]*.93
  this.bounds[j+3]=radius
  let k=row+384
  for(let i=0;i<5;i++,k+=4)arr.set(palette[i]||whites[0],k)
  if(state)arr.set(state,k)
  else{arr[k]=0;arr[k+1]=0;arr[k+2]=0;arr[k+3]=0}
  arr[k+4]=inside;arr[k+5]=grip
  if(face)arr.set(face,k+6)
  if(!face||face.length<6)arr.fill(0,k+6+(face?.length||0),k+12)
  return id
 }
}
export class Batch{
 constructor(sys,key,geo,capacity,mat){
  this.geo=geo;this.count=0;this.shadowCount=0;this.key=key;this.atlas=sys.atlas
  this.caster=key!=='occlusion'&&key!=='glass'&&!key.includes('Glass')
  this.grow(capacity)
  const mesh=this.mesh=new T.Mesh(geo,mat);mesh.name=key
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false
  sys.scene.add(mesh)
 }
 grow(size){
  const attr=this.indices,old=this.queue
  const oldShadow=this.shadow
  this.shadow=new Uint16Array(size)
  if(oldShadow)this.shadow.set(oldShadow)
  this.queue=new Uint16Array(size)
  if(old)this.queue.set(old)
  this.indices=new T.InstancedBufferAttribute(new Float32Array(size),1).setUsage(T.DynamicDrawUsage)
  if(attr)this.indices.array.set(attr.array)
  this.geo.setAttribute('poseRow',this.indices)
  delete this.geo._maxInstanceCount
 }
 cast(id){
  if(this.shadowCount>=this.indices.count)this.grow(2*this.shadowCount)
  this.shadow[this.shadowCount++]=id
 }
 add(id,shadow=true){
  if(this.count>=this.indices.count)this.grow(2*this.count)
  this.queue[this.count++]=id
  if(shadow&&this.caster)this.cast(id)
  return true
 }
 append(bones,palette,state,inside,grip,face){
  return this.add(this.atlas.write(bones,palette,state,inside,grip,face,4.78))
 }
 commit(){
  if(!this.count){this.mesh.visible=false;if(this.edge)this.edge.visible=false}
 }
 prepare(mask,depth,planes,floor,rooms){
  const boxes=planes&&!depth&&this.clipBox
  let n=0,dirty=false
  const a=this.indices.array,list=depth?this.shadow:this.queue,count=depth?this.shadowCount:this.count
  for(let i=0;i<count;i++){
   const key=list[i]
   if(mask[key]&&(!boxes||inView(boxes,i*6,planes,floor)&&(!rooms||!rooms.covers(boxes,i*6,this.geo.index.count/3)))){
    if(a[n]!==key){a[n]=key;dirty=true}
    n++
   }
  }
  this.mesh.visible=n>0
  this.geo.instanceCount=n
  if(dirty&&n>0)this.indices.needsUpdate=true
 }
}
export class Actors {
 constructor(e,actors){
  this.engine=e;this.assets=actors;this.batches=new Map();this.scene=new T.Scene()
  const u=e.u
  Object.assign(u,{skeletons:{value:null},costumes:{value:actors.tex},signs:{value:makeSigns()},wet:{value:0},
   dynamicVP:{value:mat4()},dynamicBox:{value:new T.Vector4()},dynamicGrid:{value:1},focusBoom:{value:new T.Vector4()}, 
   })
  u.portraitLight={value:0}
  this.atlas=new PoseAtlas(u);this.tight=true
  this.frustum=new T.Frustum();this.clipMatrix=mat4();this.sphere=new T.Sphere();this.liveList=[]
  this.opaque=createMat(u,vertex,actorFragment)
  this.hero=actors.heroUniforms?heroProgram(this,lighting,createMat):null
  if(e.clip&&this.hero)e.useReversed(this.hero)
  if(this.hero){
   this.localLight=new HeroLight(this,createMat)
   this.groom=createMat(u,this.hero.vertexShader,this.hero.fragmentShader,{alphaToCoverage:true})
   this.groom.defaultAttributeValues=this.hero.defaultAttributeValues
   if(e.clip)e.useReversed(this.groom)
   // A single shared draw for close, translucent tips. The same strands
   // write depth once for their opaque cores. Reuse the VBO and program.
   if(!e.lite){
    const pass=Object.create(u)
    pass.groomLayer={value:2}
    this.fringe=createMat(pass,this.hero.vertexShader,this.hero.fragmentShader,{
     transparent:true,depthWrite:false,
     blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
     blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
    })
    this.fringe.defaultAttributeValues=this.hero.defaultAttributeValues
    if(e.clip)e.useReversed(this.fringe)
   }
  }
  this.glass=createMat(u,vertex,actorFragment,{transparent:true,depthWrite:false})
  if(e.clip){e.useReversed(this.opaque);e.useReversed(this.glass)}
  this.depth=createMat(u,vertex,depthShader,{defines:{ACTOR_DEPTH:1},polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  this.shadowCam=new T.OrthographicCamera(-23,23,23,-23,.05,155)
  this.shadowCam.up.set(0,0,1)
  this.tmpRig=rig()
  this.projectors=new Projectors(u)
 }
 get(key,build,capacity=12,transparent=false){
  let b=this.batches.get(key)
  if(!b){
   b=new Batch(this,key,build(),capacity,transparent?this.glass:this.opaque)
   this.batches.set(key,b)
  }
  return b
 }
 addLamp(p,v,who){this.projectors.add(p,v,who)}
 begin(near,cam,active){
  this.atlas.count=0;this.heroId=null
  this.viewpoint=cam
  for(const b of this.batches.values())b.count=b.shadowCount=0
  this.projectors.begin(near,cam||{x:0,y:0},active)
 }
 part(female,role,lod,part,alt=0){
  const body=part==='body',short=role==='runner'||role==='summer'||role==='kit'
  const id=body?role:part==='bag'?+short:(part==='hair'||part==='head'||part==='portrait')?alt:0
  const key=part+Number(female)+'_'+lod+'_'+id
  let b=this.batches.get(key)
  if(!b){
   b=this.get(key,()=>studentPart(this.assets,female,role,lod,part,alt),[24,58,128][lod])
   b.student=true
  }
  return b
 }
 person(desc,root,lod=0){
  let {female=false,role='student',bag=true,specs=false,alt=false}=desc
  if(role==='worker')female=false
  const m=pose(this.tmpRig,desc,root)
  const palette=desc.palette||outfits[desc.outfit??+female]
  const sports=role==='runner'||role==='kit'
  const number=desc.number||(role==='kit'?9:0)
  const state=[number,+bag,sports?2:role==='summer'?1.25:+['worker','pullover'].includes(role),desc.skin||0]
  const grip=desc.user?(desc.vehicle?(desc.fit??1):desc.prop?-.978:smooth(1.31,4.91,desc.speed||0)*.64):desc.vehicle?(desc.fit??1):desc.prop?-.978:smooth(1.5,3.5,desc.speed||0)*.94
  const dt=desc.time||0,id=desc.seed||desc.skin||.713
  const t=Math.abs(((dt+.796*id)/(3.64+.607*Math.sin(id))+.5)%1-.5)
  const blink=1-smooth(.002,.023,t)
  // The head is independent of the garment. Baking the four sculpts in
  // advance keeps animation, blinking and gaze in the shared pose stream.
  const feature=(desc.features??(desc.seed!=null?Math.floor(Math.abs(id*172.719)):0))&3
  const aspect=desc.user||desc.features!=null?0:(desc.face??(desc.seed?Math.sin(id*8.51):0))*.441
  // Eyes close faster than they reopen. Vary the interval without
  // changing the time step or the blink stream of any other student.
  const phase=desc.user?dt*.256+.061*Math.sin(dt*.704)+.024*Math.sin(dt*1.36)-.716:0
  const lidTime=(phase-Math.round(phase))*3.9
  const close=desc.user?(desc.holdLids?0:smooth(-.066,-.009,lidTime)*(1-smooth(.009,.114,lidTime))):blink
  const blinkAmount=desc.blink??close,talk=(desc.chat||0)*(.5+.5*Math.sin(dt*17.41))
  const gaze=(desc.gaze??desc.look??0)*.46+.028*Math.tanh(7*Math.sin(1.17*dt+id))+.012*Math.sin(3.16*dt)
  const glance=desc.user?.048*Math.tanh(6.1*(Math.sin(dt*1.36)+.34*Math.cos(.96*dt)))+.017*Math.sin(.51*dt):0
  const face=[desc.veil||0,aspect,blinkAmount,talk,feature+(female?4:0),clamp(gaze+glance,-.44,.44)]
  let idPose=this.atlas.write(m,palette,state,desc.inside||0,grip,face)
  if(desc.user&&this.hero){
   const grade=this.avatarLod=heroRange(this,desc,root)
   if(grade<2){
    drawHero(this,desc,root,grade,idPose,feature,grip)
    return m
   }
  }
  // The moving shadow atlas resolves 2.4-6.5 cm per texel. Keep fingers
  // on the foreground figure, use a cheaper silhouette behind the camera
  // and on classmates in the rows beyond the immediate neighbours.
  let lowShadow=false
  if(this.viewpoint&&lod===0&&!desc.user&&this.engine.u.skyAlt.value>=-1.5){
   const p=this.viewpoint,b=root.elements
   const d=(p.x-b[12])**2+(p.y-b[13])**2+(p.z-b[14]-.9)**2
   lowShadow=d>[4.8,10.24,32.49][this.engine.q]
  }
  const put=(part,opt)=>{
   const low=lowShadow&&part!=='specs'
   this.part(female,role,lod,part,opt).add(idPose,!low)
   if(low)this.part(female,role,1,part,opt).cast(idPose)
  }
  const hair=role==='runner'||role==='worker'?4:alt|0
  put('body')
  if(face[0]<0){
   face[0]=1;idPose=this.atlas.write(m,palette,state,desc.inside||0,grip,face)
  }
  if(lod===0){
   const b=root.elements,q=this.viewpoint
   const close=!q||desc.user||(q.x-b[12])**2+(q.y-b[13])**2+(q.z-b[14]-1.26)**2<5.1
   this.part(female,role,0,close?'portrait':'head',feature).add(idPose,!lowShadow)
  }
  put('hair',hair)
  if(bag)put('bag')
  if(specs&&lod===0)put('specs')
  return m
 }
 commit(){
  this.projectors.finish()
  this.atlas.tex.needsUpdate=true
  this.live=0;this.instances=0;this.liveList.length=0
  let primitives=0
  for(const b of this.batches.values()){
   b.commit()
   if(b.count){
    this.instances+=b.count;this.live++
    if(b.student){
     primitives+=b.count*b.geo.index.count/3
     if(this.tight)updateBounds(b,WIDTH*4)
    }
   }
   if(b.count||b.shadowCount)this.liveList.push(b)
  }
  this.crowded=primitives>(this.crowded?1040000:1360000)
 }
 draw(camera,depth=false){
  const e=this.engine,{atlas:a,frustum,sphere}=this
  const plane=camera===e.twin?e.u.lakeZ.value-.15:-Infinity
  const lens=camera===e.twin&&e.reflector.useCrop?e.reflector.cropped:camera.projectionMatrix
  frustum.setFromProjectionMatrix(this.clipMatrix.multiplyMatrices(lens,camera.matrixWorldInverse))
  for(let i=0;i<a.count;i++){
   const k=i*4
   sphere.center.fromArray(a.bounds,k)
   sphere.radius=a.bounds[k+3]
   a.mask[i]=+(sphere.center.z+sphere.radius>=plane&&frustum.intersectsSphere(sphere))
  }
  const detail=!!(this.fringe&&this.avatarLod===0&&!depth&&camera===e.eye&&e.q>0&&this.hairEdges!==false)
  if(this.fringe)e.u.groomLayer.value=+detail
  const rp=e.roomPlanes
  const rooms=(!depth&&rp?.active&&rp.cullPeople&&rp.camera===camera&&e.eye.position.z<80&&rp.panels.length)?rp:null
  for(const b of this.liveList){
   if(b.hideEye&&camera===e.eye&&!depth)b.mesh.visible=false
   else b.prepare(a.mask,depth,this.tight&&frustum.planes,plane,rooms)
   if(b.edge)b.edge.visible=detail&&b.mesh.visible
  }
  e.r.render(this.scene,camera)
 }
 configure(){
  // The short and medium static shadow regions remain cached. A third region
  // below the medium cascade is dedicated to moving bones, never to scenery.
  const e=this.engine,{sunCache:sc,u}=e,t=sc.textures[0]
  const a=sc.views[0].size,b=sc.views[1].size
  const n=this.shadowSize=Math.min(b,[704,1344,1920][e.q])
  const h=Math.max(a,n+b),w=a+b
  t.setSize(w,h)
  u.shadowMap0.value.set(a/w,a/h,0,0)
  u.shadowMapM.value.set(b/w,b/h,a/w,0)
  u.shadowStep.value.y=1/h
  u.dynamicBox.value.set(n/w,n/h,a/w,b/h)
  u.dynamicGrid.value=46/n
  const update=sc.update.bind(sc)
  sc.update=(engine,p)=>{update(engine,p);engine.yard?.prepare(p);this.drawDepth(p);this.localLight?.render();engine.yard?.localSun()}
 }
 drawDepth(p){
  const e=this.engine,{sunCache:sc,r,u}=e
  const n=this.shadowSize,t=sc.textures[0],cam=this.shadowCam
  const l=u.sunDir.value
  cam.position.copy(p).addScaledVector(l,75)
  cam.lookAt(p);cam.updateMatrixWorld()
  u.dynamicVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  if(u.skyAlt.value< -1.5)return
  t.viewport.set(sc.views[0].size,sc.views[1].size,n,n)
  t.scissor.copy(t.viewport)
  r.setRenderTarget(t)
  r.clear(false,true,false)
  this.scene.overrideMaterial=this.depth
  try{this.draw(cam,true)}finally{this.scene.overrideMaterial=null}
  e.yard?.draw(cam,true)
 }
}
export class GameView extends CampusView {
 constructor(canvas,lite){
  super(canvas,null,lite)
  for(const mat of [...this.mats,this.green,this.coverMaterial].filter(Boolean)){
   let src=spliceShadows(mat.fragmentShader.replace(/\r\n/g,'\n'))
   src=src.replace('float sunlight(',headlamps+'\nfloat sunlight(')
   src=src.replace('pixel=vec4(grade(color),opacity);','color+=beams(p,N)*albedo;pixel=vec4(grade(color),opacity);')
   mat.fragmentShader=('uniform vec4 focusBoom;\n'+src).replace('float transmission=.46;',trimLeaves+'float transmission=.46;')
  }
  roadFinish(this);installWakes(this)
  patchWeather(this);enableCuts(this);this.rear=new Mirrors(this)
  // Skin, eyes and fabric have moving, baked occlusion. Bypass the wide
  // screen-space contact radius on those pixels only, even in close-ups.
  const finish=this.finish.children[0].material
  finish.fragmentShader=finish.fragmentShader
   .replace('vec3 color=texture(source,tc).rgb;','vec4 surfaceColor=texture(source,tc);vec3 color=surfaceColor.rgb;')
   .replace('float contact(vec3 p){','float contact(vec3 p, float radiusFactor){')
   .replace('float radius=clamp(-p.z*.021,.39,2.36);','float radius=clamp(-p.z*.021,.39,2.36)*radiusFactor;')
   .replace('float occ=contact(p);','bool dermis=surfaceColor.a<.006;float occ=mix(1.,contact(p,dermis?.055:1.),dermis?.378:1.);')
  this.reflector=new ReflectionBudget(this)
 }
 async prime(withPlayer=false){
  const base=super.prime()
  if(!withPlayer)return base
  // Queue the player's actual programs while the city is compiling and
  // the local mesh packs are still decoding. compileAsync never draws.
  const a=this.readyActors=new Actors(this,{heroUniforms:{}})
  this.yard=new DeerGarden(this,lighting,createMat)
  if(this.warmGarden)this.yard.prefetch()
  const sc=new T.Scene(),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
  for(const mat of [a.hero,a.opaque,a.depth,a.lens,a.localLight.depth,...this.yard.materials()])sc.add(new T.Mesh(geo,mat))
  const target=new T.WebGLRenderTarget(4,4)
  const r=this.r,previous=r.getRenderTarget()
  try{
   r.setRenderTarget(target)
   const pending=r.compileAsync(sc,this.eye)
   r.setRenderTarget(previous)
   await Promise.all([base,pending])
  }finally{
   r.setRenderTarget(previous)
   sc.clear();geo.dispose();target.dispose()
  }
 }
 connect(data){
  data.groups=data.groups.filter(g=>!isYardAnimal(g.name))
  super.connect(data)
  if(data.cfg.boxue)this.teaching=new Teaching(this,data)
  this.pavingData=data
  this.reflector.install()
  if(this.clip&&!this.lite)this.roomPlanes=new RoomPlanes(this)
  if(this.clip&&!this.lite)this.shellDepth=new InteriorDepth(this)
 }
 addActors(assets){
  if(this.readyActors&&assets.heroUniforms){
   this.actors=this.readyActors
   this.actors.assets=assets
   this.u.costumes.value=assets.tex
   Object.assign(this.u,assets.heroUniforms)
   this.readyActors=null
  }else this.actors=new Actors(this,assets)
  bindPavement(this,this.pavingData)
  this.yard??=new DeerGarden(this,lighting,createMat)
  this.pavingData=null
  this.actors.configure()
 }
 setQuality(q){
  const before=this.q
  super.setQuality(q)
  if(this.actors&&q!==before)this.actors.configure()
 }
 updateGeometry(p,force=false){
  const changed=!this.lastPos.equals(p)
  super.updateGeometry(p,force)
  this.teaching?.update(p,force||changed&&this.lastPos.equals(p))
 }
 scene(camera,target){
  if(camera===this.twin){
   if(!this.reflector.accept(camera,target))return
   if(this.reflector.strip(camera,target)===false)return
  }
  if(camera===this.eye&&this.rear.request){
   this.rearView??=new RearView(this)
   this.rear.draw((eye,buffer)=>this.rearView.render(eye,buffer))
  }
  super.scene(camera,target)
  this.teaching?.draw(camera)
  this.yard?.draw(camera)
  if(this.actors)this.actors.draw(camera)
  if(this.precipitation?.rain.visible&&this.u.reflection.value<.5)this.r.render(this.precipitation.scene,camera)
 }
}

