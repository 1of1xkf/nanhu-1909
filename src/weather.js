import * as T from '../campus/vendor/three.module.js'
import {sin,cos,rand,damp,smooth,clamp,sat,mix,abs,min,max,v3,PI} from './kit.js'
import {surroundings} from './audio.js'
import vertex from './precipitation.glsl'
import wetRoad from './drizzle.glsl'
const shower=`
uniform float logK;
uniform float illum;
in float viewDepth;
in float opacity;
in float along;
out vec4 pixel;
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,viewDepth))*logK;
 #endif
 pixel=vec4(mix(vec3(.779,.873,.95),vec3(.546,.65,.756),illum),opacity*(.46+.54*along));
}
`
const cover=`
 float grey=mix(.236,.405,cc.g*.62+cc.r*.38);
 vec3 sheet=mix(hazeColor,vec3(.884,.932,1.)*grey*(.089+.911*daytime),smoothstep(-.037,.53,rd.z));
 x=mix(x,sheet,mix(.889,.985,wet)*cloudLayer);
 `
export function patchWeather(e){
 const sky=e.sky.children[0].material
 const materials=[...e.mats,e.green,e.coverMaterial,sky].filter(Boolean)
 for(let mat of materials){
  mat.fragmentShader=mat.fragmentShader.replace(/\r\n/g,'\n').replace('vec3 clouds(vec3 rd){','uniform float cloudLayer;\nuniform float wet;\nvec3 clouds(vec3 rd){').replace(' return x;\n}',cover+' return x;\n}')
 }
 const finish=e.finish.children[0].material
 finish.fragmentShader=finish.fragmentShader.replace('void main(){',wetRoad+'\nvoid main(){').replace(' vec2 pos=(tc-.5)*2.;',' if(quality>0&&wet>.01)color=puddle(p,color);\n vec2 pos=(tc-.5)*2.;')
}
export class Weather{
 constructor(e,mask){
  this.e=e;this.mask=mask;this.cloud=0;this.sunUpdate=-100;this.lastWeather='';this.season=0
  this.lastHour=-88;this.lastT=-100;this.lastClock=-100;this.fullSun=-100
  const r=rand(333),positions=new Float32Array(9400*6)
  for(let j=0;j<positions.length;j+=6){
   for(let i=0;i<3;i++)positions[j+i]=positions[j+3+i]=r()
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  Object.assign(e.u,{eyeInWorld:{value:v3()},exposureRain:{value:1},shelter:{value:new T.Vector4(0,0,0,0)},cabinRange:{value:0},cloudLayer:{value:0}})
  const mat=new T.ShaderMaterial({uniforms:e.u,vertexShader:vertex,fragmentShader:shower,glslVersion:T.GLSL3,transparent:true,depthWrite:false})
  if(e.clip)e.useReversed(mat)
  this.scene=new T.Scene()
  const rain=new T.LineSegments(g,mat)
  rain.frustumCulled=false;rain.matrixAutoUpdate=false
  this.scene.add(rain);this.rain=rain
  e.precipitation=this
 }
 sync(s,c,immediate=false){
  const e=this.e,u=e.u
  const dt=clamp(s.time-this.lastT,0,.14)
  const w=+(s.weather!=='sun'),v=+(s.weather==='rain')
  const season=Number(s.options.autumn||0)
  if(abs(this.season-season)>.004){
   e.setSeason(season);this.season=season;immediate=true
  }
  const change=abs(s.hour-this.lastHour)>.008
  this.cloud=immediate?w:damp(this.cloud,w,1.14,dt)
  this.lastT=s.time
  if(immediate)s.rain=v
  if(immediate||change||this.lastWeather!==s.weather||s.time-this.lastClock>.191&&(abs(s.hour-this.lastHour)>.00006||abs(this.cloud-u.cloudLayer.value)>.001)){
   const keep=e.refresh,serial=e.changeSerial,saved=e.lastLight.z
   const full=immediate||abs(s.hour-this.fullSun)>.044||this.lastWeather!==s.weather||Math.floor(this.lastHour*3)!==Math.floor(s.hour*3)
   e.setClock(s.hour)
   if(!full){e.refresh=keep;e.changeSerial=serial;e.lastLight.z=saved}
   else this.fullSun=s.hour
   this.lastHour=s.hour;this.lastWeather=s.weather;this.lastClock=s.time
   const cloud=u.cloudLayer.value=this.cloud
   if(cloud>.001){
    let day=smooth(-4,9,u.skyAlt.value)
    u.sunColor.value.multiplyScalar(1-cloud*(.847+.116*s.rain))
    u.skyColor.value.lerp(v3(.368,.389,.426).multiplyScalar(.099+day*.916),cloud*.86)
    u.hazeColor.value.lerp(v3(.489,.545,.584).multiplyScalar(.094+day*.90),cloud*.91)
    u.illum.value=max(u.illum.value,s.rain*.153)
    u.fogPower.value*=1+cloud*1.12+s.rain*1.84
   }
  }
  const [x,y,z]=c.pos
  u.eyeInWorld.value.set(x,y,z)
  const room=surroundings(this.mask,s.ground,x,y,z).room
  const cab=s.vehicle&&!s.vehicle.bike&&(s.cam.first||s.cam.pov===2)&&!s.cam.flying
  u.exposureRain.value=room>.8?0:cab?.55:1
  u.cabinRange.value=cab?1.57:.381
  u.wet.value=s.rain
  const h=s.ground.nav.flightBase(x,y)
  u.shelter.value.w=h-.12
  this.rain.visible=s.rain>.007&&room<.8
  this.rain.geometry.setDrawRange(0,[6400,13300,18800][e.q])
 }
}
