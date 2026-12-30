// A bent cluster of shoots, or a single fallen leaf with a central fold.
// stem holds the sampled surface point and length. crown carries the plane slope,
// a stationary variant and the plant type. Negative type values are fallen leaves.
in vec4 stem;
in vec4 crown;
in vec2 blade;
uniform float phase;
uniform highp sampler2D pal;
uniform float autumn;
uniform int quality;
out vec3 relative;
out vec2 card;
flat out vec4 base;
flat out vec4 props;
flat out vec4 extra;
flat out vec4 finishData;
out float depth;
void main(){
  float code=crown.w;
  bool litter=code<0.;
  bool clipped=code>=32.;
  float seed=crown.z;
  float distanceToEye=length(cameraPosition-stem.xyz);
  float limit=quality==2?(litter?20.:12.2):(litter?13.2:8.1);
  if(clipped)limit=(quality==2?20.:17.2)-9.*max(0.,1.-fract(seed*17.61)*(quality==2?3.57:2.));
  if(code>=8192.)limit=quality==2?8.8:6.4;
  float visibility=1.-smoothstep(limit*(clipped?.79:.64),limit,distanceToEye);
  float theta=seed*6.2831853;
  mat2 spin=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
  vec3 d=position;
  vec3 color;
  card=vec2(blade.x,0.);
  float profile=0.;
  if(clipped){
    int slot=int(code-(code>=8192.?8191.5:31.5));
    vec2 q=crown.xy;
    vec3 n=normalize(vec3(2.*q,1.-dot(q,q)));
    vec3 u=normalize(cross(n,abs(n.z)<.88?vec3(0,0,1):vec3(0,1,0)));
    vec3 v=cross(n,u);
    vec2 offset=spin*d.xy;
    card.y=blade.y<0.?-2.:2.*mod(blade.y,2.)-1.;
    float t=dot(stem.xy,vec2(2.13,-1.61))+.92*phase+7.94*seed;
    float bend=sin(t)+.47*sin(t*1.93);
    d=(n*d.z+u*offset.x+v*offset.y+d.z*vec3(.058,.033,.019)*bend)*stem.w*visibility;
    profile=texelFetch(pal,ivec2(slot,2),0).z;
    color=texelFetch(pal,ivec2(slot,0),0).rgb;
    if(code>=8192.){
      color*=.382;
      profile=profile==16.?-4.:-5.;
    }
    if(blade.y<0.)color=vec3(.091,.064,.029);
    else{
      float fresh=fract(seed*23.51+floor(blade.y*.5)*.573);
      float top=.571+.429*smoothstep(-.32,.77,n.z);
      color*=top*(.79+fresh*.94);
      if(profile==-4.)color*=vec3(1.+.27*fresh,.72+.71*seed,.78+.28*seed);
      else color*=vec3(.91+.31*fresh,1.,1.-.23*fresh);
    }
  }else if(litter){
    visibility*=smoothstep(.19+.59*seed,.43+.56*seed,autumn);
    if(blade.x>.5){
      float n=blade.y;
      if(code==-7.){
        // Bilobed fan, dent in the middle, narrow transition to the stalk.
        float j=min(n,12.-n);
        float a=sign(5.99-n)*(min(j,4.)*.316);
        float r=j==0.?.658:j>=6.?0.:j>=5.?.436:.78;
        d.xy=vec2(-.255+r*cos(a),r*sin(a)*.86);
      }else if(code==-6. || code==-2.){
        d.xy*=mod(n,3.)<.5?.584:.348;
        d.x*=d.x<0.?.68:1.;
      }else{
        d.xy*=vec2(.51,code==-12.||code==-11.?.118:.281);
      }
      d.z=.028+.037*abs(d.y)+.013*sin(1.9*n+theta);
    }
    float age=fract(seed*7.11);
    color=mix(vec3(.227,.085,.022),vec3(.58,.33,.089),age);
    if(code==-7.)color=mix(vec3(.546,.296,.036),vec3(.96,.648,.079),age);
    if(code==-6.||code==-5.)color=mix(vec3(.39,.081,.025),vec3(.642,.145,.034),age);
    if(code==-12.)color*=vec3(.73,1.03,.91);
    if(blade.y<0.)color*=.38;
    card=d.xy;
    d=vec3(spin*d.xy,d.z)*stem.w*visibility;
    d.z+=.0031;
  }else{
    bool hedge=code==3. || code==5.;
    float gust=phase*(hedge?1.45:2.24)+dot(stem.xy,vec2(1.08,-.72));
    float movement=(.7*sin(gust)+.3*cos(gust*1.5+theta))*blade.x*blade.x;
    vec2 offset=spin*d.xy;
    card.y=blade.y<0.?-2.:2.*mod(blade.y,2.)-1.;
    if(hedge){
      // Short fresh extensions along the clipped top of a planted hedge.
      offset*=1.41;
      d.z*=.51;
      color=code==5.?vec3(.238,.064,.043):vec3(.089,.182,.038);
    }else{
      color=mix(vec3(.088,.232,.044),vec3(.231,.368,.112),seed);
      if(code==2.){
        d.z*=1.24;
        color=mix(vec3(.107,.183,.039),vec3(.297,.292,.106),seed);
      }
      color=mix(color,color*vec3(1.28,.949,.864),autumn);
    }
    d.xy=offset+movement*vec2(.23,.11);
    d*=stem.w*visibility;
    d.xy*=1.16;
    color*=.72+.46*fract(blade.y*.724+seed*1.69);
  }
  if(!clipped)d.z+=dot(crown.xy,d.xy);
  vec3 wp=stem.xyz+d;
  relative=wp-cameraPosition;
  base=vec4(color,.84);
  props=vec4(0.,1.,0.,0.);
  extra=vec4(1.,12.,profile,0.);
  finishData=vec4(0);
  if(litter)extra.x=code;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*relative,1.);
  #ifdef NANHU_NEAR
  gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
  #endif
  depth=1.+gl_Position.w;
}
