// Deterministic, fixed-step takes for visual regression and the gameplay reel.
// A take supplies the same input fields as src/input.js: no baked meshes,
// video backgrounds, substituted characters or precomputed transforms.
(()=>{
const ease=t=>{let u=Math.min(1,Math.max(0,t));return u*u*(3-2*u)}
const ramp=(t,a,b)=>ease((t-a)/(b-a))
function keyAt(t,n,t0){return t0<=t&&t<t0+1/n-1e-8}
// Rehearse the launch and finishes against game input, never an imported camera path.
function drift(t,from,to,angle,tilt=0){
 const v=ramp(t+1/film.hz,from,to)-ramp(t,from,to)
 s.cam.orbit(angle*v,tilt*v)
}
function look(t,a,b,dx,dy=0){if(t>=a&&t<b)drift(t,a,b,dx,dy)}
const defs={
 pedal:{i:0,h:10.59,warm:.44,end:11.22,alt:2,outfit:13,style:1,female:true,save:{x:-125.22,y:-66.38,yaw:.004,hour:10.59},draw(t,p){
   if(keyAt(t,film.hz,.258))s.setVehicle('cycle')
   p.y=t>2.58&&t<8.51?1:0;p.brake=t>=8.51&&t<9.77
   look(t,2.71,5.41,1.317,-.056);look(t,5.417,8.9,-.734,.03)
   if(keyAt(t,film.hz,9.9))s.key('KeyE')
 }},
 dining:{i:16,h:12.23,style:0,alt:2,outfit:6,warm:.53,end:6.12,events:[[.53,'KeyE']],prepare(){
    for(let j=0;j<60;j++)s.tick(1/60,keysOff)
    const d=b=>Math.hypot(b.x-s.player.x,b.y-s.player.y)
    const chairs=s.ground.indoor.filter(a=>a.eat&&!a.edge&&!a.taken&&Math.abs(a.z-s.player.z)<.7&&d(a)>5.7&&d(a)<14).sort((a,b)=>d(a)-d(b))
    for(let b of chairs){
     const q=s.exitAt(b)
     if(!q)continue
     s.player.put(q,b.yaw);s.cam.reset(b.yaw,-.17)
     if(s.find()?.target?.eat)break
    }
    s.cam.zoom=.81
  },draw(t,p){
   look(t,1.13,5.91,2.205,-.086)
 }},
 dawn:{i:24,h:7.19,hud:false,warm:1.02,end:7.7,titles:'intro',draw(t,p){
   p.x=-.563;p.y=.357;p.up=.205;look(t,0,7.72,.248,-.091)
 }},
 morning:{i:0,h:7.53,alt:2,outfit:0,warm:.93,end:4.43,events:[[.619,'KeyE']],draw(t,p){
   p.y=t>3.14?.67:0
 }},
 avenue:{i:1,h:7.598,warm:1.51,end:12.2,alt:2,events:[[2.81,'KeyB'],[7.79,'KeyV']],draw(t,p){
   p.y=1
   p.x=t>4.516&&t<4.876?.634:t>5.013&&t<5.366?-.642:0
 }},
 bridge:{i:6,h:7.723,warm:.885,end:8.31,female:true,alt:1,outfit:5,events:[[3.17,'KeyB']],draw(t,p){
   p.y=1;p.fast=t>1.79
   look(t,3.13,5.47,.449,-.018)
 }},
 lecture:{i:15,h:8.273,warm:.872,end:6.2,style:0,alt:1,outfit:5,female:true,events:[[.57,'KeyE'],[3.077,'KeyV']],draw(t,p){
   look(t,1.65,2.8,.219,-.046)
   look(t,3.65,5.978,-.178,.181)
 }},
 library:{i:0,h:9.86,alt:3,warm:1.4,end:16.8,draw(t,p){
   p.y=t>.28&&t<15.72?1:0;p.walk=t<1.37;p.fast=t>2.63&&t<11.66
   look(t,15.39,16.83,.457,-.108)
 }},
 reading:{i:8,h:10.22,warm:.6,end:6.68,female:true,style:1,bag:false,alt:1,outfit:4,events:[[1.94,'KeyE']],prepare(){
   for(let j=0;j<462;j++)s.tick(1/60,{...keysOff,y:1})
 },before(t,p){p.y=1},draw(t,p){
   p.y=t<.72?1:0
   look(t,2.986,6.513,1.42,.112)
 }},
 vault:{i:0,h:11.11,warm:.41,end:3.93,style:3,outfit:2,save:{x:-184.11,y:226.0025,yaw:2.2143,hour:11.11},
   draw(t,p){
    p.y=1
    const a=s.ground.props[0],q=s.player
    if(!this.vaulted&&Math.hypot(a.x-q.x,a.y-q.y)<.858){s.key('Space',p);this.vaulted=true}
    if(t>2.71)p.fast=true
   }},
 lunch:{i:9,h:12.08,warm:1.197,end:6.36,prepare(){s.cam.orbit(-.638,0)},draw(t,p){
   look(t,.56,4.97,.663,-.031);p.walk=true
   p.y=t>1.03?.804:0
 }},
 canteen:{i:16,h:12.18,style:0,alt:2,outfit:6,warm:1.469,end:5.94,events:[[.38,'KeyE']],draw(t,p){
   look(t,1.41,5.85,2.49,.07)
 }},
 statue:{i:23,h:14.316,hud:false,warm:.49,end:5.2,female:true,style:4,outfit:3,prepare(){s.cam.zoom=.89},draw(t,p){
   p.walk=true;p.y=t<4.73?.81:0;look(t,.09,4.77,-.081,-.18)
 }},
 history:{i:22,h:14.42,warm:.735,end:6.4,female:true,style:4,outfit:3,prepare(){s.key('KeyV')},draw(t,p){
   p.y=t<2.967?1:0;look(t,3.14,5.91,.806,.055)
 }},
 fossil:{i:17,h:14.55,hud:false,warm:.65,end:4.63,prepare(){s.key('KeyV')},draw(t,p){
   p.walk=true;p.y=t<2.93?.705:0;look(t,.02,4.51,.379,-.453)
 }},
 shower:{i:9,h:15.16,warm:1.49,hud:false,end:4.41,weather:'rain',female:true,style:5,alt:3,prepare(){s.cam.orbit(-.817,0)},draw(t,p){
   p.walk=true;p.y=.691;look(t,.03,4.26,.783,-.012)
 }},
 raincar:{i:4,h:15.38,warm:1.135,end:11.21,weather:'rain',events:[[.47,'KeyL'],[4.46,'KeyV']],draw(t,p){
   p.y=t<9.397?1:0;p.brake=t>9.46
   look(t,7.78,9.859,-.239,-.029)
 }},
 run:{i:5,h:16.74,warm:2.229,end:8.16,style:2,outfit:2,bag:false,female:true,alt:1,draw(t,p){
   if(!this.heading)this.heading=s.cam.yaw
   look(t,2.4,7.44,1.58,-.073)
   const d=s.cam.yaw-this.heading
   p.x=-Math.sin(d);p.y=Math.cos(d);p.fast=t>1.913;p.walk=t<.807
 }},
 court:{i:21,h:16.91,warm:.232,end:6.1,style:6,outfit:3,bag:false,events:[[.44,'KeyE'],[2.59,'KeyE']],draw(){}},
 dusk:{i:2,h:17.18,warm:1.232,end:11.376,female:true,alt:1,outfit:9,events:[[2.36,'KeyB']],draw(t,p){
   p.y=1
   look(t,5.613,8.732,-.961,-.032)
 }},
 shore:{i:13,h:17.393,hud:false,warm:1.333,autumn:1,end:6.602,draw(t,p){
   p.walk=true;p.y=t<2.87?.74:0;look(t,.15,6.57,.77,-.057)
 }},
 sunset:{i:0,h:17.235,hud:false,warm:.252,end:8.45,autumn:0,timeRate:761,prepare(){
   s.cam.fly();s.cam.flyPos=[52,32,7];s.cam.flyFov=44;s.cam.yaw=Math.atan2(-176,84);s.cam.pitch=.067
 },draw(t,p){p.walk=true;p.x=.48;p.up=.23;look(t,0,8.47,-.036,-.026)}},
 evening:{i:0,h:17.272,hud:false,warm:.184,end:6.811,autumn:1,timeRate:1258,prepare(){
   s.cam.fly();s.cam.flyPos=[52,32,8];s.cam.flyFov=39;s.cam.yaw=Math.atan2(-176,84);s.cam.pitch=.035
 },draw(t,p){p.walk=true;p.x=.389;look(t,0,6.82,-.043,-.012)}},
 coach:{i:3,h:19.82,warm:1.534,end:19.134,events:[[.61,'KeyE'],[12.696,'KeyV']],draw(t,p){
   p.orbitX=(ramp(t,6.33,6.93)-ramp(t,8.13,8.74))*.283
 }},
 driver:{i:3,h:20.03,warm:1.342,end:12.63,events:[[.33,'KeyF'],[6.177,'KeyV']],draw(t,p){
   p.y=t>4.077&&t<11.1?.821:0;p.brake=t>11.3
 }},
 final:{i:0,h:20.289,hud:false,warm:.51,end:7.339,titles:'outro',prepare(){
   s.cam.fly();s.cam.flyPos=[52,32,8];s.cam.flyFov=41;s.cam.yaw=Math.atan2(-177,83);s.cam.pitch=.031
 },draw(t,p){p.walk=true;p.x=-.429;p.up=.141;look(t,.02,7.34,.094,-.018)}}
}
function pack(array){
 let q=''
 for(let j=0;j<array.length;j+=24576)q+=String.fromCharCode(...array.subarray(j,j+24576))
 return btoa(q)
}
const rad=Math.PI/180,first={female:false,style:0,bag:true,glasses:false,alt:0,outfit:0,weather:'sun',timeRate:6,autumn:0,density:1}
async function start(name,hz,width,height,record,opts={}){
 const d=Object.assign({hz},defs[name],opts)
 if(d.i==null)throw Error('Unknown take '+name)
 game.recording=true
 const f=window.film={name,hz,width,height,d,frames:Math.round(hz*d.end),timeline:[],events:[],images:{},record,stderr:null,peakActors:0,vault:false}
 Object.assign(game.options,first)
 for(let k in first)if(k in d)game.options[k]=d[k]
 s.style();s.weather=game.options.weather
 game.enter(d.i,d.save||null)
 if(d.h!=null)s.timeOfDay(d.h)
 s.options.timeRate=d.timeRate??6
 if(d.prepare)d.prepare()
 s.life.jump(s);s.traffic.queryAround(s.focus)
 s.rain=s.weather==='rain'?1:0
 s.message=(message)=>f.events.push([f.i,message])
 hud.visible=d.hud!==false;hud.hintTime=0
 const tick=1/hz,pl={...keysOff}
 for(let j=0;j<Math.round((d.warm||.33)*hz);j++){
  let t=(j-Math.round((d.warm||.33)*hz))*tick
  const k={...keysOff}
  if(d.before)d.before(t,k)
  s.tick(tick,k)
 }
 f.start=s.time;f.i=0
 if(d.ready)d.ready()
 game.menu.instant=true;game.render(0,keysOff,false)
 if(record){
  const cfg={codec:'avc1.64002a',avc:{format:'annexb'},width,height,framerate:hz,bitrate:d.bitrate||38000000,latencyMode:'realtime',hardwareAcceleration:'no-preference'}
  const supported=await VideoEncoder.isConfigSupported(cfg).catch(()=>null)
  if(!supported?.supported)throw Error('H.264 WebCodecs unavailable at '+width+'×'+height)
  const pix=f.pix=document.createElement('canvas')
  pix.width=width;pix.height=height
  f.ctx=pix.getContext('2d',{alpha:false})
  f.ctx.imageSmoothingEnabled=true;f.ctx.imageSmoothingQuality='high'
  f.chunks=[];f.next=0
  const encoder=f.encoder=new VideoEncoder({error:e=>{f.stderr=e.toString()},output:c=>{
   if(Math.abs(c.timestamp-Math.round(1e6*f.next/hz))>4)f.stderr='missing or out-of-order frame '+f.next+' at '+c.timestamp
   const copy=new Uint8Array(c.byteLength);c.copyTo(copy)
   f.chunks.push(copy);f.next++
  }})
  encoder.configure(cfg)
  const ctx=f.audio=new OfflineAudioContext(2,Math.round(f.frames*48000/hz),48000)
  game.sound=f.sound=new Soundscape(s,ctx)
  f.sound.vol=.845
  await f.sound.enable()
  f.sound.update(s.cam.frame,0)
 }
 f.inputs=[]
 return [name,hz,f.frames,e.canvas.width,e.canvas.height,game.options.quality,typeof VideoEncoder,f.sound?.ready]
}
const tick=()=>{
 const f=film,d=f.d,h=f.hz,j=f.i,t=j/h
 if(f.sound)f.sound.tick=t
 const p={...keysOff}
 for(let [t0,key]of d.events||[])if(j===Math.round(h*t0))s.key(key,p)
 if(d.draw)d.draw(t,p)
 game.render(1/h,p)
 f.peakActors=Math.max(f.peakActors,cast.count||0)
 if(s.player.hurdle)f.vault=true
 if(!Number.isFinite(s.focus.x+s.focus.y+s.focus.z+s.cam.frame.fov))throw Error('Invalid transform')
 if(j%Math.max(1,Math.round(h/4))===0){
  let round=n=>Math.round(n*1000)/1000
  f.timeline.push([round(t),s.mode,round(s.focus.x),round(s.focus.y),round(s.focus.z),round(s.focus.speed||0),round(s.cam.actual),round(s.cam.frame.yaw),cast.count,cast.fleet,s.nearest?.text||'',+s.cam.hiddenPlayer,round(s.cam.frame.pitch),+!!s.vehicle?.impact])
 }
 f.i++
}
function credits(f,i){
 const g=f.ctx,t=i/f.hz,end=f.frames/f.hz
 const intro=f.d.titles==='intro',W=1920,H=1080
 const a=ramp(t,.09,1.22)*(1-ramp(t,end-1.51,end-.16))
 if(a<=0)return
 g.save()
 g.scale(f.width/W,f.height/H)
 const x=140,y=intro?823:728
 const shade=g.createRadialGradient(x,y,120,x,y,1035)
 shade.addColorStop(0,'rgba(8,23,23,.48)')
 shade.addColorStop(.62,'rgba(3,17,20,.23)')
 shade.addColorStop(1,'rgba(1,8,9,0)')
 g.globalAlpha=a;g.fillStyle=shade;g.fillRect(0,0,W,H)
 g.translate(x,y+(1-ramp(t,.09,1.5))*15)
 g.fillStyle='#faf8ec';g.shadowColor='rgba(5,15,14,.36)';g.shadowBlur=14
 const characters=(str,space)=>{
   let x=0
   for(const char of str){g.fillText(char,x,0);x+=g.measureText(char).width+space}
 }
 g.font='400 139px "STXingkai","华文行楷","STKaiti","KaiTi",serif'
 characters('南湖有风',13)
 g.fillStyle='#f1dba2';g.fillRect(10,61,69,2)
 g.translate(105,70)
 g.fillStyle='#fff9e6';g.font='500 26px "Microsoft YaHei",sans-serif'
 characters(intro?'中国矿业大学　南湖校区':'校园自由漫游　·　实机演示',5)
 g.restore()
}
async function draw(n,still=false){
 const f=film,h=f.hz
 for(let k=0;k<n&&f.i<f.frames;k++){
  let i=f.i
  tick()
  if(f.record){
   const ctx=f.ctx
   ctx.drawImage(e.canvas,0,0,f.width,f.height)
   if(hud.visible)ctx.drawImage(hud.canvas,0,0,f.width,f.height)
   if(i===Math.floor(f.frames*.207)||i===Math.floor(f.frames*.526)||i===Math.floor(f.frames*.837))
    f.images[i]=f.pix.toDataURL('image/jpeg',.982).split(',')[1]
   if(f.d.titles)credits(f,i)
   const frame=new VideoFrame(f.pix,{timestamp:Math.round(i*1e6/h),duration:Math.round((i+1)*1e6/h)-Math.round(i*1e6/h)})
   f.encoder.encode(frame,{keyFrame:i%(h*2)===0})
   frame.close()
   if(f.encoder.encodeQueueSize>6)await f.encoder.flush()
   if(f.stderr)throw Error(f.stderr)
  }
 }
 if(!f.record)return still?game.composite(true).toDataURL('image/jpeg',.965).split(',')[1]:f.i
 await f.encoder.flush()
 if(f.stderr)throw Error(f.stderr)
 const bin=new Uint8Array(f.chunks.reduce((a,b)=>a+b.length,0))
 let at=0
 for(let chunk of f.chunks){bin.set(chunk,at);at+=chunk.length}
 f.chunks.length=0
 return [f.next,pack(bin)]
}
async function end(){
 const f=film
 let snd=''
 if(f.record){
  if(f.next!==f.frames)throw Error('Encoded '+f.next+' of '+f.frames)
  f.encoder.close()
  const data=await f.audio.startRendering()
  const arr=new Float32Array(data.length*2)
  for(let c=0;c<2;c++){
   let raw=data.getChannelData(c)
   for(let i=0;i<raw.length;i++)arr[i*2+c]=raw[i]
  }
  snd=pack(new Uint8Array(arr.buffer))
 }
 return {events:f.events,timeline:f.timeline,audio:snd,frames:f.frames,hz:f.hz,gl:e.r.getContext().getError(),peakActors:f.peakActors,vault:f.vault,shots:s.sports?.training.map(c=>c.stats),images:f.images}
}
Object.assign(window,{shoot:{start,draw,end,defs}})
})()

