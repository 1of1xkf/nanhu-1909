// Small objects are authored around a grip point in metres. Each grip
// drives the wrist's two-bone IK so the object's path is independent of
// animation speed, the character's height or the current gait transition.
import {Kit,mat4,euler,rot,TAU,srgb,PI,cos,sin,smooth,max,min,abs,mix,sq,norm} from './kit.js'
import {outfits} from './people.js'
import {surroundings} from './audio.js'
const steel=0x98a0a4,black=0x252a2f,foam=0xfcf6e3
const palette=[0x47586c,0x27514f,0x384358,0xf3ddb7,0x9cb6c0,0x52626c,0x55759b,0x9c4b43,0x25334c,0xd59850,0xa3bcb1,0xf0c0b3,0x454c52,0x353845,0x546256,0x919cb9].map(c=>[srgb(c),[1,1,1],[1,1,1],[1,1,1],[1,1,1]])
const rod=(g,p,q,r,c,s=0)=>g.rod(p,q,r,c,9,r,s)
function parasol(lod){
 const g=new Kit(),n=lod===0?8:7,w=lod===0?6:3,h=lod===0?6:3
 const ring=(j,u,v)=>{
  const a=(j+u)*TAU/n
  const R=.581*v*(1-.056*sin(PI*u)*v*v)
  const z=.769-.201*v*v-.035*v**9+.018*sin(PI*u)*v
  return [R*cos(a),R*sin(a),z]
 }
 for(let i=0;i<n;i++){
  const first=g.p.length/3
  for(let j=0;j<=h;j++)for(let k=0;k<=w;k++){
   const u=k/w,v=j/h,a=(i+u)*TAU/n
   const p=ring(i,u,v),q=norm([.794*v*cos(a),.794*v*sin(a),1])
   const band=(1-.135*sin(PI*u))* (j===h?.76:1)
   const id=g.vert(p,q,[band,band,band],[u,v],10)
   if(j&&k)g.quad(id-2-w,id-1,id,id-1-w)
  }
  if(lod===0){
   const curve=[]
   for(let j=0;j<=h;j++){
    let pt=ring(i,0,j/h);pt[2]-=.004
    curve.push(pt)
   }
   g.line(curve,.0028,black,5)
   g.rod([0,0,.473],curve[3],.0027,steel,6,.0027,14)
   let p=curve[h];g.ball(p,[.005,.005,.011],steel,6,4,14)
   let rim=[]
   for(let k=0;k<=w;k++)rim.push(ring(i,k/w,1))
   g.line(rim,.0035,0xdbdbd2,5,13)
  }
 }
 if(lod<2){
  rod(g,[0,0,-.091],[0,0,.011],.014,black)
  rod(g,[0,0,-.033],[0,0,.782],.0062,steel,14)
  rod(g,[0,0,.773],[0,0,.802],.013,black)
  rod(g,[0,0,.424],[0,0,.486],.012,black)
  g.line([[0,0,-.066],[0,0,-.105],[.018,.002,-.122],[.047,0,-.12],[.062,0,-.101],[.062,0,-.085]],.009,0x8c5c3b,8)
 }
 return g.geometry()
}
function takeaway(lod){
 const g=new Kit()
 const N=lod===0?16:9
 g.rod([0,0,-.072],[0,0,.071],.031,0xf0e6c8,N,.046,24)
 g.rod([0,0,-.04],[0,0,.019],.036,0x568275,N,.042,24)
 g.rod([0,0,.069],[0,0,.082],.048,foam,N,.047)
 g.rod([0,0,.082],[0,0,.087],.043,black,N,.04)
 if(lod===0){
  rod(g,[0,0,.081],[.018,.007,.192],.0045,0xdfc99d)
  g.ball([0,.04,-.009],[.017,.004,.017],foam,9,6)
 }
 return g.geometry()
}
function mobile(lod){
 const g=new Kit()
 g.box([0,0,.048],[.075,.01,.153],0x2c3035,lod===0?.0047:0,14)
 g.box([0,-.0053,.05],[.068,.001,.139],0x92b4bc,0,22)
 if(lod===0){
  g.box([0,0,.114],[.064,.013,.014],0x3b424a,.004,14)
  for(let x of [-.024,-.006])g.rod([x,0,.115],[x,.009,.115],.0062,0x242631,9,.006)
  for(let j=0;j<4;j++)g.box([j%2?.006:-.006,-.006,.091-.023*j],[.042,.001,.012],j%2?0xabe2a6:0xf8eee3,0,22)
 }
 return g.geometry()
}
function folder(lod){
 const g=new Kit()
 g.box([0,0,.013],[.041,.244,.314],0x445e78,.004,10)
 g.box([0,.003,.017],[.035,.243,.307],0xeae3ce,.002)
 if(lod===0){
  g.box([.021,0,.069],[.002,.179,.064],0xefdbb7)
  for(let i=0;i<3;i++)g.box([.022,0,.085-i*.015],[.002,.11,.003],0x677077)
 }
 return g.geometry()
}
function sticks(lod){
 const g=new Kit()
 for(let i of [-1,1])g.rod([.054,i*.011,.053],[-.152,i*.003,-.063],.0048,0x825a35,lod?5:8,.0029)
 return g.geometry()
}
const model={sticks,umbrella:parasol,cup:takeaway,phone:mobile,notes:folder}
const unit=mat4(),held=mat4(),single=[held]
const t0={x:0,y:0,z:0}
function weatherCover(a,s,mask){
 if(s.rain<.22||a.sit||a.kind==='track'||a.kind==='team'||a.kind==='museum'||a.study||a.role==='runner')return false
 if(!a.user&&sin(a.seed*13.85)<-.417)return false
 if(a.speed>3.21||a.vault>.1||a.air>.1)return false
 if(!mask)return true
 return surroundings(mask,s.ground,a.x,a.y,a.z+1.61).room<.54
}
export function carried(a,s,lod){
 if(a.hoops?.weight>0)return null
 if(a.eat>.795&&lod<2){
  const phase=.5+.5*sin(a.time*1.169),t=smooth(.54,.966,phase),h=a.scale||1
  const x=mix(.158/h,.152,t),y=mix(.35/h,.157,t),z=mix(.94/h,(a.seatH||.54)+.674,t)
  return {item:'sticks',x,y,z,rx:-.148*t,ry:-.48*t,rz:-.16-.24*t,tilt:.205-.056*t}
 }
 if(a.fit!=null&&!a.sit||a.vehicle||a.study||a.sit&&a.user||a.fit>0&&!a.path&&!a.sit)return null
 const rain=weatherCover(a,s,s.mask)
 let item=rain?'umbrella':a.accessory
 if(!item||lod>1&&item!=='umbrella')return null
 const t=a.time||0,u=(a.step||0)*TAU
 const walk=smooth(.12,1.05,a.speed||0)
 const swing=cos(u)*walk,breath=sin(t*2.04)*.004
 let x=.19,y=.232,z=1.278,rx=0,ry=0,rz=0,tilt=0
 if(item==='umbrella'){
  x=.192+.019*swing;y=.154+.007*walk;z=1.299+breath+.011*walk*cos(2*u)
  rx=.119+.025*sin(t*1.91)-.037*swing;ry=-.19+.026*swing+.019*sin(t)
  rz=(a.seed||0)*.8+.058*sin(t*1.05)
 }else if(item==='phone'){
  const attention=.52+.48*sin(t*1.24)
  x=.124+.028*attention;y=.222+.034*attention+.014*swing
  z=(a.sit?.862:1.209)+.044*attention+breath+.015*walk*sin(2*u)
  rx=.434+.136*attention;ry=-.093;rz=.292
  tilt=a.sit?.576:.497*attention
 }else if(item==='cup'){
  x=.195+.019*swing;y=.207+.022*swing
  z=1.082+breath+.019*walk*sin(2*u)
  rx=.021*sin(t*1.6)+.033*swing;ry=-.06;rz=sin(t)*.056
 }else{
  x=.253;y=.07+.046*swing;z=1.042+breath+.016*swing
  rx=-.188+.076*swing;ry=-.214;rz=.047
 }
 return {item,x,y,z,rx,ry,rz,tilt}
}
export function drawHeld(sys,root,a,lod){
 const p=a.prop
 if(!p)return
 const {item,x,y,z,rx,ry,rz}=p
 const l=min(lod,2),modelId='hand-'+item+l
 unit.makeRotationFromEuler(euler(rx,ry,rz))
 if(item==='notes')unit.setPosition(x-.028,y+.066,z+.045)
 else unit.setPosition(x-.008,y+.063,z+.007)
 held.multiplyMatrices(root,unit)
 let pal=palette[(a.id??(a.user?1:4))%16]
 sys.get(modelId,()=>model[item](l),[32,64,128][l]).append(single,pal,undefined,0,0,[a.veil||0,0,0,0])
}

