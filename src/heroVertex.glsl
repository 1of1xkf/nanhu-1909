uniform highp sampler2D skeletons;
uniform vec4 heroMotion;
uniform vec4 heroPose;
uniform vec4 heroEye;
in float poseRow;
in vec4 bones;
in vec4 influence;
in vec3 art;
in vec3 tint;
out vec2 uv0;
out vec3 albedo0;
out vec3 worldN;
out vec3 worldP;
out vec3 bindPoint;
out float vdepth;
flat out float tag;
flat out vec4 dynamics;
flat out vec3 hairTint;
flat out float inside;
flat out float sweepCycle;
flat out float dissolve;
flat out vec3 topTint;
flat out vec3 bagTint;
flat out vec2 identity;
vec4 texel(int col){return texelFetch(skeletons,ivec2(col,int(poseRow)),0);}
mat4 joint(int j){
 int i=j*4;
 return mat4(texel(i),texel(i+1),texel(i+2),texel(i+3));
}
// @parts
void main(){
 vec4 wt=influence/max(.001,dot(influence,vec4(1)));
 mat4 m=joint(int(bones.x))*wt.x;
 if(wt.y>0.)m+=joint(int(bones.y))*wt.y;
 if(wt.z>0.)m+=joint(int(bones.z))*wt.z;
 if(wt.w>0.)m+=joint(int(bones.w))*wt.w;
 tag=art.z;uv0=art.xy;
 vec3 localP=position,localN=normal;
 vec4 extra=texel(102);
 inside=extra.x;sweepCycle=extra.y;dissolve=extra.z;
 identity=texel(103).zw;
 dynamics=texel(101);
 hairTint=texel(100).xyz;
 bagTint=texel(99).xyz;
 topTint=texel(96).xyz;
 int k=int(tag+.2);
 bindPoint=position.xyz;
 if(k>=80||k==1||k==2||k==3||k==8||k==30||k==31||k==39)moveSkin(k,localP,localN);
 else if(k>=70||k==4||k==9||k==40)moveHair(k,localP,localN,m);
 else moveWear(k,localP,localN);
 worldN=normalize(mat3(m)*localN);
 worldP=(m*vec4(localP,1.)).xyz;
 vec3 c=tint;
 if(k==5||k==10)c*=topTint;
 if(k==6||k==11)c*=texel(97).xyz;
 if(k==12)c*=texel(98).xyz;
 if(k==13)c*=bagTint;
 albedo0=c;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(worldP-cameraPosition),1.);
 #ifdef NANHU_NEAR
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 vdepth=1.+gl_Position.w;
}
