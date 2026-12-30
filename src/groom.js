// Tapered, combed locks in the same head frame as the fitted hair meshes.
// Ribbons share a curved normal field. Their long axis follows the part.
import {cross,norm,minus,plus,mul,mix,smooth,sin,cos,PI,rand} from './kit.js'
function line(points,t){
 const x=Math.min(points.length-1.00001,t*(points.length-1)),i=Math.floor(x)
 const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)]
 const u=x-i
 return b.map((v,k)=>v+u*.5*(c[k]-a[k]+u*(2*a[k]-5*v+4*c[k]-d[k]+u*(3*(v-c[k])+d[k]-a[k]))))
}
function lock(g,points,radius,value,seed,res=13){
 const N=radius<1?1:radius<4?2:4
 const color=[value*.927,value*.901,value*.858]
 const sample=t=>line(points,Math.min(1,Math.max(0,t)))
 for(let i=0;i<=res;i++){
  const t=i/res,p=sample(t)
  const facing=norm([p[0]*1.265,p[1],(p[2]-1659)*.87])
  const forward=norm(minus(sample(t+.017),sample(t-.017)))
  const w=norm(cross(forward,facing))
  const radiusU=radius*(.69+.31*sin(PI*t))*(1.-.991*Math.pow(t,3.58))
  for(let j=0;j<=N;j++){
   const x=j/N*2-1
   const n=norm(plus(facing,mul(w,x*.426)))
   const a=plus(plus(p,mul(w,x*radiusU)),mul(facing,(1-x*x)*radiusU*.21))
   const id=g.vert(mul(a,.001),n,color,[j/N+seed*2,t],40)
   if(i&&j)g.quad(id-N-2,id-N-1,id,id-1)
  }
 }
}
export function groom(g,female,style){
 if(style===4)return
 g.bone(3)
 const R=rand((female?19:33)+style*93)
 let seed=1
 const group=(points,radius,count=3,strength=1)=>{
  lock(g,points,radius,strength,seed++)
  for(let j=0;j<count;j++){
   const s=j&1?1:-1,a=R()*.64+.34,b=R()-.5
   const path=points.map(([x,y,z],i)=>{
    const t=i/(points.length-1)
    return [x+radius*s*(a*.55+t*.33)+b*t*4,y+radius*.14+t*(2.3+b*3),z+s*b*radius*.69+t*(R()*4-3.2)]
   })
   path[path.length-1][2]-=1.16+R()*3.7
   lock(g,path,(j<2?.197:.061)*radius*(.61+.53*R()),(.85+R()*.49)*strength,seed++,10)
  }
 }
 if(female&&(style===0||style===3)){
  // From a loose centre part over both temples. The inner sheet conceals
  // the narrow scalp seam beneath the ponytail.
  for(let s of [-1,1]){
   const flip=s>0,n=flip?0:1
   for(let j=0;j<4;j++){
    const f=j/3,x=-13+f*2,h=f*9
    group([[x+s*2,51,1754],[x+s*10,78-f*4,1737+h],
      [x+s*(13+f*9),91+f*3,1723+h*.51],
      [s*(30+f*13)-9,102-f*10,1701+h*1.3+n*2.8],
      [s*(44+f*8)-5,98-f*11,1685+h*1.41+n*3.9],
      [s*(58+f*5)-1,84-f*11,1669+h*1.32+n*3],
      [s*(65+f*5),70-f*7,1645+h*2.61+n*3]],8.38-f*1.56,3,1.167+R()*.203)
   }
   for(let j=0;j<3;j++){
    const u=j/2
    group([[s*41,66,1734],[s*58,79-8*u,1696],[s*65,74-u*5,1664],
     [s*69,67-6*u,1635+u*5],[s*69,62-u*5,1611+u*9],[s*65,56-u*6,1587+u*10]],3.3-u*.75,3,1.18)
   }
  }
  group([[4,53,1753],[24,82,1737],[39,88,1720],[55,78,1701],[66,69,1678]],6.2,4,1.09)
  if(style===0)g.rod([0,-.099,1.671],[0,-.119,1.669],.022,0x94524d,15)
 }else if(!female&&!style){
  // A loose fringe that follows the existing swept silhouette.
  for(let j=0;j<6;j++){
   const u=j/5,dx=20*u,z=16*u
   group([[-39+dx*.4,43+u*23,1751+u*8],[-36+dx*.4,89+u*9,1730+z],
    [-16+dx*.91,116+u*6,1719+z*.61],[2+dx,118-u*4,1708+z*.96],
    [17+dx*1.1,110-u*2,1692+z*.95],[24+dx*1.53,107-u*10,1684+z*.9],
    [29+dx*1.67,104-u*8,1672+z*.99]],7.8-u*2.5,3,.97+R()*.26)
  }
  for(let j=0;j<3;j++){
   const d=3.5*j
   group([[22,76,1762],[26+d,104-d,1734],[47+d,104-d,1712],
    [59+d,91-d,1688+d],[66+d*.61,76-d*.82,1659+2*d]],5.15,3,.91+R()*.28)
  }
  group([[-22,69,1749],[-42,83,1728],[-54,82,1702],[-64,68,1686],[-69,56,1659]],5.4,3,1.05)
 }else if(!female&&style===2){
  for(let j=0;j<5;j++){
   const d=(j-2)*16.4
   group([[d-16,74,1745],[d-9,101-Math.abs(d)*.26,1722],[d+3,109-Math.abs(d)*.24,1704],[d+13,106-Math.abs(d)*.15,1683+j*1.4]],3.26,2,1.02)
  }
 }
}
