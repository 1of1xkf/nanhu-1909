// Sparse 32 m blocks of the bank and bed are interleaved with ground AO,
// so the surface shader stays within the WebGL 2 limit of 16 texture units.
// Each filtered tile has matching margins. Depth is optical, in model metres.
float waterDepth(vec2 p,float span){
 vec2 block=floor(p/32.);
 if(any(lessThan(block,vec2(-16.,-24.)))||any(greaterThanEqual(block,vec2(24.))))return 2.25;
 ivec2 i=ivec2(block)+ivec2(16,24);
 vec4 tile=texelFetch(pal,ivec2(i.x+i.y*40,lampRow-1),0);
 if(tile.z==0.)return 2.25;
 vec2 coord=(tile.xy+(p-32.*block)*tile.w)*tile.z;
 float z=textureLod(ambient,coord,clamp(log2(max(1.,span*tile.w)),0.,3.)).g;
 return 2.60*square(z);
}
vec3 stillBed(vec3 p,vec3 ray,vec3 N,float optical,float span,float shade,vec3 body,float facing){
 // Air -> water refraction. Intersect a first bed height, correct once
 // for slope and attenuate the two optical paths by remaining depth.
 vec3 refracted=refract(ray,N,.7502);
 vec3 dir=refracted/max(.35,-refracted.z);
 vec2 hit=p.xy+dir.xy*optical;
 float h=waterDepth(hit,span);
 optical=mix(optical,clamp(h,.41*optical,1.65*optical),.53);
 hit=p.xy+dir.xy*optical;
 float lod=clamp(log2(max(1.,span*291.)),0.,7.);
 vec3 mud=textureLod(norm,vec3(hit*.432,44.),lod).rgb;
 vec3 grit=textureLod(norm,vec3(mat2(.8,.6,-.6,.8)*hit*.98,46.),lod+.7).rgb;
 float specks=mix(.8+.325*grit.r,.23+1.46*mud.g,.82);
 float grainMask=seamlessVariation(hit*.702);
 vec3 bottom=mix(vec3(.093,.107,.072),vec3(.192,.180,.124),grainMask);
 bottom*=clamp(specks,.35,1.32)*(.85+.42*grit.r);
 float waterLight=(.52+.48*max(0.,sunDir.z))*shade;
 // Caustic mottling stays in world coordinates. No static directional
 // bake is used when viewing the bed at sunrise or at night.
 vec2 current=vec2(.28,.18)*phase;
 float glimmer=sin(dot(hit,vec2(7.6,4.9))+current.x+mud.r*3.2)
              +sin(dot(hit,vec2(5.2,-7.3))+current.y*1.67+grit.r*4.16);
 bottom*=skyColor*vec3(.67,.74,.63)+sunColor*waterLight*(.56+.16*smoothstep(.61,1.95,glimmer));
 vec3 travel=exp(-vec3(2.35,1.485,1.8)*optical*(.91+.83*length(dir)));
 travel*=.42+.43*smoothstep(.09,.45,facing);
 return mix(body,bottom,travel);
}
vec3 unravelHighlight(vec3 px){
 // Mirror targets store tone-mapped colours. Recover a bounded portion of
 // compressed warm highlights for water; dark foliage is unaffected.
 vec3 a=decode(px);
 vec3 b=max(vec3(0.),a-.59);
 return min(a,vec3(.59))+.41*b/max(vec3(.107),.41-b);
}

