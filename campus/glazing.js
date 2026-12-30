import * as T from './vendor/three.module.js'
import {tagWindows} from './windows.js'
import {Sight} from './sight.js'

// Estimate the dominant flat window in view from the actual triangle planes.
// Angles and offsets are bucketed only for searching. Reflect about the
// area-weighted centre line to avoid the near-field parallax of a cubemap.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const modules=new Set(['library','landmarks','buildings','sports','dining'])
const shell=g=>!g.proto&&g.kind===0&&g.detail===0&&modules.has(g.module)
function facades(data){
 const panes=new Map(),palette=data.cfg.palette
 const targets=new Uint8Array(4096)
 palette.forEach((p,k)=>targets[k]=+(p[9]===1&&p[5]>.998&&p[6]===0&&p[11]===0))
 for(const g of data.groups){
   if(!shell(g))continue
   const {site,position}=g.geo.attributes
   const index=g.geo.index.array,id=site.array,p=position.array
   for(let i=0;i<index.length;i+=3){
     if(!targets[id[index[i]]&4095])continue
     const j=index[i]*3,k=index[i+1]*3,l=index[i+2]*3
     const x=p[j],y=p[j+1],z=p[j+2],u=p[k],v=p[k+1],w=p[k+2],a=p[l],b=p[l+1],c=p[l+2]
     const nx=(v-y)*(c-z)-(w-z)*(b-y),ny=(w-z)*(a-x)-(u-x)*(c-z),nz=(u-x)*(b-y)-(v-y)*(a-x)
     const ar=.5*Math.sqrt(nx*nx+ny*ny)
     if(ar<.09||Math.abs(nz)>ar*.01)continue
     let t=Math.atan2(ny,nx)
     if(t<-.5)t+=Math.PI
     if(t>=Math.PI-.5)t-=Math.PI
     t=Math.round(t*750)/750
     const dx=Math.cos(t),dy=Math.sin(t)
     const d=((x+u+a)*dx+(y+v+b)*dy)/3
     const key=(Math.round(t*750)+500)*20000+Math.round(d*4)
     let q=panes.get(key)
     if(!q){
       q={id:key,name:g.name,x:dx,y:dy,d:0,lo:Infinity,hi:-Infinity,bottom:Infinity,top:-Infinity,area:0}
       panes.set(key,q)
     }
     q.lo=Math.min(q.lo,y*dx-x*dy,v*dx-u*dy,b*dx-a*dy)
     q.hi=Math.max(q.hi,y*dx-x*dy,v*dx-u*dy,b*dx-a*dy)
     q.top=Math.max(q.top,z,w,c);q.bottom=Math.min(q.bottom,z,w,c)
     q.d+=ar*d;q.area+=ar
   }
 }
 const planes=[]
 for(const q of panes.values())if(q.area>13&&q.hi-q.lo>3&&q.top-q.bottom>1.9){
   q.d/=q.area
   planes.push(q)
 }
 // A spandrel and the entrance beneath it can fall into different depth
 // buckets. Keep their bounds for scoring, but share the mirror throughout
 // the 70 cm flat part of the shader's response. Anchor on a real large pane.
 const byAngle=new Map()
 for(const q of planes.slice().sort((a,b)=>b.area-a.area)){
   let row=byAngle.get(q.x)
   if(!row)byAngle.set(q.x,row=[])
   let best=.70,bottom=q.bottom
   for(const r of row){
     if(r.y!==q.y||q.hi<r.lo||q.lo>r.hi)continue
     const gap=Math.abs(q.d-r.d)
     // Show the ground when a recessed doorway on this span can see it,
     // even if the large curtain wall just above is the chosen plane.
     if(gap<1.85){
       bottom=Math.min(bottom,r.bottom)
       r.bottom=Math.min(r.bottom,q.bottom)
     }
     if(gap<best){q.mirror=r;best=gap}
   }
   if(!q.mirror)row.push(q.mirror={...q,bottom})
 }
 return planes
}

const vertex=String.raw`
 uniform highp sampler2D pal;
 uniform vec4 facing;
 out vec3 wp;
 flat out vec3 tint;
 #ifdef LEAVES
 in vec4 stem;
 in vec4 crown;
 out vec3 card;
 flat out vec2 species;
 float plantSeed(vec2 root){
   vec3 a=fract(vec3(root.xyx)*vec3(.1031,.103,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 #else
 in float site;
 flat out float power;
 #endif
 void main(){
   #ifdef LEAVES
     vec3 side=vec3(viewMatrix[0].x,viewMatrix[1].x,0.);
     wp=stem.xyz+side*position.x*crown.x+vec3(0.,0.,(.5+position.y)*crown.y);
     card=vec3(.5+position.x*crown.w,.5+position.y,crown.z);
     tint=vec3(fract(stem.w)*8.);
     species=vec2(floor(stem.w),plantSeed(stem.xy));
   #else
     wp=position;
     #ifdef USE_INSTANCING
       wp=(instanceMatrix*vec4(wp,1.)).xyz;
     #endif
     int k=int(site+.5)&4095;
     tint=texelFetch(pal,ivec2(k,0),0).rgb;
     power=texelFetch(pal,ivec2(k,1),0).z;
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
 }`

const fragment=String.raw`
 uniform vec4 facing;
 uniform vec3 skyColor;
 uniform vec3 sunDir;
 uniform vec3 sunColor;
 uniform float illum;
 #ifndef LEAVES
 flat in float power;
 uniform sampler2D night;
 uniform highp sampler2DShadow shade0;
 uniform mat4 sun0;
 uniform vec4 shadowMap0;
 #endif
 in vec3 wp;
 flat in vec3 tint;
 out vec4 pixel;
 #ifdef LEAVES
 uniform highp sampler2DArray distant;
 in vec3 card;
 flat in vec2 species;
 #endif
 void main(){
   float gap=dot(facing.xy,wp.xy)-facing.z;
   float visibility=1.-smoothstep(90.,201.,distance(cameraPosition,wp));
   #ifdef LEAVES
     vec4 leaf=texture(distant,card);
     if(leaf.a<.37)discard;
     vec3 albedo=tint*leaf.rgb*leaf.rgb;
     #ifdef CANOPY
       albedo=foliarDye(albedo,int(species.x),species.y,0.,true);
     #endif
     vec3 color=albedo*(.64*skyColor+.32*sunColor);
   #else
     vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
     // Use the existing near shadow when reflecting a sunlit courtyard.
     // This material only runs in the small mirrored view.
     vec3 shadow=(sun0*vec4(wp+n*.097,1.)).xyz;
     float border=max(abs(shadow.x),abs(shadow.y));
     float lit=1.;
     if(border<.997&&illum<.96){
       vec3 uv=shadow*.5+.5;
       uv.z-=.000071;
       lit=mix(.1+.9*texture(shade0,vec3(uv.xy*shadowMap0.xy+shadowMap0.zw,uv.z)),1.,smoothstep(.8,.997,border));
     }
     vec3 color=tint*(skyColor*(.57+.135*n.z)+sunColor*.65*lit*max(0.,dot(n,sunDir)));
     if(illum>.002){
       color+=illum*tint*min(1.34,power)*vec3(1.27,1.,.79);
       if(n.z>.84){
         vec3 pool=textureLod(night,vec2(.5)+wp.xy*vec2(1.,-1.)/2048.,.57).rgb;
         color+=tint*pool*pool*(.775+.225*pool)*(.87*illum);
       }
     }
   #endif
   if(gap<1.13||visibility<.002)discard;
   #ifdef USE_INSTANCING
     visibility*=1.-smoothstep(56.,81.,distance(cameraPosition,wp));
   #endif
   pixel=vec4(min(vec3(1.),color)*visibility,visibility);
 }`

function proxy(data,u,leafShader){
 const scene=new T.Scene()
 scene.matrixAutoUpdate=false
 // Reuse actual opaque exteriors and the existing cutout profiles.
 // Neither the originals nor their draw order in the main scene are changed.
 const material=leaves=>new T.ShaderMaterial({uniforms:u,glslVersion:T.GLSL3,side:T.DoubleSide,
   vertexShader:vertex,fragmentShader:leaves&&leafShader?leafShader+'\n'+fragment:fragment,
   defines:leaves?(leafShader?{LEAVES:1,CANOPY:1}:{LEAVES:1}):{}})
 const mat=material(false),directory=[]
 for(const g of data.groups){
   if(!shell(g))continue
   const mesh=new T.Mesh(g.geo,mat)
   mesh.matrixAutoUpdate=false
   mesh.matrixWorldAutoUpdate=false
   scene.add(mesh)
   directory.push({g,o:mesh})
 }
 // The projected paving comes from the same geometry as the walkable scene.
 const roads=new T.Group()
 roads.name='pavement'
 for(const g of data.groups){
   if(g.module!=='land'||g.kind!==0||g.detail||!(/^(道路·|步行·|校地与草坪)/.test(g.name)))continue
   const x=new T.Mesh(g.geo,mat)
   x.matrixAutoUpdate=false;x.matrixWorldAutoUpdate=false
   roads.add(x)
   directory.push({g,o:x})
 }
 scene.add(roads)
 scene.userData.propsMaterial=mat
 scene.userData.sight=new Sight(directory,[])
 let count=0
 const cfg=data.cfg
 for(const key in cfg.foliage)count+=cfg.inst[key].length/8
 const tree=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const stem=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 const crown=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 // The farthest reflected branch disappears at 201 m. Refill only
 // after 19 m of mirrored travel, with a margin wider than that step.
 stem.setUsage(T.DynamicDrawUsage);crown.setUsage(T.DynamicDrawUsage)
 tree.setAttribute('stem',stem);tree.setAttribute('crown',crown)
 tree.instanceCount=0
 let cx=Infinity,cy=Infinity
 scene.userData.localTrees=pos=>{
   if((pos.x-cx)**2+(pos.y-cy)**2<19*19)return
   cx=pos.x;cy=pos.y
   let j=0
   for(const key in cfg.foliage){
     const f=cfg.foliage[key],a=cfg.inst[key]
     for(let i=0;i<a.length;i+=8){
       const x=a[i],y=a[i+1],z=a[i+2]
       const width=f.w*.5*(a[i+4]+a[i+5])
       if((x-cx)**2+(y-cy)**2>(222.+width)**2)continue
       stem.setXYZW(j,x,y,z+f.z0*a[i+6],(f.guild||0)+(.95+.11*Math.sin(y*12.+x))*.125)
       crown.setXYZW(j,width,f.h*a[i+6],f.index,(i&8)?-1:1)
       j++
     }
   }
   tree.instanceCount=j
   for(const a of [stem,crown]){
     a.clearUpdateRanges()
     a.addUpdateRange(0,j*4)
     a.needsUpdate=true
   }
 }
 const mesh=new T.Mesh(tree,material(true))
 mesh.frustumCulled=false
 scene.add(mesh)
 return scene
}

function select(planes,p,dir,previous){
 let best=.026,pick=null
 for(const q of planes){
   const h=p.x*q.x+p.y*q.y-q.d
   if(Math.abs(h)<1.1||Math.abs(h)>93)continue
   const toward=q.x*dir.x+q.y*dir.y
   if(h*toward>=0||Math.abs(toward)<.14)continue
   const depth=-h/toward
   const s=q.x*p.y-q.y*p.x
   const meet=s+depth*(q.x*dir.y-q.y*dir.x)
   const ds=clamp(meet,q.lo,q.hi)-s
   const dz=clamp(p.z+depth*dir.z,q.bottom,q.top)-p.z
   const range=Math.sqrt(h*h+ds*ds+dz*dz)
   if(range>115)continue
   const alignment=(dz*dir.z-h*toward+ds*(q.x*dir.y-q.y*dir.x))/range
   if(alignment<.74)continue
   const weight=Math.min(q.area,298)*Math.abs(h)/range/(range*range+32)
   const score=weight*Math.pow(alignment,18)*(q.mirror===previous?1.4:1)
   if(score<=best)continue
   best=score;pick=q.mirror
 }
 // A short gap between two wings must not trigger a fade through black
 // during a side step. Keep the first optical centre until their shared
 // depth tolerance or the viewer's safe distance is exceeded.
 if(pick&&previous&&pick!==previous&&pick.x===previous.x&&pick.y===previous.y&&
    Math.abs(pick.d-previous.d)<.70&&pick.lo<=previous.hi+6&&pick.hi>=previous.lo-6&&
    Math.abs(p.x*previous.x+p.y*previous.y-previous.d)>1.1)return previous
 return pick
}

export class Glazing {
 constructor(data,u,leafShader=''){
   const t=performance.now()
   this.planes=facades(data)
   const panes=tagWindows(data)
   this.current=null
   this.camera=new T.PerspectiveCamera(60,1,.18,205)
   this.camera.up.set(0,0,1)
   this.target=new T.WebGLRenderTarget(672,378,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
   this.saved=new T.Color()
   this.plane=new T.Vector4()
   this.vp=new T.Matrix4()
   u.glassImage={value:this.target.texture}
   u.glassVP={value:this.vp}
   u.glassPlane={value:this.plane}
   this.scene=proxy(data,{facing:u.glassPlane,sunDir:u.sunDir,skyColor:u.skyColor,sunColor:u.sunColor,distant:u.distant,pal:u.pal,shade0:u.shade0,shadowMap0:u.shadowMapM,sun0:u.sunM,night:u.night,illum:u.illum,autumn:u.autumn||{value:0}},leafShader)
   this.pavement=this.scene.getObjectByName('pavement')
   this.stats={initMs:performance.now()-t,num:this.planes.length,panes}
 }
 // Copy only the nearby, visible transforms used by the actual viewer.
 // No guessed vehicles, no edits to the source transforms or scene.
 mobile(view){
   if(!this.props){
     this.props=[]
     this.frustum=new T.Frustum()
     this.sphere=new T.Sphere()
     for(const f of view.forest){
       const name=f.o.name
       if(!/^(臂灯|庭灯|球灯|广场灯|长凳|交通_轿车_)/.test(name))continue
       const copy=new T.InstancedMesh(f.o.geometry,this.scene.userData.propsMaterial,f.o.instanceMatrix.count)
       copy.matrixAutoUpdate=false
       copy.matrixWorldAutoUpdate=false
       copy.frustumCulled=false
       copy.instanceMatrix.setUsage(T.DynamicDrawUsage)
       copy.visible=false
       copy.count=0
       this.props.push({f,copy})
       this.scene.add(copy)
     }
   }
   const fr=this.frustum.setFromProjectionMatrix(this.vp)
   const cam=this.camera.position,sphere=this.sphere
   const {x:nx,y:ny,z:d}=this.plane
   for(const {f,copy}of this.props){
     copy.visible=false;copy.count=0
     if(view.q<2||!f.o.count)continue
     const src=f.o.instanceMatrix.array,dst=copy.instanceMatrix.array
     const top=f.box.max.z*.5,rad=Math.max(3.,top+1.5)
     for(let i=0;i<f.o.count*16;i+=16){
       const x=src[i+12],y=src[i+13],z=src[i+14]
       if(x*nx+y*ny-d< -rad||(x-cam.x)**2+(y-cam.y)**2>(82.+rad)**2)continue
       sphere.center.set(x,y,z+top)
       sphere.radius=rad
       if(!fr.intersectsSphere(sphere))continue
       const k=copy.count++*16
       for(let j=0;j<16;j++)dst[k+j]=src[i+j]
     }
     if(copy.count){
       copy.visible=true
       copy.instanceMatrix.clearUpdateRanges()
       copy.instanceMatrix.addUpdateRange(0,copy.count*16)
       copy.instanceMatrix.needsUpdate=true
     }
   }
 }
 draw(view,dir,floor){
   const {eye,q,r}=view,p=eye.position
   const {illum,mode}=view.u
   const enabled=q&&!floor&&(q>1||illum.value<.97)
   const tick=view.u.phase.value
   const dt=clamp(tick-this.tick||0,0,.08)
   this.tick=tick
   const jump=!this.position||this.position.distanceToSquared(p)>9||
     this.direction.dot(dir)<.9||!dt
   const preferred=enabled&&p.z<66&&Math.abs(dir.z)<.82?select(this.planes,p,dir,jump?null:this.current):null
   if(!this.position){this.position=new T.Vector3();this.direction=new T.Vector3()}
   this.position.copy(p);this.direction.copy(dir)
   if(!enabled||jump){
     this.current=preferred;this.blend=preferred?1:0
   }else if(preferred!==this.current){
     this.blend=Math.max(0,this.blend-6*dt)
     if(this.blend===0)this.current=preferred
   }else this.blend=Math.min(1,this.blend+4.5*dt)
   const f=this.current
   if(!f){
     this.plane.w=0
     this.blend=0
     return
   }
   const width=q>1?1024:672
   if(this.target.width!==width)this.target.setSize(width,width*9/16)
   const key=[view.changeSerial,f.id,width,p.x,p.y,p.z,dir.x,dir.y,dir.z,eye.fov,eye.aspect,Math.round(mode.value*36),Math.round(illum.value*48),Math.round((view.u.autumn?.value||0)*60)].join(',')
   this.plane.w=this.blend
   if(this.key===key)return
   this.key=key
   const h=p.x*f.x+p.y*f.y-f.d,sign=Math.sign(h)
   const t=dir.x*f.x+dir.y*f.y
   this.plane.set(sign*f.x,sign*f.y,sign*f.d,this.blend)
   const cam=this.camera
   this.pavement.visible=p.z>f.bottom+.1&&dir.z<.54
   cam.fov=eye.fov+2.;cam.aspect=eye.aspect
   cam.updateProjectionMatrix()
   cam.position.set(p.x-2*h*f.x,p.y-2*h*f.y,p.z)
   cam.lookAt(cam.position.x+dir.x-2*t*f.x,cam.position.y+dir.y-2*t*f.y,p.z+dir.z)
   cam.updateMatrixWorld()
   this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   this.mobile(view)
   this.scene.userData.localTrees(cam.position)
   const a=r.getClearAlpha()
   r.getClearColor(this.saved)
   r.setRenderTarget(this.target)
   const sight=this.scene.userData.sight
   sight.begin(cam,-Infinity)
   try{
     r.setClearColor(0,0);r.clear(true,true,false);r.render(this.scene,cam)
   }finally{
     sight.end()
     r.setClearColor(this.saved,a)
   }
 }
}
