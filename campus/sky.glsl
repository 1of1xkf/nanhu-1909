uniform vec2 halfLens;
uniform mat3 orientation;
in vec2 tc;
out vec4 pixel;
void main(){
 vec3 ray=normalize(orientation*vec3((2.*tc-1.)*halfLens,-1.));
 vec3 color=clouds(ray);
 if(scattering.y>.03 && ray.z>.15){
   vec2 st=vec2(atan(ray.y,ray.x),asin(ray.z))*390.;
   float h=hash21(floor(st));
   if(h>.9984)color+=.217*scattering.y*(1.-smoothstep(.04,.58,length(fract(st)-.5)))*smoothstep(.15,.6,ray.z);
 }
 pixel=vec4(grade(color),1.);
}
