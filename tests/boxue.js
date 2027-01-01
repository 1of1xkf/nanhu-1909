// Node regression for the actual additive pack, including the terrain and
// the old V59 obstacles. No browser or render mock is used by these tests.
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {packed} from '../src/landmarkData.js'
import {gradeAndPlant} from '../src/landmarks.js'
import {CampusGame,keysOff} from '../src/simulation.js'
import {teachingMenu,locate,roomName} from '../src/boxueGuide.js'
import {seatDistance} from '../src/interior.js'
function read(s){
 const buf=gunzipSync(Buffer.from(s,'base64')),p=buf.readUInt32LE()+4
 return [JSON.parse(buf.toString('utf8',4,p)),buf.subarray(p)]
}
const [cfg,body]=read(fs.readFileSync('assets/site.js','utf8').split('"')[1])
for(const [k,[o,n]] of Object.entries(cfg.inst))cfg.inst[k]=new Float32Array(body.buffer.slice(body.byteOffset+o,body.byteOffset+o+n*32))
const [q]=read(packed)
if(process.argv.includes('--draft')){
 const {plan,nav}=JSON.parse(fs.readFileSync('work/boxue/navpart.json','utf8'))
 q.metrics.boxue=plan
 q.nav=nav
}
gradeAndPlant(cfg,q)
const game=new CampusGame({cfg},{density:1,quality:1,timeRate:0})
const g=game.ground,nav=g.nav,b=cfg.boxue
const floor=k=>.536+(k-1)*4.02
const {hypot,abs,min,max,cos,sin,PI}=Math
const round=a=>+a.toFixed(3)
const failures=[],counts={},targets=[],paths=[]
const walkAll=process.argv.includes('--walk')
const actual={}
function traverse(type,name,path,k,k2){
 const [x,y]=path[0],yaw=Math.atan2(path[1][0]-x,path[1][1]-y)
 game.start(7,{x,y,z:k?b.terrain+floor(k):undefined,yaw,hour:12})
 const p=game.player
 for(const [u,v] of path.slice(1)){
   const dist=()=>hypot(u-p.x,v-p.y)
   let budget=Math.ceil((dist()+1.8)*28)
   while(dist()>.109&&budget-->0){
     game.cam.yaw=Math.atan2(u-p.x,v-p.y)
     game.tick(1/30,{...keysOff,y:1,walk:true})
   }
   if(dist()>.16){
     fail('step '+type,name,k,[u,v],[p.x,p.y,p.z].map(round))
     return
   }
 }
 for(let j=0;j<6;j++)game.tick(1/30)
 if(k2&&abs(p.z-b.terrain-floor(k2))>.34){
   fail('step height '+type,name,k,k2,round(p.z))
   return
 }
 actual[type]=(actual[type]||0)+1
}
function fail(type,...msg){failures.push([type,...msg])}
function check(type,name,pts,k,k2=k,reverse=false){
 const path=reverse?[...pts].reverse():pts
 const initial=k===0?undefined:nav.ground(...path[0])+floor(k)
 let z=initial,maxstep=0,passed=true
 const sweep=[type,name]
 for(let i=1;i<path.length;i++){
   const [x,y]=path[i-1],[u,v]=path[i],n=Math.ceil(hypot(x-u,y-v)/.05)
   for(let j=0;j<=n;j++){
    const X=x+(u-x)*j/n,Y=y+(v-y)*j/n,Z=g.valid(X,Y,z)
    if(!Number.isFinite(Z)){
     let what=nav._hit
     fail(type,name,reverse?'back':'forward',[round(X),round(Y),z==null?null:round(z-5.1)],nav._reason,what?.index,
      what&&[what.loX,what.loY,what.hiX,what.hiY,what.lo,what.hi].map(round))
     passed=false;break
    }
    if(z!=null)maxstep=max(abs(Z-z),maxstep)
    if(!reverse&&process.argv.includes('--mesh'))sweep.push([round(X),round(Y),round(Z)])
    z=Z
   }
   if(!passed)break
 }
 if(passed&&k2&&abs((z-5.1)-floor(k2))>.33)fail(type,name,'wrong landing',z)
 if(sweep.length>2)paths.push(sweep)
 if(walkAll&&passed)traverse(type,name,path,k,k2)
 counts[type]=(counts[type]||0)+1
}
const support=(name,k,x,y)=>targets.push([name,k,x,y])
const ids=new Set(b.rooms.map(r=>r.id))
const sources=JSON.parse(fs.readFileSync('tools/landmarks/boxue/rooms_public.json','utf8'))
const published=new Set(Object.values(sources).flat())
for(const code of published)if(!ids.has(code))fail('missing reference',code)
counts.publishedCodes=published.size
for(const [x,y,z,k] of b.lounge||[]){
 const p={x,y:y-1.08,z}
 game.player.put(p,PI)
 if(!Number.isFinite(g.valid(p.x,p.y,z))||!game.find()?.target.lounge)fail('lounge',p)
 support('Lounge',k,p.x,p.y)
}
for(const [a,x,y,u,v] of b.entries){
 const pts=[[x,y],[u,v]]
 check('entry',a,pts,0,1)
 check('exit',a,pts,1,0,true)
 support('Entry '+a,1,u,v)
}
for(const [a,c,k,x,y,u,v] of b.links){
 const pts=[[x,y],[u,v]]
 check('link',a+c+k,pts,k)
 check('link',a+c+k,pts,k,k,true)
 support('Link '+a+c,k,x,y);support('Link '+c+a,k,u,v)
}
for(const [id,lo,hi,x,y,face,w,run] of b.stairs){
 const a={N:0,W:PI/2,E:-PI/2,S:PI}[face],t=(u,v)=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)]
 const r=w*.25,mid=run+.815
 const pts=[t(-r,-.67),t(-r,mid),t(r,mid),t(r,-.67)]
 for(let k=lo;k<hi;k++){
   check('up',id+k,pts,k,k+1)
   check('down',id+k,pts,k+1,k,true)
   support('Up '+id,k,...pts[0])
   support('Down '+id,k+1,...pts.at(-1))
 }
}
for(const [id,r] of b.rooms.entries()){
 const [dx,dy]={N:[0,-1],S:[0,1],W:[1,0],E:[-1,0]}[r.side]
 for(const [j,[x,y]] of r.doors.entries()){
   const outside=[x-dx*.70,y-dy*.70],inside=[x+dx*.78,y+dy*.78]
   check('door',id+' '+r.id+'#'+j,[outside,inside],r.level)
   check('return',id+' '+r.id+'#'+j,[outside,inside],r.level,r.level,true)
   support('Door '+id+' '+r.id,r.level,...inside)
 }
 for(const [i,[x,y,u,v]] of (r.aisles||[]).entries()){
   check('aisle',r.id+'#'+i,[[x,y],[u,v]],r.level)
   check('back row',r.id+'#'+i,[[x,y],[u,v]],r.level,r.level,true)
   support('Rear '+r.id,r.level,x,y)
 }
 if(r.aim)support('Board '+id+' '+r.id,r.level,...r.aim)
}
// The menu must place the player on the correct level, looking at a
// door that can actually be crossed. Check every option, not just one
// representative from each block. The one-to-one match is by room object
// because a stair lobby or a staff room name can recur on several floors.
// --walk goes through the real walker, camera and save/load code after
// following each menu option. The normal pass only probes the navigation.
function cross(room,arrival,u,v,ax,ay){
 game.start(7,arrival)
 const p=game.player
 const depth=()=>(p.x-u)*ax+(p.y-v)*ay
 const step=(dir,goal)=>{
  let count=0
  while((goal-depth())*dir>.001&&count++<115)
    game.tick(1/30,{...keysOff,y:dir})
  for(let i=0;i<8;i++)game.tick(1/30)
  if(![...game.cam.frame.pos,p.x,p.y,p.z].every(Number.isFinite))fail('camera',room.id)
 }
 step(1,.52)
 if(depth()<.50||locate(b,p)?.room!==room){fail('walk in',room.id,room.level,depth());return}
 const save=game.save()
 game.start(7,save)
 if(locate(b,p)?.room!==room||hypot(save.x-p.x,save.y-p.y,save.z-p.z)>.10)fail('reload',room.id,room.level)
 step(-1,-.51)
 if(depth()>-.50||locate(b,p)?.room){
  fail('walk out',room.id,room.level,depth());return
 }
 counts.walked=(counts.walked||0)+1
}
function destinations(){
 const menu={s:game,title:false,app:{begin:(idx,x)=>{arrival=x}}}
 let arrival
 const seen=new Set()
 for(let i=1;i<=5;i++)for(let level=1;level<=5;level++){
  const no=String(i)
  menu.academy={no,level}
  teachingMenu(menu,(name,kind,visit)=>{
   arrival=null;visit()
   const room=b.rooms.find(r=>r.level===level&&r.wing[0]===no&&roomName(r)===name)
   if(!room||!arrival){fail('menu',no,level,name);return}
   if(seen.has(room))fail('duplicate',room.id,level)
   seen.add(room)
   const {x,y,z,yaw}=arrival,p=g.spawn(x,y,z)
   const delta=hypot(p.x-x,p.y-y,p.z-z)
   if(delta>.125)fail('spawn',room.id,level,delta)
   if(locate(b,p)?.room)fail('spawn in room',room.id,level,locate(b,p)?.room?.id)
   const [u,v]=room.doors[0],ax=sin(yaw),ay=cos(yaw)
   const d=hypot(u-x,v-y)
   if(abs((u-x)*ax+(v-y)*ay-d)>.01)fail('heading',room.id,level)
   let h=p.z
   for(let j=0;j<=32;j++){
    const t=(d+.78)*j/32
    h=g.valid(x+ax*t,y+ay*t,h)
    if(!Number.isFinite(h)){fail('access',room.id,level,t);break}
   }
   const target=locate(b,{x:u+.78*ax,y:v+.78*ay,z:h})?.room
   if(target!==room)fail('room name',room.id,level,target?.id)
   if(walkAll)cross(room,arrival,u,v,ax,ay)
  },{})
 }
 counts.destinations=seen.size
 if(seen.size!==b.rooms.length)fail('destination count',seen.size,b.rooms.length)
}
function seats(){
 const available=new Map()
 let endSeats=0,clear=0
 for(const row of g.chairs.values())for(const a of row){
  if(!a.room)continue
  endSeats++
  const x=a.x+cos(a.yaw)*a.aisle*.82,y=a.y-sin(a.yaw)*a.aisle*.82
  const z=g.valid(x,y,a.z)
  if(!Number.isFinite(z)||!Number.isFinite(seatDistance(a,{x,y,z})))continue
  clear++
  if(available.has(a.room))continue
  const p={x,y,z}
  game.player.put(p,a.yaw)
  game.traffic.queryAround(p)
  const near=game.find()
  if(near?.kind==='seat'&&near.target.room===a.room){
   if(walkAll){
    game.start(7,{...p,yaw:a.yaw,hour:10})
    game.action()
    for(let i=0;i<38;i++)game.tick(1/30)
    if(game.mode!=='seat'||game.seat?.room!==a.room)fail('sit',a.room.id,a.room.level)
    const free=game.save()
    game.action()
    for(let i=0;i<38;i++)game.tick(1/30)
    if(game.mode!=='walk'||!Number.isFinite(g.valid(free.x,free.y,free.z))||
      locate(b,free)?.room!==a.room||locate(b,game.player)?.room!==a.room)fail('stand',a.room.id,a.room.level)
    else counts.stood=(counts.stood||0)+1
   }
   available.set(a.room,a)
   support('Seat '+a.room.id,a.room.level,x,y)
  }
 }
 for(const r of b.rooms)if(r.seats>0&&!available.has(r))fail('no chair',r.id,r.level)
 counts.seatedRooms=available.size
 counts.aisleSeats=endSeats
 counts.clearAisleSeats=clear
}
destinations()
seats()
// Build the continuous walkable components independently of the author's
// routing assumptions. Index by floor so one cannot cross a ceiling. This
// grid is only a test fixture, never part of the gameplay or the minimap.
function reach(){
 const unit=.32,x0=-346,y0=-267,n=1010,m=961,grid=new Int32Array(n*m),stack=new Int32Array(n*m)
 const pt=(x,y)=>Math.round((y-y0)/unit)*n+Math.round((x-x0)/unit)
 const seen={},edges=[],entries=new Set(),list=[]
 const heights=new Float32Array(grid.length)
 for(let k=1;k<=6;k++){
  grid.fill(0)
  let count=0
  for(const [a,level,l,bottom,right,top] of b.zones){
   if(level!==k)continue
   for(let j=Math.ceil((bottom-y0)/unit);j<=Math.floor((top-y0)/unit);j++){
    for(let i=Math.ceil((l-x0)/unit);i<=Math.floor((right-x0)/unit);i++){
     const t=j*n+i
     if(grid[t])continue
     const x=x0+unit*i,y=y0+unit*j
     // Include actual lecture hall risers, but keep the half-landing
     // outside this component. Stairs have their own swept routes.
     const h=nav._test(x,y,floor(k),true)
     heights[t]=h
     grid[t]=Number.isFinite(h)&&h>=floor(k)-.255&&h<=floor(k)+1.055?-1:-2
    }
   }
  }
  const sizes=[]
  for(let i=0;i<grid.length;i++){
   if(grid[i]!==-1)continue
   let head=0,c=0
   stack[head++]=i
   grid[i]=++count
   while(head){
    const u=stack[--head]
    c++
    for(const p of [u-1,u+1,u-n,u+n])if(grid[p]===-1&&abs(heights[u]-heights[p])<=nav.step+.0001){stack[head++]=p;grid[p]=count}
   }
   sizes[count]=c
  }
  const component=(x,y)=>{
   const u=pt(x,y)
   let g=grid[u]
   if(g<=0)for(const t of [u+1,u-1,u+n,u-n])if(grid[t]>0){g=grid[t];break}
   return g>0?k*100000+g:0
  }
  for(const [name,level,x,y] of targets){
   if(k!==level)continue
   const c=component(x,y)
   if(name.startsWith('Entry')&&c)entries.add(c)
   list.push([name,k,c,x,y])
   seen[c]=sizes[c%100000]||0
  }
  for(const [id,lo,hi,x,y,face,w] of b.stairs){
   const a={N:0,W:PI/2,E:-PI/2,S:PI}[face],t=v=>component(x+v*cos(a)+.67*sin(a),y+v*sin(a)-.67*cos(a))
   const shaft=id+'@'+x+','+y+'→'
   if(k>=lo&&k<hi)edges.push([t(-w/4),shaft+k])
   if(k>lo&&k<=hi)edges.push([t(w/4),shaft+(k-1)])
  }
  for(const [a,c,level,x,y,u,v] of b.links){
   if(k!==level)continue
   edges.push([component(x,y),component(u,v)])
  }
 }
 for(let loop=0;loop<20;loop++){
  let change=0
  for(const [x,y] of edges)if(x&&y&&(entries.has(x)||entries.has(y))){
   if(!entries.has(x)||!entries.has(y))change++
   entries.add(x);entries.add(y)
  }
  if(!change)break
 }
 const missed=list.filter(t=>!entries.has(t[2]))
 for(const [name,k,c,x,y] of missed)fail('unreachable',name,k,c,seen[c],round(x),round(y))
 counts.visited=list.length-missed.length
 counts.tested=list.length
}
if(!process.argv.includes('--fast'))reach()
const report={counts,actual,failures,rooms:b.rooms.length,seats:b.rooms.reduce((n,r)=>n+r.seats,0),types:{}}
for(let r of b.rooms)report.types[r.kind]=1+(report.types[r.kind]||0)
fs.mkdirSync('work/boxue',{recursive:true})
if(paths.length)fs.writeFileSync('work/boxue/paths.json',JSON.stringify(paths))
fs.writeFileSync('work/boxue/qa.json',JSON.stringify(report,null,1))
console.log(JSON.stringify({...report,failures:failures.length}))
console.log(failures.slice(0,12))
if(failures.length)process.exitCode=1
