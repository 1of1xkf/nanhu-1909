import {scene,seconds,keysOff} from './state.js'
import {unoffset,offset} from '../src/kit.js'
import {bodyGap,dist} from '../src/ground.js'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
const args=process.argv.slice(2)
const paths=JSON.parse(fs.readFileSync('work/paths.json'))
const r=x=>+x.toFixed(3)
const withNPC=!args.includes('--empty')
const first=args.includes('--pov')||args.includes('--crossing')
const s=scene({timeRate:0},withNPC),g=s.ground,n=g.nav
const report=[],bad=[],quiet=args.includes('--quiet')
const ids=args.filter(a=>/^\d+$/.test(a))
// A new hall inserts routes into the exported table. Look up by stable
// names so a gym regression never silently runs against a lecture room.
const visit=[
 '行健西路至彩虹阶梯五楼','五楼原路返回街道','第1层进阅览区','博一西门进 A101 后门、讲台和前门',
 '博一一层东西门','博一双跑楼梯上下与二层走廊','馆·北广场过厅','馆·室外台阶','馆·玻璃前场','馆·骨架展台','馆·自然展廊',
 '主馆东门到记录台','主馆东门到西看台中梯','梅苑 梅苑餐厅 · 一层自选餐台','梅苑 梅苑餐厅 · 二层烟火市集',
 '梅苑 正门机位下走到自选餐台'
]
if(g.cfg.views[264]?.additional==='history'||paths.some(p=>p.name==='校史馆·全程'))visit.push('校史馆·全程','校史馆·全程逆向')
const lookup=name=>{
 const i=paths.findIndex(q=>q.name===name)
 if(i<0)throw new Error('需要更新路线回归名称 '+name)
 return i
}
let steps=0
function run(index){
 const a=paths[index]
 const [x,y]=a.nodes[0],yaw=Math.atan2(a.nodes[1][0]-x,a.nodes[1][1]-y)
 if(a.name.includes('梅苑')){
  const file='work/traffic-'+index+'-'+(first?'first':'third')+'.json'
  if(args.includes('--fixture')){
   const primitive=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v==null||typeof v!=='object'&&typeof v!=='function'))
   fs.writeFileSync(file,JSON.stringify({time:s.time,clock:s.traffic.clock,cars:s.traffic.moving.map(v=>({...primitive(v),pass:v.overtake?.id})),near:s.life?.all.filter(q=>q.path&&Math.hypot(q.x-x,q.y-y)<52).map(primitive)}))
  }
  if(args.includes('--restore')||args.includes('--crossing')){
   const a=JSON.parse(args.includes('--crossing')?gunzipSync(fs.readFileSync('tests/fixtures/crossing.json.gz')):fs.readFileSync(file))
   s.time=a.time;s.traffic.clock=a.clock
   for(let m of a.cars){
    const v=s.traffic.moving.find(v=>v.id===m.id)
    // Avoid overwriting route, paint and vehicle references.
    for(let k in m)if(m[k]===null&&typeof v[k]==='number')delete m[k]
    Object.assign(v,m)
    if(m.pass!=null)v.overtake=s.traffic.moving.find(o=>o.id===m.pass)||s.life?.all[m.pass]
   }
   if(a.near)for(let q of a.near)Object.assign(s.life.all[q.id],q)
  }
 }
 s.start(0,{x,y,z:n.ground(x,y)+(a.start??0),yaw,first,hour:a.name.includes('梅苑')?12.06:10.5})
 const p=s.player,info={index,name:a.name,zStart:r(p.z-n.ground(p.x,p.y)),goals:a.nodes.length-1,passed:0,frames:0,near:0,clip:0,cover:0,steps:0,zMax:0,doors:[],alerts:[],minDist:6}
 let init=p.stats.stairs
 const snap=()=>[r(p.x),r(p.y),r(p.z-n.ground(p.x,p.y))]
 function tick(k){
  s.tick(1/50,{...keysOff,...k})
  info.frames++
  if(!first){
   const c=s.cam
   info.minDist=Math.min(info.minDist,r(c.actual))
   info.near+=+(c.actual<1.15)
   info.cover+=+c.hiddenPlayer
   let [u,v,w]=c.frame.pos
   if(g.solid(u,v,w-.038,w+.038,.05)){
    info.clip++
    if(!info.camera)info.camera=[r(u),r(v),r(w),r(c.actual),...snap()]
   }
  }
  info.zMax=Math.max(info.zMax,r(p.z-n.ground(p.x,p.y)))
  for(const d of g.doors){
   if(d.open>.6&&Math.hypot(p.x-d.x,p.y-d.y)<2&&!info.doors.includes(d.name))info.doors.push(d.name)
  }
 }
 let fail=false
 for(let i=1;i<a.nodes.length;i++){
  const [x1,y1]=a.nodes[i]
  let rem=1e6,delay=0,at1=snap()
  for(let j=0;j<6500;j++){
   const dx=x1-p.x,dy=y1-p.y,dist=Math.hypot(dx,dy)
   if(args.includes('--trace')&&a.name.includes('梅苑')&&j%11===0&&i===1){
    const map=q=>[q.type||q.kind,q.id,r(q.x),r(q.y),r(q.yaw||0),r(q.speed||0),r(q.hw?bodyGap(q,p):Math.hypot(q.x-p.x,q.y-p.y)),r(q.extra||0),r(q.stuck||0),q.overtake?.id||'']
    console.log('trace',index,j,delay,JSON.stringify([snap(),r(p.speed),r(p.vx),r(p.vy),...s.traffic.near.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<3.7).map(map),...s.people.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<1.41).map(map)]))
   }
   const th=.09
   if(dist<th){info.passed++;break}
   if(rem>dist+.017){delay=0;rem=dist}
   if(++delay>42){
    const vehicle=s.traffic.near.find(q=>Math.abs(q.z-p.z)<1.52&&bodyGap(q,p)<.545)
    if(vehicle&&vehicle.traffic&&delay<215){
     tick({});info.waiting=(info.waiting||0)+1;continue
    }
   }
   if(delay>42||j===6499){
    info.alerts.push(['blocked',i,at1,[r(x1),r(y1)],snap(),r(dist),s.nearest?.text,s.traffic.near.filter(v=>bodyGap(v,p)<.625).map(v=>[v.type,v.id,v.traffic,r(v.speed),r(bodyGap(v,p))]),s.people.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<.69&&Math.abs(q.z-p.z)<1.64).map(q=>[q.id,q.kind])])
    fail=true;break
   }
   const theta=Math.atan2(dx,dy)
   s.cam.yaw=theta
   // Simulate a thumb stick. Slow down for turns narrower than a doorway.
   const amt=Math.max(.603,Math.min(1,dist*1.57))
   tick({y:amt,walk:dist<1.35})
  }
  if(fail)break
  for(let j=0;j<9;j++)tick({})
 }
 info.zEnd=r(p.z-n.ground(p.x,p.y));info.realEnd=snap()
 if(a.end!=null&&Math.abs(info.zEnd-a.end)>.25)info.alerts.push(['wrongFloor',a.end,info.zEnd])
 info.steps=p.stats.stairs-init
 steps+=info.steps
 if(info.alerts.length)bad.push(index)
 if(!quiet||info.alerts.length)console.log(index,info.passed+'/'+info.goals,'Z',info.zStart,info.zEnd,'peak',info.zMax,'steps',info.steps,'close/hidden/clip',info.near,info.cover,info.clip,'doors',info.doors.join(','),JSON.stringify(info.alerts))
 report.push(info)
}
for(const i of args.includes('--crossing')?[lookup('梅苑 梅苑餐厅 · 二层烟火市集')]:ids.length?ids.map(Number):visit.map(lookup))run(i)
if(!args.includes('--skip')){
 for(let i of [0,7,8,9,10,11]){
  s.start(i)
  if(first)s.key('KeyV')
  let sta=s.player.stats.stairs,log=[]
  seconds(s,i===0?27:12,{y:1},60,(s,t,j)=>{
   let p=s.player
   if(j%180===0)log.push([r(p.x),r(p.y),r(p.z-g.nav.ground(p.x,p.y)),r(p.speed),r(s.cam.actual),s.nearest?.text||''].join('/'))
  })
  console.log('W'+i,s.player.stats.stairs-sta,log.join(' '))
 }
}
let sum=k=>report.reduce((a,b)=>a+b[k],0)
console.log(JSON.stringify({withNPC,first,passed:report.length-bad.length,total:report.length,failed:bad,steps,frames:sum('frames'),hidden:sum('cover'),clip:sum('clip')}))
fs.writeFileSync('work/inside-'+(args.includes('--crossing')?'crossing':first?'first':withNPC?'third':'base')+'.json',JSON.stringify(report,null,1))
if(bad.length)process.exitCode=1
