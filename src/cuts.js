import * as T from '../campus/vendor/three.module.js'
import {smooth} from './kit.js'
// Cross the roof of a solid car with a short optical dissolve instead of
// moving the near plane through headrests. Both images stay on the GPU.
export function enableCuts(e){
 const m=e.finish.children[0].material
 const u=e.u
 u.previousEye={value:null}
 u.eyeWeight={value:0}
 m.fragmentShader='uniform sampler2D previousEye;\nuniform float eyeWeight;\n'+m.fragmentShader.replace('pixel=vec4(color,1.);',
  'if(eyeWeight>.001){vec3 c=texture(previousEye,tc).rgb;color=mix(color,c,eyeWeight);}\n pixel=vec4(color,1.);')
 // Draw a single unlit copy for the handful of frames where V was
 // pressed. It is independent of the bound depth sampler or MSAA count.
 const copy=new T.Scene()
 const material=new T.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false;copy.add(quad)
 let stale=null,last=null
 e.switchEye=(s=null)=>{
  const cut=s?.cam.cut
  if(!cut||s.options.reduce||s.time-cut.start>=cut.duration){u.eyeWeight.value=0;return}
  const t=e.target
  if(cut!==last){
   last=cut
   if(stale&&(stale.width!==t.width||stale.height!==t.height)){
    stale.dispose();stale=null
   }
   if(!stale){
    stale=new T.WebGLRenderTarget(t.width,t.height,{depthBuffer:false,stencilBuffer:false})
    e.r.initRenderTarget(stale)
   }
   material.map=t.texture
   const previous=e.r.getRenderTarget()
   e.r.setRenderTarget(stale)
   e.r.render(copy,e.lens)
   e.r.setRenderTarget(previous)
   u.previousEye.value=stale.texture
  }
  u.eyeWeight.value=1-smooth(0,cut.duration,s.time-cut.start)
 }
}
