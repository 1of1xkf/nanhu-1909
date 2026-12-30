// Reject complete opaque batches behind closed walls in crowded rooms.
// Build from the live mesh, not campus-specific room dimensions. A cutout,
// a door, an animated surface or an arbitrary triangle can never seal a ray.
const {abs,min,max}=Math
const axes=['x','y','z']
function collect(geo,pal){
 const p=geo.attributes.position.array,site=geo.attributes.site?.array,a=geo.index?.array
 const panels=[]
 if(!a||!site||geo.attributes.position.itemSize!==3)return panels
 for(let j=0;j<a.length-5;j+=3){
  const i=a[j]*3,u=a[j+1]*3,w=a[j+2]*3
  // Most triangles are trim or furniture. Check the cheap size criterion first.
  let k=0
  for(;k<3;k++)if(p[i+k]===p[u+k]&&p[u+k]===p[w+k])break
  if(k===3)continue
  const x=(k+1)%3,y=(k+2)%3
  const lo=min(p[i+x],p[u+x],p[w+x]),hi=max(p[i+x],p[u+x],p[w+x])
  const bot=min(p[i+y],p[u+y],p[w+y]),top=max(p[i+y],p[u+y],p[w+y])
  if(hi-lo<1.16||top-bot<1.16||(hi-lo)*(top-bot)<13.6)continue
  const mat=(site[a[j]]+.5)&4095,off=(2*pal.width+mat)*4,kind=pal.data[off+1]
  if((kind!==0&&kind!==9)||pal.data[off+2]<0)continue
  // The triangles must use all four rectangle corners and share the diagonal.
  const z=p[i+k]
  let mask=0,left=0
  for(let n=0;n<6;n++){
   const index=a[j+n],t=index*3
   if(p[t+k]!==z||((site[index]+.5)&4095)!==mat)break
   if((p[t+x]!==lo&&p[t+x]!==hi)||(p[t+y]!==bot&&p[t+y]!==top))break
   mask|=1<<((p[t+x]===hi?1:0)+(p[t+y]===top?2:0))
   if(n===2){left=mask;mask=0}
  }
  if((left|mask)!==15||((left&mask)!==9&&(left&mask)!==6))continue
  if(left===15||mask===15||!(left&~mask)||!(mask&~left))continue
  panels.push({k,x,y,z,lo,hi,bot,top})
  j+=3
 }
 return panels
}
function hidden(panel,data,offset){
 const {k,x,y,z,lo,hi,bot,top,side,cz,cx,cy}=panel
 const a=data[offset+k],b=data[offset+k+3]
 if(side>0?a<z+.12:b>z-.12)return false
 const f=(z-cz)/((side>0?b:a)-cz),t=(z-cz)/((side>0?a:b)-cz)
 // Bounds include the corners at the near AND far end of the box.
 const l=data[offset+x]-cx,r=data[offset+x+3]-cx
 if(cx+l*(l<0?t:f)<lo||cx+r*(r>0?t:f)>hi)return false
 const v=data[offset+y]-cy,w=data[offset+y+3]-cy
 return cy+v*(v<0?t:f)>=bot&&cy+w*(w>0?t:f)<=top
}
export class RoomPlanes{
 constructor(e){
  this.e=e;this.active=true;this.panels=[];this.hidden=[]
  this.tests=0;this.skipped=0;this.triangles=0
  this.cullPeople=true;this.partCount=0;this.actorSavings=0
  this.items=[];this.sources=[]
  for(const {o,g} of e.directory){
   if(g.kind!==0||g.flow||o.isInstancedMesh||o.material?.transparent)continue
   const box=g.geo.boundingBox,a=box.min,b=box.max
   const data=new Float64Array([a.x-.16,a.y-.16,a.z-.16,b.x+.16,b.y+.16,b.z+.16])
   this.items.push({o,data})
   if(b.x-a.x<143&&b.y-a.y<143&&b.z-a.z>1.1)this.sources.push({o,g,box})
  }
  const enter=e.sight.begin.bind(e.sight),leave=e.sight.end.bind(e.sight)
  e.sight.begin=(camera,z)=>{enter(camera,z);this.begin(camera)}
  e.sight.end=()=>{
   for(const o of this.hidden)o.visible=true
   this.hidden.length=0
   leave()
  }
 }
 // Called after the static scene in this same camera. Never suppress a
 // simulation update, dynamic shadow, custom mesh, or partially hidden box.
 covers(data,offset,size){
  for(let j=0;j<this.panels.length;j++){
   if(!hidden(this.panels[j],data,offset))continue
   this.partCount++;this.actorSavings+=size
   return true
  }
  return false
 }
 begin(camera){
  this.camera=camera
  const e=this.e,panels=this.panels
  panels.length=0
  if(!this.active||!e.actors?.crowded||e.u.polish.value<.5)return
  const eye=camera.position,floor=camera===e.twin?e.u.lakeZ.value+.091:-Infinity
  const pal=e.u.pal.value.image
  if(!pal?.data)return
  for(const rec of this.sources){
   if(!rec.o.visible||rec.box.distanceToPoint(e.eye.position)>5.6)continue
   const candidates=rec.panels??=collect(rec.g.geo,pal)
   for(const p of candidates){
    const k=p.k,x=p.x,y=p.y,z=p.z
    if(k===2&&z<=floor)continue
    const d=z-eye[axes[k]]
    if(abs(d)<.31||abs(d)>21)continue
    const lo=max(p.lo+.045,x===2?floor:-Infinity),bot=max(p.bot+.045,y===2?floor:-Infinity)
    if(p.hi-lo<.32||p.top-bot<.32)continue
    panels.push({k,x,y,z,lo,hi:p.hi-.045,bot,top:p.top-.045,side:d,cz:eye[axes[k]],cx:eye[axes[x]],cy:eye[axes[y]]})
   }
  }
  if(!panels.length)return
  panels.sort((a,b)=>abs(a.side)-abs(b.side))
  for(const {o,data} of this.items){
   if(!o.visible||o.geometry.index.count<168)continue
   this.tests++
   for(let j=0;j<panels.length;j++){
    if(!hidden(panels[j],data,0))continue
    this.hidden.push(o);o.visible=false
    this.skipped++
    this.triangles+=min(o.geometry.index.count,o.geometry.drawRange.count)/3
    break
   }
  }
 }
}
