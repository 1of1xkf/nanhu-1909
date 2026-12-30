uniform highp sampler2D pal;
uniform vec3 contactUV[48];
out vec3 relative;
out vec3 softSurface;
uniform float autumn;
out vec2 card;
flat out vec4 base;
flat out vec4 props;
flat out vec4 extra;
flat out vec4 finishData;
in float site;
in vec2 launch;
#ifdef USE_INSTANCING
in vec3 shootAnchor;
#endif
uniform float phase;
out float depth;
#ifdef IMPOSTOR
in vec4 stem;
in vec4 crown;
#endif
float plantSeed(vec2 root){
  vec3 a=fract(vec3(root.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
void main(){
  softSurface=vec3(0.);
  #ifdef IMPOSTOR
    vec3 side=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
    vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
    vec3 lean=normalize(vec3(up.xy*.79,max(.08,up.z)));
    vec3 wp=stem.xyz+vec3(0,0,.5*crown.y)+side*position.x*crown.x+lean*position.y*crown.y;
    card=vec2(.5+position.x*crown.w,.5+position.y);
    base=vec4(vec3(fract(stem.w)*8.),.88);
    props=vec4(0,1,0,crown.z);
    extra=vec4(1,6,floor(stem.w),.49*plantSeed(stem.xy));
    finishData=vec4(0);
  #else
    vec3 wp=position;
    #ifdef USE_INSTANCING
      wp=(instanceMatrix*vec4(wp,1.)).xyz;
    #endif
    int s=int(site+.5);
    int k=s & 4095;
    base=texelFetch(pal,ivec2(k,0),0);
    props=texelFetch(pal,ivec2(k,1),0);
    extra=texelFetch(pal,ivec2(k,2),0);
    finishData=texelFetch(pal,ivec2(k,3),0);
    if(extra.y==7.){
      float a=floor(launch.x)*(6.28318530718/512.);
      float reach=floor(launch.y)/1024.;
      float h=2.*fract(launch.y),t0=fract(launch.x);
      float t=fract(t0+phase*inversesqrt(max(.11,h)*(.8154943935)));
      wp+=vec3(reach*cos(a),reach*sin(a),4.*h*(1.-t-t0))*(t-t0);
    }
    int corner=s>>12;
    card=vec2(float(corner==2||corner==3),float(corner>2));
    #ifdef GLAZING
    // Local aperture, with the window descriptor held flat in the
    // otherwise unused glass layer slot. Image cards are unaffected.
    if(extra.y==1. && launch.x>1.){
      vec2 descriptor=floor(launch*.5);
      card=launch-2.*descriptor;
      props.w=-(descriptor.x*4096.+descriptor.y);
    }
    #endif
    #ifdef USE_INSTANCING
    if(extra.y==2. || extra.z==-2. || extra.z==-1.){
      vec3 root=instanceMatrix[3].xyz;
      if(corner>4){
        // The close tips collapse onto their actual supporting twig.
        float fade=1.-smoothstep(8.1,14.1,length(cameraPosition-root));
        wp=mix((instanceMatrix*vec4(shootAnchor,1.)).xyz,wp,fade);
      }
      float seed=plantSeed(root.xy);
      vec3 local=wp-root;
      float t=dot(root.xy,vec2(.153,-.096))+.24*local.z;
      if(extra.z==-1.){
        // Normals are in the local coordinate system. Instances can stretch in Z.
        mat3 frame=mat3(instanceMatrix);
        softSurface=frame*(normal/max(vec3(.00001),vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]))));
        if(extra.w>.42) {
          // Leave the receptacle and withered sepal on the stem in November.
          wp.xy-=local.xy*(.868*autumn);
          wp.z-=.036*autumn;
        }
        // Lotus stalks and blades share a displacement, pinned at the water line.
        float h=smoothstep(-.012,.86,local.z);
        wp.xy+=vec2(.027,.014)*h*sin(.94*phase+t+seed);
        wp.z+=.008*h*sin(1.36*phase+local.x*2.7+t);
      }else{
        float woody=smoothstep(4.2,7.3,local.z);
        float gust=sin(phase*1.18+t+seed)*.75+.25*sin(phase*2.03+t*.73);
        // Perturb upper crowns and branches together without moving the trunk,
        // original low clearance, or the willow's path-side pendant tips.
        float q=(seed-.5)*woody;
        wp.xy+=local.xy*q*.127+vec2(.29*q,-.33*q);
        wp.z+=woody*(.43*q+.064*sin(local.x+local.y+seed*15.));
        wp.xy+=vec2(.043,.018)*gust*woody;
        if(extra.y==2.){
          extra.w=.49*seed;
          float flutter=sin(phase*3.52+dot(wp.xy,vec2(1.14,-1.07))+seed*5.)*.64+.36*gust;
          float amplitude=props.w==22.?.094:extra.z==19.?.106:extra.z==18.?.036:.031;
          float h=card.y*smoothstep(.0,.64,local.z);
          // Taper low shoots inwards so they keep their path-side clearance.
          if(extra.z>0. && extra.z<=14.)h*=smoothstep(2.4,4.14,local.z);
          else if(extra.z>=15. && extra.z<=18.){
            wp.xy-=local.xy*.042;
            amplitude*=.57;
          }
          wp.xy+=amplitude*h*vec2(.87*flutter,.57*gust);
          wp.z+=.011*h*flutter;
          if(corner>4){
            props.w=0.;
            if(corner==7){
              extra=vec4(1.,0.,0.,0.);
              base.rgb=vec3(.123,.076,.038);
            }else base.rgb*=corner==5?.379:.571;
          }
        }
      }
    }
    #endif
    if(extra.y==13. || extra.y==14. || extra.y==15.)softSurface=normal;
    // Carved stone has no plant card. The spare bits hold local sky occlusion.
    if(extra.y==15.)card.x=float(corner)*(1./15.);
    // Only tagged floors reuse the otherwise unused card UVs.
    if(extra.w>1.5){
      int j=2*(int(extra.w)-2);
      vec3 v=vec3(wp.xy,1.);
      card=vec2(dot(contactUV[j],v),dot(contactUV[j+1],v));
    }
  #endif
  relative=wp-cameraPosition;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*relative,1);
  #ifdef NANHU_NEAR
  gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
  #endif
  depth=1.+gl_Position.w;
}
