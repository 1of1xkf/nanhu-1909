// Game-side extension to the upstream metre/ENU navigation grid.  Positions
// in the game are feet (or the tyre contact plane), not eye coordinates.
import {furniture} from './interior.js'
import {Nav} from '../campus/nav.js'
import {abs,min,max,sq,cos,sin,sqrt,hypot,PI,clamp,mix,offset,unoffset} from './kit.js'
import {wheelInfo,paintVehicle} from './cycles.js'
import {cars} from './auto.js'
const atan=Math.atan2
const names={blue:0x2c83bd,yellow:0xedac29,sea:0x3f7670,silver:0xb3b9b7,cyan:0x7baeb9,ivory:0xeee5d9,white:0xefefed,graphite:0x545b61,rose:0xce8179,lilac:0xb6a5ba,ink:0x435065,mint:0xa2d6c2,pearl:0xefeee9,navy:0x435870,ruby:0x8b4542,ice:0xb7d0db,fog:0x99a8b4,black:0x262a32}
export function makeVehicle(type,x,y,z,yaw,color,id=0){
 const meta=cars[type]||wheelInfo[type],bike=!cars[type]
 if(!meta)throw Error('未知交通工具 '+type)
 return {x,y,z,yaw,type,id,bike,meta,palette:paintVehicle(type,color),pitch:0,bank:0,steer:0,speed:0,brake:false,lights:false,door:0,doorTarget:0,wheel:0,pedal:0,traffic:false,rider:false,
  hw:bike?.282:meta.halfW,hl:bike?.84:meta.length*.5,height:bike?1.14:meta.height,
  base:meta.front-meta.rear,groundZ:z,bump:0,idle:0,rest:0,lightMode:0}
}
export const dist2=(p,q)=>sq(p.x-q.x)+sq(p.y-q.y)
export const dist=(p,q)=>sqrt(dist2(p,q))
// Inside an oriented, rounded rectangle? Padding extends the sides outwards.
export function onBody(v,x,y,pad=.3){
 let dx=x-v.x,dy=y-v.y
 if(dx*dx+dy*dy>sq(v.hl+v.hw+pad+.05))return false
 let a=cos(v.yaw),b=sin(v.yaw)
 const w=v.bike?.2:.31
 let u=abs(dx*a-dy*b)-v.hw+w,t=abs(dx*b+dy*a)-v.hl+w
 return sq(max(u,0))+sq(max(t,0))<sq(w+pad)
}
// Signed support gap. Positive means separate. Used to unstick overlapping
// bodies on the boundary where a distant kinematic path becomes a live car.
export function gapTo(a,b,X=a.x,Y=a.y,A=a.yaw){
 const dx=b.x-X,dy=b.y-Y
 const i=abs(cos(A-b.yaw)),j=abs(sin(A-b.yaw)),x=cos(A),y=sin(A),c=cos(b.yaw),s=sin(b.yaw)
 return max(abs(x*dx-y*dy)-a.hw-b.hw*i-b.hl*j,abs(y*dx+x*dy)-a.hl-b.hl*i-b.hw*j,
  abs(c*dx-s*dy)-b.hw-a.hw*i-a.hl*j,abs(s*dx+c*dy)-b.hl-a.hl*i-a.hw*j)
}
export function bodyGap(a,q,X=a.x,Y=a.y,A=a.yaw){
 const x=cos(A),y=sin(A),dx=q.x-X,dy=q.y-Y,w=a.bike?.2:.31
 const r=abs(x*dx-y*dy)-a.hw+w,l=abs(x*dy+y*dx)-a.hl+w
 return (r<0&&l<0?max(r,l):sqrt(sq(max(0,r))+sq(max(0,l))))-w
}
// SAT for collisions between moving vehicle footprints, including corners.
export function overlap(a,b,margin=0){
 const dx=b.x-a.x,dy=b.y-a.y
 if(dx*dx+dy*dy>sq((a.hl+b.hl+margin)*1.21)||a.z>b.z+b.height||b.z>a.z+a.height)return false
 const i=abs(cos(a.yaw-b.yaw)),j=abs(sin(a.yaw-b.yaw))
 const x=cos(a.yaw),y=sin(a.yaw),c=cos(b.yaw),s=sin(b.yaw)
 return abs(x*dx-y*dy)<a.hw+b.hw*i+b.hl*j+margin&&abs(y*dx+x*dy)<a.hl+b.hl*i+b.hw*j+margin&&abs(c*dx-s*dy)<b.hw+a.hw*i+a.hl*j+margin&&abs(s*dx+c*dy)<b.hl+a.hl*i+a.hw*j+margin
}
function relative(nav,x,y,h){
 let g=nav.ground(x,y)
 const z=nav._support(nav._cell(x,y),x,y,h==null?0:h-g,h==null)
 return Number.isFinite(z)?g+z:NaN
}
const eKey=(x,y)=>Math.round(x*10)+'/'+Math.round(y*10)
function releaseParking(data){
 // Match by the original instance centres. Do not depend on changing source
 // index ranges. Ignore unrelated walls even if their centres coincide.
 const {navigation:d,inst}=data.cfg,solids=new Map(),parked=[]
 for(const w of d.walls){
  if(w[4]>.84||w[6]>.01+1.28||w[6]<.74||hypot(w[0]-w[2],w[1]-w[3])>2.4)continue
  solids.set(eKey((w[0]+w[2])*.5,(w[1]+w[3])*.5),[w,5])
 }
 for(const b of d.blocks){
  if(b[0].length===8&&b[1]<.2&&b[2]>1.41&&b[2]<1.83){
   let x=0,y=0;for(const p of b[0]){x+=p[0];y+=p[1]}
   solids.set(eKey(x/8,y/8),[b,1]);continue
  }
  if(b[0].length!==4||b[2]<.82||b[2]>2.18)continue
  const [[x,y],,[r,s]]=b[0],l=hypot(r-x,s-y)
  if(l>6.1||l<1.15)continue
  solids.set(eKey((x+r)*.5,(y+s)*.5),[b,1])
 }
 const active=new Set(),unpaired=[]
 let matches=0
 for(const [k,rows] of Object.entries(inst)){
  const t=k.split('_')
  if(t[0]!=='交通'||!['轿车','自行车','踏板电动车','电动自行车'].includes(t[1]))continue
  const type=t[1]==='轿车'?'car':t[1]==='自行车'?(['yellow','blue'].includes(t[2])?'share':'cycle'):'ebike'
  active.add(k)
  for(let i=0;i<rows.length;i+=8){
   const x=rows[i],y=rows[i+1],z=rows[i+2],yaw=PI*.5-rows[i+3]
   const v=makeVehicle(type,x,y,z,yaw,names[t[2]],parked.length+1)
   v.origin=[x,y,z,yaw]
   parked.push(v)
   let pair=solids.get(eKey(x,y))
   if(!pair){ // tolerate near half-centimetre rounding during export
    for(let j=-1;j<=1&&!pair;j++)for(let h=-1;h<=1&&!pair;h++)pair=solids.get(eKey(x+j*.026,y+h*.026))
   }
   if(pair){const [item,n]=pair;item[n]=9999;item[n+1]=9999;matches++}else unpaired.push(v)
  }
 }
 // Some bike sheds use one obstacle per row. Unlock only rectangles that
 // contain at least two actual bicycle origins and match the rack dimensions.
 for(const b of d.blocks){
  const p=b[0]
  if(p.length!==4||b[2]>1.36||b[2]<.95||b[1]>.28)continue
  const dx=p[1][0]-p[0][0],dy=p[1][1]-p[0][1],l=hypot(dx,dy)
  const w=hypot(p[1][0]-p[2][0],p[1][1]-p[2][1])
  if(min(l,w)>2.2||max(l,w)<1.82)continue
  const x=(p[0][0]+p[2][0])*.5,y=(p[0][1]+p[2][1])*.5
  let count=0
  for(const v of unpaired){
   const a=v.x-x,t=v.y-y
   if(v.bike&&abs(dx*a+dy*t)<.5*l*l&&abs(dx*t-dy*a)<.5*w*l)count++
  }
  if(count>1){b[1]=9999;b[2]=9999;matches+=count}
 }
 if(data.groups)data.groups=data.groups.filter(g=>!g.proto||!active.has(g.name))
 return {parked,matches}
}
export class Ground{
 constructor(data){
  const {parked,matches}=releaseParking(data)
  const nav=this.nav=new Nav(data.cfg.navigation)
  this.parked=parked;this.matches=matches;this.cfg=data.cfg
  this.doors=[];this.props=[];this.benches=[]
  for(const v of parked){
   const z=relative(nav,v.x,v.y,v.z)
   if(Number.isFinite(z))v.groundZ=v.z=z
   else v.groundZ=v.z=relative(nav,v.x,v.y)
   this.incline(v)
  }
  this.seats()
  this.features()
  furniture(this)
 }
 spawn(x,y,h){
  const a=this.nav.spawn([x,y,h==null?undefined:h+this.nav.eye])
  return {x:a[0],y:a[1],z:a[2]-this.nav.eye}
 }
 floor(x,y,z){return relative(this.nav,x,y,z)}
 // Geometry of roads and grass is a few cm above the DEM. Storeys, bridge
 // decks and steps carry their own exact support planes.
 lift(x,y,z,road=false){
  const rel=abs(this.nav.ground(x,y)-z)
  return rel<.012?(road?.039:.061):.009
 }
 incline(v){
  const a=sin(v.yaw),b=cos(v.yaw),z=v.z
  const h=(r,f)=>relative(this.nav,v.x+b*r+a*f,v.y-a*r+b*f,z)
  const dz=h(0,v.meta.front)-h(0,v.meta.rear)
  v.slope=Number.isFinite(dz)?clamp(dz/v.base,-.235,.235):0
  let dx=h(-.71,0)-h(.71,0)
  v.camber=Number.isFinite(dx)?clamp(dx/1.42,-.124,.124):0
  v.pitch=v.slope
  v.bank=v.bike?0:v.camber
 }
 // Supports after a step, including static walls and furniture.
 valid(x,y,z,any=false){
  const n=this.nav,g=n.ground(x,y),h=n._test(x,y,z==null?0:z-g,any||z==null)
  return h+g
 }
 move(p,dx,dy,dt){
  const n=this.nav,[x,y,z]=n.move([p.x,p.y,p.z+n.eye],dx,dy,dt)
  return {x,y,z:z-n.eye}
 }
 seats(){
  for(const key of ['长凳','庭院坐台']){
   let rows=this.cfg.inst[key]||[]
   for(let i=0;i<rows.length;i+=8){
    const x=rows[i],y=rows[i+1],z=rows[i+2],a=rows[i+3],s=rows[i+6]
    const yaw=PI-a
    const bench={x,y,z,yaw,name:key,kind:'seat',h:(key==='长凳'?.497:.502)*s,capacity:2}
    this.benches.push(bench)
   }
  }
 }
 // Insert world furniture without changing a single vertex or collider in
 // the imported world on disk. This keeps in-game assets interchangeable.
 rail(x,y,yaw,length,width,base,height,kind){
  const n=this.nav,u=cos(yaw)*length,v=-sin(yaw)*length
  const a=x-u*.5,b=y-v*.5,r=width*.5,z=base-n.ground(x,y)
  const e={x:a,y:b,dx:u,dy:v,r,kind:'walls',inv:1/max(.0001,sq(length)),index:n.data.walls.length,lo:z,hi:z+height,game:kind,loX:x-abs(u)*.5-r,loY:y-abs(v)*.5-r,hiX:x+abs(u)*.5+r,hiY:y+abs(v)*.5+r}
  n.data.walls.push([a,b,a+u,b+v,width,z,z+height])
  const startX=Math.floor((e.loX-n.x0-.4)/12),startY=Math.floor((e.loY-n.y0-.4)/12)
  for(let j=startY;j<=Math.floor((e.hiY-n.y0+.4)/12);j++)for(let i=startX;i<=Math.floor((e.hiX-n.x0+.4)/12);i++){
   let k=j*n.cols+i
   let cell=n.grid[k]??(n.grid[k]={surfaces:[],solids:[],water:[]})
   cell.solids.push(e)
  }
  return e
 }
 features(){
  const n=this.nav
  const slide=(x,y,yaw,w,h,relative,name)=>{
   const z=n.ground(x,y)+relative
   this.doors.push({x,y,z,yaw,w,h,name,open:0,requested:0,kind:'door'})
  }
  for(const t of [7.12,8.86])slide(-144.675+.8*t,207.023-.6*t,atan(.8,-.6),3.16,2.94,4.95,'图书馆')
  slide(-342.894,20.955,PI*.5,2.19,2.61,.46,'博学一楼')
  slide(-468.252,-301.796,atan(-.966,.259),3.16,2.52,.16,'梅苑餐厅')
  // Registered study seats share the geometry and orientation of the real
  // four-place tables. This works if the rows are reorganised in Blender.
  const [a,b]=n.data.ranges.library.blocks
  for(const [p,z,h] of n.data.blocks.slice(a,b)){
   if(p.length!==4||abs(h-z-.93)>.017)continue
   const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],bx=p[2][0]-p[1][0],by=p[2][1]-p[1][1]
   if(abs(hypot(ax,ay)-2.7)>.01||abs(hypot(bx,by)-2.04)>.01)continue
   for(const i of [-1,1])for(const s of [-1,1]){
    const u=.5+.583*i/2.7,v=.5+.78*s/2.04
    const x=p[0][0]+ax*u+bx*v,y=p[0][1]+ay*u+by*v
    this.benches.push({x,y,z:z+n.ground(x,y),yaw:atan(-s*bx,-s*by),kind:'seat',name:'阅览席',h:.474,study:true,capacity:1})
   }
  }
  let rows=Array.from(this.cfg.inst['长凳']||[])
  for(const [x,y,yaw] of [[-171.46,238.67,2.2143],[-168.48,242.42,2.2143],[-188.45,216.03,2.2143],[-185.56,219.69,2.2143],
   [-426.55,-82.94,PI],[43.61,-22.2,-1.57],[69.71,24.82,-.79],[80.03,37.14,-.79],[-121.2,18.31,1.55],[-121.27,23.61,1.55],[-62.11,-4.72,.15]]){
   const z=this.valid(x,y)
   if(!Number.isFinite(z)||this.solid(x,y,z+.24,z+1.6,1.06))continue
   const foot=z+this.lift(x,y,z)
   rows.push(x,y,foot,PI-yaw,1,1,1,0)
   this.rail(x,y,yaw,1.67,.559,foot,.861,'bench')
   this.benches.push({x,y,z:foot,yaw,name:'长凳',kind:'seat',h:.505,capacity:2,extra:true})
  }
  if(this.cfg.inst['长凳'])this.cfg.inst['长凳']=new Float32Array(rows)
  for(const [x,y,yaw] of [[-182.32,224.66,2.2143],[-173.75,236.16,2.2143],[-423.88,-96.66,PI*.5],[-132.57,33.4,PI*.5],[159.49,-47.05,-.717]]){
   const z=this.valid(x,y)
   if(!Number.isFinite(z)||this.solid(x,y,z+.14,z+1.14,1.47))continue
   const e={x,y,z:z+this.lift(x,y,z),yaw,kind:'rail'}
   this.rail(x,y,yaw,2.74,.094,e.z,.744,'rail')
   this.props.push(e)
  }
 }
 // A vertical cylinder against the terrain-relative solid list. For large
 // hulls the nearest wall can be in the next broad-phase cell.
 solid(x,y,bottom,top,r=.15,structural=false,ignore=null){
  const n=this.nav,g=n.ground(x,y),lo=bottom-g,hi=top-g
  const round=r>.315
  const a=n._cell(round?x-r:x,round?y-r:y),b=round?n._cell(x+r,y+r):a
  const count=a===b?1:4
  for(let pass=0;pass<count;pass++){
   const cell=pass===0?a:pass===1?b:pass===2?n._cell(x-r,y+r):n._cell(x+r,y-r)
   const fs=cell.solids
   for(let j=0;j<fs.length;j++){
    const f=fs[j]
    if(x<f.loX-r||x>f.hiX+r||y<f.loY-r||y>f.hiY+r||f.hi<lo||f.lo>hi)continue
    if(f===ignore||structural&&f.hi-f.lo<.18&&f.hi<.38)continue
    if(n._nearest(f,x,y)||n._dist2<sq(r+(f.r||0)))return f
   }
  }
  return null
 }
 // Surface crossings are necessary under door lintels and on stairs.
 slab(x,y,bottom,top){
  const n=this.nav,fs=n._cell(x,y).surfaces
  for(let j=0;j<fs.length;j++){
   const f=fs[j]
   if(x<f.loX||x>f.hiX||y<f.loY||y>f.hiY||!f.edges)continue
   const h=f.sx===undefined?f.z+n.ground(x,y):f.z+f.sx*x+f.sy*y
   if(h>bottom&&h<top&&n._nearest(f,x,y))return h
  }
  return null
 }
 closed(x,y,z,pad=.26){
  for(const d of this.doors){
   if(d.open>.82||abs(z-d.z)>1.64||dist2(d,{x,y})>sq(d.w+.5))continue
   const [a,b]=unoffset(d,x,y)
   if(abs(b)<pad+.056&&abs(a)<d.w*.5+pad&&abs(a)>d.w*.48*d.open-pad)return d
  }
  return null
 }
 // The navigation grid was authored for a person. Add a rounded, multi-
 // section vehicle hull with a support check at each wheel/contact patch.
 hit(v,x=v.x,y=v.y,yaw=v.yaw,z=v.z){
  if(!Number.isFinite(x+y+yaw+z)||x<this.nav.xmin||x>this.nav.xmax||y<this.nav.ymin||y>this.nav.ymax)return 'bounds'
  const a=sin(yaw),b=cos(yaw),bike=v.bike,r=bike?.254:v.hw-.013
  const len=v.hl-r,tests=bike?2:v.type==='bus'?4:3
  const u=bike?1.77:v.height
  for(let i=0;i<=tests;i++){
   const f=len*(i*2/tests-1),X=x+a*f,Y=y+b*f
   const h=this.floor(X,Y,z)
   if(!Number.isFinite(h)||abs(h-z)>.18+abs(f)*.16)return 'step'
   const wall=this.solid(X,Y,h+.143,h+u,r)
   if(wall)return wall
   if(this.slab(X,Y,h+.16,h+u)!=null||this.closed(X,Y,h,r))return 'ceiling'
  }
  if(!bike){
   for(let j=0;j<4;j++){
    const f=(v.hl-.209)*(j&1?1:-1),t=(v.hw-.195)*(j&2?1:-1),X=x+a*f+b*t,Y=y+b*f-a*t
    const h=this.floor(X,Y,z)
    if(!Number.isFinite(h))return 'step'
    const wall=this.solid(X,Y,h+.14,h+u*.66,.193)
    if(wall)return wall
   }
  }
  return null
 }
 cast(from,dir,n,things,skip,r=.163,ignore=null){
  // March in small steps. At no point is the gap larger than 2 * radius.
  let prev=from[2]
  for(let a=.064;a<n+r;a+=.158){
   const t=min(a,n)
   const x=from[0]+dir[0]*t,y=from[1]+dir[1]*t,z=from[2]+dir[2]*t
   if(z<this.nav.flightBase(x,y)+r||this.solid(x,y,z-r,z+r,r,true,ignore)||this.slab(x,y,min(prev,z)-r,max(prev,z)+r)!=null||this.closed(x,y,z,r))return max(.09,t-r)
   if(things)for(let i=0;i<things.length;i++){
    const v=things[i]
    if(v!==skip&&z<v.z+v.height+r&&z>v.z-.04&&onBody(v,x,y,r))return max(.09,t-r)
   }
   if(t===n)break
   prev=z
  }
  return n
 }
}

