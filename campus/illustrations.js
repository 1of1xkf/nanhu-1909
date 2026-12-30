// Small locally typeset graphics carried by material ids. One image plane
// per panel, packed into the same array as the campus material library.
// No dependency on web fonts, photography or remote menu/pricing data.
const sets=[
 ['面食','#be3128','#fbd687','牛肉面','三鲜面','番茄面'],
 ['铁板饭','#1e433b','#f4cb82','香菇鸡饭','时蔬炒饭','鸡蛋饭'],
 ['家常小炒','#a6242a','#ffdca1','鱼香肉丝','宫保鸡丁','番茄炒蛋'],
 ['水饺','#126988','#fbe4a5','白菜鲜肉','韭菜鸡蛋','玉米鲜肉'],
 ['米线','#304679','#fac174','番茄米线','菌菇米线','三鲜米线'],
 ['烤饭','#183646','#ffbb3c','烤肉饭','孜然鸡饭','鸡排饭'],
 ['特色风味','#9c3627','#fde779','五花肉','香卤蛋','红烧肉'],
 ['茶饮','#397565','#ffd586','水果茶','柠檬茶','茉莉绿茶'],
 ['轻食','#773354','#f2ad9f','田园沙拉','烤鸡沙拉','紫薯沙拉'],
 ['小吃','#e78c27','#fff3a4','手工包子','鲜肉烧卖','南瓜饼'],
 ['烤肉','#212027','#fddd94','孜然烤肉','蜜汁烤肉','香辣烤肉'],
 ['米粉','#b44624','#ffefae','三鲜粉','牛肉粉','酸辣粉']
]
const tau=Math.PI*2,ink='#22262a'
import {historyArt} from './historyart.js'
import {historyPanels} from './historypanels.js'
import {historyLight} from './historylight.js'
import {hallArt,lesson} from './hallart.js'
export function drawing(id,dim){
 const [family,raw]=id.split('·'),j=parseInt(raw||'0',10)||0
 if(family==='校史')return j>=10?historyPanels(j-10,dim):historyArt(j,dim)
 if(family==='校史灯箱')return historyLight(j,dim)
 const el=document.createElement('canvas')
 el.width=el.height=dim
 const g=el.getContext('2d')
 const w=960,h=family==='讲堂'?[609,626,1319,1349][j]:family==='菜谱'?220:family==='灯箱'?248:540
 g.scale(dim/w,dim/h)
 let seed=52366+3917*j
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function rect(x,y,dx,dy,color){
   g.fillStyle=color;g.fillRect(x,y,dx,dy)
 }
 function dot(x,y,rx,ry,color,a=0){
   g.beginPath();g.ellipse(x,y,rx,ry,a,0,tau);g.fillStyle=color;g.fill()
 }
 function line(points,color,width,closed=false){
   g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i])
   if(closed){g.closePath();g.fillStyle=color;g.fill()}
   else{g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 }
 function label(text,x,y,size,color,align='center',weight=700,limit=950){
   g.font=weight+' '+size+'px "Microsoft YaHei","PingFang SC",system-ui,sans-serif'
   g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(text,x,y,limit)
 }
 function bowl(x,y,r,i){
   g.save();g.translate(x,y);g.scale(r/100,r/100)
   dot(4,8,101,101,'#0a15194a')
   const bg=g.createLinearGradient(-75,-75,70,74)
   bg.addColorStop(0,'#fffdf6');bg.addColorStop(.7,'#f4f0df');bg.addColorStop(1,'#cbbba9')
   dot(0,0,100,100,bg);dot(.5,1,91,91,'#61402c');dot(0,0,88,88,'#f2d6ab')
   const sub=j===4||j===0||j===11
   dot(0,0,84,84,sub?'#b75a18':'#e6c789')
   g.beginPath();g.arc(0,0,86,0,tau);g.clip()
   if(sub){
     for(let k=0;k<52;k++){
       const a=rand()*tau,t=rand()*80
       g.beginPath()
       g.ellipse(Math.cos(a)*t,Math.sin(a)*t,38*rand()+13,22*rand()+11,a,0,3.65)
       g.lineWidth=rand()*2+2;g.strokeStyle=k%2?'#e9ac61':'#fee299';g.stroke()
     }
   }else{
     for(let k=0;k<255;k++){
       const a=rand()*tau,t=Math.sqrt(rand())*88
       dot(Math.cos(a)*t,Math.sin(a)*t,5.6,2.6,k%3?'#fff0c6':'#f1d598',rand()*tau)
     }
   }
   for(let k=0;k<17;k++){
     const x=rand()*50-78,y=rand()*84-49,a=rand()*tau
     dot(x,y,11+rand()*17,7,k%2?'#467228':'#7b952a',a)
     dot(x,y,17,1.4,'#bfd455',a)
   }
   const filling=j===3||j===9?['#d69546','#e4ae68','#ffdaa0','#ffe7bc']:
        i%3===1?['#923716','#bb6121','#f29723','#f2bb52']:['#652b19','#a54522','#b8571e','#d87c28']
   for(let k=0;k<33;k++){
     const x=rand()*95-28,y=rand()*132-68,a=rand()*tau,s=5+rand()*11
     dot(x+1.9,y+2.5,s*1.22,s*.8,filling[0],a)
     dot(x,y,s*1.2,s*.71,filling[1+k%2],a)
     dot(x-2.2,y-2.4,s*.71,s*.29,filling[3],a)
   }
   if(i%2){dot(-5,29,36,28,'#fff2bb',.6);dot(-1,29,19,19,'#ee8311');dot(-7,22,6,3,'#ffd353',-.45)}
   for(let k=0;k<39;k++){
     const x=rand()*112-47,y=rand()*122-61
     dot(x,y,k%4===0?7:3,2.5,['#f02c14','#7faf2a','#3d8628','#ffe5b9'][k%4],rand()*tau)
   }
   g.restore()
 }
 function house(){
   // Original static public-information slide for the paired column displays.
   const bg=g.createLinearGradient(110,0,738,546)
   bg.addColorStop(0,'#18385e');bg.addColorStop(1,'#3a83ac');rect(0,0,w,h,bg)
   dot(753,164,71,71,'#f9c482')
   for(let i=0;i<4;i++){
     const a=[[0,h],[0,367]]
     for(let n=0;n<=44;n++)a.push([n*22,360+i*33+55*Math.sin(n/5+i*.83)+15*Math.sin(n/1.37+.4*i)])
     line([...a,[960,h]],['#78b1ba','#4b9aab','#326380','#1d4763'][i],1,true)
   }
   label('南 湖 食 集',49,64,28,'#ebcf9e','left')
   label('光盘行动',46,178,86,'#fff','left',750)
   label('按需取餐  ·  珍惜粮食',50,268,32,'#dcefff','left',500)
   rect(0,481,w,59,'#f7f1e6');label('用餐后请将餐具送至回收处',50,509,27,'#213751','left',600)
   label('U1818',904,513,31,'#18385e','right')
 }
 if(family==='课堂')lesson(j,g,rect,dot,line,label)
 else if(family==='讲堂')hallArt(j,g,h,rect,dot,line,label)
 else if(family==='屏幕')house()
 else if(family==='菜谱'||family==='灯箱'){
   const [name,red,gold,...dishes]=sets[j%sets.length]
   if(family==='灯箱'){
     rect(0,0,w,h,red)
     for(let n=0;n<65;n++)dot(rand()*w,rand()*h,2+rand()*8,2+rand()*8,'#ffffff11')
     rect(30,25,8,196,gold)
     label('南湖食集　·　U1818',71,58,24,gold,'left',550)
     label(name,69,135,72,'#fff9e8','left',760,340)
     label(dishes.join('   /   '),72,202,20,'#ffeac4','left',500,431)
     for(let k=0;k<3;k++)bowl(566+152*k,141-(k%2)*41,87+k*6,k)
     rect(0,0,w,6,gold);rect(0,242,w,6,gold)
   }else{
     rect(0,0,w,h,j%2?'#fff9ee':'#fffef3')
     for(let i=0;i<3;i++){
        const x=i*320
        rect(x,0,320,20,red);rect(x,20,320,6,gold)
        if(i)rect(x,38,2,156,'#dacdc3')
        bowl(x+97,116,80,i)
        label(dishes[i],x+244,95,31,ink,'center',680,132)
        label('现 制',x+245,143,17,red,'center',620)
        rect(x+212,165,67,3,red)
     }
     rect(0,h-10,w,10,red)
   }
 }else throw Error('未知画面 '+id)
 return el
}

