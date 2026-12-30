import {platforms} from './paths.js'
import * as T from '../campus/vendor/three.module.js'
export function makeSigns(){
 const c=document.createElement('canvas');c.width=c.height=2048
 const g=c.getContext('2d')
 g.textAlign='center';g.textBaseline='middle'
 function label(ix,iy,w,h,bg,fg,t,size,weight='600',font='Microsoft YaHei'){
  const x=ix*2048,y=iy*2048,a=w*2048,b=h*2048
  if(bg){g.fillStyle=bg;g.fillRect(x,y,a,b)}
  g.fillStyle=fg;g.font=weight+' '+size+'px "'+font+'", sans-serif'
  g.fillText(t,x+a*.5,y+b*.513,a*.94)
 }
 label(0,0,.25,.125,'#eee5cf','#193747','C U M T',126,'800','Georgia')
 label(.25,0,.50,.125,'#114c46','#ecfff8','中国矿业大学',118)
 label(.75,0,.25,.125,'#1d4c42','#e6f9ee','南湖',149)
 label(0,.125,.5,.125,'#111e20','#ffd98e','01   南湖环线',136)
 label(.5,.125,.5,.125,'#f4eddd','#174e4a','校园小公交',137)
 label(0,.25,.25,.125,'#1f4b8b','#fafbff','苏 C·1909',99,'700','Arial')
 label(.25,.25,.25,.125,'#c6eccd','#25433b','苏 C·NH09',86,'700','Arial')
 label(.5,.25,.25,.125,'#e5f3ef','#1d645b','NANHU',106,'700','Arial')
 label(.75,.25,.25,.125,'#000000','#ffffff','C U M T',109,'900','Arial')
 for(let i=0;i<100;i++)label(.25+i%10*.0625,.375+Math.floor(i/10)*.03125,.0625,.03125,'#112b31','#f4fff3',String(i),54,'500','Arial')
 g.fillStyle='#0c242d';g.fillRect(0,1024,512,512)
 g.fillStyle='#16434e';g.beginPath();g.arc(263,223+1024,155,0,Math.PI*2);g.fill()
 g.lineWidth=10;g.strokeStyle='#66c9bf';g.beginPath();g.arc(263,223+1024,146,.73*Math.PI,2.37*Math.PI);g.stroke()
 label(0,.526,.25,.18,null,'#def6e2','EV',90,'600','Arial')
 label(0,.69,.25,.041,null,'#a8d8be','N A N H U',45,'600','Arial')
 label(.25,.713,.25,.076,'#165c55','#f8edcf','校园小巴',74)
 label(.25,.79,.25,.064,'#f2efda','#165c55','南 湖 环 线',55)
 label(.25,.856,.25,.059,'#165c55','#f8edcf','招手即停',55)
 label(.25,.918,.25,.054,'#f8edcf','#165c55','NANHU   •   01',46,'600','Arial')
 label(.515,.71,.48,.07,'#9c3634','#f4ecd8','留 意 玻 璃    MIND THE GLASS',55)
 label(.515,.81,.46,.123,'#edecdf','#23433c','中 国 矿 业 大 学',114)
 label(.515,.94,.224,.06,'#000','#fff','N A N H U',43,'600','Georgia')
 const sx=.627*2048,sy=.97*2048
 g.lineWidth=2;g.strokeStyle='white'
 g.beginPath()
 for(let k of [-1,1]){
  g.moveTo(sx+k*129,sy);g.lineTo(sx+k*187,sy)
  g.moveTo(sx+k*123,sy+3);g.lineTo(sx+k*182,sy+3)
 }
 g.stroke()
 label(.57,.942,.114,.014,null,'#fff','C  U  M  T',19,'500','Arial')
 label(.57,.982,.114,.014,null,'#fff','1  9  0  9',20,'600','Georgia')
 label(.75,.943,.084,.047,'#112b31','#ebfff8','km/h',42,'500','Arial')
 for(let i=0;i<3;i++)label(.836+i*.053,.943,.053,.047,'#112b31',i===1?'#ffc581':'#92e7d1',['D','R','P'][i],65,'600','Arial')
 // Share one texture between the roadside plates and the shuttle LED.
 for(let i=0;i<=platforms.length;i++){
  const n=platforms[i]?.[0]||'南湖环线'
  label(0,.75+i*.019,.25,.019,'#0d1918','#ffd57b',i===platforms.length?'中国矿业大学　　校园小巴':'下一站　　'+n,31,'600')
  label(.875,.375+i*.024,.125,.024,'#f2efda','#12453b',n,36,'700')
 }
 const a=new T.CanvasTexture(c);a.flipY=false;a.anisotropy=4
 return a
}
