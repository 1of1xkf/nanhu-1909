// The box follows the camera, the streaks themselves are world-anchored.
// Nearby rain moves sideways relative to the player while riding.
uniform float phase;
uniform float wet;
uniform vec4 shelter;
uniform float cabinRange;
out float opacity;
out float viewDepth;
out float along;
float hash(float n){return fract(sin(n)*43758.5453);}
void main(){
 float id=float(gl_VertexID/2);
 float a=float(gl_VertexID%2);
 vec3 box=vec3(28.,28.,19.);
 float h=hash(id*.731+18.01);
 vec3 speed=vec3(.214,.82,-10.2-3.21*h);
 vec3 p=position*box+speed*phase;
 vec3 relative=mod(p-cameraPosition+box*.5,box)-box*.5;
 float d=length(relative);
 relative+=speed*(a-.5)*mix(.018,.047,h)*smoothstep(.18,4.,d);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*relative,1.);
 float cover=smoothstep(shelter.w-.33,shelter.w+.25,relative.z+cameraPosition.z);
 float outside=smoothstep(cabinRange,cabinRange+1.24,d);
 opacity=wet*(.063+.154*h)*outside*(1.-smoothstep(7.,14.,d))*cover;
 along=a;
 #ifdef NANHU_NEAR
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 viewDepth=1.+gl_Position.w;
}
