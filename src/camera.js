import {PI,TAU,abs,atan2,min,max,hypot,sin,cos,smooth,sat,turn,wrap,mix,damp,clamp,offset} from './kit.js'
import {busSeats} from './auto.js'
// The two panes, ticket validator and aisle all have real width. Guide the
// shoulder camera through the door with the passenger and face forwards as
// they sit down. Reverse the movement when the next stop is reached.
function embark(t,v,cam,a,u){
 const y=v.yaw,sp=t.prev
 const from=t.enter?t.origin:cam.firstBeforeBus?
  {pos:offset(sp,0,.052,1.65*a.scale),yaw:y-1.698,pitch:-.143,fov:72}:
  {pos:offset({x:sp.x,y:sp.y,z:sp.z,yaw:y-1.698},0,-3.45*cam.zoom,1.86),yaw:y-1.698,pitch:-.143,fov:54}
 const drive=t.mode==='drive'
 const frames=[
  [0,from],
  [.26,cam.firstBeforeBus?1.689:3.135,1.053,1.754,-1.574,-.143,cam.firstBeforeBus?70:61],
  [.371,2.017,1.052,1.765,-1.641,-.083,67],
  [.49,1.035,1.036,1.78,-1.957,-.105,72],
  [.62,.258,.812,1.82,-2.885,-.148,74],
  [.721,.073,.351,1.825,-3.126,-.185,74],
  [.81,.236,-.052,1.798,-3.974,-.183,76],
  [.901,.499,-.205,1.691,-5.263,-.141,74],
  [1,t.enter?{pos:offset(v,.721,-.299,a.female?1.511:1.551),yaw:y+.47,pitch:-.106,fov:73}:t.origin]
 ]
 if(drive){
  const last=t.enter?{pos:offset(v,-.596,1.966,a.female?1.488:1.528),yaw:y,pitch:-.106,fov:73}:t.origin
  frames.splice(5,5,
   [.62,.247,1.045,1.834,-1.309,-.17,75],
   [.74,-.071,1.312,1.838,-.852,-.185,74],
   [.88,-.409,1.71,1.728,-.162,-.145,73],
   [1,last])
 }
 const cv=i=>{
  let row=frames[clamp(i,0,frames.length-1)]
  if(row.length===2)return row[1]
  const [,x,z,h,w,pitch,fov]=row
  return {pos:offset(v,x,z,h),yaw:y+w,pitch,fov}
 }
 // Cubic interpolation is used for translation, angular interpolation for
 // the view. Unwrap the heading before the last quarter turn in the aisle.
 let j=1
 while(j<frames.length-1&&frames[j][0]<u)j++
 let lo=frames[j-1][0],hi=frames[j][0]
 let f=(u-lo)/(hi-lo)
 if(j===1||j===frames.length-1)f=mix(f,smooth(0,1,f),.52)
 const A=cv(j-2),B=cv(j-1),C=cv(j),D=cv(j+1)
 const spl=(a,b,c,d)=>b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*b-3*c+d-a)))
 const pos=B.pos.map((n,i)=>spl(A.pos[i],n,C.pos[i],D.pos[i]))
 const b=B.yaw,c=b+wrap(C.yaw-b)
 return {pos,yaw:spl(b+wrap(A.yaw-b),b,c,c+wrap(D.yaw-c)),pitch:spl(A.pitch,B.pitch,C.pitch,D.pitch),fov:spl(A.fov,B.fov,C.fov,D.fov)}
}
function saloonEye(t,v,cam,scale,u){
 const start=t.prev,head=1.65*scale,end=t.enter?0:1
 const point=(x,y,z,yaw,pitch)=>({pos:offset(v,x,y,z),yaw:v.yaw+yaw,pitch})
 const nodes=[
  [0,t.enter?t.origin:{pos:offset(start,0,.047,head),yaw:v.yaw+.76,pitch:-.151}],
  [.241,point(-1.318,-.19,head-.16,.783,-.218)],
  [.412,point(-1.124,-.127,1.225,.603,-.183)],
  [.546,point(-.858,.005,1.084,.381,-.149)],
  [.691,point(-.542,.162,1.097,.116,-.121)],
  [.859,point(-.398,.194,scale*.652+.542,0,-.121)],
  [1,t.enter?point(-.398,.194,scale*.652+.542,0,-.114):t.origin]
 ]
 let i=1
 while(i<nodes.length-1&&nodes[i][0]<u)i++
 const [a,p]=nodes[i-1],[b,q]=nodes[i]
 const m=mix((u-a)/(b-a),smooth(a,b,u),.489)
 return {pos:p.pos.map((x,j)=>mix(x,q.pos[j],m)),yaw:turn(p.yaw,q.yaw,m),pitch:mix(p.pitch,q.pitch,m),fov:mix(72,77,u)}
}
function onPathInside(v,aim,dir,d){
 const dx=aim[0]+dir[0]*d-v.x,dy=aim[1]+dir[1]*d-v.y
 return abs(cos(v.yaw)*dx-sin(v.yaw)*dy)<v.hw+.188&&abs(sin(v.yaw)*dx+cos(v.yaw)*dy)<v.hl+.204&&aim[2]+dir[2]*d<v.z+v.height+.14
}
export class Follow{
 constructor(g){
  this.g=g;this.zoom=1;this.flying=false;this.first=false
  this.pov=0;this.yaw=0;this.pitch=-.158;this.free=0
  this.frame={pos:[0,0,0],yaw:0,pitch:0,fov:56}
  this.last=null;this.fx=0;this.fy=0;this.fz=1;this.lens=54
  this.seconds=0;this.hiddenPlayer=false
 }
 reset(yaw,pitch=-.156,pov=0){
  this.free=0;this.touched=false;this.yaw=yaw;this.pitch=pitch
  this.flying=false;this.zoom=1;this.pov=pov;this.first=pov===1;this.last=null;this.wasDriver=false;this.shotTilt=0
  this.turnDelay=0;this.distance=3.45;this.actual=3.45;this.lens=54;this.boom=null
  this.mixTime=0;this.origin=null;this.oldMode='walk';this.cut=null
 }
 transition(d=.39){
  const f=this.frame
  this.origin={pos:f.pos.slice(),yaw:f.yaw,pitch:f.pitch,fov:f.fov}
  this.mixTime=d;this.mixMax=d
 }
 cutAt(now,duration=.206){
  this.cut={start:now,duration}
  this.mixTime=0;this.last=null
 }
 view(mode,now){
  if(this.flying)return
  if(mode==='passenger'||mode==='drive')this.cutAt(now)
  else this.transition(.335)
  this.pov=(this.pov+1)%(mode==='passenger'?3:2)
  this.first=this.pov===1;this.free=0
  this.pitch=this.first?-.084:-.152
  this.last=null
 }
 orbit(x,y){
  this.yaw+=x
  this.pitch=clamp(this.pitch-y,this.flying?-1.55:-1.19,this.flying?1.55:.823)
  this.free=1.31;this.touched=true
 }
 wheel(scroll){
  if(this.flying){this.flyFov=clamp(this.flyFov* Math.exp(scroll*.0012),19.5,92);return}
  this.zoom=clamp(this.zoom*Math.exp(scroll*.0012),.511,2.37)
 }
 fly(){
  if(!this.flying){
   this.flyPos=this.frame.pos.slice();this.flyFov=this.frame.fov
   this.flyV=[0,0,0]
   this.store=[this.yaw,this.pitch];this.flying=true
   this.yaw=this.frame.yaw;this.pitch=this.frame.pitch
  }else{
   this.flying=false
   this.yaw=this.store[0];this.pitch=this.store[1]
   this.last=null;this.free=0
  }
 }
 explore(dt,input){
  const y=this.yaw,p=this.pitch,spd=input.fast?40:input.walk?1.74:8.5
  const a=sin(y),b=cos(y),c=cos(p)
  const d=[a*c*input.y+b*input.x,b*c*input.y-a*input.x,input.up+sin(p)*input.y]
  for(let i=0;i<3;i++){
   this.flyV[i]=damp(this.flyV[i],spd*d[i],8.6,dt)
   this.flyPos[i]+=dt*this.flyV[i]
  }
  const pt=this.flyPos,n=this.g.nav
  pt[0]=clamp(pt[0],n.xmin,n.xmax)
  pt[1]=clamp(pt[1],n.ymin,n.ymax)
  pt[2]=clamp(pt[2],n.flightBase(pt[0],pt[1])+.24,1320)
  this.frame={pos:pt.slice(),yaw:y,pitch:p,fov:this.flyFov}
  this.hiddenPlayer=false
 }
 update(dt,s,player,input,snap=false){
  this.seconds+=dt
  if(input.orbitX||input.orbitY)this.orbit(input.orbitX*dt*1.69,input.orbitY*dt*1.07)
  if(this.flying){this.explore(dt,input);return}
  const {vehicle:v,mode,transition:t,player:p}=s
  const manual=mode==='ride'||mode==='drive',pass=mode==='passenger'
  const speed=abs(v?v.speed:p.speed),bike=v?.bike
  const bus=v?.type==='bus',sit=mode==='seat',driver=v&&!pass
  if((manual||pass)&&!this.wasDriver&&!this.mixTime)this.free=min(this.free,.56)
  this.wasDriver=manual||pass
  let person=this.first,windowSeat=pass&&this.pov===2
  let base=v||player
  const progress=t?(t.enter?t.u:1-t.u):1
  if(t&&person&&v?.type==='car'&&!t.walking){
   this.frame=saloonEye(t,v,this,s.costume.scale,progress)
   this.yaw=this.frame.yaw;this.pitch=this.frame.pitch
   this.last=null;this.hiddenPlayer=true;return
  }
  if(t&&(pass||bus&&person)&&!t.walking){
   if(t.enter||bus&&person&&!pass)this.firstBeforeBus=s.hadFirst===1||!pass
   this.frame=embark(t,v,this,s.costume,progress)
   this.hiddenPlayer=progress>.678||this.firstBeforeBus
   this.last=null
   return
  }
  const k=1-Math.exp(-dt*5.9)
  if(v&&this.last&&this.oldMode===mode){
   const delta=wrap(v.yaw-this.last.yaw)
   if(abs(delta)<.5)this.yaw+=delta*(person||windowSeat?1:this.free>0?.01:.19)
  }
  this.free=max(this.free-dt,0)
  if(v&&!t){
   if(person||windowSeat){
    // Looking out of a side window stays locked to the bus as it turns.
    if(this.free<=0&&!pass)this.yaw=turn(this.yaw,v.yaw,dt*(speed>1?3.45:1.81))
    if(!pass)this.yaw=v.yaw+clamp(wrap(this.yaw-v.yaw),-1.78,1.78)
   }else if(this.free<=0&&(speed>.57||!this.touched)){
    const responsiveness=pass?2.53:bike?5.02:4.34
    this.yaw=turn(this.yaw,v.yaw,1-Math.exp(-dt*responsiveness))
    this.pitch=damp(this.pitch,(bike?-.128:bus?-.19:-.211)+v.pitch*.59,1.68,dt)
   }
  }
  if(sit&&t&&t.enter&&this.free<.15){
   const theta=s.seat.yaw
   const desired=theta+(person||s.seat.backs?0:wrap(this.yaw-theta)<-.21?-.48:.48)
   const z=1-Math.exp(-dt*6.2)
   this.yaw=turn(this.yaw,desired,z);this.pitch=damp(this.pitch,s.seat.backs?-.36:person?-.171:-.212,5.38,dt)
  }
  const boarding=t&&manual&&!bike&&!t.walking
  if(boarding&&!person){
   // Hold the open door in view until both feet have left the pavement.
   // Then pull back before swinging round the rear of the vehicle.
   if(!t.angle)t.angle={yaw:this.yaw,pitch:this.pitch}
   const from=t.enter?t.angle.yaw:v.yaw+(bus?-1.682:1.732)
   const to=t.enter?v.yaw:t.angle.yaw
   const pan=smooth(bus?.224:.08,.904,progress)
   this.yaw=turn(from,to,pan)
   this.pitch=mix(t.enter?t.angle.pitch:-.156,t.enter?bus?-.21:-.22:t.angle.pitch,pan)
  }
  let yaw=this.yaw,pitch=this.pitch
  // Track the height of a throw gently, only while the shooter is still
  // looking at the basket. Deliberate mouse input always wins.
  let tilt=0
  if(!v&&!sit&&s.sports&&this.free<=0&&s.options?.reduce!==true){
   for(const game of s.sports.training){
    if(!game.live||game.source!==p||game.target||game.at>game.T+.21&&game.stage==='flight'||game.stage!=='flight'&&game.stage!=='gather')continue
    if(abs(wrap(atan2(game.x-p.x,game.y-p.y)-yaw))>1.17)continue
    const raise=game.stage==='gather'?smooth(0,.41,game.at):smooth(game.T+.23,game.T-.27,game.at)
    const d=hypot(p.x-game.x,p.y-game.y)
    tilt=clamp(.047+max(0,5.7-d)*.062-pitch,0,.32)*raise
   }
  }
  this.shotTilt=damp(this.shotTilt||0,tilt,tilt?8.17:4,dt)
  pitch+=this.shotTilt
  const walking=!v&&!sit
  let targetHeight=v?(bike?1.424:bus?1.37:.886):sit?1.144:1.319
  if(s.costume.female&&(walking||bike))targetHeight-=.052
  let dx=base.x,dy=base.y,dz=(v?v.groundZ:player.z)+targetHeight-(walking?.19*p.rise+.041*p.land+.029*p.prep:0)
  if(t){
   let into=smooth(.14,.9,progress)
   dx=mix(player.x,dx,into);dy=mix(player.y,dy,into)
   dz=mix(player.z+1.244,dz,into)
   if(v&&!t.walking&&!windowSeat&&this.free===0&&manual&&!boarding)this.yaw=turn(this.yaw,v.yaw,dt*1.98)
  }
  const initial=!this.last||snap
  const follow=initial?1:1-Math.exp(-dt*(v?10.5:14.57))
  const alphaZ=initial?1:1-Math.exp(-dt*(p.jumping||p.hurdle?6.43:v?8.75:11.4))
  this.fx=mix(this.fx,dx,follow);this.fy=mix(this.fy,dy,follow)
  this.fz=mix(this.fz,dz,alphaZ)
  this.last={x:dx,y:dy,yaw:base.yaw};this.oldMode=mode
  const spring=v?min(.79,speed*.088):min(.333,speed*.046)
  this.fx=clamp(this.fx,dx-.08-spring,dx+.08+spring)
  this.fy=clamp(this.fy,dy-.08-spring,dy+.08+spring)
  const kick=v?v.bump||0:0
  const fov=(person?bike?76:bus?73:v?77:72:windowSeat?72:54)+
      (person||windowSeat?0:bike?smooth(4,10,speed)*4.2:v?smooth(7,17,speed)*5:smooth(3.1,5.9,speed)*3)
  this.lens=initial?fov:damp(this.lens,fov,6.8,dt)
  let pos
  const inCabin=v&&(person||windowSeat)&&!bike&&(!t||progress>.77)
  this.hiddenPlayer=person&&!windowSeat
  if(inCabin){
   let a=pass?busSeats[s.seatIndex]:v.meta.seat
   if(windowSeat){
    pos=offset(v,-.082,-1.544,1.558)
   }else{
    let h=a[2]+(s.costume.female?.61:.65)
    pos=offset(v,a[0],a[1]+.146,h)
   }
   pos[2]+=v.groundZ-v.z+v.pitch*(pass?-.45:v.meta.seat[1])+kick*.036
   pitch+=v.pitch*.77
  }else if(person){
   const scale=s.costume.scale
   const bounce=s.options?.reduce?0:(sin(TAU*(p.step*2-.094))*.016*p.move)
   if(bike&&(!t||progress>.59)){
    const h=v.type==='ebike'?1.47:1.533
    pos=offset(v,v.bank*1.29,.042,h-(1-scale)*.7)
    pos[2]+=v.groundZ-v.z+v.pitch*.04
    pitch+=v.pitch*.71
   }else{
    let seated=sit?(player.fit??1):0
    const lean=player.read||0
    const y=mix(.089,.193+.104*lean,seated)
    const z=mix(1.651*scale,(s.seat?.h??.48)+.076+scale*(.664-.034*lean),seated)
    pos=offset(player,0,y,z+bounce-(walking?.069*p.land+.045*p.prep:0))
    if(!sit)pos[2]=mix(pos[2],this.fz+.31,.31)
   }
  }else{
   let d=(v?bike?3.77:bus?8.85:6.46:sit?3.14:3.48)*this.zoom
   if(v&&!bike)d=max(d,bus?4.94:3.97)
   d+=smooth(3,11,speed)*.31
   if(t)d=mix(3.48*this.zoom,d,boarding?smooth(.079,.779,progress):smooth(.22,.94,progress))
   this.distance=initial?d:damp(this.distance,d,6.94,dt)
   const aim=[this.fx,this.fy,this.fz],dir=[-sin(yaw)*cos(pitch),-cos(yaw)*cos(pitch),-sin(pitch)]
   const free=this.g.cast(aim,dir,this.distance,s.traffic.near,v,sit?.099:.163,s.seat?.collider)
   if(initial||free<this.actual)this.actual=free
   else this.actual=damp(this.actual,free,6.55,dt)
   if(!v&&this.actual<.77)this.hiddenPlayer=true
   if(v&&bike&&this.actual<.76)this.hiddenPlayer=true
   // In a garage the front windscreen view is preferable to a buried lens.
   if(v&&!bike&&this.actual<(bus?3.38:2.72)&&(!t||t.walking)&&onPathInside(v,aim,dir,this.actual)){
    const a=pass?busSeats[s.seatIndex]:v.meta.seat
    pos=offset(v,a[0],a[1]+.145,a[2]+.633);this.hiddenPlayer=true
   }else pos=aim.map((a,i)=>a+dir[i]*this.actual)
  }
  let lens=this.lens
  if(this.mixTime>0&&!snap){
   this.mixTime=max(this.mixTime-dt,0)
   const c=smooth(0,1,this.mixTime/this.mixMax),o=this.origin
   if(hypot(o.pos[0]-pos[0],o.pos[1]-pos[1])<13){
    pos=pos.map((a,i)=>mix(a,o.pos[i],c))
    pitch=mix(pitch,o.pitch,c);yaw=turn(yaw,o.yaw,c);lens=mix(lens,o.fov,c)
   }
  }
  if(!s.options?.reduce&&kick){pitch+=kick*.013;pos[2]+=kick*.021}
  this.frame={pos,yaw,pitch,fov:lens}
 }
}
