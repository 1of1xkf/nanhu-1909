import {PI,TAU,sin,cos,abs,atan2,min,max,sq,sat,sm,smooth,hypot,clamp,mix,damp,turn,wrap,offset,unoffset} from './kit.js'
import {approach,walkIn} from './transfer.js'
import {seatDistance,seatExits} from './interior.js'
import {Ground,dist,dist2,onBody,overlap} from './ground.js'
import {Transport} from './transport.js'
import {ShuttleLife} from './riders.js'
import {Follow} from './camera.js'
import {solar} from '../campus/solar.js'
import {Sports} from './field.js'
import {Walker} from './person.js'
import {transferPose,coverPose} from './motionPath.js'
import {carried} from './belongings.js'
import {autoPose,busSeats} from './auto.js'
import {cyclePose} from './cycles.js'
export const keysOff=Object.freeze({x:0,y:0,up:0,orbitX:0,orbitY:0,fast:false,brake:false,walk:false})
export const spots=[
 {name:'图书馆',sub:'从钟楼下出发',view:12,x:-179.27,y:230.86,yaw:2.18,hour:15.48},
 {name:'行健西路',sub:'林荫道 · 电动车',x:-445.18,y:-268.4,yaw:.001,hour:9.12,ride:'ebike'},
 {name:'镜湖东岸',sub:'湖畔晚风 · 电动车',x:61.38,y:6.45,yaw:.697,hour:17.18,ride:'ebike'},
 {name:'南湖环线',sub:'夜班小巴 · 乘客或司机',stop:1,hour:19.81},
 {name:'博学楼西广场',sub:'兜风 · 轿车',x:-450.50,y:-100.31,yaw:PI-.002,hour:15.22,ride:'car'},
 {name:'第一运动场',sub:'蓝色跑道 · 看台旁',x:-54.765,y:675.26,yaw:PI+.02182,hour:16.91},
 {name:'致远桥',sub:'清晨 · 共享单车',x:-124.27,y:20.45,yaw:.004,ride:'share',hour:7.71},
 {name:'博一',sub:'早八前的教学楼',view:26,hour:7.82},
 {name:'社科阅览室',sub:'图书馆 · 一层',view:20,hour:14.12},
 {name:'梅苑餐厅',sub:'午饭时间',view:81,yaw:-2.035,hour:12.04},
 {name:'南湖体育馆',sub:'主馆前广场',view:92,yaw:-1.056,hour:16.8},
 {name:'煤炭科技博物馆',sub:'北广场',view:190,x:304.9217,y:578.2091,yaw:3.411,hour:10.25},
 {name:'东门',sub:'日晷与校名石',view:22,hour:8.54},
 {name:'映月台',sub:'听风看水',view:4,hour:17.04},
 {name:'青春广场',sub:'松苑 · 铜像',view:219,hour:12.36},
 {name:'博一阶梯教室',sub:'早课 · 后排过道',view:35,hour:8.61},
 {name:'梅苑自选餐厅',sub:'午间 · 一层',view:82,hour:12.08},
 {name:'自然陈列馆',sub:'玻璃中庭 · 恐龙骨架',view:193,hour:10.36},
 {name:'主馆东看台',sub:'南湖体育馆 · 前排',view:258,hour:17.08},
 {name:'彩虹阶梯',sub:'图书馆 · 午后',view:16,hour:14.62},
 {name:'临湖阅览席',sub:'图书馆 · 五层',view:21,hour:16.96},
 {name:'主馆篮球场',sub:'场边 · 半场练习',view:187,hour:16.92},
 {name:'校史馆',sub:'从一楼序厅进馆',view:264,pitch:-.032,hour:10.38},
 {name:'光明使者',sub:'北广场 · 石雕与火炬',view:104,yaw:-2.802,pitch:.061,hour:15.15},
 {name:'百年矿大',sub:'镜湖上空 · 自由摄影',view:200,air:263,hour:16.12},
 {name:'镜湖天鹅',sub:'国旗广场 · 临水台阶',view:199,yaw:-.63,pitch:-.135,hour:16.47}
]
export const positions=['连帽衫','轻便短袖','慢跑装','长袖衫','格子衬衫','夹克','球衣']
export function look(options){
 const female=!!options.female,style=options.style||0
 return {female,features:(female?options.femaleFace:options.maleFace)&3,role:['student','summer','runner','pullover','teacher','coat','kit'][style],alt:options.alt|0,scale:female?.947:1,
   outfit:options.outfit??(female?4:0),bag:options.bag!==false,specs:!!options.glasses}
}
export const empty=()=>({time:0,degrees:0})
const cleanPose=(p)=>({x:p.x,y:p.y,z:p.z,yaw:p.yaw})
const body=(p,x,y,z=0,yaw=p.yaw)=>{
 const a=offset(p,x,y,z)
 return {x:a[0],y:a[1],z:a[2],yaw}
}
const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),yaw:turn(a.yaw,b.yaw,t)})
// Each boarding choreography is expressed in the moving vehicle frame.
// The driver, passenger and camera use the same measured seat/door anchors.
function through(nodes,t){
 for(let i=1;i<nodes.length;i++){
  const [b,r]=nodes[i], [a,l]=nodes[i-1]
  if(t<=b)return between(l,r,mix((t-a)/(b-a),smooth(a,b,t),.38))
 }
 return nodes[nodes.length-1][1]
}
export class CampusGame{
 constructor(data,options={},life=null){
  this.options=options;this.ground=new Ground(data)
  this.traffic=new Transport(this.ground)
  this.commuters=life?new ShuttleLife(this.traffic):null
  this.cam=new Follow(this.ground);this.player=new Walker(this.ground)
  this.time=0;this.hour=15.39;this.rain=0;this.weather='sun'
  this.night=false;this.paused=true;this.event=(...details)=>{};this.message=(...text)=>{}
  this.transition=null;this.recovery=null;this.seat=null;this.vehicle=null;this.mode='walk';this.seatIndex=0
  this.style()
  this.life=life?new life(this.ground,this.traffic):null;this.people=[]
  this.sports=this.life?new Sports(this.ground):null
  this.traffic.event=(...args)=>this.sound(...args)
  this.worldPos={x:0,y:0,z:0}
  this.start(0)
 }
 style(){this.costume=look(this.options)}
 get focus(){return this.vehicle||this.seat||this.player}
 get observer(){return this.cam.flying?this.worldPos:this.focus}
 get dark(){return this.sunAlt<3.57||this.rain>.479}
 sound(key,c,val){
  this.event(key,c,val)
  if(c!==this.vehicle)return
  if(key==='arrive')this.message('到站　'+val.name,2.4)
  if(key==='yield')this.message('礼让行人',1.2)
 }
 timeOfDay(t){if(Number.isFinite(t))this.hour=(t%24+24)%24
  this.sunAlt=solar(this.hour,this.options.autumn).alt
 }
 release(){
  if(this.vehicle){
   const v=this.vehicle
   v.rider=false;v.locked=false;v.fit=0;v.request=false;v.doorTarget=0
   if(!v.traffic){v.speed=0;v.brake=false;v.lights=false;v.lightMode=0;v.steer=0}
  }
  if(this.seat)this.seat.taken=false
  this.vehicle=this.seat=this.transition=null;this.beforeSeat=null;this.mode='walk'
 }
 start(i,save=null){
  const start=spots[i]||spots[0],g=this.ground,t=this.traffic,cam=this.cam
  this.release()
  this.commuters?.reset()
  if(this.sports)for(const c of this.sports.training)c.visit=-100
  this.location=i;this.seatIndex=0;this.nearest=null
  this.timeOfDay(save?.hour??start.hour)
  let a=start
  const view=g.cfg.views[start.view]||(start.view!=null?g.cfg.views[190]:null)
  let target=save||view&&{x:view.pos[0],y:view.pos[1],z:view.pos[2]-g.nav.eye}
  const angle=view?atan2(view.target[0]-view.pos[0],view.target[1]-view.pos[1]):0
  let p=save||start.x!=null?save||a:target
  let yaw=save?.yaw??a.yaw??angle,pitch=save?.pitch??a.pitch??(i===0?-.039:i===7?-.062:-.121)
  if(!save&&a.stop!=null){
   const v=t.summon(a.stop,null,true)
   p=body(v,3.127,1.38)
   yaw=v.yaw-PI*.55;pitch=-.122
  }
  if(!save&&a.ride){
   let v=t.parked.find(q=>q.preset===i&&dist2(q,p)<1)
   if(!v){
    // Reset a dedicated vehicle at its pickup bay between visits.
    const ix=t.parked.findIndex(q=>q.preset===i)
    if(ix>=0)t.parked.splice(ix,1)
    for(let q of t.moving)if(dist2(q,p)<81){
     q.d=q.route.norm(q.d+50);q.route.sample(q.d,q,q.lane);q.groundZ=q.z
     if(q.type==='bus')t.assignStop(q)
    }
    v=t.add(a.ride,a.x,a.y,a.yaw,null,5)
   }
   if(v){
    v.preset=i;v.rider=true;v.fit=1;v.bank=0;v.door=0;v.lightMode=0
    this.vehicle=v;this.mode=v.bike?'ride':'drive';p=v;yaw=v.yaw
   }
  }
  let q=g.spawn(p.x,p.y,p.z)
  this.player.put(q,yaw)
  t.queryAround(this.focus)
  cam.reset(yaw,pitch,save?.first?1:0)
  const aerial=!save&&g.cfg.views[start.air]
  if(aerial){
   const [x,y,z]=aerial.pos,[a,b,c]=aerial.target
   cam.fly();cam.flyPos=[x,y,z];cam.yaw=atan2(a-x,b-y);cam.pitch=atan2(c-z,hypot(a-x,b-y));cam.flyFov=47
   Object.assign(this.worldPos,{x,y,z})
   t.queryAround(this.worldPos)
  }
  this.life?.jump(this)
  this.people=this.life?.near||[]
  this.sports?.update(this,0)
  this.commuters?.update(this,0)
  this.controlDoors(0,true)
  this.nearest=this.find()
  this.character=this.role()
  cam.update(.016,this,this.character,keysOff,true)
  this.recovery={...cleanPose(this.player)}
  this.resumeAt=this.time+.8
 }
 save(){
  let p=this.focus
  if(this.vehicle||this.seat)p=this.exitAt(p)||this.player
  return {...cleanPose(p),yaw:this.cam.yaw,pitch:this.cam.pitch,first:this.cam.first,hour:this.hour,location:this.location}
 }
 recover(){
  let saved=this.recovery
  if(this.vehicle||this.seat)saved=this.exitAt(this.focus)||saved
  if(!saved)saved=spots[this.location]
  this.release()
  const q=this.ground.spawn(saved.x,saved.y,saved.z)
  this.player.put(q,saved.yaw);this.traffic.queryAround(q);this.cam.reset(saved.yaw)
  this.message('已回到安全位置')
 }
 controlDoors(dt,snap=false){
  const p=this.focus
  for(let d of this.ground.doors){
   d.requested=max(0,d.requested-dt)
   let active=false
   const close=(q)=>{
    if(abs(q.z-d.z)>1.3||dist2(q,d)>17)return false
    const [a,b]=unoffset(d,q.x,q.y)
    return abs(a)<d.w*.5+.12&&abs(b)<(q===p?1.77+min(2,q.speed*.257):1.79)
   }
   if(!active&&!this.vehicle&&close(p))active=true
   if(!active)for(const q of this.people)if(!q.sit&&close(q)){active=true;break}
   if(active)d.requested=max(.77,d.requested)
   active=active||d.requested>0
   const f=active?1:-1
   if(snap)d.open=active?1:0
   else d.open=sat(d.open+dt*f*(active?1.93:1.26))
  }
 }
 find(){
  const p=this.player,t=this.traffic
  if(this.mode!=='walk'||this.transition||p.jumping||p.hurdle||this.cam.flying)return null
  let best=1e4,item
  const add=(target,text,range,value,kind,alt=null)=>{
   if(value>range||value>best)return
   best=value;item={target,kind,text,alt,dist:value}
  }
  if(this.sports)for(const pitch of this.sports.visible){
   if(pitch.hoop){
    const choice=pitch.choice(this)
    if(choice)add(pitch,choice,1,pitch.owner===p?0:.934,'ball')
    continue
   }
   if(pitch.b.z-p.z<.7&&this.time-pitch.b.last>.58)add(pitch,'传球',1.32,dist(p,pitch.b),'ball')
  }
  for(let v of t.near){
   const l=dist2(p,v)
   if(l>33||abs(v.z-p.z)>1.06)continue
   if(v.type==='bus'){
    if(v.traffic&&(!v.stopped||v.door<.62||v.wait<1.16||v.boarding))continue
    const [a,b]=unoffset(v,p.x,p.y)
    if(v.traffic&&a<.48)continue
    add(v,v.traffic?'上车 · '+t.stops[v.stop].name:'驾驶小巴',v.traffic?3.87:4.16,v.traffic?hypot(a-1.08,b-1.06)*.57:Math.sqrt(l)*.56,'bus',v.traffic?'驾驶小巴':null)
   }else if(!v.traffic){
    const [a,b]=unoffset(v,p.x,p.y)
    const d=hypot(max(0,abs(a)-v.hw),max(0,abs(b)-v.hl))
    if(d>2.18||this.ground.solid((p.x+v.x)*.5,(p.y+v.y)*.5,p.z+.57,p.z+1.24,.09))continue
    add(v,(v.bike?'骑行 · ':'驾驶 · ')+v.meta.name,2.43,d+Math.sqrt(l)*.134,'vehicle')
   }
  }
  this.ground.forSeats(p,b=>{
   const value=seatDistance(b,p)
   if(value<2.33)add(b,b.label||(b.study?'坐下自习':'坐下休息'),2.33,value,'seat')
  })
  for(const d of this.ground.doors){
   if(abs(d.z-p.z)>.92||d.open>.48)continue
   add(d,'开门 · '+d.name,3.61,dist(p,d),'door')
  }
  for(const s of t.stops){
   if(abs(s.sign.z-p.z)>1.22)continue
   add(s,'招手候车 · '+s.name,4.9,dist(p,s.sign)+1.77,'stop')
  }
  return item||null
 }
 exitAt(v){
  // A row of spectator chairs is one blocker in the source model. Keep
  // the actual aisle where the player stood instead of guessing a new one.
  if(v===this.seat&&this.beforeSeat){
   const p=this.beforeSeat,z=this.ground.valid(p.x,p.y,p.z)
   if(Number.isFinite(z)&&abs(z-p.z)<.28&&!this.traffic.near.some(c=>abs(c.z-z)<1.37&&onBody(c,p.x,p.y,.272)))return {...p,z}
  }
  const candidates=v.kind==='seat'?seatExits(v):v.type==='bus'?[[1.76,1.09],[2.43,1.09],[2.1,.48],[2.27,1.72],[-1.8,1.72]]:v.bike?[[.83,-.09],[-.83,-.09],[1.12,.21],[-1.12,.21],[0,-1.45],[0,1.55]]:[[-1.48,-.25],[-1.64,-.5],[1.52,.25],[1.64,-.5],[0,-2.92]]
  for(let i=0;i<candidates.length+34;i++){
   let [a,b]=i<candidates.length?candidates[i]:[(v.hw||.33)*Math.sign(sin(2.4*i))+sin(2.4*i)*(1.05+i*.045),cos(2.4*i)*(i*.044+1.26)]
   const q=body(v,a,b)
   const z=this.ground.valid(q.x,q.y,v.z)
   if(!Number.isFinite(z)||abs(z-v.z)>.46||this.ground.closed(q.x,q.y,z))continue
   q.z=z
   if(v.meta&&onBody(v,q.x,q.y,.31))continue
   if(this.traffic.near.some(c=>c!==v&&abs(q.z-c.z)<1.66&&onBody(c,q.x,q.y,.36)))continue
   if(i<10&&this.traffic.near.some(c=>{
    if(c===v||!c.traffic||c.speed<.4||dist2(c,q)>sq(28))return false
    const [w,u]=unoffset(c,q.x,q.y)
    return abs(w)<c.hw+.54&&u>0&&u<c.hl+c.speed*1.86
   }))continue
   return q
  }
  return null
 }
 begin(enter,ref,mode){
  const v=ref,bike=v.bike,bus=v.type==='bus',seat=mode==='seat'
  const prev=enter?cleanPose(this.player):this.exitAt(ref)
  if(!prev){this.message('这里下不去，换个位置停车');return false}
  const plan=enter&&!seat?approach(this,v,prev):null
  if(plan===false){
   this.message(bus?'请从右侧前门上车':bike?'请靠近车座旁的空地':'驾驶门旁空间不足，请从车门侧上车',2.35)
   return false
  }
  if(enter){
   if(seat){
    this.seat=ref;ref.taken=true;this.beforeSeat=prev
    if(ref.backs){
     ref.collider=this.ground.solid(ref.x,ref.y,ref.z+.241,ref.z+.71,.067)
    }
   }else{
    if(mode==='drive'&&v.traffic)this.traffic.take(v)
    this.vehicle=v;v.locked=bus;v.rider=true;v.speed=0;v.brake=false
   }
   this.mode=mode;this.hadFirst=this.cam.pov
  }
  let duration=seat?.746:bike?1.118:bus?3.31:1.745
  if(!enter&&bus)duration=2.77
  this.transition={ref,mode,enter,prev,u:0,duration,time:0,origin:this.cam.frame,walking:!!plan,approach:plan}
  if(bus&&v.traffic)v.locked=true
  if(v.meta&&!bike&&(!plan||v.traffic))v.doorTarget=1
  if(!enter&&mode==='passenger'){
   if(this.cam.pov!==1){
    this.cam.cutAt(this.time,.234)
    this.transition.origin={pos:offset(v,.721,-.299,this.costume.female?1.511:1.551),yaw:v.yaw+.47,pitch:-.106,fov:73}
   }
   this.cam.pov=0;this.cam.first=false
   this.cam.yaw=v.yaw-1.698;this.cam.pitch=-.143;this.cam.touched=false;this.cam.free=2.89
   this.cam.mixTime=0
  }
  this.nearest=null
  if(!plan)this.sound(seat?'cloth':bike?'mount':'door',v)
  return true
 }
 action(drive=false){
  if(this.transition||this.cam.flying)return
  const v=this.vehicle,k=this.mode
  if(this.seat)return this.begin(false,this.seat,k)
  if(v){
   if(k==='passenger'){
    if(v.boarding){v.request=true;this.message('前方有乘客，请稍候下车');return}
    if(!v.stopped||v.door<.76){
     v.request=true
     this.message('已按下车铃　下一站 '+this.traffic.stops[v.stop].name)
     this.sound('chime',v);return
    }
    if(drive){
     this.traffic.take(v);v.rider=true;v.locked=false;this.mode='drive'
     this.cam.cutAt(this.time,.247);this.cam.yaw=v.yaw;this.cam.pitch=-.144;this.cam.pov=1;this.cam.first=true
     this.message('已接手驾驶');return
    }
   }else if(abs(v.speed)>(v.bike?1.44:.66)){
    this.message('请先减速停车');return
   }
   v.speed=0
   return this.begin(false,v,k)
  }
  let q=this.find()
  if(!q)return
  const a=q.target
  if(q.kind==='ball'){a.tap(this,true);return}
  if(q.kind==='door'){a.requested=4;this.sound('door',a);return}
  if(q.kind==='stop'){
   let v=this.traffic.summon(a.index,null)
   this.sound('chime',a.sign);this.message('小巴即将到站　请在路边等候',3)
   return
  }
  if(q.kind==='seat')return this.begin(true,a,'seat')
  if(q.kind==='bus'&&!drive&&a.traffic)return this.begin(true,a,'passenger')
  this.begin(true,a,a.bike?'ride':'drive')
 }


 frameTransfer(dt){
  const t=this.transition,v=t.ref
  if(t.walking&&walkIn(this,t,dt))return
  t.time+=dt;t.u=sat(t.time/t.duration)
  const f=t.enter?t.u:1-t.u
  if(v.bike)v.fit=smooth(.18,.88,f)
  else if(v.meta){
   v.doorTarget=+(v.traffic||f<.793||!t.enter)
   if(!t.enter&&!v.traffic&&f<.124)v.doorTarget=0
  }
  if(t.u<1)return
  if(t.enter){
   if(v.meta){
    v.locked=false;v.fit=1
    if(this.mode==='passenger'){
     v.wait=3.38;v.hold=12;v.request=false
     this.cam.pov=1;this.cam.first=true;this.cam.yaw=v.yaw+.47;this.cam.pitch=-.106
     this.cam.mixTime=0
     this.message(this.mobile?'已入座　拖动看窗外，按铃预约下车':'已入座　V 切换视角　E 按下车铃',3.4)
    }else{
     v.doorTarget=0
     if(v.bike&&t.approach?.rack?.sign===-1&&!t.approach.rack.arm)this.message(this.mobile?'向后拉动摇杆，转向驶离车棚':'按住 S 推车后退，A D 转动车把',3.4)
     if(v.type==='bus'){
      if(this.cam.first){this.cam.yaw=v.yaw;this.cam.pitch=-.106}
      this.message(this.mobile?'请在停车后从快捷菜单开关车门':'空格制动　O 开关车门　V 切换视角')
     }
     this.cam.free=0;this.cam.touched=false
    }
   }else this.message(this.mobile?'拖动环顾四周，轻点起身离开':'E 起身　V 切换视角',2.22)
  }else{
   const prior=t.prev,wasBus=v.traffic
   this.release()
   this.player.put(prior,prior.yaw)
   if(t.mode==='passenger')this.cam.pov=this.hadFirst===1?1:0
   this.cam.first=this.cam.pov===1
   if(t.mode==='passenger'){this.cam.last=null;this.cam.mixTime=0}
   if(v.type==='bus'&&t.mode==='drive'&&this.cam.first){this.cam.yaw=v.yaw-1.698;this.cam.pitch=-.143}
   if(wasBus){v.wait=2.98;v.hold=12}
  }
  this.transition=null
 }
 role(){
  const t=this.transition,p=this.player,cam=this.cam,v=this.vehicle||this.seat,g=this.ground
  if(t?.walking){
   const a=t.approach.point
   return coverPose(transferPose(t,{...this.costume,...a,z:a.z+g.lift(a.x,a.y,a.z),time:this.time},this),this,carried)
  }
  if(!v)return coverPose({...this.costume,...p.role(cam.yaw,cam.pitch),time:this.time,strike:this.time-(this.sports?.kickTime??-99)},this,carried)
  const f=t?(t.enter?t.u:1-t.u):1,seat=!!this.seat,pass=this.mode==='passenger',bus=v.type==='bus'
  // Match the 6 mm axle lift applied by Cast.drawVehicle.
  const shoe=seat?.008:g.lift(v.x,v.y,v.z,true)+.006
  const root={x:v.x,y:v.y,z:(seat?v.z:v.groundZ)+shoe,yaw:v.yaw}
  let pose=root,fit=1
  if(t){
   const start={...t.prev,z:t.prev.z+g.lift(t.prev.x,t.prev.y,t.prev.z)}
   if(seat){
    fit=smooth(.27,.97,f)
    pose=between(start,root,smooth(.03,.93,f))
   }else if(bus){
    // Right-hand stepwell, centre aisle, then a window seat on the right
    // or the driving position on the left. Fixed coordinates are in metres.
    const left=pass?-.38:1.75
    const a=body(root,1.47,1.028,0,v.yaw-PI*.5)
    const b=body(root,.793,1.025,.27,v.yaw-PI*.5)
    const c=body(root,.042,1.018,.447,v.yaw-(pass?2.6:1.34))
    const d=body(root,.02,left,.454,v.yaw-(pass?PI*1.76:.33))
    fit=smooth(.71,.99,f)
    pose=through([[0,start],[.214,a],[.341,b],[.49,c],[.717,d],[1,root]],f)
    // Keep the root on the cabin floor while the hips lower onto the cushion.
    pose.z=mix(d.z,root.z,fit)*+(f>=.717)+pose.z*+(f<.717)
   }else{
    const [r,l]=unoffset(v,start.x,start.y),side=r<0?-1:1
    let a=body(root,v.bike?side*.501:-1.18,v.bike?-.13:-.075,0,v.yaw+(v.bike?0:.39))
    if(v.bike){
     fit=smooth(.19,.97,f)
     pose=through([[0,start],[.245,a],[1,root]],f)
    }else{
     fit=smooth(.276,.81,f)
     const nodes=[[0,start],[.296,a],[.822,root],[1,root]]
     pose=through(nodes,f)
    }
   }
  }
  const a={...this.costume,...pose,fit,time:this.time,speed:v.bike?abs(v.speed):0,step:this.time*1.17,look:clamp(wrap(cam.yaw-pose.yaw)*.28,-.66,.66)}
  if(t){
   transferPose(t,a,this,root)
   if(bus)a.stepwell=f
  }
  if(seat){
   a.sit=true;a.seatY=.037;a.seatH=(v.h+.076)/a.scale;a.bag=false
   a.read=v.study?(v.activity==='lecture'?.56:.91)*fit:.06
   a.desk=v.activity;a.table=v.study||v.eat;a.eat=v.eat?fit:0;a.study=v.study;a.seated=v
  }else{
   a.bank=v.bank*fit;a.pitch=v.pitch*fit
   if(v.bike){
    cyclePose(v,a)
    a.roadOffset=(g.lift(v.x,v.y,v.z)-shoe)/a.scale
    if(t)a.mount=unoffset(v,t.prev.x,t.prev.y)[0]<0?1:-1
   }
   else if(fit>0)autoPose(v,a,pass?busSeats[this.seatIndex]:null)
  }
  return coverPose(a,this,carried)
 }
 key(name,input=keysOff){
  const cam=this.cam,v=this.vehicle
  if(name==='KeyG'){
   if(this.transition)return
   cam.fly()
   this.message(cam.flying?(this.mobile?'自由摄影　双指缩放，轻点返回退出':'自由摄影　Q / E 升降　滚轮变焦　G 返回'):'已返回人物视角')
   return
  }
  if(cam.flying&&name!=='KeyR')return
  if(name==='KeyE'||name==='KeyF'){this.action(name==='KeyF');return}
  if(name==='KeyV'&&!this.transition){
   cam.view(this.mode,this.time)
   if(this.mode==='passenger'){
    cam.yaw=v.yaw+(cam.pov===1?.38:0)
    cam.pitch=cam.pov===0?-.18:-.086
   }
   return
  }
  if(name==='KeyR')return this.recover()
  if(name==='Space'&&this.mode==='walk'&&!this.transition)this.player.jump(this,input,cam.yaw)
  if(v&&!this.transition){
   if(name==='KeyB'){
    this.sound(this.mode==='passenger'?'chime':v.bike?'bell':'horn',v)
    if(this.mode==='passenger'){v.request=true;this.message('下一站　'+this.traffic.stops[v.stop].name)}
    if(!v.traffic){v.alertUntil=this.traffic.clock+3.15;this.life?.alert(v)}
   }
   if(!v.traffic&&name==='KeyL'){
    v.lightMode=v.lights?2:1
    this.message(v.lightMode===1?'车灯已开':'车灯已关')
   }
   if(v.type==='bus'&&!v.traffic&&name==='KeyO'){
    if(abs(v.speed)>.36){this.message('停车后开启车门');return}
    v.doorTarget=+!v.doorTarget;this.sound('door',v)
   }
  }
 }
 setVehicle(type){
  if(this.mode!=='walk'||this.transition||this.cam.flying)return '请先回到步行状态'
  const p=this.player
  if(abs(this.ground.nav.ground(p.x,p.y)-p.z)>.41||this.ground.slab(p.x,p.y,p.z+1.81,p.z+8.92)!=null)return '请在室外空地取车'
  const [x,y]=offset({x:p.x,y:p.y,z:p.z,yaw:this.cam.yaw},1.45,1.6)
  const old=this.traffic.parked.findIndex(v=>v.requested)
  let vehicle=this.traffic.add(type,x,y,this.cam.yaw,null,4.6,p,q=>approach(this,q,p)!==false)
  if(!vehicle)return '空地不足，换个位置试试'
  if(old>=0)this.traffic.parked.splice(old,1)
  vehicle.requested=true
  this.traffic.queryAround(p)
  this.nearest=this.find()
  return this.begin(true,vehicle,vehicle.bike?'ride':'drive')?'':'车门旁空间不足，请在空地再试'
 }
 step(dt,input=keysOff){
  this.time+=dt
  const rate=this.options.timeRate??3
  this.timeOfDay(this.hour+rate*dt/3600)
  this.rain=damp(this.rain,this.weather==='rain'?1:0,1.42,dt)
  const cam=this.cam,p=this.player,v=this.vehicle
  if(cam.flying){
   const q=cam.flyPos
   Object.assign(this.worldPos,{x:q[0],y:q[1],z:q[2]})
  }
  this.controlDoors(dt)
  if(this.life){
   this.life.update(dt,this)
   this.people=this.life.near
   this.sports.update(this,dt)
   if(this.commuters?.outside.length)this.people=this.people.concat(this.commuters.outside.filter(p=>p.inside<=.16&&!p.sit))
  }
  this.traffic.update(dt,this,this.observer)
  this.commuters?.update(this,dt)
  if(this.transition)this.frameTransfer(dt)
  else if(!cam.flying){
   if(v&&!v.traffic)this.traffic.drive(v,input,dt,this.rain,this.people)
   if(v&&v.traffic&&v.request&&v.stopped&&!v.boarding&&v.door>.858&&v.wait>1.32)this.action()
   if(this.mode==='walk')p.advance(dt,input,cam,this)
  }else if(v&&!v.traffic&&abs(v.speed)>.01)this.traffic.drive(v,{...keysOff,brake:true},dt,this.rain,this.people)
  if(this.mode==='walk'&&this.time>this.resumeAt&&!p.hurdle&&!p.jumping&&!cam.flying){
   this.resumeAt=this.time+3.6
   if(Number.isFinite(this.ground.valid(p.x,p.y,p.z)))this.recovery=cleanPose(p)
  }
  this.character=this.role()
  this.nearest=this.find()
  cam.update(dt,this,this.character,input)
 }
 tick(dt,input=keysOff){
  dt=min(.12,max(.00001,dt))
  const count=Math.ceil(dt*72)
  for(let i=0;i<count;i++)this.step(dt/count,input)
 }
}

