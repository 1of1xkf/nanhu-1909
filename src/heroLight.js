// A close-up receiver cannot use the same bias (several centimetres) as
// the campus's 46 m moving-shadow cascade. Restrict a second, alpha-tested
// pass to the player's local upper body. No scene geometry is duplicated.
import * as T from '../campus/vendor/three.module.js'
import {smooth} from './kit.js'

const depth=`
flat in float tag;
in vec2 uv0;
uniform sampler2D groomTexture;
out vec4 pixel;
void main(){
 int k=int(tag+.5);
 if(k>=71&&k<=78){
   if(k==74||k==78||texture(groomTexture,uv0).a<.475)discard;
 }
 if(k==84||k==89)discard;
 pixel=vec4(0.);
}
`
export class HeroLight{
 constructor(sys,mat){
  const e=sys.engine,u=e.u
  this.sys=sys
  this.scene=new T.Scene()
  this.center=new T.Vector3()
  this.cam=new T.OrthographicCamera(-.761,.761,.761,-.761,.05,6.5)
  this.cam.up.set(0,0,1)
  this.depth=mat(u,sys.hero.vertexShader,depth,{polygonOffset:true,polygonOffsetFactor:1.17,
   polygonOffsetUnits:1,colorWrite:false})
  this.depth.defaultAttributeValues=sys.hero.defaultAttributeValues
  this.first=true;this.active=true
  Object.assign(u,{localSun:{value:null},localVP:{value:new T.Matrix4()},localScale:{value:new T.Vector3()}})
 }
 render(){
  const sys=this.sys,{engine:e}=sys,{u,r}=e,id=sys.heroId
  const scale=u.localScale.value
  scale.z=0
  if(!u.localSun.value)u.localSun.value=u.shade0.value
  if(id==null||!this.active||e.lite||e.q===0||u.skyAlt.value<.02)return
  const a=sys.atlas.tex.image.data,k=id*sys.atlas.tex.image.width*4+3*16
  const c=this.center
  c.set(a[k+12]+1.653*a[k+8]+.061*a[k+4],
        a[k+13]+1.653*a[k+9]+.061*a[k+5],
        a[k+14]+1.653*a[k+10]+.061*a[k+6])
  const dist=c.distanceTo(e.eye.position)
  const strength=1-smooth(2.148,2.531,dist)
  if((strength<.005||sys.avatarLod>0)&&!this.first)return
  this.first=false
  const cam=this.cam
  const n=e.q===1?768:1024
  if(!this.map||this.map.width!==n){
   if(this.map)this.map.dispose()
   const dt=new T.DepthTexture(n,n,T.UnsignedIntType)
   dt.compareFunction=T.LessEqualCompare
   dt.minFilter=dt.magFilter=T.LinearFilter
   this.map=new T.WebGLRenderTarget(n,n,{depthTexture:dt,stencilBuffer:false})
   this.map.texture.generateMipmaps=false
   u.localSun.value=dt
  }
  c.z-=.259
  cam.position.copy(c).addScaledVector(u.sunDir.value,3.08)
  cam.lookAt(c);cam.updateMatrixWorld()
  u.localVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  scale.set(1/n,1.522/n,sys.avatarLod===0?strength:0)
  const objects=this.scene.children
  let count=0
  for(const b of sys.liveList){
   if(!b.playerSolid||!b.count)continue
   if(b.indices.array[0]!==id){b.indices.array[0]=id;b.indices.needsUpdate=true}
   b.geo.instanceCount=1
   let o=objects[count++]
   if(!o){
    o=new T.Mesh(b.geo,this.depth)
    o.matrixAutoUpdate=false;o.frustumCulled=false
    this.scene.add(o)
   }else{o.visible=true;o.geometry=b.geo}
  }
  for(let i=count;i<objects.length;i++)objects[i].visible=false
  const prev=r.getRenderTarget()
  try{
    r.setRenderTarget(this.map);r.clear(false,true,false)
    r.render(this.scene,cam)
  }finally{r.setRenderTarget(prev)}
 }
}
