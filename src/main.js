import {loadWorld,pause} from '../campus/data.js'
import {finishLandmarks,finishSiteLights} from './landmarks.js'
import {loadPeople} from './people.js'
import {warmHero} from './hero.js'
import {FramePacing} from './framePacing.js'
import {GameView,loadHero} from './dynamic.js'
import {Life} from './life.js'
import {AssetResidency} from './streaming.js'
import {CampusGame,spots,keysOff} from './simulation.js'
import {Cast} from './cast.js'
import {Weather} from './weather.js'
import {Soundscape,landscape} from './audio.js'
import {HUD} from './hud.js'
import {Menu,$,titleShot} from './menu.js'
import {Pad} from './input.js'
import {sin,cos,abs,atan2,sqrt,sq,hypot,PI,TAU,clamp,min,max} from './kit.js'
const parameters=new URLSearchParams(location.search)
const qa=parameters.has('qa')
const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<1150
const defaults={quality:touch?0:1,density:touch?.65:1,volume:.67,weather:'sun',autumn:0,sensitivity:1,timeRate:6,female:false,maleFace:0,femaleFace:0,bag:true,alt:false,glasses:false,style:0,outfit:0,fps:false,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches}
const saveKey='nanhu.game.1'
const clampQuality=q=>[0,1,2].includes(Number(q))?Number(q):defaults.quality
function read(){
 if(qa)return {}
 try{
  return JSON.parse(localStorage.getItem(saveKey)||'{}')||{}
 }catch{return {}}
}
function progress(v,t){
 $('loadingText').textContent=t
 const n=Math.floor(v*100)+'%'
 $('loadingNum').textContent=n;$('bar').firstElementChild.style.width=n
}
function failure(e){
 const error=String(e?.stack||e||'载入异常')
 window.failed=error;console.error(error)
 $('why').textContent=(error.includes('WebGL')?'请使用支持 WebGL 2 的浏览器，开启硬件加速后重试。':'请确认 index.html 和 assets 文件夹保存在同一目录。')+'\n\n'+error.slice(0,256)
 $('problem').showModal()
}
const gameTime=()=>performance.now()*.001
const snooze=t=>new Promise(resolve=>setTimeout(resolve,t))
const frame=()=>new Promise(requestAnimationFrame)
export class Game{
 constructor(record,options){
  this.e=new GameView($('world'),touch&&!parameters.has('full'))
  this.options=options;this.touch=touch
  this.saved=record?.saved&&Number.isFinite(record.saved.x+record.saved.y+record.saved.z+record.saved.yaw+record.saved.hour)?record.saved:null
  this.paused=true;this.touch=touch;this.busy=false;this.recording=false
  this.manual=qa&&parameters.has('manual')
  this.tick=0;this.last=-1;this.lastStore=-100;this.menuTime=0
  this.frames=0;this.fpst=0;this.snapshot=false;this.frameStats=[];this.rendered=0
  this.pacing=new FramePacing(this.e)
  this.loop=this.loop.bind(this)
 }
 async load(){
  const e=this.e
  e.warmGarden=this.manual||!!(this.saved&&hypot(this.saved.x-48,this.saved.y+461)<395)
  progress(.02,'准备树影和湖面')
  const [data,people,,scene]=await Promise.all([loadWorld(progress,e.lite),Promise.all([loadPeople(),loadHero({},this.options)]).then(([people,hero])=>Object.assign(people,hero)),e.prime(true),landscape().catch(err=>{this.audioProblem=String(err);return {map:null}})])
  await finishLandmarks(data,e.lite)
  this.data=data
  progress(.88,'整理校园道路与人流');await pause()
  const s=this.s=new CampusGame(data,this.options,Life)
  s.weather=this.options.weather
  e.connect(data);finishSiteLights(data);e.addActors(people)
  if(!qa||!parameters.has('keepBuffers'))e.streaming=new AssetResidency(e,data,people)
  s.mask=scene.map
  this.weather=new Weather(e,scene.map)
  e.setQuality(this.options.quality)
  this.cast=new Cast(e);this.sound=new Soundscape(s)
  if(!this.touch&&!this.manual)this.sound.primeOutput()
  s.event=(...args)=>this.sound.play(...args)
  s.message=(...args)=>this.notify(...args)
  this.hud=new HUD($('hud'),data);this.hud.resize()
  this.menu=new Menu(this);this.pad=new Pad(this)
  this.setTouch(this.touch)
  progress(.937,'准备光照与人物');await pause()
  window.addEventListener('resize',()=>{
   if(this.resizeQueued)return
   this.resizeQueued=true
   requestAnimationFrame(()=>{
    this.resizeQueued=false;e.resize();this.hud.resize();this.menu.changed=true
    if(this.manual)this.render(.016)
   })
  })
  window.addEventListener('pagehide',()=>this.savePosition())
  e.canvas.addEventListener('webglcontextlost',ev=>{
   ev.preventDefault();this.savePosition()
   failure(Error('WebGL 绘图设备已重置，进度已经保存在本机。'))
  })
  // The very first scene is also an opportunity to upload the active body,
  // vehicle, window and pedestrian shaders before the player presses W.
  const c=s.cam.frame
  this.weather.sync(s,c,true);this.cast.draw(s,c);e.draw(c,s.time)
  warmHero(this.cast.sys,s.costume,true)
  if(!this.touch){
   // Warm the fitting view once, under the loading cover. Do not open
   // the actual menu or commit any changes to the player's appearance.
   this.menu.section='character';this.menu.appearanceAt=0
   this.renderMenu(0)
   this.menu.section='';this.menu.changed=true
  }
  progress(.99,'镜湖边见');await frame()
  this.renderMenu(.01)
  progress(1,'已就绪')
  document.body.classList.remove('waiting')
  this.ready=true
  if(qa){
   Object.assign(window,{game:this,s,e,cast:this.cast,hud:this.hud,spots,keysOff,Soundscape})
   if(parameters.has('start')){
    this.enter(Number(parameters.get('start'))||0)
    this.render(1/60)
   }
  }
  window.ready=true
  this.last=gameTime();this.fpst=this.last
  if(!this.manual)requestAnimationFrame(this.loop)
 }
 store(){
  if(qa)return
  try{localStorage.setItem(saveKey,JSON.stringify({options:this.options,saved:this.saved}))}catch{}
 }
 savePosition(){
  if(this.menu?.title||this.s?.transition||!this.s)return
  this.saved=this.s.save();this.store();this.lastStore=this.s.time
 }
 notify(text,seconds=1.96){
  if(!this.hud.visible&&!this.paused)return
  clearTimeout(this.notice)
  $('prompt').textContent=text
  $('prompt').classList.add('show')
  this.notice=setTimeout(()=>$('prompt').classList.remove('show'),1000*seconds)
 }
 setTouch(b){
  this.hud.touch=this.touch=this.s.mobile=b
  $('touch').hidden=!b||this.paused||!this.hud.visible
  this.menu.legend()
 }
 startAudio(){
  if(this.options.volume===0&&!this.sound.ready)return
  this.sound.enable().catch(e=>{this.audioProblem=String(e);this.notify('声音未能开启，可在设置中重试')})
 }
 async begin(index,save=null){
  if(this.busy)return
  this.busy=true
  this.startAudio()
  this.pad.clear()
  $('veil').classList.add('on')
  this.pad.lock()
  try{
   if(!this.manual)await snooze(148)
   this.enter(index,save)
   this.render(.001)
  }finally{
   this.last=gameTime();this.busy=false
   $('veil').classList.remove('on')
  }
 }
 enter(index,save=null){
  clearTimeout(this.notice)
  $('prompt').classList.remove('show')
  const s=this.s
  this.menu.section='';this.menu.title=false
  this.hud.visible=true;this.hud.prev.x=-1e5
  this.menu.changed=false
  s.start(index,save)
  if(this.timeChosen&&!save){s.timeOfDay(this.selectHour);s.life?.jump(s);this.timeChosen=false}
  s.weather=this.options.weather
  this.menu.instant=true
  this.resume(false)
  this.hud.firstKeys=this.touch?null:s.cam.flying?'W A S D 移动　 Q / E 升降　 滚轮 变焦　 G 回到地面':s.vehicle?'W 加速　 A / D 转向　 空格 制动　 V 切换视角　 M 菜单':'W A S D 移动　 Shift 冲刺　 鼠标 看向四周　 M 菜单'
  this.hud.hintTime=s.time+(this.touch?0:6)
  this.savePosition()
 }
 resume(lock=true){
  this.menu.title=false
  this.pad.clear()
  this.paused=false;this.s.paused=false
  this.menu.section=''
  if(this.timeChosen)this.timeChosen=false
  this.menu.instant=true
  document.body.classList.remove('sub','opening','dressing')
  document.body.classList.add('playing')
  $('menu').inert=true
  this.e.canvas.focus({preventScroll:true})
  $('touch').hidden=!this.touch||!this.hud.visible
  this.last=gameTime()
  if(lock){this.pad.lock();this.startAudio()}
  this.store()
 }
 pause(unlock=true){
  if(this.paused)return
  this.pad.clear()
  this.savePosition()
  this.paused=true;this.s.paused=true;this.pad.lastPause=performance.now()
  this.menu.title=false;this.menu.home()
  $('prompt').classList.remove('show');$('touch').hidden=true
  this.sound.pause()
  this.hud.clear()
  if(unlock&&document.pointerLockElement)document.exitPointerLock()
  this.renderMenu(.01)
 }
 returnHome(){
  this.savePosition()
  this.menu.title=true;this.menu.home();this.menuTime=0
  this.s.start(0)
  document.body.classList.add('opening')
 }
 fullscreen(){
  try{
   if(document.fullscreenElement)document.exitFullscreen()
   else document.documentElement.requestFullscreen()?.catch(()=>this.notify('可使用 F11 切换全屏'))
  }catch{}
 }
 menuCam(){
  const menu=this.menu,s=this.s,aspect=this.e.eye.aspect
  if(menu.section==='character'){
   const p=this.data.cfg.views[12].pos
   const u=menu.approach,rotate=menu.rotation,f=s.costume.scale,vertical=aspect<=1
   const d=(3.37-2.40*u)*(vertical?1.84:1)*f
   const a=.28
   const avatar=this.avatar={...s.costume,x:p[0],y:p[1],z:p[2]-1.68,yaw:a+rotate,time:menu.spin,preview:true,holdLids:menu.spin-menu.appearanceAt<1.12,gaze:Math.sin(-rotate)*.18}
   const height=(.851+.745*u)*f,eye=(1.14+.488*u)*f
   const x=avatar.x+d*sin(a),y=avatar.y+d*cos(a)
   const fov=41-14.1*u,half=Math.tan(fov*PI/360)
   const offset=vertical?0:Math.atan(Math.min(1.82,aspect)*half*(innerHeight<561?.502:.392))
   return {pos:[x,y,avatar.z+eye],yaw:atan2(avatar.x-x,avatar.y-y)-offset,pitch:Math.atan2(height-eye,d)-(vertical?Math.atan(.54*half):0),fov}
  }
  if(menu.title)return titleShot(this.menuTime,aspect)
  return s.cam.frame
 }
 renderMenu(dt){
  const s=this.s,menu=this.menu
  this.menuTime+=dt
  menu.spin+=dt
  menu.approach+=(menu.faceView-menu.approach)*(this.options.reduce?1:1-Math.exp(-dt*12.24))
  const c=this.menuCam(),cost=menu.section==='character',title=menu.title
  const hour=s.hour,shadow=s.time
  if(cost)s.hour=14.75
  else if(title&&!this.timeChosen)s.hour=7.31
  this.e.u.portraitLight.value=cost?1:0
  if(title)s.time=21.05+this.menuTime
  this.weather.sync(s,c,menu.changed&&(!cost||!this.fittingScene))
  this.fittingScene=cost
  const a=s.character,hide=s.cam.hiddenPlayer
  if(cost){
   s.character=this.avatar;s.cam.hiddenPlayer=false
  }
  this.e.switchEye();this.cast.draw(s,c,title&&!cost)
  this.e.draw(c,s.time)
  if(cost)warmHero(this.cast.sys,this.avatar)
  if(cost){s.character=a;s.cam.hiddenPlayer=hide;s.hour=hour;this.e.u.portraitLight.value=0}
  if(title){s.time=shadow;s.hour=hour}
  menu.changed=false
 }
 render(dt,controls=this.pad.read(),advance=true){
  if(this.paused){this.renderMenu(dt);return}
  const s=this.s
  if(advance)s.tick(dt,controls)
  const c=s.cam.frame
  this.weather.sync(s,c,this.menu.instant)
  this.menu.instant=false
  this.e.switchEye(s);this.cast.draw(s,c)
  this.e.draw(c,s.time)
  this.rendered++
  this.hud.draw(s,c,s.time,this.manual||this.recording)
  this.sound.update(c)
  if(this.touch)this.pad.touchUI()
  if(this.snapshot){
   this.snapshot=false;this.photo()
  }
  if(s.time-this.lastStore>12)this.savePosition()
 }
 composite(hud=true){
  let canvas=this.composed??(this.composed=document.createElement('canvas'))
  const src=this.e.canvas
  if(canvas.width!==src.width||canvas.height!==src.height){
   canvas.width=src.width;canvas.height=src.height
  }
  let g=canvas.getContext('2d',{alpha:false})
  g.drawImage(src,0,0)
  if(hud)g.drawImage(this.hud.canvas,0,0,src.width,src.height)
  return canvas
 }
 photo(){
  const c=this.composite(false)
  c.toBlob(blob=>{
   if(!blob)return
   const a=document.createElement('a'),url=URL.createObjectURL(blob)
   a.download='南湖1909_'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';a.href=url;a.click()
   setTimeout(()=>URL.revokeObjectURL(url),5500)
   $('snap').classList.add('flash');setTimeout(()=>$('snap').classList.remove('flash'),360)
  },'image/png')
 }
 loop(ms){
  if(window.failed)return
  requestAnimationFrame(this.loop)
  if(this.busy||document.hidden){this.last=gameTime();return}
  const now=ms*.001,delta=now-this.last
  if(delta<0){this.last=now;return}
  if(this.paused){
   const phase=this.menu.title||this.menu.section==='character'
   if(!this.menu.changed&&(!phase||delta<.039))return
  }
  if(!this.paused&&this.pacing.defer(delta))return
  this.last=now
  const dt=clamp(delta,1/360,.092)
  try{
   if(qa&&!this.paused){
    this.frameStats.push([ms,delta*1000,this.s.focus.x,this.s.focus.y,this.cast.count,this.cast.fleet,this.e.r.info.render.calls,this.e.r.info.render.triangles])
    if(this.frameStats.length>30000)this.frameStats.splice(0,13000)
   }
   this.render(dt)
   if(!this.paused){
    this.pacing.submit(this.cast.count)
    this.frames++
    if(now-this.fpst>.613){this.hud.fps=Math.round(this.frames/(now-this.fpst));this.fpst=now;this.frames=0}
   }
  }catch(e){failure(e)}
 }
}
async function main(){
 const record=read(),opts={...defaults,...record.options}
 opts.quality=clampQuality(qa&&parameters.has('q')?parameters.get('q'):opts.quality)
 if(qa&&parameters.has('density'))opts.density=clamp(Number(parameters.get('density')),.05,1.5)
 const app=new Game(record,opts)
 await app.load()
}
main().catch(failure)
