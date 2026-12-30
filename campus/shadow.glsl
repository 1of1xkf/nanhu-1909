precision highp sampler2DArray;
uniform sampler2DArray day;
uniform sampler2DArray distant;
uniform int cascade;
uniform vec3 sunDir;
in vec3 relative;
in vec2 card;
flat in vec4 props;
flat in vec4 extra;
out vec4 pixel;
float seedShadow(vec2 xy){
   vec3 t=fract(xy.xyx*vec3(.13337,.11119,.11663));
   t+=dot(t,t.zyx+19.87);
   return fract((t.x+t.z)*t.y);
}
float fieldShadow(vec2 uv){
   vec2 grid=floor(uv),f=fract(uv);
   f=f*f*(3.-2.*f);
   return mix(mix(seedShadow(grid),seedShadow(grid+vec2(1,0)),f.x),
              mix(seedShadow(grid+vec2(0,1)),seedShadow(grid+vec2(1,1)),f.x),f.y);
}
void main(){
 #ifdef IMPOSTOR
   if(texture(distant,vec3(card,props.w)).a<.398)discard;
 #else
   if(extra.y==3.||props.y<.49)discard;
   if(extra.y==2.){
     if(props.w<.5)discard;
     float alpha=texture(day,vec3(card,props.w),-.33).a;
     // An alpha-tested branch viewed minified otherwise fills between its
     // leaves. Preserve openings through overlapping twigs in light space.
     // Fields are anchored to the real shoot in world space, not the lens.
     vec3 p=relative+cameraPosition;
     vec2 q=p.xy+vec2(.65,-.29)*p.z;
     if(cascade==0){
       if(alpha<.452)discard;
       float spacing=fieldShadow(q*1.82)+.55*fieldShadow((p.xz+vec2(.27,.99)*p.y)*7.67);
       float channel=fieldShadow((p.xy-p.z*sunDir.xy/max(.23,sunDir.z))*2.17);
       float openCone=smoothstep(.5,.96,channel);
       if(alpha*.48+.93*spacing<1.142+.336*openCone)discard;
     }else if(cascade==1){
       if(alpha<.411||alpha+.67*fieldShadow(q*1.82)<.884)discard;
     }else if(alpha<.309)discard;
   }
 #endif
 // Light-space blocker in two bytes, plus a tag for leaf transmission.
 float z=gl_FragCoord.z*255.;
 pixel=vec4(extra.y==2.?1.:0.,floor(z)/255.,fract(z),1.);
}
