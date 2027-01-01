import {PI,TAU,sin,cos,damp,max,min,abs,clamp,mix,smooth,sq} from './kit.js'
import {world} from './paths.js'
import {locate,miniPlan} from './boxueGuide.js'
import {dist2} from './ground.js'
import {textTime,period,solar} from '../campus/solar.js'

const ui='"Microsoft YaHei UI","PingFang SC",sans-serif'
const gold='#f7e5ae'
const white='#fffef9'
const T=TAU
const labName=world.map.find(row=>row[3]==='g_base_lab')?.[1]||'好学楼'
const locations=[
 [420,111,29,labName],[408,92,22,labName],[449,108,23,labName],[477,84,30,labName],
 [497,48,30,labName],[445,55,27,'实验楼内院'],[391,58,23,'前沿科学中心'],
 [415,19,24,'前沿科学中心'],[457,-7,30,'前沿科学中心'],[414,144,20,labName],
 [-203,-377,34,'不显山'],[-195,-403,26,'不显山'],[-187,-427,19,'不显山 · 同功亭'],[-188,-450,24,'不显山'],
 [-181,182,24,'图书馆 · 南侧'],[-153,140,31,'图书馆 · 报告厅'],
 [-173,230,52,'图书馆'],[-119,183,69,'图书馆'],[-65,172,52,'图书馆 · 阅览区'],[-99,110,31,'钟楼'],
 [-124.9,72.6,23,'致远桥'],[-63,-4,39,'映月台'],[-9,103,98,'镜湖'],[63,49,57,'镜湖东岸'],[109,77,48,'镜湖东岸'],
 [138,-11,46,'国旗广场'],[153,2,41,'国旗广场'],[365,-178,69,'东门'],[379,687,81,'北门'],[-447,-565,53,'明德礼堂'],
 [-464,-302,66,'梅苑餐厅'],[-562,-36,63,'松苑 · 青春广场'],[-475,174,58,'桃苑餐厅'],
 [-537,-354,83,'梅苑'],[-568,-141,83,'松苑'],[-347,311,109,'桃苑'],
 [-255,641,97,'南湖体育馆'],[-15.9,641,79,'第一运动场'],[-395,492,91,'东坡运动场'],[-796,-427,84,'梅南运动场'],
 [-428,-92,39,'博学楼西广场'],[-300,-6,71,'博学一楼'],[-343,21,37,'博学一楼'],[-187,-5,62,'博学二楼'],[-291,-144,46,'博学三楼'],
 [-197,-207,73,'博学四楼'],[-75,-208,67,'博学五楼'],[331,503,79,'煤炭科技博物馆'],[299,562,50,'博物馆北广场'],
 [13,272,71,'镜湖北岸'],[24,-53,36,'翁文灏路'],[-93,-51,45,'翁文灏路'],[-124,17,33,'博学楼东侧']
]
function area(p,s){
 if(p.x>299&&p.x<405&&p.y>471&&p.y<571){
  const level=p.z-s.ground.nav.ground(p.x,p.y)
  if(p.x>338&&p.y<532&&p.y>476&&level<3.08&&level>.063)return '校史馆'
  if(p.y<551&&level>4.64&&level<12.31)return '自然陈列馆'
  if(Math.hypot(p.x-343.21,p.y-539.68)<19.12)return '光明使者广场'
 }
 let name='南湖校园',a=1e8
 for(let [x,y,r,word] of locations){
  const d=sq(x-p.x)+sq(y-p.y)
  if(d<r*r&&d<a){name=word;a=d}
 }
 let l=1e5
 for(let [,word,width,kind,line] of world.roads){
  if(!word||/台阶|步道|校内|园路|步行道/.test(word))continue
  let prev=line[0]
  for(let i=1;i<line.length;i++){
   const [x,y]=prev,[u,v]=line[i]
   prev=line[i]
   if(p.x<min(u,x)-30||p.x>max(u,x)+30||p.y<min(v,y)-30||p.y>max(v,y)+30)continue
   const f=clamp(((p.x-x)*(u-x)+(p.y-y)*(v-y))/(sq(u-x)+sq(v-y)||1),0,1)
   const d=sq(x-p.x+f*(u-x))+sq(y-p.y+f*(v-y))
   if(d<l&&(d<sq(width*.5+.82)||d<sq(28)&&a===1e8)){l=d;name=word}
  }
 }
 if(name==='南湖校园'){
  if(p.x< -445&&p.x>-716&&p.y>-484&&p.y<330)name=p.y< -224?'梅苑':p.y<66?'松苑':'桃苑'
  else if(p.x< -29&&p.x>-367&&p.y>-291&&p.y<40)name='博学楼群'
  else if(p.x>71&&p.x<538&&p.y>8&&p.y<587)name='学院区'
 }
 return name
}
function dot(g,x,y,r,c){
 g.beginPath();g.arc(x,y,r,0,T);g.fillStyle=c;g.fill()
}
function rounded(g,x,y,w,h,r,c,stroke=null,l=1){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function glow(g,n=4){
 g.shadowColor='rgba(0,9,16,.88)';g.shadowBlur=n;g.shadowOffsetY=n*.286
}
function clean(g){g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0}
function text(g,str,x,y,size,weight=400,clr=white,align='left',font=ui){
 g.textBaseline='middle';g.textAlign=align;g.fillStyle=clr;g.font=weight+' '+size+'px '+font
 g.fillText(str,x,y)
}
function arrow(g,x,y,yaw,k=1,color='#16796c'){
 g.save();g.translate(x,y);g.rotate(yaw);g.scale(k,k)
 g.beginPath();g.moveTo(0,-10.91);g.lineTo(-7.665,7.92);g.lineTo(0,4.18);g.lineTo(7.665,7.92);g.closePath()
 g.lineJoin='round';g.lineWidth=2.27;g.strokeStyle=white;g.fillStyle=color
 glow(g,2.4);g.stroke();clean(g);g.fill();g.restore()
}
function map(g,x,y,r,d,s,focus,c,mini,indoor){
 g.save();g.translate(x,y)
 glow(g,8);dot(g,0,0,r+2.1,'#f9f3dfe8')
 clean(g);dot(g,0,0,r+.48,'#1f322ef5')
 dot(g,0,0,r-.71,'#d4ded0')
 const yaw=c.yaw,area=r/(indoor?24:s.mode==='drive'||s.mode==='passenger'?128:s.cam.flying?min(444,121+focus.z*.62):s.mode==='ride'?98:75)
 const p=d.cfg.locator,span=p.x1-p.x0,art=d.plan
 g.save();g.clip()
 g.rotate(-yaw);g.scale(area,area)
 const kx=p.x0-focus.x,ky=focus.y-p.y1
 g.drawImage(art,kx,ky,span,span)
 if(indoor)miniPlan(g,indoor,focus)
 g.restore()
 g.save();g.beginPath();g.arc(0,0,r-1,0,T);g.clip()
 g.fillStyle='#d6e7da14';g.fillRect(-r,-r,r*2,r*2)
 const h=cos(yaw),k=sin(yaw)
 // Anchor the name to the taller laboratory wing. Leave the compass,
 // centre arrow and circular map edge clear, even when rotating on foot.
 if(!indoor){
  const dx=(434.12-focus.x)*area,dy=(102.5-focus.y)*area
  const u=dx*h-dy*k,t=-dx*k-dy*h,size=mini?9.1:10.2,w=1.58*size
  if(sq(abs(u)+w)+sq(abs(t)+6)<sq(r-2)&&(abs(u)>w+9||abs(t)>18)
    &&(abs(u+(r-9)*k)>w+8||abs(t+(r-9)*h)>13)){
   g.save()
   g.textBaseline='middle';g.textAlign='center';g.font='700 '+size+'px '+ui
   g.strokeStyle='#fffdf3f2';g.lineWidth=2.7;g.lineJoin='round'
   g.strokeText(labName,u,t)
   g.fillStyle='#394f47';g.fillText(labName,u,t);g.restore()
  }
 }
 const mark=(v,kind)=>{
  let dx=(v.x-focus.x)*area,dy=(v.y-focus.y)*area
  if(dx*dx+dy*dy>sq(r-3.56)||dx*dx+dy*dy<sq(8)||abs(focus.z-v.z)>8.65)return
  let u=dx*h-dy*k,t=-dx*k-dy*h
  if(kind==='stop'){
   rounded(g,u-5,t-5,10,10,2,'#206957','#fffdf1')
   text(g,'B',u,t+.5,7.5,700,white,'center','Arial')
  }
  if(kind==='bus')arrow(g,u,t,v.yaw-yaw,.527,'#b76938')
  if(kind==='park'){dot(g,u,t,2.36,white);dot(g,u,t,1.61,v.bike?'#327e80':'#c7803b')}
 }
 for(let v of s.traffic.stops)mark(v.sign,'stop')
 for(let v of s.traffic.buses)mark(v,'bus')
 for(let v of s.traffic.near)if(!v.traffic&&v.extra&&v!==s.vehicle)mark(v,'park')
 g.restore()
 // The camera cone rotates the chart, while the arrow remains the actual
 // forward bearing of the person or vehicle even during free orbit.
 g.save()
 let f=g.createRadialGradient(0,0,0,0,0,r*.86)
 f.addColorStop(0,'rgba(0,90,83,.344)');f.addColorStop(1,'rgba(0,90,83,0)')
 g.fillStyle=f;g.beginPath();g.moveTo(0,0);g.arc(0,0,r*.86,-2.28,-.861);g.closePath();g.fill()
 g.restore()
 arrow(g,0,0,(s.cam.flying?yaw:focus.yaw)-yaw,mini?.83:.985)
 let nx=-(r-9)*k,ny=-(r-9)*h
 dot(g,nx,ny,6.91,'#233931dc')
 text(g,'N',nx,ny+.4,8.44,600,'#fffdf0','center','Arial')
 g.restore()
}
function weatherIcon(g,x,y,h,kind){
 g.save();g.translate(x,y)
 g.strokeStyle=white;g.lineWidth=1.51;g.lineCap='round'
 if(kind!=='sun'){
  g.beginPath();g.arc(-5,-.5,3.22,PI*.5,PI*1.51);g.bezierCurveTo(-5,-10,5,-10,5,-4);g.arc(5,-.7,3.41,-PI*.5,PI*.5);g.closePath();g.stroke()
  if(kind==='rain')for(let i=-1;i<2;i++){g.beginPath();g.moveTo(4*i,5);g.lineTo(4*i-.8,7);g.stroke()}
 }else if(h>18.18||h<5.8){
  g.beginPath();g.arc(0,0,6.78,.19,PI*1.55);g.bezierCurveTo(-2,-1,1,2.8,6.55,1.27);g.stroke()
 }else{
  g.beginPath();g.arc(0,0,4.15,0,T);g.stroke()
  for(let i=0;i<8;i++){g.rotate(PI/4);g.beginPath();g.moveTo(0,6.81);g.lineTo(0,8.42);g.stroke()}
 }
 g.restore()
}
function hint(g,x,y,arr,mobile){
 g.font='500 14px '+ui
 const widths=arr.map(([key,str])=>g.measureText(str).width+(mobile?9:key.length*4.6+35))
 const w=widths.reduce((a,b)=>a+b,0)+26+12*(arr.length-1)
 let left=x-w/2
 g.save()
 glow(g,4);rounded(g,left,y-18,w,36,18,'rgba(10,20,24,.67)')
 clean(g)
 left+=14
 for(let i=0;i<arr.length;i++){
  const [key,str]=arr[i],a=key.length*4.6+18
  if(!mobile){
   rounded(g,left,y-10.56,a,21.12,4.1,'#fffdf3f5')
   text(g,key,left+a*.5,y+.94,12.34,700,'#18332d','center','Arial')
  }
  text(g,str,left+(mobile?4:a+9),y+.4,14,500)
  left+=widths[i]+12
 }
 g.restore()
}
function speedometer(g,x,y,v){
 const speed=Math.round(abs(v.speed)*3.6)
 g.save();g.translate(x,y);glow(g,7)
 text(g,String(speed),-38,0,55,300,white,'right','"Segoe UI Light","Helvetica Neue",Arial')
 text(g,'km/h',0,10,13.9,500,white,'right','"Segoe UI",Arial')
 if(v.brake||v.speed<-.13||v.lights){
  let label=v.speed<-.1?'R':v.brake?'制动':''
  if(label)text(g,label,-4,-12,11.7,500,v.brake?'#ffb5a2':gold,'right')
  else if(v.lights){
   g.strokeStyle='#d7fce6';g.lineWidth=1.43;g.beginPath();g.arc(-14,-11,5.7,-1.57,1.57);g.lineTo(-14,-16.7)
   for(let j=0;j<3;j++){g.moveTo(-17,-15+j*4);g.lineTo(-26,-12+j*4)}
   g.stroke()
  }
 }
 const ratio=speed/(v.bike?v.type==='ebike'?36:29:v.type==='bus'?46:67)
 rounded(g,-105,34,104,2.3,1.15,'#eef8fa70')
 if(speed)rounded(g,-105,34,104*min(1,ratio),2.3,1.15,v.brake?'#ffb7a6':white)
 g.restore()
}
export class HUD{
 constructor(el,data){
  this.canvas=el;this.g=el.getContext('2d');this.data=data
  this.visible=true;this.touch=false;this.prev={x:-5000,y:-5000}
  this.north=0;this.last=-9;this.hintTime=0;this.firstKeys=null
 }
 resize(){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight,p=min(2,devicePixelRatio||1)
  this.canvas.width=w*p;this.canvas.height=h*p
  this.unit=clamp(min(w/1310,h/746),.725,1.336)
  const m=this.unit
  this.W=w/m;this.H=h/m
  this.g.setTransform(m*p,0,0,m*p,0,0)
  this.prev.x=-5000;this.last=-2
 }
 clear(){this.g.clearRect(0,0,this.W,this.H)}
 draw(s,c,t,forced=false){
  if(!forced&&this.last<t&&t-this.last<.023)return
  this.last=t
  const g=this.g,w=this.W,h=this.H,mobile=this.touch
  g.clearRect(0,0,w,h)
  if(!this.visible)return
  const compact=w<774||h<542
  const p=s.cam.flying?{x:c.pos[0],y:c.pos[1],z:c.pos[2],yaw:c.yaw}:s.focus
  const indoor=!s.cam.flying&&locate(this.data.cfg.boxue,p)
  if(indoor){
   this.name=indoor.caption+' · '+indoor.k+'F'
   this.prev.x=-1e5
  }else if(dist2(p,this.prev)>5){
   this.name=area(p,s);this.prev.x=p.x;this.prev.y=p.y
  }
  const r=compact?42:mobile?56:62,left=compact?26:36,x=left+r,y=mobile?left+r:h-37-r
  const a=g.createRadialGradient(x,y,2,x,y,compact?170:236)
  a.addColorStop(0,'rgba(3,15,18,.415)');a.addColorStop(1,'rgba(1,8,11,0)')
  g.fillStyle=a;g.fillRect(0,y-244,367,490)
  map(g,x,y,r,this.data,s,p,c,compact,indoor)
  g.save();glow(g,3)
  text(g,'© OpenStreetMap contributors',left-3,y+r+16,compact?8.8:9.9,400,'#f9f7efd9','left','Arial')
  const tx=x+r+20,ty=mobile?y-2:y+17
  const info=!mobile||w>610
  if(info){
   text(g,this.name,tx,ty,compact?16.4:19.01,600)
   const time=textTime(s.hour)
   weatherIcon(g,tx+8,ty+25.26,s.hour,s.weather)
   text(g,time,tx+26,ty+25.14,14,500,'#fffef4','left','"Segoe UI",Arial')
   text(g,'·  '+(s.cam.flying?'自由摄影':s.mode==='passenger'?'南湖环线':period(s.hour,solar(s.hour,s.options.autumn||0))),tx+74,ty+25.72,12.54,400,'#faf4e4')
  }else text(g,this.name,tx,y,15.1,500)
  g.restore()
  const v=s.vehicle
  if(v&&!s.cam.flying&&s.mode!=='passenger'&&!s.transition){
   if(mobile) {g.save();g.scale(.704,.704);speedometer(g,w/.704-62,h/.704-265,v);g.restore()}
   else speedometer(g,w-51,h-78,v)
  }
  const hints=[]
  if(!s.transition&&!s.cam.flying){
   if(s.nearest){
    hints.push(['E',s.nearest.text])
    if(s.nearest.alt&&!mobile)hints.push(['F',s.nearest.alt])
   }else if(s.mode==='seat')hints.push(['E','起身'])
   else if(s.mode==='passenger'){
    let now=s.traffic.stops[v.stop].name
    const mess=v.boarding?v.request?'候下车 · '+now:'准备下车':v.stopped?now+' · 下车':v.request?'已按铃　'+now:'下一站　'+now
    hints.push(['E',mess])
    if(v.stopped&&!v.boarding&&!mobile)hints.push(['F','接手驾驶'])
   }else if(v&&abs(v.speed)<.7&&!mobile&&t>this.hintTime)hints.push(['E',v.bike?'下车':'离开驾驶位'])
  }
  if(hints.length&&(!mobile||w>655))hint(g,w*.5,h-(mobile?41:56),hints,mobile)
  if(!mobile&&t<this.hintTime&&this.firstKeys){
   const lines=this.firstKeys
   g.save();g.globalAlpha=clamp((this.hintTime-t)*1.71,0,1)
   glow(g,4);text(g,lines,w*.5,39,13.68,500,white,'center')
   g.restore()
  }
  if(s.options.fps){
   glow(g,3)
   text(g,(this.fps||0)+' FPS   '+this.canvas.ownerDocument.querySelector('#world').width+' × '+this.canvas.ownerDocument.querySelector('#world').height,w-36,36,14,500,white,'right','Consolas,monospace')
   clean(g)
  }
 }
}
