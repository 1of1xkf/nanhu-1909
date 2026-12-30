// Intramural passing drills. Goalposts in the imported instancing layer
// define the three pitches, in metres, including their true orientation.
import {Kit,positionMatrix,mat4,TAU,PI,rand,offset,unoffset,norm,cross,mul,minus,plus,pt,atan2,sin,cos,abs,hypot,min,max,sq,smooth,clamp,damp,mix,turn} from './kit.js'
import {dist,dist2} from './ground.js'
import {stride} from './rig.js'
import {courts,basketball} from './court.js'
import {contact} from './setpieces.js'
const R=.1098
function orb(){
 const g=new Kit(),G=(1+Math.sqrt(5))*.5,verts=[]
 for(const a of [-1,1])for(const b of [-G,G])verts.push(norm([0,a,b]),norm([a,b,0]),norm([b,0,a]))
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const near=(i,j)=>i!==j&&dot(verts[i],verts[j])>.42
 const panel=(center,list,col)=>{
  const n=norm(center),s=norm(minus(list[0],center)),u=cross(n,s)
  list.sort((a,b)=>atan2(dot(a,u),dot(a,s))-atan2(dot(b,u),dot(b,s)))
  const v=(p,c,t)=>g.vert(mul(norm(p),R*t),norm(p),c)
  const mid=v(n,col,1.013)
  for(let i=0;i<list.length;i++){
   const a=list[i],b=list[(i+1)%list.length],p=pt(n,a,.97),q=pt(n,b,.97)
   g.tri(mid,v(p,col,1),v(q,col,1))
   g.quad(v(p,0x284454,1),v(a,0x14272c,.982),v(b,0x14272c,.982),v(q,0x284454,1))
  }
 }
 for(let i=0;i<12;i++){
  const team=verts.map((a,n)=>n).filter(j=>near(i,j))
  panel(verts[i],team.map(j=>norm(pt(verts[i],verts[j],1/3))),i%3?0x20485b:0x272f40)
  for(let j of team)for(let k of team){
   if(i>=j||j>=k||!near(j,k))continue
   const a=verts[i],b=verts[j],c=verts[k]
   panel(norm(plus(a,plus(b,c))),[a,b,c].flatMap((p,t)=>[norm(pt(p,[b,c,a][t],1/3)),norm(pt(p,[c,a,b][t],1/3))]),0xf4f2e8)
  }
 }
 return g.geometry()
}
class Practice {
 constructor(g,a,b,id){
  const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5
  const yaw=atan2(b[0]-a[0],b[1]-a[1]),z=(a[2]+b[2])*.5
  Object.assign(this,{x,y,z,yaw,g,id})
  this.half=dist({x,y},{x:b[0],y:b[1]})
  this.r=rand(123857+id*928)
  this.team=[];this.live=false
  this.b={x,y,z:z+R,vx:0,vy:0,vz:0,yaw:0,roll:0,passes:0,touches:0,last:-100}
  this.n=id===0?10:6
  for(let i=0;i<this.n;i++)this.member(i)
  this.kickAt=-1;this.kicker=null;this.hold=0;this.follow=1;this.lastVisit=-100
  this.reset()
 }
 member(i){
  const r=this.r,t=i*TAU/this.n+.135,far=1.03+.24*r()
  const [x,y]=offset(this,18.6*cos(t)*far,21*sin(t)*far)
  let female=r()<.4
  this.team.push({x,y,z:this.z,hx:x,hy:y,yaw:this.yaw,x0:x,y0:y,step:r(),scale:(female?.943:1)*(.991+.066*(r()-.5)),move:0,speed:0,vx:0,vy:0,stair:0,look:0,alt:r()*4|0,bag:false,role:r()>.884?'runner':'kit',number:2+i+this.id,outfit:i%2?(this.id===2?8:12):(this.id===1?2:6),seed:r()*13.4,id:7900+this.id*101+i,kind:'team',female,face:sin(i*3.69),skin:r(),time:r()*2})
 }
 reset(){
  const p=this.team[0]
  Object.assign(this.b,{x:p.hx-.445*cos(this.yaw),y:p.hy+.445*sin(this.yaw),z:this.z+R,vx:0,vy:0,vz:0})
  this.follow=0;this.kicker=null;this.kickAt=-1;this.hold=0
  for(const a of this.team){
   a.x=a.hx;a.y=a.hy;a.yaw=atan2(this.x-a.x,this.y-a.y)
   a.speed=0;a.move=0;a.vx=0;a.vy=0;a.strike=-1
  }
 }
 inRange(s){
  if(dist2(s.observer,this)>sq(168))return false
  if(this.ballLiveUntil>s.time)return true
  if(s.weather==='rain')return false
  const h=s.hour
  return (h>6.63&&h<8.19||h>14.52&&h<19.53||h>=9.21&&h<11.63)&&s.options.density!==0
 }
 pick(prefer=null){
  const b=this.b
  const c=this.team,offset=this.follow
  let best=1e8,index=-1
  for(let j=0;j<c.length;j++){
   const a=c[j]
   if(a===prefer)continue
   let d=dist2(a,b)
   if(d<best){best=d;index=j}
  }
  this.follow=index
 }
 pass(a,s){
  let b=this.b
  const c=this.team,i=this.follow
  this.follow=(i+(this.r()<.6?1:this.n-1)+(this.r()<.15?2:0))%this.n
  if(this.follow===i)this.follow=(i+1)%this.n
  const dest=c[this.follow],who=s.player
  const player=s.mode==='walk'&&dist2(who,this)<sq(23)&&dist2(a,who)<sq(16)&&s.time-(this.lastFeed||-999)>16
  const target=player?who:dest
  if(player){this.lastFeed=s.time;this.hold=1.39}
  let angle=atan2(target.x-b.x,target.y-b.y)
  const span=dist(b,target)
  const speed=clamp(2.2+sqrt2(span*1.45),3.24,13.2)
  a.yaw=angle
  this.launch(s,angle,speed,span>16?3.05:1.15+this.r()*1.55)
  b.passes++
 }
 launch(s,yaw,speed,up){
  const b=this.b
  Object.assign(b,{vx:sin(yaw)*speed,vy:cos(yaw)*speed,vz:up,last:s.time,yaw})
  if(dist2(s.observer,b)<sq(32))s.sound('ball',b,speed)
 }
 tap(s,user=false){
  const a=s.player,b=this.b
  if(s.time-b.last<.56||a.jumping||a.hurdle||s.cam.flying||s.mode!=='walk'||s.transition)return
  if(dist2(a,b)>sq(user?1.38:.535)||abs(b.z-a.z)>.731)return
  const yaw=user?s.cam.yaw:a.yaw
  a.yaw=yaw
  this.hold=.9;this.kicker=null
  this.ballLiveUntil=s.time+90
  s.sports.kickTime=s.time
  this.launch(s,yaw,(user?8.2:3.3)+a.speed*.917,(user?2.43:.75)+a.speed*.253)
  b.touches++
  this.pick()
 }
 update(dt,s){
  this.live=this.inRange(s)
  if(!this.live)return
  const now=s.time,b=this.b,g=this.g
  if(now-this.lastVisit>3.4)this.reset()
  this.lastVisit=now
  const r=this.r
  this.hold-=dt
  let v=hypot(b.vx,b.vy)
  b.x+=b.vx*dt;b.y+=b.vy*dt
  b.vz-=dt*9.81;b.z+=b.vz*dt
  b.roll-=dt*v/R
  let h=g.floor(b.x,b.y,this.z)
  let feet=Number.isFinite(h)?max(h+.016,this.z):this.z
  b.height=feet
  if(b.z<=feet+R){
   b.z=feet+R
   const impact=b.vz<-.85
   if(impact){
    if(b.vz< -1.31&&dist2(s.observer,b)<sq(23))s.sound('ball',b,-b.vz*.41)
    b.vz*=-.425
   }else b.vz=0
   const k=v>.0001?max(0,1-dt*1.45/v)*(impact?.893:1):0
   b.vx*=k;b.vy*=k
  }
  // An out-of-play ball is softly returned at the chalk line. The session
  // does not reset the player, stop their movement or keep score.
  const [x,y]=unoffset(this,b.x,b.y)
  if(abs(x)>31.57||abs(y)>this.half-.79){
   const t=offset(this,clamp(x,-31.5,31.5),clamp(y,-this.half+.86,this.half-.86))
   b.x=t[0];b.y=t[1]
   const angle=atan2(this.x-b.x,this.y-b.y)
   b.vx=sin(angle)*max(2,v*.392);b.vy=cos(angle)*max(2,v*.392)
   b.yaw=angle;this.pick()
  }
  if(!this.kicker&&v<.37&&dist2(this.team[this.follow],b)>sq(8.2))this.pick()
  if(s.player.speed>1.23)this.tap(s)
  if(this.kicker&&now>=this.kickAt){this.pass(this.kicker,s);this.kicker=null}
  for(let i=0;i<this.team.length;i++){
   const a=this.team[i],t=a.time=now+a.seed
   let to=dist(a,b),chase=i===this.follow,own=chase&&this.hold<=0
   let tx=a.hx+.144*(b.x-this.x)+2.67*sin(t*.489),ty=a.hy+.164*(b.y-this.y)+3.03*cos(t*.43)
   let cap=3.66
   if(own){
    tx=b.x+.197*b.vx;ty=b.y+.197*b.vy
    cap=5.89
    if(to<.736&&now-b.last>.52&&b.z-feet<.46&&!this.kicker){
     b.vx=b.vy=b.vz=0
     this.kicker=a;this.kickAt=now+.24
     a.kicked=this.kickAt
    }
   }
   const d=hypot(tx-a.x,ty-a.y),goal=max(0,min(cap,(d-(own?.434:.376))*2.5))
   const yaw=atan2(tx-a.x,ty-a.y)
   const recent=a.kicked&&abs(now-a.kicked)<.226
   let vx=recent?0:sin(yaw)*goal,vy=recent?0:cos(yaw)*goal
   let q=s.focus,len=dist(a,q)
   if(len<1.44&&len>0){
    const f=(1.44-len)*2.72/len
    vx+=(a.x-q.x)*f;vy+=(a.y-q.y)*f
   }
   for(let j=0;j<this.n;j++){
    if(i===j)continue
    const m=this.team[j],l=dist2(a,m)
    if(l>1.45||l<.001)continue
    const push=(1.45-l)*1.78/Math.sqrt(l)
    vx+=(a.x-m.x)*push;vy+=(a.y-m.y)*push
   }
   a.vx=damp(a.vx,vx,9.7,dt);a.vy=damp(a.vy,vy,9.7,dt)
   let sp=a.speed=hypot(a.vx,a.vy)
   a.x+=dt*a.vx;a.y+=dt*a.vy
   const floor=g.floor(a.x,a.y,this.z)
   a.z=Number.isFinite(floor)?max(this.z,floor+.009):this.z
   const face=atan2(b.x-a.x,b.y-a.y)
   a.yaw=turn(a.yaw,sp>.76?atan2(a.vx,a.vy):face,1-Math.exp(-dt*6.1))
   a.move=damp(a.move,smooth(.17,1.25,sp),9.8,dt)
   a.step+=sp*dt/stride(max(.46,sp),a.scale)
   a.look=clamp(turn(a.yaw,face,1)-a.yaw,-.776,.776)
   a.strike=now-(a.kicked??-99)
  }
 }
}
const sqrt2=x=>Math.sqrt(max(0,x*2))
export class Sports{
 constructor(g){
  this.g=g;this.teams=[];this.training=courts(g);this.visible=[];this.actors=[];this.kickTime=-99
  const m=g.cfg.inst['足球门']||[]
  for(let i=0;i+15<m.length;i+=16){
   let a=m.slice(i,i+3),b=m.slice(i+8,i+11)
   if(abs(hypot(b[0]-a[0],b[1]-a[1])-103)>9)continue
   this.teams.push(new Practice(g,a,b,i/16))
  }
 }
 update(s,dt){
  this.visible.length=0
  for(const game of this.teams){
   game.update(dt,s)
   if(game.live)this.visible.push(game)
  }
  for(const game of this.training){game.update(dt,s);if(game.live)this.visible.push(game)}
  if(!this.visible.length)return
  const arr=this.actors
  arr.length=0
  if(this.training[0]?.live){
   const a=this.training[0],b=this.training[1]
   for(const q of s.people)if(q.sit||!a.onCourt(q)&&!b.onCourt(q))arr.push(q)
  }else arr.push(...s.people)
  for(const game of this.visible)arr.push(...game.team)
  s.people=arr
 }
}
const matrix=mat4(),ball=[matrix]
export function showBall(sys,s,c){
 if(!s.sports?.visible.length)return
 for(let game of s.sports.visible){
  const b=game.b
  if(sq(b.x-c.pos[0])+sq(b.y-c.pos[1])>sq(99))continue
  if(game.hoop){basketball(sys,b);continue}
  positionMatrix(matrix,b.x,b.y,b.z,b.yaw,b.roll)
  sys.get('football',orb,4).append(ball)
  contact(sys,b.x,b.y,b.height,b.yaw,.417,.417,.62*smooth(1.37,.043,b.z-b.height))
 }
}

