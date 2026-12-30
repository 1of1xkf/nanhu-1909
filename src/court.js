// Half-court warm-ups. Both hoops are anchors in the exported sports hall.
// Holding the ball remains a free-roam action. There is no score or game mode.
import {PI,TAU,Kit,mat4,positionMatrix,offset,unoffset,sin,cos,sq,abs,hypot,rand,min,max,clamp,smooth,mix,turn,wrap,atan2,damp} from './kit.js'
import {dist2,dist} from './ground.js'
import {contact} from './setpieces.js'
import {stride} from './rig.js'
const G=9.81,R=.119
const point=(a,x,y,z=0)=>{
 const p=offset(a,x,y,z)
 return {x:p[0],y:p[1],z:p[2]}
}
const direction=(a,b)=>atan2(b.x-a.x,b.y-a.y)
function leather(){
 const g=new Kit(),r=.1194,c=0x4a261e
 g.ball([0,0,0],R,0xd3612b,26,19)
 for(const ax of [[1,0,0],[0,0,1]])g.ring([0,0,0],ax,r,.00253,c,40,5)
 for(let side of [-1,1]){
  let path=[]
  for(let i=0;i<=44;i++){
   const t=TAU*i/44,phi=.725+.419*cos(2*t)
   path.push([r*sin(t)*cos(phi),r*sin(phi)*side,r*cos(t)*cos(phi)])
  }
  g.line(path,.00247,c,5)
 }
 return g.geometry()
}
const frame=mat4(),unit=[frame]
export function basketball(sys,b){
 positionMatrix(frame,b.x,b.y,b.z,b.yaw,b.roll)
 sys.get('basketball',leather,6).append(unit)
 contact(sys,b.x,b.y,b.height,b.yaw,.498,.498,.508*smooth(4,.14,b.z-b.height))
}
function player(i,g){
 const r=g.r,home=point(g,[-4.148,.529,4.216][i],[-4.23,-6.16,-2.73][i],.007)
 let female=g.id===1
 return {...home,home,i,kind:'team',id:12000+g.id*10+i,yaw:direction(home,g),role:'kit',number:7+i*4+g.id,
  outfit:[12,6,8,2,5,10][g.id*3+i],female,bag:false,scale:(female?.989:1.058)*(.96+.082*r()),alt:r()*4|0,skin:r(),seed:r()*6,step:r(),speed:0,move:0,time:0,vx:0,vy:0}
}
function pose(p,weight=0){
 return p.hoops||(p.hoops={weight:0,right:[.265,.219,.895],left:[-.245,.238,1.011],lift:0,flex:0,tilt:0,reach:0})
}
function hands(p,w,right,left,reach=0,tilt=0,flex=0,lift=0){
 let k=pose(p)
 k.weight=w;k.right=right;k.left=left;k.reach=reach;k.flex=flex;k.tilt=tilt;k.lift=lift
}
// The wrist follows the top of a bounce during contact. Across a pass the
// two arms converge, then separate at chest height. Shots release overhead.
export class Shooting {
 constructor(row,id){
  const yaw=PI*.5-row[3],x=row[0]-1.575*sin(yaw),y=row[1]-1.575*cos(yaw)
  Object.assign(this,{x,y,yaw,z:row[2],id,hoop:true,r:rand(1781+id*693),team:[],visit:-1e3,live:false,stats:{pass:0,shot:0,bounce:0,goal:0,call:0,user:0}})
  for(let i=0;i<3;i++)this.team.push(player(i,this))
  this.b={x,y,z:this.z+1,vx:0,vy:0,vz:0,height:this.z+.009,yaw,roll:0,last:-99}
  this.reset()
 }
 reset(){
  this.stage='dribble';this.at=0;this.phase=.335
  this.wait=1.76+this.id*1.29;this.n=0
  this.request=false;this.source=null;this.target=null;this.user=null
  this.owner=this.team[1];this.picker=this.team[0];this.wind=null
  for(let a of this.team)Object.assign(a,a.home,{speed:0,vx:0,vy:0,move:0,hoops:null})
  Object.assign(this.b,point(this.owner,.341,.263,1.028),{vx:0,vy:0,vz:0})
 }
 inRange(s){
  const h=s.hour
  return h>6.58&&h<21.42&&s.options.density!==0&&dist2(s.observer,this)<sq(96)
 }
 onCourt(p){
  if(abs(p.z-this.z)>1)return false
  const [dx,dy]=unoffset(this,p.x,p.y)
  return abs(dx)<8.24&&dy> -12.86&&dy<1.34
 }
 choice(s){
  const p=s.player
  if(this.owner===p){
   if(this.stage!=='dribble')return ''
   return this.lineup(s)?'投篮':'传球'
  }
  if(this.onCourt(p)&&this.stage==='dribble'&&!this.request&&dist(p,this.owner)<7.65&&dist(p,this.owner)>1.36)return '招手要球'
  return ''
 }
 lineup(s){return dist2(this,s.player)<sq(10.67)&&abs(wrap(s.cam.yaw-direction(s.player,this)))<.862}
 tap(s){
  let p=s.player
  if(this.owner===p&&this.stage==='dribble'){
   const shot=this.lineup(s)
   this.begin(s,p,shot?null:this.best(s.cam.yaw,p));this.stats.user++
  }else if(this.choice(s)){
   this.request=true
   this.wait=min(this.wait,.24)
   this.stats.call++
   s.message('留在场内接球　E 投篮或传球',2.31)
  }
 }
 best(yaw,p){
  let q,v=1e8
  for(let t of this.team){
   if(t===p)continue
   let c=abs(wrap(direction(p,t)-yaw))+dist2(p,t)*.007
   if(c<v){q=t;v=c}
  }
  return q
 }
 begin(s,owner,target){
  this.source=owner;this.target=target
  this.at=0;this.stage='gather'
  this.start={x:this.b.x,y:this.b.y,z:this.b.z}
  this.duration=target?.388:.612
  this.request=false
  if(owner===s.player&&s.cam.first)s.cam.pitch=Math.max(-.06,s.cam.pitch)
 }
 launch(s){
  const a=this.source,b=this.b,t=this.target,d=dist(b,t||this),pass=!!t
  const T=pass?clamp(.214+.071*d,.324,1.04):clamp(.873+.053*d,.984,1.52)
  const tx=pass?(t===s.player?sin(t.yaw)*.319:0)+t.x:this.x
  const ty=pass?(t===s.player?cos(t.yaw)*.319:0)+t.y:this.y
  const h=pass?t.z+1.178:this.z+3.041
  const miss=!pass&&this.r()<(a===s.player?.18:.342)
  let bias=miss?(this.r()>.5?1:-1)*.208:.064*(this.r()-.5)
  b.vx=(tx-b.x+(pass?0:bias*cos(this.yaw)))/T
  b.vy=(ty-b.y-(pass?0:bias*sin(this.yaw)))/T
  b.vz=(h-b.z)/T+.5*G*T
  b.yaw=atan2(b.vx,b.vy)
  this.at=0;this.stage='flight';this.T=T
  this.owner=null;this.rebound=false;this.through=false;this.wind=a;this.finish=s.time+.34
  this.stats[pass?'pass':'shot']++
  this.picker=t||this.best(this.yaw+PI,this)
 }
 accept(p,s){
  this.target=null;this.owner=p;this.stage='catch';this.at=0
  this.start={x:this.b.x,y:this.b.y,z:this.b.z}
  if(p===s.player){
   this.user=p
   s.message('面向篮筐按 E 投篮　转向队友传球',2.6)
  }
 }
 move(a,s,dt){
  const t=s.time+a.seed,b=this.b
  a.time=t
  const grab=this.stage==='flight'&&a===this.picker
  const ball=this.owner===a
  let tx=a.home.x+1.788*sin(t*.897),ty=a.home.y+1.626*cos(t*.889)
  const q=s.focus
  if(grab){
   tx=b.x+.153*b.vx;ty=b.y+.153*b.vy
   if(this.target){tx=a.x;ty=a.y}
   else if(!this.rebound&&!this.through&&this.at<this.T-.061){
    tx=this.x;ty=this.y
   }
   const [x,y]=unoffset(this,tx,ty)
   const z=offset(this,clamp(x,-6.98,6.98),clamp(y,-10.69,.76))
   tx=z[0];ty=z[1]
  }
  let dx=tx-a.x,dy=ty-a.y,d=hypot(dx,dy)
  const turnTo=ball?this.target||this:b
  let sp=clamp((d-(grab?.278:.507))*2.22,0,grab?4.31:2.57)
  if(ball&&this.stage!=='dribble')sp=0
  let vx=sp*dx/(d||1),vy=sp*dy/(d||1)
  for(const o of this.avoid){
   if(o===a||abs(a.z-o.z)>1.38)continue
   let x=a.x-o.x,y=a.y-o.y,l=x*x+y*y
   if(l<1.61&&l>.0001){
    const f=(1.61-l)*2.127/Math.sqrt(l);vx+=f*x;vy+=f*y
   }
  }
  a.vx=damp(a.vx,vx,8.168,dt);a.vy=damp(a.vy,vy,8.168,dt)
  a.x+=dt*a.vx;a.y+=dt*a.vy
  a.speed=hypot(a.vx,a.vy)
  a.move=damp(a.move,smooth(.08,1.33,a.speed),11,dt)
  a.step+=a.speed*dt/stride(max(.371,a.speed),a.scale)
  const face=direction(a,turnTo)
  const look=a.speed>1.095&&(!ball||this.stage==='dribble')?atan2(a.vx,a.vy):face
  a.yaw=turn(a.yaw,look,1-Math.exp(-dt*(ball?12:8.8)))
  a.look=clamp(wrap(face-a.yaw)*.79,-.729,.729)
  a.lookUp=smooth(1.59,3.44,b.z-a.z)*.277
 }
 flight(dt,s){
  const b=this.b
  let prev=b.z
  b.x+=b.vx*dt;b.y+=b.vy*dt
  b.z+=b.vz*dt-.5*G*dt*dt;b.vz-=G*dt;b.roll+=dt*9.5
  if(this.target&&!this.rebound&&this.at>this.T-.144&&dist2(this.target,b)<sq(.754)&&b.z-this.target.z<1.545&&b.z-this.target.z>.372){
   this.accept(this.target,s);return
  }
  const hoopZ=this.z+3.041
  if(!this.target&&!this.rebound&&prev>hoopZ&&b.z<=hoopZ){
   const r=dist2(b,this)
   if(r<sq(.128)){
    this.stats.goal++;this.through=true
    b.vx*=.117;b.vy*=.117;b.vz*=.587
    s.sound('net',b,1)
   }else if(r<sq(.431)){
    const yaw=this.yaw+PI+(this.r()-.5)*2.319
    b.vx=sin(yaw)*1.769;b.vy=cos(yaw)*1.769;b.vz=abs(b.vz)*.346
    this.rebound=true
    s.sound('rim',b,1)
   }
  }
  if(b.z<=b.height+R){
   b.z=b.height+R;this.rebound=true
   if(b.vz<-.421){this.stats.bounce++;s.sound('dribble',b,abs(b.vz));b.vz*=-.731;b.vx*=.713;b.vy*=.713}
   else b.vz=0
  }
  if(this.target&&this.at>this.T+.161){this.target=null;this.picker=this.best(this.yaw+PI,this);this.rebound=true}
  const [x,y]=unoffset(this,b.x,b.y)
  if(abs(x)>6.66||y>1.17||y< -11.02){
   const yaw=direction(b,point(this,0,-4))
   b.vx=sin(yaw)*2.66;b.vy=cos(yaw)*2.66;b.yaw=yaw
   this.rebound=true
  }
  if((this.rebound||this.through)&&!this.target&&this.picker&&dist2(this.picker,b)<sq(.75)&&b.z-b.height<1.41)this.accept(this.picker,s)
 }

 update(dt,s){
  if(!(this.live=this.inRange(s))){
   if(this.user){this.user.hoops=null;this.user=null}
   this.visit=-1e3;return
  }
  if(s.time-this.visit>1.2)this.reset()
  this.visit=s.time
  this.avoid=[s.focus,...this.team]
  this.at+=dt
  for(const a of this.team){
   if(a.hoops){a.hoops.weight=0;a.hoops.lift=0;a.hoops.tilt=0}
   this.move(a,s,dt)
  }
  const b=this.b,p=this.owner
  const abort=s.mode!=='walk'||!this.onCourt(s.player)||s.transition||s.cam.flying
  if(abort){
   this.request=false
   if(p===s.player||this.target===s.player){
    s.player.hoops=null
    this.owner=this.target=null;this.stage='flight';this.at=0;this.T=0
    this.picker=this.team[1];this.rebound=true;this.wind=null
    b.vz=.56;b.vx=0;b.vy=0
    if(dist2(this,b)>17*17)this.reset()
    return
   }
  }
  if(this.wind){
   const a=this.wind,k=clamp((this.finish-s.time)/.34,0,1)
   if(k>0){
    if(this.target)hands(a,k,[.118,.537,1.299],[-.122,.537,1.283],.42)
    else hands(a,k,[.062,.271,1.936],[-.169,.212,1.784],1,.322*k,0,.212*k*(2-k))
   }else{
    if(a===s.player){a.hoops=null;this.user=null}
    this.wind=null
   }
  }
  if(this.stage==='flight'){this.flight(dt,s);return}
  if(!p)return
  const user=p===s.player,k=user?s.costume.scale:p.scale
  let x=.305,y=.297,z=1.137
  if(this.stage==='dribble'){
   this.wait-=dt
   const step=dt*(1.445+min(.471,p.speed*.154))
   this.phase+=step
   if(this.phase>=1){
    this.phase-=1
    this.stats.bounce++;s.sound('dribble',b,3.91)
   }
   const f=this.phase*2-1
   z=mix(1.014,R/k,sq(f))
   x=.336;y=.255+.104*min(1,p.speed*.55)
   const hand=.9+.294*(1-min(1,f*f*2.21))
   hands(p,1,[x-.018,y-.035,hand],[-.265,.221,.981],-.14,0,.066)
   Object.assign(b,point(p,x*k,y*k,z*k))
   b.roll-=dt*5.1
   if(!user&&this.wait<=0){
    this.n++
    const target=this.request?s.player:this.n%3===1?this.team[(p.i+(this.r()<.61?1:2))%3]:null
    this.begin(s,p,target)
   }
  }else if(this.stage==='catch'){
   const a=smooth(0,.22,this.at)
   const pt=point(p,.32*k,.278*k,1.047*k)
   hands(p,a,[.319,.269,1.179],[-.164,.37,1.07])
   for(const key of ['x','y','z'])b[key]=mix(this.start[key],pt[key],a)
   if(a>=1){this.stage='dribble';this.at=0;this.phase=.485;this.wait=1.82+1.467*this.r()}
  }else if(this.stage==='gather'){
   const t=clamp(this.at/this.duration,0,1),u=smooth(0,.543,t),fire=smooth(.411,1,t)
   const shot=!this.target
   const face=direction(p,this.target||this)
   p.yaw=turn(p.yaw,face,1-Math.exp(-dt*17))
   const lift=shot?.217*fire:0,flex=sin(t*PI)*.62
   x=shot?.052:0;y=shot?.368-.144*fire:.396+.21*fire
   z=shot?1.241+.786*fire:1.241+.071*fire
   let a=point(p,x*k,y*k,(z+lift)*k)
   for(const key of ['x','y','z'])b[key]=mix(this.start[key],a[key],u)
   hands(p,1,[mix(.294,x+.093,u),y-.064,z-.096],[-.112,y-.069,z-.03],shot?fire:.29,shot?.318*u:0,flex,lift)
   if(t>=1)this.launch(s)
  }
 }
}
export function courts(g){
 const a=g.cfg.inst['主馆移动篮架']
 if(!a||a.length!==16)return []
 return [new Shooting(a.subarray(0,8),0),new Shooting(a.subarray(8),1)]
}

