import {spots} from './simulation.js'
import {teachingMenu,locate,labelFor,enterRoom} from './boxueGuide.js'
import {outfits} from './people.js'
import {moments,textTime} from '../campus/solar.js'
import {PI,TAU,sin,cos,abs,min,max,clamp,offset,atan2} from './kit.js'
export const $=id=>document.getElementById(id)
function elem(tag,name,type='div'){
 let a=document.createElement(type)
 if(name)a.className=name
 if(tag)a.textContent=tag
 return a
}
const makeButton=(t,cb,cls)=>{
 const q=elem(t,cls,'button')
 q.type='button';q.onclick=cb
 return q
}
const manual=[
 ['移动，鼠标转动镜头','W A S D'],['慢走 / 冲刺','C Shift'],['跳跃 / 向前翻越低栏','Space'],
 ['骑车、驾驶、坐下、开门、上下车','E'],['接手小巴驾驶','F'],['制动 / 按住倒车','Space S'],
 ['车灯 / 车铃与喇叭','L B'],['小巴车门 / 乘客按铃下车','O E'],
 ['切换视角 / 调整镜头距离','V 滚轮'],['飞行摄影 / 下降与上升','G Q E'],
 ['隐藏界面 / 保存照片','H P'],['全屏 / 设置 / 回到安全处','F11 M R'],
 ['快调时间 / 打开出发点','[ ] N'],['附近取车','T'],['切换音效 / 暂停','K Esc']
]
const inventory=[['ebike','电动车','薄荷绿 · 踏板车'],['share','共享单车','城市蓝 · 车筐'],['cycle','普通自行车','陶土红 · 通勤车'],['car','轿车','珍珠白 · 四门'],['bus','校园小巴','南湖环线 · 驾驶位']]
const titles={quick:'摄影与快捷操作',travel:'从哪里出发',teaching:'博学楼',character:'人物',garage:'附近取车',settings:'时间与环境',guide:'操作说明',credits:'关于南湖'}
export function titleShot(t,aspect){
 const a=.207*t
 const w=aspect<1?1:0
 const x=52+3.31*sin(a*.293),y=32+1.52*sin(a*.32),z=8+.47*sin(a*.56)
 return {pos:[x,y,z],yaw:atan2(-124-x+w*42,116-y+w*31),pitch:.035+.0026*sin(a*.84),fov:38+max(0,1.74-aspect)*14.4}
}
export class Menu{
 constructor(app){
  this.app=app;this.s=app.s;this.section='';this.title=true;this.prevIndex=0;this.pos=0;this.changed=true;this.spin=0;this.hovering=false
  this.faceView=1;this.approach=1;this.rotation=.128;this.drag=null
  // The optional local guide can nominate an existing room. Never take a
  // coordinate from a URL, auto-start a visit or touch an existing save.
  const params=new URLSearchParams(location.search),id=params.get('boxue')
  if(id)this.destination=this.s.ground.cfg.boxue?.rooms.find(r=>
     r.id===id&&r.level===Number(params.get('floor')))
  const zone=elem('','fitting')
  zone.id='fitting'
  zone.title='拖动旋转人物，滚轮缩放'
  const bar=elem('','changeView')
  const buttons=['近景','全身','转正'].map((name,i)=>makeButton(name,()=>{
    if(i===2)this.rotation=0
    else this.setPortrait(1-i)
    this.changed=true
  }))
  bar.append(...buttons);this.views=buttons
  zone.onpointerdown=ev=>{
   if(ev.target!==zone)return
   zone.setPointerCapture(ev.pointerId)
   this.drag={x:ev.clientX,id:ev.pointerId}
  }
  zone.onpointermove=ev=>{
   if(!this.drag||ev.pointerId!==this.drag.id)return
   this.rotation-=.0112*(ev.clientX-this.drag.x)
   this.drag.x=ev.clientX;this.changed=true
  }
  zone.onlostpointercapture=()=>this.drag=null
  zone.onwheel=ev=>{ev.preventDefault();this.setPortrait(clamp(this.faceView-ev.deltaY*.0016,0,1))}
  zone.append(bar)
  $('menu').appendChild(zone)
  $('back').onclick=()=>this.back()
  this.home()
 }
 setPortrait(view){
  this.faceView=view;this.changed=true
  this.views.forEach((b,i)=>{
   if(i<2){const on=i===+(view<.5);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}
  })
 }
 get open(){return this.app.paused}
 get items(){return this.section?Array.from($('content').querySelectorAll('button, input')):Array.from($('choices').children)}
 assign(idx,scroll=false){
  const list=this.items
  if(!list.length)return
  if(!this.section){
   this.pos=(idx+list.length)%list.length
   for(let [k,b] of list.entries())b.classList.toggle('chosen',k===this.pos)
  }else if(scroll){
   this.pos=(idx+list.length)%list.length
   list[this.pos].focus({preventScroll:true})
   list[this.pos].scrollIntoView({block:'nearest'})
  }
 }
 bindList(host){
  const list=Array.from(host.children)
  for(let [i,b]of list.entries())b.onpointermove=()=>{if(!this.section)this.assign(i)}
 }
 back(){
  if(this.section!=='teaching')return this.home()
  const {no,level}=this.academy||{}
  this.academy=level?{no}:{}
  this.go(no?'teaching':'travel')
 }
 home(){
  const x=this.app,now=this.section
  $('home').hidden=false;$('section').hidden=true
  $('menu').inert=false
  this.section=''
  document.body.classList.remove('sub','playing','dressing')
  const choices=$('choices')
  choices.replaceChildren()
  const add=(name,action,note)=>{
   const b=makeButton(name,action)
   if(note)b.appendChild(elem(note,'','small'))
   choices.appendChild(b)
  }
  if(this.title){
   if(x.saved)add('继续漫游',()=>x.begin(x.saved.location||0,x.saved),textTime(x.saved.hour))
   if(this.destination){
    const room=this.destination
    add('前往'+labelFor(room),()=>{this.destination=null;enterRoom(this,room)},room.level+' 层')
   }else add('走进南湖',()=>x.begin(0),x.saved?'重新出发':'')
   add('选择出发点',()=>this.go('travel'))
   add('切换人物',()=>this.go('character'))
  }else{
   add('继续游戏',()=>x.resume())
   add('选择出发点',()=>this.go('travel'))
   add('人物与载具',()=>this.go('character'))
  }
  add('游戏设置',()=>this.go('settings'))
  add('操作说明',()=>this.go('guide'))
  if(!this.title)add('返回主菜单',()=>x.returnHome())
  this.legend()
  this.bindList(choices)
  this.assign(now?this.prevIndex:0)
  this.changed=true
 }
 legend(){
  const a=$('legend')
  a.replaceChildren()
  if(!this.app.touch&&!this.section){
   a.innerHTML='<span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 确认</span>'
   if(!this.title)a.insertAdjacentHTML('beforeend','<span><kbd>Esc</kbd> 返回</span>')
  }
  if(!this.section){
   let b=makeButton('关于作品',()=>this.go('credits'))
   a.append(b)
  }else if(!this.app.touch)a.innerHTML='<span><kbd>Esc</kbd> 返回</span><span><kbd>Tab</kbd> 切换选项</span>'
 }
 go(section){
  if(!this.open)this.app.pause()
  if(!this.section)this.prevIndex=this.pos
  this.pos=-1
  this.section=section
  document.body.classList.toggle('dressing',section==='character')
  const s=this.s,x=this.app,o=s.options
  $('home').hidden=true;$('section').hidden=false
  document.body.classList.add('sub')
  $('heading').textContent=titles[section]
  const h=$('content')
  h.replaceChildren();this.legend();this.changed=true;this.spin=0
  const para=(str,cls='')=>h.appendChild(elem(str,cls,'p'))
  const pick=(name,line,fn,select=false)=>{
   let a=makeButton('',fn,'row'+(select?' selected':''))
   a.append(elem(name,'','strong'),elem(line,'','span'));h.appendChild(a)
   return a
  }
  const refresh=(k,value)=>{
   o[k]=value;s.style()
   if(['female','maleFace','femaleFace','alt','glasses'].includes(k)){this.setPortrait(1);this.appearanceAt=this.spin}
   if(['bag','style','outfit'].includes(k))this.setPortrait(0)
   if(k==='quality'){
    x.e.setQuality(value)
    x.hud.resize()
   }
   if(k==='volume')x.sound.volume(value)
   if(k==='density')s.life?.refresh(s)
   if(k==='weather'){s.weather=value;s.life?.refresh(s)}
   if(k==='autumn'||k==='weather'||k==='hour')this.instant=true
   x.store();this.changed=true
  }
  const switches=(label,k,labels,values,custom)=>{
   let a=elem('','row'),q=elem('','options')
   a.append(elem(label,'','label'),q);h.appendChild(a)
   for(let [i,l]of labels.entries()){
    let b=makeButton(l,()=>{
     if(custom)custom(values[i]);else refresh(k,values[i])
     for(let one of q.children){
      one.classList.toggle('on',one===b)
      one.setAttribute('aria-pressed',String(one===b))
     }
    })
    const on=(o[k]??false)===values[i]
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
    q.appendChild(b)
   }
   return a
  }
  const range=(label,k,v,lo,hi,step,format,custom)=>{
   const a=elem('','row'),b=elem('','inset')
   const bar=elem('','','input'),out=elem('','','output')
   bar.type='range';bar.min=lo;bar.max=hi;bar.step=step;bar.value=v
   bar.setAttribute('aria-label',label)
   bar.oninput=()=>{
    let n=Number(bar.value);out.textContent=format(n)
    if(custom)custom(n)
    else refresh(k,n)
   }
   out.textContent=format(v)
   b.append(bar,out);a.append(elem(label,'','label'),b);h.appendChild(a)
   return bar
  }
  const toggle=(l,k)=>switches(l,k,['关闭','开启'],[false,true])
  const pct=n=>Math.round(n*100)+'%'
  switch(section){
   case 'quick':{
    const action=k=>()=>{x.resume();x.pad.press(k)}
    pick(s.cam.flying?'回到人物':'自由摄影',s.cam.flying?'退出飞行':'双指缩放 · 拖动转向',action('KeyG'))
    pick('保存照片','PNG · 自动隐藏界面',action('KeyP'))
    pick('隐藏界面','轻点画面恢复',action('KeyH'))
    if(!s.cam.flying){
     if(!s.vehicle&&s.mode==='walk')pick('附近取车','在室外空地选择载具',()=>this.go('garage'))
     if(s.vehicle&&!s.vehicle.traffic){
      pick('车灯',s.vehicle.lights?'关闭':'开启',action('KeyL'))
      if(s.vehicle.type==='bus')pick('小巴车门','停车后操作',action('KeyO'))
     }
    }
    pick('时间与环境','时刻 · 天气 · 声音',()=>this.go('settings'))
    pick('继续游戏','⟶',()=>x.resume())
    break
   }
   case 'travel':{
    const teaching=!this.title&&locate(s.ground.cfg.boxue,s.focus)
    for(let [i,place]of spots.entries()){
     pick(place.name,place.sub,()=>x.begin(i),!this.title&&!teaching&&s.location===i)
     if(i===7&&s.ground.cfg.boxue)pick('博学楼导览','博一至博五 · 按楼层找教室　›',()=>{
      this.academy={}
      this.go('teaching')
     },!!teaching)
    }
    break
   }
   case 'teaching':
    teachingMenu(this,pick,$('heading'))
    break
   case 'character':{
    this.setPortrait(1);this.approach=1;this.rotation=.129;this.appearanceAt=0
    switches('人物','female',['男生','女生'],[false,true],female=>{
     refresh('female',female)
     for(let [i,b]of features.querySelectorAll('button').entries()){
      const on=i===s.costume.features
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
     }
    })
    const features=switches('五官',o.female?'femaleFace':'maleFace',['自然','圆润','清秀','英气'],[0,1,2,3],v=>refresh(o.female?'femaleFace':'maleFace',v))
    features.setAttribute('aria-label','五官')
    switches('穿搭','style',['卫衣','短袖','跑步','长袖','衬衫','夹克','球衣'],[0,1,2,3,4,5,6])
    let a=switches('配色','outfit',outfits.map(()=>''),outfits.map((p,i)=>i))
    a.classList.add('palette')
    a.querySelectorAll('button').forEach((b,i)=>{
     b.classList.add('swatch');b.style.setProperty('--swatch','rgb('+outfits[i][0].map(v=>Math.round(v*255)).join(',')+')')
     b.setAttribute('aria-label','配色 '+(i+1))
    })
    switches('发型','alt',['一','二','三','四'],[false,true,2,3])
    toggle('双肩包','bag');toggle('眼镜','glasses')
    if(!this.title)pick('附近取车','单车 · 电动车 · 汽车',()=>this.go('garage'))
    pick(this.title?'走进南湖':'继续游戏','⟶',()=>this.title?x.begin(0):x.resume())
    break
   }
   case 'garage':
    for(let [k,name,color]of inventory)pick(name,color,()=>{
     const msg=s.setVehicle(k)
     if(msg){x.notify(msg,2.2);return}
     x.resume()
    })
    para('停车后按 E 下车，可在室外空地换车。乘坐环线小巴，请到沿途站牌候车。','small')
    break
   case 'settings':{
    const bar=range('时间','hour',s.hour,0,23.9833,.01666667,textTime,n=>{
     x.selectHour=n;s.timeOfDay(n);x.timeChosen=true;this.changed=true;this.instant=true
     s.life?.refresh(s)
    })
    switches('光照','clock',['清晨','正午','夕照','日落','夜晚'],[0,2,4,5,7],i=>{
     bar.value=moments(o.autumn)[i];bar.dispatchEvent(new Event('input'))
    })
    switches('时间流速','timeRate',['暂停','1×','6×','60×'],[0,1,6,60])
    switches('天气','weather',['晴朗','阴天','小雨'],['sun','cloud','rain'])
    switches('季节','autumn',['初秋','深秋'],[0,1])
    switches('画质','quality',['流畅','均衡','精细'],[0,1,2])
    range('人流量','density',o.density,.3,1.45,.05,pct)
    range('音量','volume',o.volume,0,1,.01,pct)
    if(!x.touch)range('镜头灵敏度','sensitivity',o.sensitivity,.3,2.06,.05,pct)
    toggle('减弱晃动','reduce');toggle('显示帧率','fps')
    if(document.fullscreenEnabled)pick('切换全屏','⛶',()=>x.fullscreen())
    if(!this.title)pick('回到安全处','R',()=>{s.recover();x.resume()})
    pick(this.title?'返回主菜单':'继续游戏','⟶',()=>this.title?this.home():x.resume())
    break
   }
   case 'guide':{
    if(x.touch)para('左侧摇杆移动或转向，右手拖动画面转动镜头，双指缩放。右上角“···”可取车、调灯、飞行、保存照片。隐藏界面后轻点画面即可恢复。按住冲刺加速，靠近物体后点互动。骑车和驾驶时向后拉杆减速，停稳后继续后拉可倒车。')
    for(const [description,keys] of manual){
     const a=elem('','row'),b=elem('','','span')
     for(const k of keys.split(' '))b.appendChild(elem(k,'','kbd'))
     a.append(elem(description,'','label'),b);h.appendChild(a)
    }
    para('沿途 B 为小巴站。靠近站牌按 E 叫车，停站时在右侧车门上车。乘车途中用鼠标看窗外，按 E 可预约下一站下车。','small')
    para('在菜单里更换出发点，会同时切换至当地的预设时刻。继续漫游从上次保存位置附近步行出发。','small')
    break
   }
   case 'credits':
    para('南湖 1909　·　中国矿业大学南湖校区')
    para('从致远桥到钟楼，从博学楼的早八到镜湖畔的晚风。在南湖，按自己的步调走。')
    para('校园以南湖实景建模工程为基础。地形、建筑及植被包含推定，人物、校园环线与运营时间为游戏设计。本作品为独立创作，未经校方发布。')
    para('地图数据 © OpenStreetMap contributors，依据 ODbL 许可使用。校园原始地理数据和完整资料署名随作品提供。')
    para('渲染 Three.js　/　角色基模与服装 MakeHuman Community　/　动作 CMU Motion Capture Database　/　拟音 OpenAI Sound。')
    h.insertAdjacentHTML('beforeend','<p><a href="assets/资料与署名.txt" target="_blank" rel="noopener">校园资料与署名 ↗</a>　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">地图许可 ↗</a></p>')
    break
  }
  h.scrollTop=0
 }
 key(e){
  const k=e.code
  if(this.section==='character'&&(k==='ArrowLeft'||k==='ArrowRight')){
   this.rotation+=k==='ArrowLeft'?-.153:.153;this.changed=true;return true
  }
  if(k==='Escape'||k==='KeyM'||k==='Backspace'){
   if(this.section)this.back()
   else if(!this.title)this.app.resume()
   return true
  }
  if(k==='ArrowDown'||k==='ArrowUp'){
   const dir=k==='ArrowDown'?1:-1
   if(this.section==='guide'||this.section==='credits')$('content').scrollBy(0,dir*55)
   else this.assign(this.pos+dir,true)
   return true
  }
  if(k==='Enter'||k==='Space'||k==='NumpadEnter'){
   let a=this.items[this.pos]
   if(this.section&&document.activeElement?.tagName==='BUTTON')a=document.activeElement
   else if(!this.section&&$('legend').contains(document.activeElement))a=document.activeElement
   if(a?.tagName==='BUTTON'&&!e.repeat)a.click()
   return true
  }
  if(!this.section&&k==='Tab'){this.assign(this.pos+(e.shiftKey?-1:1));return true}
  return false
 }
}
