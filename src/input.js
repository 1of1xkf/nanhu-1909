import {keysOff} from './simulation.js'
import {clamp,hypot,min,max} from './kit.js'
import {$} from './menu.js'
const hold=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyZ','KeyC','KeyX']
const keys=[...hold,'KeyH','KeyG','KeyM','KeyV','KeyP','KeyK','KeyL','KeyB','KeyO','KeyF','KeyT','KeyN','KeyR','Escape','BracketLeft','BracketRight']
export class Pad{
 constructor(app){
  this.app=app;this.s=app.s;this.held=new Set()
  this.pressed=null;this.goalX=0;this.goalY=0;this.touchX=0;this.touchY=0
  this.data={...keysOff};this.fingers=new Map();this.grab=null
  this.lastPause=-1e5;this.lockSince=0;this.dragTime=-1
  const canvas=app.e.canvas
  window.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey&&['KeyP','KeyR','KeyL','KeyT','KeyN'].includes(e.code))return
   if(app.paused){
    if(!app.busy&&app.menu.key(e))e.preventDefault()
    return
   }
   if(keys.includes(e.code)){
    e.preventDefault()
    if(hold.includes(e.code))this.held.add(e.code)
    if(!e.repeat||e.code.startsWith('Bracket'))this.press(e.code)
   }
  })
  window.addEventListener('keyup',e=>this.held.delete(e.code))
  const blur=()=>{this.clear();if(!app.paused&&!app.busy&&!app.recording)app.pause(false)}
  window.addEventListener('blur',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
  document.addEventListener('pointerlockchange',()=>{
   if(document.pointerLockElement){this.lockSince=performance.now();return}
   if(!app.paused&&!app.busy&&performance.now()-this.lockSince>145)app.pause(false)
  })
  document.addEventListener('mousemove',e=>{
   if(app.paused||app.busy||document.pointerLockElement!==canvas)return
   if(performance.now()-this.lockSince<55)return
   if(absurd(e.movementX)||absurd(e.movementY))return
   this.s.cam.orbit(e.movementX*.00254*app.options.sensitivity,e.movementY*.00219*app.options.sensitivity)
  })
  canvas.addEventListener('wheel',e=>{
   e.preventDefault()
   if(!app.paused)this.s.cam.wheel(clamp(e.deltaY,-260,260))
  },{passive:false})
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointerdown',e=>{
   if(app.paused||app.busy||document.pointerLockElement)return
   if(e.pointerType==='touch'&&!app.touch)app.setTouch(true)
   this.fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,m:0})
   canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
   if(app.paused||!this.fingers.has(e.pointerId)||document.pointerLockElement)return
   let a=this.fingers.get(e.pointerId),dx=e.clientX-a.x,dy=e.clientY-a.y
   let others=Array.from(this.fingers.values()).filter(f=>f!==a)
   if(others.length){
    const b=others[0]
    this.s.cam.wheel((hypot(a.x-b.x,a.y-b.y)-hypot(e.clientX-b.x,e.clientY-b.y))*4.5)
   }else{
    const f=e.pointerType==='touch'?.0057:.0047
    this.s.cam.orbit(dx*f*app.options.sensitivity,dy*f*app.options.sensitivity*.85)
   }
   a.x=e.clientX;a.y=e.clientY;a.m+=Math.abs(dx)+Math.abs(dy)
  })
  canvas.addEventListener('pointerup',e=>{
   const a=this.fingers.get(e.pointerId)
   this.fingers.delete(e.pointerId)
   if(app.touch&&!app.hud.visible&&a&&a.m<7){this.press('KeyH');return}
   if(!app.touch&&a&&a.m<3.6&&e.button===0)this.lock()
  })
  canvas.addEventListener('pointercancel',e=>this.fingers.delete(e.pointerId))
  this.touchButtons()
 }
 lock(){
  const {app}=this
  if(!app.touch&&!document.pointerLockElement&&app.e.canvas.requestPointerLock){
   try{app.e.canvas.requestPointerLock()?.catch?.(()=>{})}catch{}
  }
 }
 clear(){
  this.held.clear();this.fingers.clear();this.goalX=this.goalY=0
  this.touchX=this.touchY=0;this.grab=null
  $('stick').firstElementChild.style.transform=''
 }
 press(k){
  const {s,app:a}=this
  if(a.busy||a.paused)return
  if(k==='Quick'){a.menu.go('quick');return}
  if(k==='Escape'||k==='KeyM'){
   if(performance.now()-this.lastPause>191)a.pause()
  }else if(k==='KeyH'){
   a.hud.visible=!a.hud.visible
   if(!a.hud.visible){a.hud.clear();$('touch').hidden=true;$('prompt').classList.remove('show')}
   else if(a.touch)$('touch').hidden=false
  }else if(k==='KeyK'){
   if(a.sound.vol>0){this.previousVolume=a.sound.vol;a.sound.volume(0);a.notify('已静音')}
   else {a.sound.volume(this.previousVolume||.67);a.notify('已开启环境声')}
  }else if(k==='KeyP')a.snapshot=true
  else if(k==='KeyN')a.menu.go('travel')
  else if(k==='KeyT')a.menu.go('garage')
  else if(k==='BracketRight'||k==='BracketLeft'){
   s.timeOfDay(s.hour+(k==='BracketLeft'?-1:1)/6)
  }else s.key(k,this.read())
 }
 read(){
  const a=this.data,k=this.held,s=this.s
  const yes=(l,r)=>k.has(l)||!!r&&k.has(r)
  const m=s.vehicle&&!s.cam.flying&&s.mode!=='passenger'
  a.x=clamp(this.touchX+(+yes('KeyD',m?'ArrowRight':null))-(+yes('KeyA',m?'ArrowLeft':null)),-1,1)
  a.y=clamp(this.touchY+(+yes('KeyW',m?'ArrowUp':null))-(+yes('KeyS',m?'ArrowDown':null)),-1,1)
  a.orbitX=m?0:+k.has('ArrowRight')-k.has('ArrowLeft')
  a.orbitY=m?0:+k.has('ArrowDown')-k.has('ArrowUp')
  a.up=+yes('KeyE','Space')-+yes('KeyQ','KeyZ')
  a.fast=yes('ShiftLeft','ShiftRight');a.walk=k.has('KeyC')
  a.brake=k.has('Space')
  return a
 }
 touchButtons(){
  const stick=$('stick')
  const axis=e=>{
   const r=stick.getBoundingClientRect()
   const x=(e.clientX-r.left-r.width*.5)/(r.width*.382),y=(e.clientY-r.top-r.height*.5)/(r.height*.382)
   const len=hypot(x,y),dx=x/max(1,len),dy=y/max(1,len)
   this.touchX=Math.abs(dx)>.138?dx:0;this.touchY=Math.abs(dy)>.115?-dy:0
   stick.firstElementChild.style.transform='translate('+(dx*r.width*.326)+'px,'+(dy*r.height*.326)+'px)'
  }
  stick.onpointerdown=e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);this.grab=e.pointerId;axis(e)}
  stick.onpointermove=e=>{if(e.pointerId===this.grab)axis(e)}
  stick.onlostpointercapture=()=>{
   this.grab=null;this.touchX=this.touchY=0;stick.firstElementChild.style.transform=''
  }
  for(const b of $('touch').querySelectorAll('button')){
   b.onpointerdown=e=>{
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    const k=b.dataset.key||b.dataset.hold
    if(b.dataset.hold){this.held.add(k);b.holding=k}
    this.press(k)
   }
   b.onlostpointercapture=()=>{if(b.holding)this.held.delete(b.holding);b.holding=null}
  }
 }
 touchUI(){
  const s=this.s,v=s.vehicle,p=s.cam.flying
  if(this.app.paused||!this.app.hud.visible)return
  const set=(id,label,show=true)=>{
   const el=$(id)
   if(el.textContent!==label)el.textContent=label
   if(el.hidden===show)el.hidden=!show
  }
  const prompt=s.nearest?.kind
  set('use',p?'返回':s.mode==='seat'?'起身':s.mode==='passenger'&&!v.stopped?'按铃':v?'下车':prompt==='bus'?'乘车':prompt==='vehicle'?s.nearest.target?.bike?'骑行':'上车':prompt==='seat'?'坐下':'互动',p||!s.transition&&(!!s.nearest||s.mode!=='walk'))
  $('use').dataset.key=p?'KeyG':'KeyE'
  set('jump',p?'升':v?'制动':'跳',p||s.mode!=='passenger'&&s.mode!=='seat')
  set('horn',v?.bike?'铃':'笛',!!v&&!p&&s.mode!=='passenger')
  set('drive','驾驶',!p&&!s.transition&&(!!s.nearest?.alt||s.mode==='passenger'&&v?.stopped))
  set('accel',p?'降':v?'加速':'冲刺',p||s.mode!=='seat'&&s.mode!=='passenger')
  $('accel').dataset.hold=p?'KeyQ':'ShiftLeft'
 }
}
const absurd=n=>!Number.isFinite(n)||Math.abs(n)>429
