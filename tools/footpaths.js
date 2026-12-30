// Bake and verify pedestrian strips from the exact navigation export. Only
// independent walkers use these curves. They never take the player's input.
import fs from 'node:fs'
import {loadGame} from '../tests/world.js'
import {world,Path,oval,circuits} from '../src/paths.js'
import {onBody} from '../src/ground.js'
import {Transport} from '../src/transport.js'
import {sin,cos,hypot,abs,sq,min,max,PI,atan2,rand} from '../src/kit.js'
const g=loadGame(),t=new Transport(g)
const blueprints=JSON.parse(fs.readFileSync('work/paths.json'))
const r=rand(200903)
let strips=[],stats={},used=new Set(),index=0
const key=(x,y)=>Math.floor(x*.1)*5000+Math.floor(y*.1)
let grid=new Map()
for(const car of g.parked){
 const k=key(car.x,car.y)
 if(!grid.has(k))grid.set(k,[])
 grid.get(k).push(car)
}
function occupied(x,y,z){
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const a=grid.get(key(x,y)+i*5000+j)
  if(a&&a.some(c=>abs(c.z-z)<1.57&&onBody(c,x,y,.416)))return true
 }
 return false
}
function zone(x,y){
 if(x>=-231&&x<=-30&&y>=119&&y<287)return 'library'
 if(y>-282&&y<92&&x>=-440&&x<-35)return 'class'
 if(y>-85&&y<348&&x>=-93&&x<165)return 'lake'
 if(y>514&&x>-146&&x<100)return 'play'
 if(x<-448&&x>-628&&y>=-353&&y<211)return 'dorm'
 if((x>165&&x<436&&y>23&&y<498)||(x>-230&&x<-90&&y<-263))return 'class'
 return 'road'
}
function emit(arr,tag,closed,ratio){
 let l=0
 if(arr.length<5)return
 for(let i=1;i<arr.length;i++){
  const a=arr[i-1],b=arr[i]
  l+=hypot(b[0]-a[0],b[1]-a[1])
 }
 if(l<(tag==='dining'?6.9:tag==='custom'?8:12.5))return
 let b=arr[(arr.length*.5)|0],k=tag==='auto'?zone(b[0],b[1]):tag
 if(!stats[k])stats[k]={n:0,m:0}
 stats[k].n++;stats[k].m+=l|0
 let lo=[0,0,0],delta=[]
 for(let i=0;i<arr.length;i++)for(let j=0;j<3;j++){
  let v=Math.round(arr[i][j]*1000)
  delta.push(v-lo[j]);lo[j]=v
 }
 strips.push([k,+closed,ratio,delta]);index++
}
function line(tag,p,lane=0,ratio=1,height=null,corner=.6,closed=false){
 if(p.length<2)return
 const path=new Path(g,p,{lane,corner,height,step:tag==='track'?1.35:.451,closed})
 let a=[],ok=true
 for(let n of path.nodes){
  let {x,y,z}=n
  const h=g.valid(x,y,z)
  if(!Number.isFinite(h)||occupied(x,y,z)||abs(h-z)>.244||a.length&&abs(h-a[a.length-1][2])>.294){
   emit(a,tag,false,ratio);a=[];ok=false;continue
  }
  a.push([x,y,h])
  if(!closed&&a.length>=236){emit(a,tag,false,ratio);a=[a[a.length-1]]}
 }
 emit(a,tag,closed&&ok,ratio)
}
const label=(m)=>m==='dining'?'dining':m==='library'?'library':m==='sports'?'play':m==='residence'?'dorm':m.includes('museum')?'museum':['landmarks','teachingsite','教学楼','colleges'].includes(m)?'class':['lake','jinghu','yuetai','flagquay'].includes(m)?'lake':'auto'
for(const q of blueprints){
 const {module:m,nodes:p,start,name}=q
 if(!p||p.length<2)continue
 let a=p[0],b=p[p.length-1],k=[a,b].map(e=>e.map(x=>Math.round(x*.31)).join('_')).sort().join('/')+'~'+Math.round(start/1.57)
 if(used.has(k)||name.match(/返程|返向|回程|原路|反向|下行|往返|返回|·回/))continue
 used.add(k)
 if(m==='residence'&&r()>.37||m==='sports'&&name.match(/看台|彩台|内梯/))continue
 const h=g.nav.ground(...a)+(start||0)
 line(label(m),p,0,m==='dining'?.83:m==='library'?.78:m==='residence'?.42:.54,h,.18)
}
for(const [id,name,w,k,p] of world.roads){
 if(w>=8&&k!=='steps'){
  // Pavement and the shoulder on either side. Leave a clear two-way lane.
  for(let side of [-1,1])line('auto',p,(w*.5+1.29)*side,.976,null,3.7)
  if(w>9.8)for(let side of [-1,1])line('auto',p,(w*.5-.58)*side,.589,null,3.7)
 }else if(k!=='steps'){
  if(w>=4.4){
   for(let side of [-1,1])line('auto',p,side*(w*.5+.58),.77,null,1.88)
  }else line('auto',p,.26,.72,null,.91)
 }
}
for(const field of circuits().track){
 for(let lane of [1,2,4,6,8])line('track',oval(field,lane),0,.65,null,0,true)
}
// Additional flows for the afternoon front steps, tree-lined corridors,
// weekend lakeside walks, dining entrances and the sports grounds.
const lib=(a,b)=>[-144.675+.8*a+.6*b,207.023-.6*a+.8*b]
for(const j of [-13.6,-8.7,-4.7,-2.51,.18,2.85,5.31,9.81,13.27]){
 line('arrival',[lib(-42,j*1.58),lib(-33,j),lib(-18,j*.85),lib(-5,j*.69),lib(3,j*.4),lib(6,j*.09),lib(10,j*.066),lib(23,j*.088)],0,.93,null,.46)
}
for(let j of [-40.2,-37.8,-34.9,-32.6]){
 line('arrival',[lib(j,-45),lib(j,-17),lib(j,10),lib(j,36)],0,1.1)
}
for(let [x,y] of [[-449,-92],[-448,-179],[-447,-300],[-448,-48]]){
 line('cross',[[x-16,y-1],[x-9,y],[x+10,y],[x+26,y+.7]],0,.76)
}
for(const p of [
 [[-209,198],[-186,231],[-147,282],[-134,300]],
 [[-163,96],[-130,98],[-125,94],[-124,41],[-124,-48]],
 [[-128,-44],[-128,-6],[-128,36],[-128,92]],
 [[-126,-50],[-42,-50],[42,-50]],
 [[-96,-5],[-78,1],[-60,0],[-32,-5]],
 [[49,-51],[44,-10],[55,7],[87,44],[120,80]],
 [[54,-46],[50,-12],[89,26],[138,87]],
 [[82,33],[115,74],[138,97]],
 [[-343,21],[-316,21],[-306,21]],
 [[-352,-97],[-351,-40],[-348,23],[-342,42]],
 [[-464,-300],[-463,-284],[-454,-274]],
 [[-447,-306],[-468,-301.8],[-472,-300.8],[-473,-289]],
 [[-481,157],[-475,173],[-463,186]],
 [[-423,-90],[-379,-91],[-351,-92]],
 [[-560,-47],[-540,-37],[-518,-35]],
 [[-63,557],[-35,559],[28,561]],
 [[-175,661],[-193,662],[-211,677]],
 [[82,583],[57,547],[38,519]]
])line('auto',p,0,1.14,null,.51)
fs.writeFileSync('src/data_walk.js','export default '+JSON.stringify(strips)+'\n')
console.log('Baked pedestrian paths',strips.length,stats)

