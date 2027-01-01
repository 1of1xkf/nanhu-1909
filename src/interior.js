// Resolve the original furniture, including tiered lecture hall steps,
// directly from the exported collision envelopes and instanced chairs.
// All local room coordinates remain in the campus ENU frame in metres.
import {PI,sin,cos,abs,atan2,hypot,offset,unoffset} from './kit.js'
const cell=(x,y)=>Math.floor(x*.125)*10001+Math.floor(y*.125)
const around=[-10002,-10001,-10000,-1,0,1,10000,10001,10002]
const same=(a,b)=>abs(a-b)<.006
const name={lunch:'坐下吃饭',lecture:'坐下听课',stand:'坐下看球',reading:'坐下自习'}
export function furniture(g){
 const n=g.nav,d=n.data
 const indoor=g.indoor=[],grid=g.chairs=new Map()
 const add=(kind,x,y,z,yaw,h,aisle=0,edge=0)=>{
  const a={kind:'seat',x,y,z,yaw,h,name:name[kind],label:name[kind],activity:kind,capacity:1,aisle,edge,
    study:kind==='lecture',eat:kind==='lunch',backs:kind==='stand'}
  indoor.push(a)
 }
 for(const key of ['dining','landmarks']){
  const [i,j]=d.ranges[key].blocks
  for(let k=i;k<j;k++){
   const [p,b,h]=d.blocks[k]
   if(p.length!==4||b>6||h<.731)continue
   const [[x,y],[x1,y1],[x2,y2]]=p,dx=x1-x,dy=y1-y,sx=x2-x1,sy=y2-y1
   const w=hypot(dx,dy),l=hypot(sx,sy)
   const at=(u,v,r,a,H,side,edge=0)=>{
    const X=x+dx*u/w+sx*v/l,Y=y+dy*u/w+sy*v/l
    add(r,X,Y,n.ground(X,Y)+b,a,H,side,edge)
   }
   if(key==='dining'){
    const small=same(h-b,1.04)&&same(w,1.57)&&same(l,1.68)
    const foodhall=same(h-b,1.047)&&(same(w,1.57)||same(w,1.61))&&same(l,1.74)
    if(!small&&!foodhall)continue
    for(const t of [-1,1])for(const sign of [-1,1]){
     const yaw=atan2(-t*sx,-t*sy)
     const side=Math.sign(cos(yaw)*dx-sin(yaw)*dy)*sign
     at(w/2+sign*(small?.3925:.367),l/2+t*(small?.609:.595),'lunch',yaw,small?.46:.469,side)
    }
   }else{
    const main=same(w,.972)&&same(h-b,.843)
    const upper=same(w,.894)&&same(h-b,.933)
    if(!main&&!upper)continue
    const width=main?.565:.563,count=Math.round(l/width)
    if(count!==4&&count!==8)continue
    const yaw=atan2(dx,dy)
    for(let u=0;u<count;u++){
     const e=u<count*.5?-1:1,side=e*Math.sign(cos(yaw)*sx-sin(yaw)*sy)
     const edge=Math.min(count-u-1,u)
     at(main?.252:.27,width*(u+.5),'lecture',yaw,main?.46:.453,side,edge)
    }
   }
  }
 }
 for(const key of ['主馆看台座椅','主馆·紫蓝折椅','主馆·红折椅']){
  const rows=g.cfg.inst[key]||[]
  for(let i=0;i<rows.length;i+=8){
   const x=rows[i],y=rows[i+1],z=rows[i+2],yaw=PI-rows[i+3]
   add('stand',x,y,z,yaw,key==='主馆看台座椅'?.428:.457,0)
  }
 }
 // A small lookup radius avoids iterating over thousands of empty seats
 // in the gym. Only the two outer chairs of each lecture row are accessible
 // from the side aisle. The remaining chairs can still be occupied by NPCs.
 for(const b of g.benches.concat(indoor)){
  if(b.edge>0)continue
  const k=cell(b.x,b.y)
  if(!grid.has(k))grid.set(k,[])
  grid.get(k).push(b)
 }
 // Only expose the ends of new desk rows, keeping the index and choice
 // of the original NPC seats unchanged. Match the instance transform exactly.
 const school=g.cfg.boxue,levelOffset=1e8
 if(school)for(const [id,x,y,z,c,s,cols,rows,pitch,stride,rise,code] of school.banks){
  const room=school.rooms[id],yaw=atan2(s,-c)
  const label=code===2?'坐下自习':code===3?'入座听讲':'坐下听课'
  for(let j=0;j<rows;j++)for(const side of [-1,1]){
   const i=side<0?0:cols-1
   if(cols===1&&side===1)continue
   const X=x+i*pitch*c-j*stride*s,Y=y+i*pitch*s+j*stride*c
   const k=cell(X,Y)+room.level*levelOffset
   if(!grid.has(k))grid.set(k,[])
   grid.get(k).push({kind:'seat',x:X,y:Y,z:z+(j>>1)*rise,yaw,h:.458,
     name:label,label,activity:'lecture',study:true,capacity:1,room,
     aisle:cols===1?(room.rect[0]+room.rect[2]-2*X)*c+(room.rect[1]+room.rect[3]-2*Y)*s>0?-1:1:-side,edge:0})
  }
 }
 for(const [x,y,z,k] of school?.lounge||[]){
  const key=cell(x,y)+k*levelOffset
  if(!grid.has(key))grid.set(key,[])
  grid.get(key).push({kind:'seat',name:'学生休息区',label:'坐下休息',x,y,z,
    h:.515,yaw:PI,lounge:true,capacity:1})
 }
 g.forSeats=(p,fn)=>{
  const k=cell(p.x,p.y)
  // The desks above and below this player share the same XY grid cell.
  // Keep the original seat index untouched and only scan this storey.
  const level=school?1+Math.round((p.z-school.terrain-school.floor)/school.storey):0
  const upper=level>=1&&level<=5&&p.x>-350&&p.x<-25&&p.y>-267&&p.y<37?k+levelOffset*level:null
  for(let h of around){
   const q=grid.get(k+h)
   if(q)for(let j=0;j<q.length;j++)fn(q[j])
   if(upper===null)continue
   const row=grid.get(upper+h)
   if(row)for(let j=0;j<row.length;j++)fn(row[j])
  }
 }
}
export function seatDistance(b,p){
 if(b.taken||abs(b.x-p.x)>2.62||abs(b.y-p.y)>2.62||abs(b.z-p.z)>(b.backs?.35:.58))return Infinity
 if(b.room){
  const [l,t,u,v]=b.room.rect
  if(p.x<l||p.x>u||p.y<t||p.y>v)return Infinity
 }
 const [r,f]=unoffset(b,p.x,p.y)
 if(b.lounge&&(f<.28||f>1.54||abs(r)>.75))return Infinity
 if(b.activity==='lecture'&&(r*b.aisle<.272||abs(f)>.532))return Infinity
 if(b.eat&&(f>.231||r*b.aisle<-.285))return Infinity
 if(b.study&&f>.456)return Infinity
 if(b.study||b.eat)return hypot(r,f)<=(b.activity?1.46:1.594)?hypot(r,f)+.11:Infinity
 if(b.backs&&hypot(r,f)>1.215)return Infinity
 return hypot(r,f)+.11
}
export function seatExits(b){
 const r=b.aisle||1
 if(b.study||b.eat)return [[r*.804,0],[r*.784,-.173],[r*.862,.17],[r*.875,-.427],[0,-.757],[.377,-.778],[-.39,-.79],[.997,-.118],[-.997,-.12]]
 if(b.backs)return [[0,.625],[.56,.51],[-.56,.51],[.773,0],[-.773,0],[1.05,.165],[-1.05,.165],[0,-.72]]
 return [[0,.99],[.75,.78],[-.75,.78],[0,-.92],[-1.24,0],[1.24,0]]
}
