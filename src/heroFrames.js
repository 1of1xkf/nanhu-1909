// Thin frames fitted in hm08 head space, not a flat image on the face.
// Lens normals vary over a convex surface. Bridge, hinges, nose pads and
// temple sleeves remain solid even through the transparent optical surface.
import {Kit,TAU} from './kit.js'
const graph=0x25252b,ink=0x282630,titanium=0x938574,pad=0x9e8776
function rounded(v,k){return Math.sign(v)*Math.pow(Math.abs(v),k)}
export function heroFrames(female,lod,lens=false){
 const g=new Kit().bone(3)
 const D=lod===0,N=D?64:36,M=D?8:5
 const y0=female?.1089:.1112
 const z0=female?1.6512:1.6514
 const rx=female?.02586:.02647,rz=female?.0209:.01899
 function surface(s,i,r){
  const a=i*TAU/N
  const h=rounded(Math.sin(a),female?.89:.748)
  const u=rounded(Math.cos(a),female?.89:.79)
  const x=r*(rx*u*(1.+h*.044)+.00073*h)
  const z=r*(rz*h+.00098*u-.00075*u*u)
  const y=y0-.0056*x/rx+.0024*z/rz+.0024*(1.-r*r)
  return [s*(.0334+x),y,z0+z]
 }
 for(const s of [-1,1]){
  if(lens){
   const layers=D?6:3
   const center=g.vert(surface(s,0,0),[s*.118,1,-.071],0xffffff,[.5,.5],93)
   for(let row=1;row<=layers;row++){
    let start=g.p.length/3
    for(let i=0;i<N;i++){
     const p=surface(s,i,.994*row/layers)
     const x=(Math.abs(p[0])-.0334)/rx,z=(p[2]-z0)/rz
     g.vert(p,[s*(.154+.139*x),1.,-.076+.189*z],0xffffff,[.5+.49*x,.5+.48*z],93)
    }
    for(let i=0;i<N;i++){
     const a=start+i,b=start+(i+1)%N
     if(row>1)g.quad(a,b,b-N,a-N)
     else g.tri(center,a,b)
    }
   }
   continue
  }
  // Carry a rounded rectangular cross-section right round the rim.
  const base=g.p.length/3
  for(let i=0;i<N;i++){
   const p=surface(s,i,1.),a=surface(s,i-1,1.),b=surface(s,i+1,1.)
   const dz=b[2]-a[2],dx=b[0]-a[0],L=Math.hypot(dz,dx)
   const nx=s*dz/L,nz=-s*dx/L
   const rise=(p[2]-z0)/rz
   const thick=(female?.000523:.000665)+.00038*Math.max(.0,rise+.15)
   for(let j=0;j<M;j++){
    const t=j*TAU/M,u=rounded(Math.cos(t),.655),v=rounded(Math.sin(t),.689)
    const dye=female&&rise<-.043?0x6f6259:female?0x4b3833:ink
    g.vert([p[0]+thick*u*nx,p[1]+.00144*v,p[2]+thick*u*nz],
     [nx*Math.cos(t),Math.sin(t),nz*Math.cos(t)],dye,[i/N,j/M],90)
   }
  }
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){
   const a=base+i*M,b=base+((i+1)%N)*M,k=(j+1)%M
   g.quad(a+j,b+j,b+k,a+k)
  }
  const y=y0-.00425,x=.0334+rx-.0008
  g.box([s*(x+.00213),y,1.6573],[.006,.0032,.00441],graph,.00079,90)
  g.line([[s*(x+.004),y,1.6573],[s*.0651,y-.0026,1.6575],[s*.0678,.0895,1.6579],
    [s*.07166,.057,1.6579],[s*.0758,.030,1.658],[s*.07634,.012,1.65667],
    [s*.07618,-.0021,1.652],[s*.07556,-.016,1.6404],[s*.0732,-.026,1.635]],
    [.00163,.0015,.00131,.00126,.00128,.00157,.00187,.00186,.00143],graph,M,90)
  if(D){
   g.rod([s*.06463,y-.0029,1.6553],[s*.06463,y-.0029,1.6595],.00112,titanium,10,.00112,91)
   g.ball([s*(x+.0022),y+.00161,1.6573],[.00068,.00018,.00052],titanium,9,5,91)
   g.line([[s*.00781,y0+.005,1.653],[s*.00795,y0+.0018,1.648],[s*.01019,y0-.0035,1.646]],.00058,titanium,6,91)
   g.ball([s*.01055,y0-.0048,1.6458],[.00115,.0039,.00557],pad,12,9,92)
  }
 }
 if(!lens)g.line([[-.00819,y0+.0056,1.6544],[-.0062,y0+.0067,1.6568],[-.003,y0+.00779,1.6583],
    [0,y0+.00799,1.65855],[.003,y0+.00779,1.6583],[.0062,y0+.0067,1.6568],[.00819,y0+.0056,1.6544]],
    female?.000756:.00094,female?0x644e42:graph,M,90)
 return g.geometry()
}
export const lensShader=`
in vec2 uv0;
in vec3 worldN;
in vec3 worldP;
in float vdepth;
flat in float dissolve;
uniform vec3 skyColor;
uniform vec3 sunColor;
uniform vec3 sunDir;
uniform float logK;
out vec4 pixel;
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,vdepth))*logK;
 #endif
 vec3 v=normalize(cameraPosition-worldP);
 vec3 n=normalize(worldN);
 vec3 r=reflect(-v,n);
 float facing=abs(dot(n,v));
 float edge=pow(1.-min(1.,facing),4.);
 float studio=pow(clamp(dot(r,sunDir),.0,1.),476.);
 float band=smoothstep(.022,.37,r.z)*(1.-smoothstep(.67,.85,r.z));
 float fine=smoothstep(.001,.075,r.z)*(1.-smoothstep(.084,.224,r.z));
 vec3 env=sqrt(max(skyColor,vec3(.024)))*vec3(.78,.851,1.04);
 vec3 coating=mix(vec3(.098,.139,.151),env,.185+.688*band+.111*fine);
 float alpha=.039+.078*band+.028*fine+.224*edge;
 pixel=vec4(coating+studio*sunColor,clamp(alpha+.34*studio,0.,.47)*(1.-clamp(dissolve,.0,1.)));
}
`
