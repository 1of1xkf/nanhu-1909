import world from './data_world.js'
import {cos,sin,atan2,hypot,abs,min,max,sq,sqrt,mix,clamp,TAU,PI,wrap,smooth} from './kit.js'
// Retain the original feature ID when importing a new campus snapshot.
const lab=world.map.find(row=>row[3]==='g_base_lab'&&row[1]==='基础实验楼')
if(lab)lab[1]='好学楼'
export {world}
const d=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const point=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const roadIndex=new Map(world.roads.map(([id,,,,line])=>[id,line]))
const road=number=>roadIndex.get('w'+number)||[]
// Every turn is constructed from the exported centre line, not from a
// decorative miniature or a scaled screenshot of the campus.
const selection=(indexes)=>indexes.flatMap(i=>{
 if(Array.isArray(i))return road(i[0]).slice(i[1],i[2])
 if(i<0)return road(-i).slice().reverse()
 return road(i)
})
export function circuits(){
 const outer=selection([273640484,835732970,835732969,273640518,-273640238,273640273,968464103,968464102])
 const west=selection([[273640484,7],273640539,273640666,273640722])
 const book=selection([[273640484,11],835732970,835732969,273640518]).concat(road(273640238).slice(22).reverse(),road(927170621).slice().reverse(),road(927170610).slice(2),road(968464095),road(968464094).slice(0,2),road(927170644))
 const lake=selection([[927170621,1,2],927170622,[457409366,4]]).concat(road(273640238).slice(14,23),road(927170621).slice(1).reverse())
 const track=[[-15.9,641.4,88.75],[-395.7,491.7,52],[-795.8,-426.9,63]]
 return {outer,west,book,track,lake}
}
export function oval([x,y,a],lane=2){
 const r=36.5+1.22*(lane-.5),u=cos(a*PI/180),v=sin(a*PI/180),p=[]
 for(const t of [1,-1]){
  for(let i=0;i<=42;i++){
   const beta=(i/42-.5)*PI,q=t*(42.195+r*cos(beta)),w=t*r*sin(beta)
   p.push([x+u*q-v*w,y+v*q+u*w])
  }
 }
 return p
}
function curved(src,corner,closed){
 const p=[]
 for(const a of src)if(!p.length||d(a,p[p.length-1])>.105)p.push(a)
 if(closed&&p.length&&d(p[0],p[p.length-1])<.1)p.pop()
 if(p.length<2)throw Error('未找到可用道路')
 const q=[]
 for(let i=0;i<p.length;i++){
  let u=p[(i+p.length-1)%p.length],v=p[i],w=p[(i+1)%p.length]
  if((!closed&&(i===0||i===p.length-1))||!corner){q.push(v);continue}
  const a=d(u,v),b=d(w,v),f=min(a*.494,corner),g=min(b*.494,corner),start=point(v,u,f/a),end=point(v,w,g/b)
  const n=max(3,Math.ceil((f+g)*1.6))
  for(let j=0;j<=n;j++){
   let t=j/n
   q.push(point(point(start,v,t),point(v,end,t),t))
  }
 }
 if(closed)q.push(q[0])
 return q
}
function even(p,step,closed){
 let dst=0
 const b=[0]
 for(let i=1;i<p.length;i++){dst+=d(p[i],p[i-1]);b.push(dst)}
 const n=max(2,Math.ceil(dst/step))
 const out=[]
 let j=1
 for(let i=0;i<=(closed?n-1:n);i++){
  const t=i*dst/n
  while(j<b.length-1&&b[j]<t)j++
  out.push(point(p[j-1],p[j],clamp((t-b[j-1])/(b[j]-b[j-1]||1),0,1)))
 }
 return {out,ds:dst/n,len:dst}
}
function deriv(arr,i,closed,span){
 const n=arr.length
 const a=arr[closed?(i-span+n)%n:max(0,i-span)],b=arr[closed?(i+span)%n:min(n-1,i+span)]
 return atan2(b[0]-a[0],b[1]-a[1])
}
export class Path{
 constructor(ground,points,{corner=8,closed=true,lane=0,step=.65,reverse=false,height=null}={}){
  this.closed=closed
  let p=curved(reverse?points.slice().reverse():points,corner,closed)
  if(lane){
   const {out}=even(p,step,closed)
   p=out.map(([x,y],i)=>{
    const h=deriv(out,i,closed,min(3,Math.floor((out.length-1)*.5)||1))
    const k=typeof lane==='function'?lane(x,y,i):lane
    return [x+cos(h)*k,y-sin(h)*k]
   })
   if(closed)p.push(p[0])
  }
  const {out,ds,len}=even(p,step,closed)
  this.ds=ds;this.len=len;this.nodes=[]
  this.start=out[0]
  let z=height
  for(let i=0;i<out.length;i++){
   let [x,y]=out[i]
   let h=ground.floor(x,y,z)
   if(!Number.isFinite(h))h=ground.floor(x,y)
   z=h
   let yaw=deriv(out,i,closed,min(2,Math.ceil(1/ds),Math.floor((out.length-1)*.5)||1))
   this.nodes.push({x,y,z:h,yaw})
  }
 }
 delta(start,target){
  let diff=target-start
  return this.closed&&diff<0?diff+this.len:diff
 }
 norm(at){return this.closed?at-this.len*Math.floor(at/this.len):clamp(at,0,this.len)}
 sample(s,v={},lane=0){
  let pos=this.norm(s)/this.ds,i=pos|0,j=i+1,n=this.nodes.length
  let a=this.nodes[min(i,n-1)],b=this.nodes[j>=n?(this.closed?0:n-1):j]
  const f=pos-i,h=a.yaw+wrap(b.yaw-a.yaw)*f
  v.x=mix(a.x,b.x,f)+cos(h)*lane
  v.y=mix(a.y,b.y,f)-sin(h)*lane
  v.z=mix(a.z,b.z,f)
  v.yaw=h
  return v
 }
 project(x,y){
  let s=0,err=Infinity
  for(let i=0;i<this.nodes.length;i++){
   const n=this.nodes[i],w=sq(n.x-x)+sq(n.y-y)
   if(w<err){s=i*this.ds;err=w}
  }
  return s
 }
}
export const platforms=[
 ['第一运动场',80,578],['图书馆',-173,252],['桃苑',-344,137],
 ['博学楼',-448,-78],['松苑',-448,-179],['梅苑',-448,-300],
 ['博五南侧',-79,-336],['国旗广场',184,-89],['东区',369,98],
 ['行健东路',511,284],['北门',444,572],['博物馆',305,603]
]
export function routes(ground){
 const {outer,west,book,track,lake}=circuits()
 const main=new Path(ground,outer,{lane:2.22,corner:13})
 main.stops=platforms.map(([name,x,y],i)=>{
  let s=main.project(x,y)
  return {name,index:i,s,...main.sample(s)}
 }).sort((a,b)=>a.s-b.s)
 const fleet=[main,new Path(ground,outer,{lane:2.22,corner:13,reverse:true}),new Path(ground,west,{lane:1.82,corner:10}),new Path(ground,west,{lane:1.82,corner:10,reverse:true})]
 const bikes=[]
 for(let pts of [book,lake]){
  for(let reverse of [false,true]){
   const path=new Path(ground,pts,{lane:1,corner:5,reverse})
   // A commuter joins the slow edge of the ring after leaving a side road.
   const b=pts===book
   const lo=b?path.project(-214,196):path.project(264,4),hi=path.project(155,-136)
   const s0=reverse?hi:lo,s1=reverse?lo:hi,d=path.delta(s0,s1)
   path.offset=s=>{
    const f=path.delta(s0,s)
    return 2.99*smooth(0,15,f)*smooth(d,d-17,f)
   }
   bikes.push(path)
  }
 }
 return {fleet,bikes,track}
}
