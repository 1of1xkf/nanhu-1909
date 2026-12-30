// Cut forage in the deer's local frame. The parent supplies yaw, size and
// translation. Each section is closed around the rib, both edges and underside.
import * as T from '../campus/vendor/three.module.js'
import {yardFloor} from './yardGround.js'

const {cos,sin,min,max,PI}=Math
const grass=[0x798540,0x657642,0x879348,0x66783c,0x728344]
const clover=[0x6a8539,0x507235,0x749044,0x5a803b,0x768842]
const straw=[0xbca060,0xbda569,0xae8951,0xccb479]

export function forage(s,id){
 const pos=[],rgb=[],uv=[],part=[],ix=[]
 let seed=1909+id*73123
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=palette=>palette[Math.floor(rnd()*palette.length)]
 const C=cos(s.yaw),S=sin(s.yaw)
 const floor=(x,y)=>(yardFloor(s.x+s.size*(x*C-y*S),s.y+s.size*(x*S+y*C))-s.groundZ)/s.size

 // Mean contact under the lower lip. The crooked edge of the handful and
 // the direction of the loose stems are different at the three feeding sites.
 const mx=.806+.113*cos(s.turn),my=.178*sin(s.turn)
 const wind=id===3?1.17:id===4?-.71:.32
 const scatter=(width=1)=>{
  const u=(rnd()+rnd()-1)*.155*width,v=(rnd()+rnd()-1)*.093*width+.018*sin(25*u)
  return [mx+cos(wind)*u-sin(wind)*v,my+sin(wind)*u+cos(wind)*v]
 }
 function strip(base,stations,leaf){
  const first=pos.length/3,c=new T.Color(base),variation=.83+.29*rnd()
  for(let i=0;i<stations.length;i++){
   const [x,y,h,a,w,d,roll]=stations[i],t=i/(stations.length-1)
   const ax=-sin(a),ay=cos(a),r=sin(roll),q=cos(roll)
   for(let j=0;j<4;j++){
    const across=j===0?w:j===2?-w:0
    const up=j===1?d:j===3?-d*(leaf?.46:1):0
    const side=q*across-r*up,X=x+side*ax,Y=y+side*ay
    const z=h+r*across+q*up
    const gain=variation*(.73+.36*t)*(j===1?1.16:j===3?.69:j===0?.92:1.)
    pos.push(X,Y,floor(X,Y)+z)
    rgb.push(c.r*gain*(.93+.16*t),c.g*gain,c.b*gain*(1.01-.19*t))
    uv.push(.5+.5*across/w,t)
    part.push(60,.65+.35*min(1,max(0,z/.039)),0,0)
    if(i){
     const u=first+4*(i-1)+j,v=first+4*(i-1)+(j+1)%4
     ix.push(u,v,v+4,u,v+4,u+4)
    }
   }
  }
  const end=pos.length/3-4
  ix.push(first,first+2,first+1,first,first+3,first+2,end,end+1,end+2,end,end+2,end+3)
 }
 // Slightly cupped trifoliate leaves. The rounded blade broadens towards
 // its outer third and folds along the midrib, with a short, blunt apex.
 function leaflet(root,a,l,w,h,tint){
  const twist=(rnd()-.5)*1.02,bend=(rnd()-.5)*.012,arch=.0035+.006*rnd()
  strip(tint,[[0,.13],[.26,.68],[.62,1],[.86,.81],[1,.19]].map(([t,r])=>{
   const side=bend*t*t
   return [root[0]+l*t*cos(a)-side*sin(a),root[1]+l*t*sin(a)+side*cos(a),
    root[2]+h*t+arch*sin(t*PI),a+Math.atan2(2*bend*t,l),w*r,.00022+r*w*.18,twist*t]
  }),true)
 }
 const bunch=10+id%3
 for(let k=0;k<bunch;k++){
  const [x,y]=scatter(k<3?.52:k===bunch-1?1.54:1)
  const a=wind+(rnd()-.5)*2.15+(rnd()<.42?PI:0)
  const len=.057+.057*rnd(),bow=(rnd()-.5)*.029
  const height=.009+.018*rnd(),arc=.004+.009*rnd(),tint=pick(clover)
  const stem=[0,.28,.56,.8,1].map(t=>[
   x+len*t*cos(a)-sin(a)*bow*t*t,y+len*t*sin(a)+cos(a)*bow*t*t,
   -.0009+t*height+arc*sin(PI*t),a+Math.atan2(2*bow*t,len),.00135-.00058*t,.00113-.00049*t,.22*t])
  strip(0x88914b,stem,false)
  const top=stem[4]
  for(let j=-1;j<=1;j++){
   const angle=top[3]+j*(.95+.28*rnd())+.15*(rnd()-.5)
   leaflet(top,angle,(.024+.019*rnd())*(j?.89:1),.0064+.0041*rnd(),.002+.014*rnd(),tint)
  }
  if(k%3===0)leaflet(stem[2],a+(k%2?1.52:-1.47),.03,.0076,.006+height*.36,pick(clover))
 }
 // Wilted blades arch over the sprigs and fall back to the earth. A few
 // bleached, cut stalks sit lower, partly buried in the loose handful.
 for(let j=0;j<21;j++){
  const dry=j>=14,[x,y]=scatter(j%5===0?1.38:.88)
  const a=wind+(rnd()-.5)*(dry?3.9:2.74)+(rnd()<.47?PI:0)
  const len=(dry?.05:.066)+rnd()*(dry?.108:.083)
  const width=dry?.00095+.00073*rnd():.0022+.0019*rnd()
  const bend=(rnd()-.5)*len*.623,roll=(rnd()-.5)*1.7
  const arch=dry?.003+.014*rnd():.017+.03*rnd(),tip=dry?.0006+.004*rnd():.002+.014*rnd()
  const pts=(dry?[0,.32,.68,1]:[0,.21,.45,.67,.86,1]).map(t=>{
   const u=len*t,v=bend*sin(t*2.42)
   const w=width*(dry?1-.22*t:.17+.87*sin(.49+t*2.63))
   return [x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),
    -.00072+arch*sin(t*PI)+tip*t,a+Math.atan2(2.42*bend*cos(2.42*t),len),
    w,dry?w*.86:.00019+w*.16,roll*(t-.24)]
  })
  strip(pick(dry?straw:grass),pts,!dry)
 }
 const g=new T.BufferGeometry()
 for(const [key,a,w] of [['position',pos,3],['color',rgb,3],['uv',uv,2],['detail',part,4]])
  g.setAttribute(key,new T.Float32BufferAttribute(a,w))
 g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 return g
}
