// The HUD, room list and corridor spawn points all use the same plan as
// the solids. Metres east and north in, campus world coordinates out.
export const building=i=>'博'+'〇一二三四五'[i]
export const roomName=r=>/^\d/.test(r.id[2])?r.id.slice(1):r.wing[1]+'区'+r.id.slice(2)
export const labelFor=r=>building(r.wing[0])+' '+roomName(r)
const table=new WeakMap()
function floors(b){
 if(table.has(b))return table.get(b)
 const byFloor=[]
 for(let k=1;k<=6;k++)byFloor[k]={
  zones:b.zones.filter(a=>a[1]===k),
  rooms:b.rooms.filter(a=>a.level===k),
  stairs:b.stairs.filter(a=>a[1]<=k&&k<=a[2]),
  links:b.links.filter(a=>a[2]===k)
 }
 table.set(b,byFloor)
 return byFloor
}
function inside(x,y,l,b,r,t){return x>=l&&x<=r&&y>=b&&y<=t}
export function locate(b,p){
 if(!b||p.x< -348||p.x> -26||p.y>36||p.y< -264||p.z<b.terrain+.13)return null
 const x=p.x,y=p.y,z=p.z-b.terrain-b.floor
 const k=1+Math.round(z/b.storey),chart=floors(b)[k]
 if(!chart||k===6&&z>5*b.storey+2.2)return null
 let wing,room,caption
 for(const [a,,l,v,r,t] of chart.zones){
  if(inside(x,y,l,v,r,t)){wing=a;break}
 }
 if(wing){
  room=chart.rooms.find(r=>inside(x,y,...r.rect))
  if(room)wing=room.wing
  caption=room?labelFor(room):building(wing[0])+' '+wing[1]+'区'
 }else{
  const link=chart.links.find(([,,k,l,v,r,t,w])=>inside(x,y,l-w/2,v-w/2,r+w/2,t+w/2))
  if(!link)return null
  const [a,c]=link
  caption=building(a[0])+(c[0]===a[0]?a[1]+'–'+c[1]:'–'+building(c[0]))+'连廊'
 }
 return {k,wing,room,caption,chart}
}

export function miniPlan(g,loc,p){
 const {rooms,zones,links,stairs}=loc.chart
 const near=(l,v,r,t)=>Math.abs(p.x-(l+r)/2)<35+(r-l)/2&&Math.abs(p.y-(v+t)/2)<35+(t-v)/2
 g.save()
 g.scale(1,-1)
 g.translate(-p.x,-p.y)
 g.lineJoin='round'
 g.strokeStyle='#465b5d';g.fillStyle='#f6f2e6';g.lineWidth=.76
 for(let pass=0;pass<2;pass++){
  for(const [,,l,v,r,t] of zones)if(near(l,v,r,t)){
   if(pass)g.fillRect(l,v,r-l,t-v)
   else g.strokeRect(l,v,r-l,t-v)
  }
  for(const [,,,l,v,r,t,w] of links)if(near(l,v,r,t)){
   const x=l-(l===r?w/2:0),y=v-(v===t?w/2:0)
   if(pass)g.fillRect(x,y,r-l||w,t-v||w)
   else g.strokeRect(x,y,r-l||w,t-v||w)
  }
 }
 g.lineWidth=.38;g.strokeStyle='#717d79'
 for(const rm of rooms){
  const [l,v,r,t]=rm.rect
  if(!near(l,v,r,t))continue
  g.fillStyle=rm===loc.room?'#89c4b4':rm.kind==='study'||rm.kind==='tutorial'?'#c2dcd7':
    rm.kind==='wc'?'#c1cfd4':rm.kind==='auditorium'?'#e5bdaa':'#e0d4c4'
  g.fillRect(l,v,r-l,t-v)
  g.strokeRect(l,v,r-l,t-v)
  const across=rm.side==='N'||rm.side==='S'
  for(const [x,y] of rm.doors){
   g.fillStyle='#fffdf4'
   g.fillRect(x-(across?1.02:.51),y-(across?.51:1.02),across?2.04:1.02,across?1.02:2.04)
  }
 }
 for(const [,,,x,y,face,w,run] of stairs){
  if(!near(x,y,x,y))continue
  g.save();g.translate(x,y)
  g.rotate({N:0,S:Math.PI,W:Math.PI*.5,E:-Math.PI*.5}[face])
  g.fillStyle='#b57338';g.fillRect(-w/2,0,w,run+1.57)
  g.fillStyle='#ffefd9'
  for(let i=1;i<=4;i++)g.fillRect(-w/2+.18,i*run/4,w-.36,.38)
  g.restore()
 }
 g.restore()
}

const category={class:'普通教室',tier:'阶梯教室',seminar:'研讨教室',study:'自习室',
 auditorium:'报告厅',smart:'智慧教室',tutorial:'教休答疑室',micro:'微课教室',office:'教学辅助',wc:'公共设施',cafe:'休息区'}
export function teachingMenu(menu,pick,heading){
 const s=menu.s,g=s.ground,b=g.cfg.boxue,sel=menu.academy||{},no=sel.no
 const hour=menu.title?9.36:s.hour
 const go=(no,level)=>{menu.academy={no,level};menu.go('teaching')}
 const travel=(x,y,yaw,z)=>menu.app.begin(7,{x,y,yaw,z,pitch:-.06,hour:menu.app.timeChosen?menu.app.selectHour:hour})
 if(!no){
  heading.textContent='博学楼'
  for(let i=1;i<=5;i++){
   const wings=i===3?'A · B':'A · B · C'
   pick(building(i),wings+' 区　›',()=>go(String(i)))
  }
  return
 }
 const name=building(no)
 if(!sel.level){
  heading.textContent=name+' · 选择楼层'
  for(const [a,x,y,u,v] of b.entries){
   if(a[0]!==no)continue
   const dir=u<x?'东':'西'
   pick(a[1]+'区'+dir+'入口','从楼外步行进入',()=>travel(x,y,Math.atan2(u-x,v-y),g.valid(x,y)))
  }
  for(let k=1;k<=5;k++){
   const labels=[...new Set(floors(b)[k].zones.map(t=>t[0]).filter(n=>n[0]===no))]
   pick(k+' 层',labels.map(a=>a[1]).join(' · ')+' 区　›',()=>go(no,k))
  }
  return
 }
 heading.textContent=name+' · '+sel.level+' 层'
 const rooms=floors(b)[sel.level].rooms.filter(r=>r.wing[0]===no)
 // Keep every room visit on the public corridor side of the door. Players
 // still cross the threshold into the actual 3D classroom themselves.
 rooms.sort((a,c)=>a.wing.localeCompare(c.wing)||Number(/\d$/.test(c.id))-Number(/\d$/.test(a.id))||a.id.localeCompare(c.id))
 const near=locate(b,s.focus)
 for(const r of rooms)
  pick(roomName(r),r.id==='5A407'?'博学大讲堂':r.id==='5A408-2'?'值班室':category[r.kind],
       ()=>enterRoom(menu,r),!menu.title&&near?.room===r)
}

// Floor plan links and menu picks must always resolve to the same landing.
export function enterRoom(menu,r){
 const g=menu.s.ground,b=g.cfg.boxue,app=menu.app
 const [dx,dy]={S:[0,1],N:[0,-1],E:[-1,0],W:[1,0]}[r.side]
 const [x,y]=r.doors[0],z=b.terrain+b.floor+(r.level-1)*b.storey
 // Walk back from the doorway along the clear part of the corridor.
 let d=.7
 for(let j=1;j<=18;j++){
  const a=.7+j*.1
  if(!Number.isFinite(g.valid(x-dx*a,y-dy*a,z)))break
  d=a
 }
 const hour=app.timeChosen?app.selectHour:menu.title?9.36:menu.s.hour
 app.begin(7,{x:x-dx*d,y:y-dy*d,yaw:Math.atan2(dx,dy),pitch:-.06,z,hour})
}
