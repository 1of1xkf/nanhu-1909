import {mat4,v3,cos,sin,TAU,smooth,min} from './kit.js'
function axes(bus){
 const delta=bus?.275:.746,rise=bus?1.167:.559,l=Math.hypot(delta,rise)
 const h=delta/l,f=rise/l
 const axis=v3(0,f,h)
 return {axis,f,h,anchors:(bus?[-.051,.758]:[-.05,.596]).map((x,i)=>[
   x,(bus?2.896:.983)+f*(.016+.006*i),(bus?1.018:.825)+h*(.016+.006*i)
 ])}
}
const ref=[axes(false),axes(true)],tmp=mat4()
export function blades(g,bus){
 const {anchors,h,f,axis}=ref[+bus],black=0x1d2529,gray=0x383c3a
 for(let i=0;i<2;i++){
  const [x,y,z]=anchors[i],len=(bus?.83:.683)-(i?.04:0)
  const p=(d,l,a=0)=>[x-d,y-h*l+axis.y*a,z+f*l+axis.z*a]
  g.bone(8+i).rod(p(0,0,-.012),p(0,0,.019),.018,gray,9)
  g.line([p(0,0,.015),p(.175,.019,.021),p(.37,.014,.013),p(len*.621,0,.009)],bus?.0075:.006,black,6)
  g.rod(p(len*.197,0),p(len,0),bus?.009:.007,black,6)
  g.rod(p(len*.28,0,.003),p(len*.92,0,.003),.0048,gray,6)
 }
 g.bone(0)
}
export function sweep(bones,root,bus,v,s){
 const {anchors,axis}=ref[+bus],operative=s&&(v.rider||v.traffic)
 const q=operative?((s.time*.837+.183*v.id)%1):0
 const w=.071+smooth(.03,.48,s?.rain||0)*.782*(1-cos(TAU*min(1,q/.79)))
 for(let i=0;i<2;i++){
  const m=tmp.makeRotationAxis(axis,w),e=m.elements
  const [x,y,z]=anchors[i]
  m.setPosition(x-e[0]*x-e[4]*y-e[8]*z,y-e[1]*x-e[5]*y-e[9]*z,z-e[2]*x-e[6]*y-e[10]*z)
  bones[8+i].multiplyMatrices(root,m)
 }
 return operative?q:-1
}
