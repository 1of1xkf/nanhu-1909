// A small depth prepass for rooms. It references the same visible, opaque
// meshes and the same projection as CampusView. The NPC population, geometry
// tiers, floor material, foliage and sun cascade resolutions are unchanged.
import * as T from '../campus/vendor/three.module.js'
const v=`
uniform highp sampler2D pal;
in float site;
flat out float omit;
out float floorOffset;
uniform float lakeZ;
void main(){
 int k=int(site+.5)&4095;
 vec4 ext=texelFetch(pal,ivec2(k,2),0);
 int kind=int(ext.y+.5);
 // Cutouts, water jets, cards and leaves must never fill their hull.
 omit=kind==2||kind==3||kind==6||kind==7||kind==12||ext.z<=-2.?1.:0.;
 floorOffset=position.z-lakeZ;
 vec3 rel=position-cameraPosition;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*rel,1.);
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
}
`
const f=`
flat in float omit;
in float floorOffset;
uniform float reflection;
uniform float polish;
out vec4 pixel;
void main(){
 if(omit>.5||(reflection>.5&&floorOffset<(polish>.5?.046:-.029)))discard;
 pixel=vec4(0.);
}
`
export class InteriorDepth{
 constructor(engine){
  this.e=engine;this.active=true;this.calls=0;this.triangles=0
  this.scene=new T.Scene()
  this.material=new T.ShaderMaterial({uniforms:engine.u,glslVersion:T.GLSL3,
    vertexShader:v,fragmentShader:f,side:T.DoubleSide,colorWrite:false,
    polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-.625})
  engine.useReversed(this.material)
  this.objects=[]
  for(const {g,o} of engine.directory){
   const {min:a,max:b}=g.geo.boundingBox
   if(g.flow||g.kind!==0||b.z-a.z<1.1||b.x-a.x>137||b.y-a.y>137||g.geo.index.count<384)continue
   const shell=new T.Mesh(g.geo,this.material)
   shell.matrixAutoUpdate=shell.matrixWorldAutoUpdate=false
   shell.frustumCulled=false;shell.visible=false
   this.scene.add(shell);this.objects.push({o,shell,box:g.geo.boundingBox})
  }
  const begin=engine.sight.begin.bind(engine.sight)
  engine.sight.begin=(cam,z)=>{begin(cam,z);this.render(cam)}
 }
 render(camera){
  const e=this.e
  if(!this.active||!e.actors?.crowded||e.u.polish.value<.5)return
  const eye=e.eye.position
  let visible=0,near=0,tri=0
  for(const {o,shell,box} of this.objects){
   shell.visible=false
   if(!o.visible||box.min.z>eye.z+5.5||box.max.z<eye.z-4.3)continue
   const d=box.distanceToPoint(eye)
   if(d>8.1)continue
   if(d<.86)near++
   visible++
   shell.geometry=o.geometry
   shell.visible=true
   tri+=Math.min(o.geometry.drawRange.count,o.geometry.index.count)/3
  }
  if(!near||visible<3)return
  this.calls++;this.triangles+=tri
  e.r.render(this.scene,camera)
 }
}
