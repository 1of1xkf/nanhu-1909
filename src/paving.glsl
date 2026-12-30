// In campus metres. Use the imported PBR pages for the grain, keeping the
// derivative footprint valid at grazing angles and across tile boundaries.
flat in float streetType;
uniform float roadRain;
uniform float roadStrength;
void streetFinish(vec3 p,vec3 n,float range,inout vec3 a,inout vec3 normalWS,inout float rough,inout float ao){
 int tagID=int(streetType+.5);
 vec2 pos=p.xy;
 vec2 dx=dFdx(pos),dy=dFdy(pos);
 float footprint=max(length(dx),length(dy));
 float fall=roadStrength*(1.-smoothstep(37.,93.,range));
 float grain=fall*(1.-smoothstep(.013,.092,footprint));
 float dampRoad=clamp(roadRain,0.,1.)*fall;
 vec3 delta=normalWS-n;
 // Old and new asphalt have different aggregate size, patchiness and wet sheen.
 if(tagID<=2||tagID==9){
   bool paved=tagID!=9;
   float fresh=tagID==2?1.:0.;
   vec2 field=pos*mat2(.75836,-.65183,.65183,.75836);
   float shade=seamlessVariation(field*vec2(.23,.41)+vec2(17.22,8.12))-.5;
   float cloud=seamlessVariation(field*vec2(.052,.082)+vec2(63.6,37.2))-.5;
   float tiny=0.;
   if(quality>0&&grain>.009){
     mat2 R=mat2(.88678,.46217,-.46217,.88678)*(paved?1.174:.849);
     vec2 uv=R*pos+vec2(.124,.328);
     float basePage=2.*finishData.w;
     vec3 fleck=textureGrad(norm,vec3(uv,basePage),R*dx,R*dy).rgb;
     vec3 orm2=textureGrad(norm,vec3(uv,basePage+1.),R*dx,R*dy).xyz;
     tiny=clamp(dot(fleck,vec3(.24,.62,.14))-.752,-.262,.236);
     vec2 df=(vec2(.88678*orm2.x+.46217*orm2.y,-.46217*orm2.x+.88678*orm2.y)-vec2(.674475,.212305));
     vec3 perturb=vec3(df,0.);
     delta+=grain*(perturb-dot(perturb,n)*n)*(paved?.486:.24);
   }
   float speck=grain*tiny*(paved?.97:.47);
   float body=fall*(paved?mix(.098,.059,fresh)*shade+.096*cloud:.034*shade);
   a*=1.+body+speck;
   if(paved)a*=vec3(1.+.013*fall,1.,1.-.009*fall);
   float moisture=dampRoad*(paved?.9:.44)*clamp(.82-.41*shade-.24*cloud,.48,1.);
   a*=1.-.145*moisture;
   rough=clamp(rough+grain*.113*tiny+fall*.046*shade-moisture*(.177+.051*fresh),.35,.98);
   delta*=1.+grain*(paved?.134:.063)-.233*moisture;
 }else{
   // Use the very same cells and running bond as the upstream metre bake.
   // Joint width is expressed in metres. It fades as soon as it is subpixel.
   bool brick=tagID==3,grid=tagID>=3&&tagID<=6;
   float crevice=0.,slab=0.,warm=0.,bevel=0.;
   if(grid){
     vec2 module=brick?vec2(7.,24.):tagID==4?vec2(5.,8.):tagID==5?vec2(8.):vec2(7.,9.);
     vec2 rate=module*extra.x;
     vec2 st=pos*rate;
     if(brick)st.x+=.5*mod(floor(st.y),2.);
     vec2 id=floor(st),distEdge=abs(fract(st+.5)-.5)/rate;
     float edge=min(distEdge.x,distEdge.y);
     float w=brick?.009:.006;
     float r=max(.0014,.49*min(.041,footprint));
     float face=fall*(1.-smoothstep(.034,.19,footprint));
     crevice=face*(1.-smoothstep(.38*w-r,.56*w+r,edge));
     bevel=face*(1.-smoothstep(w*.3,w*1.42+r,edge));
     slab=face*(hash21(id+vec2(5.,1.))-.5);
     warm=face*(hash21(id+vec2(91.,8.))-.5);
   }
   float fleck=grain*(seamlessVariation(pos*32.71)-.5)*(1.-smoothstep(.009,.037,footprint));
   float tint=slab*(brick?.123:.081)+fleck*(brick?.085:.112);
   a*=vec3(1.+tint)+warm*(brick?vec3(.067,.012,-.044):vec3(.029,.012,-.014));
   a*=1.-(brick?.201:.13)*crevice-.082*dampRoad-.079*bevel*dampRoad;
   ao*=1.-.093*bevel;
   rough=clamp(rough-.021*fall+.051*slab+.061*bevel-(.139-.064*crevice)*dampRoad,.34,.987);
   delta*=1.+.114*grain+.169*bevel-.194*dampRoad;
 }
 normalWS=normalize(n+delta);
}

