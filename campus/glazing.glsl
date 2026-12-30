#ifdef GLAZING
// Opaque vertical cladding only. All colour is linear until the common
// tone mapper. No additional images or samplers belong to the window model.
float panelRandom(float k){
  vec3 p=fract(vec3(k)*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float apertureDim(float d,float limit){
  return min(limit,d)*.125+max(0.,d-limit)*.5;
}
float apertureBox(vec2 uv,vec2 mid,vec2 ext,float blur){
  vec2 d=abs(uv-mid)-ext;
  return 1.-smoothstep(-blur,blur,max(d.x,d.y));
}

float apertureBar(float x,float halfWidth,float blur){
  return 1.-smoothstep(halfWidth-blur,halfWidth+blur,abs(x));
}
float centredRepeat(float x){return fract(x)-.5;}

void insidePane(vec3 n,vec3 ray,float facing,float range,float cover,
                inout vec3 body,inout vec3 lampTint){
  float code=-props.w;
  float a=floor(code/4096.),b=code-4096.*a;
  int profile=int(a/512.);
  bool yMajor=mod(a,512.)>=256.;
  vec2 dims=vec2(apertureDim(mod(a,256.),128.),apertureDim(mod(b,128.),64.));
  float key=floor(b/128.);
  bool dorm=profile==2, study=profile==1||profile==6;
  bool gallery=dims.x>7.7||dims.y>5.5||profile==5||profile==3;
  float rows=gallery?max(1.,floor(dims.y/4.08+.5)):1.;
  vec2 panel=clamp(card,.0001,.9999)*vec2(1.,rows);
  vec2 uv=fract(panel),span=dims/vec2(1.,rows);
  float seed=key+floor(panel.y)*73.+float(profile)*101.;
  float r=panelRandom(seed+.5),q=panelRandom(seed+11.),lift=panelRandom(seed+25.);
  float detail=1.-smoothstep(61.,152.,range);
  float px=clamp(.003+range*.00084/max(.28,facing),.003,.31);
  vec3 tangent=normalize(vec3(-n.y,n.x,0.));
  if((yMajor?tangent.y:tangent.x)<0.)tangent=-tangent;
  vec2 sight=vec2(dot(ray,tangent),ray.z)/max(facing,.085);
  // Recessed inner jamb. The wall is behind the frame and slides past
  // it toward the viewer on oblique approaches.
  vec2 front=uv*span;
  vec2 sill=front+sight*(gallery?.138:.236);
  vec2 clearance=min(sill,span-sill);
  float edge=min(clearance.x,clearance.y);
  float rim=1.-smoothstep(-px,.012+px,edge);
  float gasket=1.-smoothstep(-.011,.058+px,min(min(front.x,span.x-front.x),min(front.y,span.y-front.y)));
  // A whole strip shares one corridor. The floor within each strip is
  // continuous. Ordinary apertures instead look into a deeper room.
  float roomDepth=gallery?2.72:(dorm?3.61:4.51);
  vec2 room=max(span+vec2(.54,gallery?.06:.71),vec2(1.98,gallery?2.74:3.08));
  vec2 origin=front+.5*(room-span);
  vec2 limits=mix(origin,room-origin,step(vec2(0.),sight))/max(abs(sight),vec2(.00001));
  float depth=min(roomDepth,min(limits.x,limits.y));
  vec2 hit=clamp(origin+depth*sight,vec2(0.),room);
  float ceiling=1.-smoothstep(.001,.02+px,room.y-hit.y);
  float side=1.-smoothstep(.001,.02+px,min(hit.x,room.x-hit.x));
  float floorHit=1.-smoothstep(.001,.02+px,hit.y);
  float back=(1.-side)*(1.-ceiling)*(1.-floorHit);
  float wall=back+side*.61;
  float bay=gallery?3.97:room.x;
  float offset=gallery?bay*r*.45:0.;
  float across=hit.x+offset;
  float index=floor(across/bay);
  float state=panelRandom(seed+index*51.+21.);
  float x=centredRepeat(across/bay)*bay;
  float z=hit.y;
  // Ceiling grid, recessed strips, wall returns, door and transom.
  float strip=apertureBox(vec2(x,depth),vec2(0.,gallery?1.24:1.68),
                   vec2(dorm?.47:.712,dorm?.139:.112),px);
  float pair=apertureBox(vec2(x,depth),vec2(0.,gallery?2.28:3.12),
                   vec2(.74,.093),px);
  float luminaire=ceiling*max(strip,pair*(dorm?.0:.72))*detail;
  float spill=ceiling*exp(-6.*square(depth-(gallery?1.24:1.68))-.95*x*x)*detail;
  float joints=apertureBar(centredRepeat((across+.261)/.65)*.65,.013,px)
              +apertureBar(centredRepeat((depth+.205)/.65)*.65,.011,px);
  float reveal=back*apertureBox(vec2(x,z),vec2(-.72,1.06),vec2(.52,1.17),px);
  float transom=back*apertureBox(vec2(x,z),vec2(-.72,1.735),vec2(.355,.285),px);
  float rail=wall*apertureBar(z-1.04,.028,px);
  float pool=.31+.69*exp(-x*x*1.12);
  float cap=1.-smoothstep(.065,.324+px,room.y-hit.y);
  float notice=back*apertureBox(vec2(x,z),vec2(.724,1.5),vec2(.407,.268),px);
  float pull=back*apertureBox(vec2(x,z),vec2(-.383,.995),vec2(.031,.133),px);
  float trim=wall*(1.-smoothstep(.055,.114+px,z));
  float beam=apertureBar(centredRepeat((front.x+.26*sight.x)/bay)*bay,.064,px);
  float recess=(wall*(.70+.32*state)+ceiling*(1.09-.132*joints*detail)+floorHit*.36)
              *(1.-.30*depth/roomDepth)*(1.-.26*side);
  recess*=1.-detail*(.61*reveal-.27*transom+.25*rail+.42*trim);
  recess*=1.+(.088*notice+.21*pull-.245*cap*wall)*detail;
  if(gallery)recess*=1.-.43*beam;
  // Curtain folds are on a plane behind the outer glass. Blind heights
  // vary by room but remain stationary in the world.
  float cloth=0.,slat=0.;
  vec2 blind=clamp(sill/span,0.,1.);
  if(detail>.002&&profile!=5){
    if(dorm){
      float margin=q<.14?.52:.054+.282*q;
      if(blind.x<.5)margin*=.59+.68*lift;
      float fold=min(blind.x,1.-blind.x);
      cloth=1.-smoothstep(margin-px/span.x,margin+px/span.x,fold);
      slat=(.74*cos(sill.x*29.)+.26*cos(sill.x*56.))*(1.-smoothstep(.025,.115,px));
    }else if(study&&!gallery){
      float lowered=q<.13?.82:.056+.52*q*q;
      cloth=smoothstep(1.-lowered-px/span.y,1.-lowered+px/span.y,blind.y);
      slat=cos(sill.y*69.)*(1.-smoothstep(.018,.069,px));
    }else if(gallery&&profile!=4){
      float lowered=.026+.22*lift*lift;
      cloth=smoothstep(1.-lowered-px/span.y,1.-lowered+px/span.y,blind.y);
    }
    cloth*=detail;
  }
  float cut=smoothstep(.13,.2,facing)*(1.-smoothstep(158.,210.,range));
  float sunset=smoothstep(.038,.81,illum);
  float existing=step(.0001,props.z);
  float chance=dorm?.31:(profile==3?.52:(profile==6?.13:(gallery?.43:.267)));
  float roomOn=step(1.-chance,panelRandom(seed+51.));
  float on=roomOn*smoothstep(.10+.26*r,.69+.26*q,illum);
  float dayLamp=dorm?0.:step(.322,state)*(.24+.327*lift);
  vec3 lit=mix(vec3(1.,.715,.485),vec3(.678,.876,1.),lift);
  if(dorm||profile==4)lit=mix(vec3(1.,.47,.192),vec3(1.,.769,.515),lift);
  if(profile==3)lit=mix(vec3(1.,.628,.272),vec3(1.,.959,.827),lift);
  vec3 wallTint=mix(vec3(.152,.177,.189),vec3(.362,.405,.434),q);
  vec3 daylight=wallTint*skyColor*recess*(.43+.224*cover);
  daylight*=mix(.77,1.13,pool);
  if(gallery)daylight*=.84;
  daylight+=vec3(.89,.94,1.)*luminaire*dayLamp*(1.-sunset);
  vec3 fabric=mix(vec3(.57,.542,.469),vec3(.81,.775,.701),r);
  if(dorm)fabric*=mix(vec3(.58,.788,.873),vec3(1.,.753,.541),lift);
  daylight=mix(daylight,skyColor*fabric*(.43+.129*slat),cloth);
  vec3 emission=lit*(.21+.28*r)*(recess+.065);
  emission*=.41+.70*pool+.17*ceiling+.54*spill;
  emission+=lit*.042*back*notice*state;
  emission+=lit*(luminaire*1.26+spill*.052);
  emission=mix(emission,lit*fabric*(.165+.09*slat),cloth);
  // A single cross-member and a deeper desk or cupboard silhouette give
  // accommodation and smaller study windows a distinct near plane.
  if(detail>.0&&!gallery&&quality>1){
    vec2 foreground=origin+sight*(dorm?.95:1.372);
    float sideUnit=dorm?.378:.679;
    float cabinet=apertureBox(foreground,vec2(room.x*sideUnit,.494),vec2(.506,.471),px);
    float shelf=apertureBox(foreground,vec2(room.x*sideUnit,.966),vec2(.601,.039),px);
    float depthMask=detail*(1.-cloth);
    float shadow=depthMask*(.48*cabinet+.76*shelf);
    daylight*=1.-shadow;
    emission*=1.-shadow;
  }
  vec3 inner=daylight+emission*on*(1.-existing);
  float lip=1.-.47*gasket;
  vec3 jamb=skyColor*vec3(.085,.101,.103)+lit*.042*on;
  inner=mix(inner,jamb,rim)*lip;
  body=mix(body,inner,cut*(gallery?.794:.836));
  // Existing lit panes retain their assigned source. Shape its intensity
  // rather than adding a second lamp on top of it.
  vec3 glow=lit*mix(vec3(.74),vec3(.24+recess+.98*luminaire),detail);
  glow*=lip*(gallery?.65:1.)*(1.-.795*rim)*(.91-.47*cloth+.12*slat*cloth);
  lampTint*=mix(vec3(1.),glow,cut*illum*existing);
}
void facadeLight(vec3 p,vec3 n,vec3 ray,vec3 R,float range,float facing,
                 float rough,float metal,float shade,float shine,
                 inout vec3 color,inout vec3 lampTint){
  float grazing=pow(1.-facing,5.);
  float key=quality>1?1.:1.-smoothstep(.24,.97,illum);
  vec3 lower=skyColor*vec3(.14,.18,.16);
  vec3 sky=R.z>-.035?clouds(R):lower;
  vec3 env=mix(lower,sky,smoothstep(-.033,.116,R.z));
  float valid=0.;
  if(glassPlane.w>0.&&dot(n.xy,glassPlane.xy)>.99994&&key>0.){
    float d=abs(dot(p.xy,glassPlane.xy)-glassPlane.z);
    if(d<1.85){
      vec4 clip=glassVP*vec4(p+R*23.,1.);
      vec2 st=clip.xy/(2.*max(clip.w,.0001))+.5;
      float border=max(abs(st.x-.5),abs(st.y-.5));
      float w=glassPlane.w*(1.-smoothstep(.456,.5,border))*(1.-smoothstep(.7,1.85,d));
      vec4 sample0=textureLod(glassImage,st,.297+rough*1.593+.498*d);
      valid=w*key;
      env+=valid*(sample0.rgb-env*sample0.a);
    }
  }
  if(props.w<-.5&&range<210.)
    insidePane(n,ray,facing,range,shade,color,lampTint);
  float transmission=mix(.88,.817,valid);
  float reflectance=(.172+.057*metal+.062*valid)*mix(.741,1.,shade);
  reflectance=mix(reflectance,.805,grazing);
  color=mix(color*transmission,env,reflectance);
  color+=sunColor*shade*shine*(.16+.32*metal);
}
#endif
