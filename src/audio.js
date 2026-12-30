import {fromBase64} from '../campus/data.js'
import {sat,sq,abs,hypot,min,max,cos,sin,smooth,rand,clamp,mix} from './kit.js'
// Keep the rustle of the trees below the birds and the detail of the pedals.
const travelWindGain=.36
let cues=null,buffers=null
const script=(path,key)=>new Promise((ok,fail)=>{
 let node=document.createElement('script')
 node.src=new URL(path,document.baseURI)
 node.onload=()=>{const packs=globalThis[key];delete globalThis[key];node.remove();ok(packs)}
 node.onerror=()=>{node.remove();fail(Error('声音文件缺失 '+path))}
 document.head.appendChild(node)
})
export async function landscape(){
 return cues||(cues=Promise.all([script('assets/water.js','__nanhuSound'),script('assets/foley.js','NanhuFoley')]).then(async ([[map,day,water,room,night],sounds])=>{
   let stream=new Blob([fromBase64(map)]).stream().pipeThrough(new DecompressionStream('gzip'))
   const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
   return {map:bytes,sounds:{day,night,water,room,...sounds}}
 }))
}
export function surroundings(mask,g,x,y,z){
 const ix=Math.floor(x*.5)+512,iy=Math.floor(y*.5)+512,j=(iy*1024+ix)*2
 const h=z-g.nav.ground(x,y)
 if(mask&&ix>=0&&iy>=0&&ix<1024&&iy<1024){
  const inside=mask[j+1]>0&&h<mask[j+1]
  return {room:inside?.953:0,water:(inside?0:mask[j]/255)*sat((36-h)/26),height:h}
 }
 return {room:0,water:0,height:h}
}
async function decode(ctx){
 const {map,sounds}=await landscape()
 buffers??=Promise.all(Object.entries(sounds).map(async ([key,pack])=>[key,await ctx.decodeAudioData(fromBase64(pack).buffer)])).then(Object.fromEntries)
 return {map,sounds:await buffers}
}
const command=(p,v,t,d)=>{if(Number.isFinite(v))p.setTargetAtTime(v,t,d)}
// All sources are routed through this one graph, including offline playbacks.
// Distances are metres. Stereo placement is relative to the listener's head.
export class Soundscape{
 constructor(s,context=null){
  this.s=s;this.ctx=context;this.offline=context!=null
  this.ready=false;this.enabled=false;this.tick=0;this.prev=-1;this.next=0
  this.vol=s.options.volume??.66;this.layers={};this.lastFoot=-1;this.random=rand(19098)
  this.vehicles=[null,null,null,null]
  this.pose={x:0,y:0,z:0,yaw:0}
  this.stepCount=0
 }
 get now(){return this.offline?this.tick:this.ctx?.currentTime||0}
 // On Windows the first output-device enumeration can block for several
 // hundred milliseconds. Do it during loading, with no audio nodes or
 // sources. Browsers that require a gesture retry in enable() as before.
 primeOutput(){
  if(this.ctx||this.offline||!this.vol)return
  try{
   this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
   if(this.ctx.state==='running')this.ctx.suspend().catch(()=>{})
  }catch{}
 }
 async prepare(){
  const ctx=this.ctx||(this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}))
  this.reverb=ctx.createDelay(.29);this.reverb.delayTime.value=.052
  this.reflections=ctx.createGain();this.reflections.gain.value=.095
  this.reverb.connect(this.reflections)
  const compressor=this.limiter=ctx.createDynamicsCompressor()
  compressor.threshold.value=-11;compressor.knee.value=15;compressor.ratio.value=5
  compressor.attack.value=.006;compressor.release.value=.217
  this.master=ctx.createGain();this.master.gain.value=0
  this.master.connect(compressor);compressor.connect(ctx.destination)
  this.reflections.connect(this.master)
  this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const samples=this.noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=(this.random()-.5)*2
  const {map,sounds}=await decode(ctx)
  this.map=map;this.bank=sounds
  for(let k of ['day','night','water','room','rain','tyre','bus','school','school2','pass0','pass1','pass2','pass3','tyres0','tyres1','wind']){
   const name=k.startsWith('school')?'school':k.startsWith('pass')?'bus':k.startsWith('tyre')?'tyre':k
   const voice=this.channel()
   let source=ctx.createBufferSource()
   source.buffer=name==='wind'?this.noise:sounds[name]
   source.loop=true
   if(k==='wind'){
    const low=this.windFilter=ctx.createBiquadFilter()
    low.type='lowpass';low.frequency.value=400;low.Q.value=.43
    source.connect(low);low.connect(voice.g)
   }else if(k==='day'||k==='night'){
    // The outdoor loops contain steady wind even when the listener is still.
    // Shape those two recordings once, before the distance and shelter gains.
    const breeze=ctx.createBiquadFilter()
    breeze.type='lowshelf';breeze.frequency.value=1020
    breeze.gain.value=k==='day'?-6.5:-5.5
    source.connect(breeze);breeze.connect(voice.g)
   }else source.connect(voice.g)
   source.start(this.now,/pass|tyre|school/.test(k)?this.random()*source.buffer.duration:0)
   this.layers[k]={...voice,source}
  }
  this.ready=true
  this.volume(this.vol)
 }
 async enable(){
  this.enabled=true
  if(!this.pending)this.pending=this.prepare()
  if(!this.offline)await this.ctx.resume()
  await this.pending
  if(this.enabled)this.volume(this.vol)
  return this
 }
 pause(){
  this.enabled=false
  if(this.ready)this.volume(this.vol)
  if(this.ctx&&!this.offline)setTimeout(()=>{if(!this.enabled)this.ctx.suspend().catch(()=>{})},350)
 }
 volume(n){
  this.vol=clamp(Number(n)||0,0,1)
  if(this.master)command(this.master.gain,this.enabled?this.vol:0,this.now,.061)
 }
 channel(){
  const g=this.ctx.createGain(),pan=this.ctx.createStereoPanner()
  g.gain.value=0;g.connect(pan);pan.connect(this.master)
  return {g,pan}
 }
 mix(k,volume,where=0,rate=1,slew=.26){
  let a=this.layers[k]
  const t=this.now
  command(a.g.gain,min(volume,1.63),t,slew);command(a.pan.pan,clamp(where,-1,1),t,slew)
  command(a.source.playbackRate,clamp(rate,.31,2.4),t,slew)
 }
 space(q){
  if(!q)return {d:0,pan:0,gain:1}
  const p=this.pose,x=q.x-p.x,y=q.y-p.y,z=(q.z||0)-p.z+.86
  const d=hypot(x,y,z),side=x*cos(p.yaw)-y*sin(p.yaw)
  return {d,pan:clamp(side/(d+.21),-.95,.95),gain:1/(1+sq(d/5.7))}
 }
 one(k,volume,pan=0,rate=1,delay=0){
  if(!this.ready||!this.bank[k]||volume<.0004)return
  const ctx=this.ctx,b=ctx.createBufferSource(),v=this.channel(),t=this.now+delay
  b.buffer=this.bank[k];b.playbackRate.value=rate
  v.g.gain.value=volume;v.pan.pan.value=pan
  b.connect(v.g);v.pan.connect(this.reverb);b.start(t)
 }
 tone(hz,to,level,duration,pan=0,wave='sine',offset=0){
  if(!this.ready)return
  const ctx=this.ctx,o=ctx.createOscillator(),v=this.channel(),t=this.now+offset
  v.pan.pan.value=pan;o.type=wave
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(to,t+duration)
  v.g.gain.setValueAtTime(.00001,t);v.g.gain.exponentialRampToValueAtTime(max(.0001,level),t+.009)
  v.g.gain.exponentialRampToValueAtTime(.00001,t+duration)
  o.connect(v.g);v.pan.connect(this.reverb);o.start(t);o.stop(t+duration+.02)
 }
 play(key,q,value){
  if(!this.ready||!this.enabled||!this.vol)return
  const {d,pan,gain}=this.space(q)
  const self=q===this.s.vehicle||q===this.s.player
  if(d>44&&!self)return
  const v=self?1:gain,p=self?0:pan
  switch(key){
   case 'step':{
    const i=(this.random()*8|0)
    this.lastFoot=i>=this.lastFoot?i+1:i
    const k=clamp(this.lastFoot,0,8)
    this.one('step'+k,.416+min(.117,value*.028),++this.stepCount%2?.118:-.118,.948+this.random()*.107+smooth(2.5,6,value)*.092)
    break
   }
   case 'dribble':{
    const hit=sat(value/5)*v
    this.tone(154,85,hit*.334,.223,p)
    this.tone(290,193,hit*.177,.141,p,'triangle')
    this.one('step8',.132*hit,p,1.47)
    break
   }
   case 'rim':
    this.tone(343,218,.197*v,.167,p,'triangle')
    this.tone(891,739,.052*v,.281,p)
    this.one('step2',.143*v,p,1.21);break
   case 'net':this.one('step7',.186*v,p,1.146);break
   case 'ball':{
    const impact=clamp(value*.136,.066,1)*v
    this.tone(163,63,impact*.36,.196,p)
    this.tone(492,175,impact*.084,.091,p,'triangle')
    this.one('step5',.25*impact,p,.83+this.random()*.21)
    break
   }
   case 'land':this.one('step8',.719,0,.74);this.one('step2',.423,.072,.88,.073);break
   case 'mount':this.one('step4',.32,0,.683);this.one('step0',.27,.114,.879,.22);break
   case 'jump':case 'vault':case 'cloth':this.one('step6',.38,0,.87);break
   case 'bell':
    for(let i of [0,.134])for(let [hz,vol,span] of [[1386,.068,1.29],[2162,.048,.91],[3527,.037,.396],[4213,.013,.76]]){
     this.tone(hz,hz*.999,v*vol*.618,span*.87,p,'sine',i)
    }
    break
   case 'horn':this.tone(393,391,.164,.47,p,'triangle');this.tone(492,488,.115,.44,p,'triangle',.015);break
   case 'arrive':this.one('open',.52*v,p,1.57,.084)
    if(!self)break
   case 'chime':this.tone(915,915,.066,.57,p);this.tone(682,681,.051,.78,p,'sine',.21);break
   case 'door':
    if(q?.type==='bus'&&q.traffic){this.one('step3',.34,0,.91);break}
    this.one('open',.29*v,p,1.91)
    break
   case 'close':this.one('close',v*.58,p,1.42);break
   case 'hit':this.one('step8',min(.8,.33+value*.044),0,.61);this.tone(101,38,.104,.38);break
   case 'yield':this.one('step4',.24,.7,.64);break
  }
 }
 update(c,time){
  if(!this.ready||!this.enabled)return
  const s=this.s,g=s.ground,v=s.vehicle
  if(this.offline&&Number.isFinite(time))this.tick=time
  const dt=this.now-this.prev
  if(dt<.052)return
  this.prev=this.now
  const p=this.pose
  p.x=c.pos[0];p.y=c.pos[1];p.z=c.pos[2];p.yaw=c.yaw
  let {room,water,height}=surroundings(this.map,g,p.x,p.y,p.z)
  const cabin=v&&!v.bike&&(s.cam.first||s.cam.pov===2)&&!s.cam.flying
  const night=max(smooth(18,19.14,s.hour),smooth(6.14,5.04,s.hour))
  const h=1-smooth(8,227,height)*.913,air=h*(cabin?.42:1)
  this.mix('day',.64*air*(1-room)*(1-night)*(.97-.5*water)*(1-s.rain*.76))
  this.mix('night',.714*air*night*(1-room))
  this.mix('room',room*1.29)
  this.mix('water',air*water*.84)
  this.mix('rain',s.rain*air*(1-.8*room)*1.48)
  command(this.reflections.gain,.042+room*.197+(cabin?.11:0),this.now,.38)
  // Nearby voices cluster around actual groups. No crowd tape in an empty room.
  let weight=0,sides=0,n=0,other=null,best=25
  for(const a of s.people){
   const d=sq(a.x-p.x)+sq(a.y-p.y)+sq(a.z-p.z+1.3)*2.75
   if(d>807||a.study)continue
   const b=this.space(a),volume=(a.talk?1.74:a.sit?.31:.627)*b.gain
   weight+=volume;sides+=b.pan*volume
   if(d<best&&a.speed>.92){other=b;best=d}
  }
  const level=sat((1-Math.exp(-weight*.378)))*(room>.5?.177:.31)*(cabin?.325:1)
  this.mix('school',level,sides/max(.2,weight)*.75,1.003)
  this.mix('school2',level*.515,-sides/max(.2,weight)*.45,.913)
  if(other&&this.now>this.next){
   this.one('step'+(this.random()*8|0),.132*other.gain,other.pan,.885+this.random()*.19)
   this.next=this.now+.234+this.random()*.231
  }
  const speed=v&&!s.cam.flying?abs(v.speed):0
  const bicycle=v?.bike&&v.type!=='ebike',electric=v?.type==='ebike'
  this.mix('bus',(bicycle?.032:electric?.123:cabin?.65:.492)*smooth(0,5,speed),0,.644+.047*speed,.116)
  this.mix('tyre',(bicycle?.423:electric?.116:.042)*smooth(.13,3.8,speed),-.082,.44+.096*speed,.132)
  const wind=mix(.009,.295,smooth(1,11,speed))*(cabin?.18:1)*(1-.84*room)
  this.mix('wind',wind*travelWindGain,0,1,.194)
  command(this.windFilter.frequency,235+speed*19,this.now,.219)
  let pass=[],cycles=[]
  for(const q of s.traffic.near){
   if(!q.traffic||q===v||q.speed<.1||sq(q.x-p.x)+sq(q.y-p.y)>1100)continue
   const m=this.space(q);m.actor=q
   if(q.bike)cycles.push(m)
   else pass.push(m)
  }
  for(const [list,prefix,total]of [[pass,'pass',4],[cycles,'tyres',2]]){
   list.sort((a,b)=>a.d-b.d)
   for(let i=0;i<total;i++){
    const k=prefix+i,b=list[i]
    if(!b){this.mix(k,0);continue}
    const q=b.actor,speed=q.speed
    const level=q.type==='bus'?.53:q.bike?.236:.39
    const facing=(q.x-p.x)*sin(q.yaw)+(q.y-p.y)*cos(q.yaw)
    this.mix(k,b.gain*level*air*(1-room*.76)*smooth(.108,3,speed),b.pan,(q.bike?.5:.66)+speed*.061-clamp(facing/12,-1,1)*.091,.096)
   }
  }
 }
}
