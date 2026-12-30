import {Kit,mat4,positionMatrix,rot,PI,TAU,sin,cos,offset,smooth,max,abs,sq,clamp} from './kit.js'
import {dist2} from './ground.js'
const white=0xffffff,metal=0xabb5b9,black=0x263536,green=0x24635b,tan=0xd49956
function rail(){
 const g=new Kit()
 for(let i of [-1,1]){
  g.box([i*1.24,0,.033],[.172,.172,.065],black,.026)
  g.rod([i*1.24,0,.069],[i*1.24,0,.707],.045,green,11,.043,14)
  g.rod([i*1.24,0,.526],[i*1.24,0,.564],.047,tan,11,.047,14)
 }
 g.rod([-1.29,0,.31],[1.29,0,.31],.019,green,9,.019,14)
 g.rod([-1.347,0,.692],[1.347,0,.692],.052,0x8a6644,11,.052,24)
 for(let i of [-1,1])g.ball([i*1.347,0,.692],.053,metal,8,5,14)
 g.box([0,0,.494],[.61,.04,.167],0xece3cf,.013,0)
 for(let i of [-1,1])g.panel([-.298*i,-i*.021,.418],[.298*i,-i*.021,.418],[.298*i,-i*.021,.571],[-.298*i,-i*.021,.571],white,20,[.515,.81,.975,.933])
 return g.geometry()
}
function sign(){
 const g=new Kit()
 g.rod([0,0,0],[0,0,2.52],.062,green,13,.043,14)
 g.rod([0,0,0],[0,0,.36],.139,black,12,.081)
 g.rod([0,0,1.187],[0,0,1.256],.079,tan,12,.07,14)
 g.box([0,0,2.022],[.743,.121,1.186],green,.038)
 for(let i of [-1,1]){
  const quad=(lo,hi,v,w)=>g.panel([-.346*i,-i*.064,lo],[.346*i,-i*.064,lo],[.346*i,-i*.064,hi],[-.346*i,-i*.064,hi],white,21,[.25,v,.50,w])
  quad(2.241,2.573,.713,.789)
  g.panel([-.346*i,-i*.065,1.951],[.346*i,-i*.065,1.951],[.346*i,-i*.065,2.243],[-.346*i,-i*.065,2.243],white,33)
  quad(1.689,1.956,.856,.915)
  quad(1.469,1.695,.918,.972)
 }
 g.box([0,0,2.629],[.802,.265,.069],black,.022)
 g.box([0,0,2.59],[.748,.196,.025],0xffecc4,.007,22)
 return g.geometry()
}
function slider(glass){
 const g=new Kit()
 for(let i of [-1,1]){
  g.bone(i<0?0:1)
  if(glass){
   g.panel([0,0,.02],[.497*i,0,.02],[.497*i,0,.99],[0,0,.99],0x4c7c86,16)
  }else{
   for(let x of [.004,.49])g.box([x*i,0,.5],[.013,.061,.988],metal,.003,14)
   g.box([.25*i,0,.024],[.49,.063,.04],0x73848c,.003,14)
   g.box([.25*i,0,.976],[.49,.063,.041],black,.003,14)
   for(const side of [-1,1]){
    g.panel([.25*i-.239*side,-.013*side,.435],[.25*i+.239*side,-.013*side,.435],[.25*i+.239*side,-.013*side,.476],[.25*i-.239*side,-.013*side,.476],white,20,[.515,.71,.995,.78])
   }
  }
 }
 return g.geometry()
}
const matrix=mat4(),pair=[mat4(),mat4()],single=[matrix]
export function props(sys,s,camera){
 const target={x:camera.pos[0],y:camera.pos[1]}
 for(const p of s.traffic.stops){
  const q=p.sign
  if(dist2(q,target)>sq(122))continue
  positionMatrix(matrix,q.x,q.y,q.z+.03,q.yaw-.167)
  sys.get('sign',sign,14).append(single,undefined,[0,0,0,p.index])
 }
 for(const q of s.ground.props){
  if(dist2(q,target)>sq(96))continue
  positionMatrix(matrix,q.x,q.y,q.z,q.yaw)
  sys.get('rail',rail,8).append(single)
 }
 for(const q of s.ground.doors){
  if(dist2(q,target)>sq(56))continue
  const f=smooth(0,1,q.open)*q.w*.483
  for(const i of [-1,1]){
   const a=offset(q,i*f,.049,.014)
   const k=pair[i===1?1:0]
   positionMatrix(k,a[0],a[1],a[2],q.yaw)
   for(let j=0;j<3;j++){k.elements[j]*=q.w;k.elements[8+j]*=q.h}
  }
  sys.get('leaves',()=>slider(false),12).append(pair)
  sys.get('glass',()=>slider(true),12,true).append(pair)
 }
}
function ellipse(){
 const g=new Kit()
 g.panel([-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0],white,25)
 return g.geometry()
}
const soft=[0,0,0,0]
export function contact(sys,x,y,z,yaw,width,length,alpha,pitch=0,bank=0){
 positionMatrix(matrix,x,y,z+.018,yaw,pitch,bank)
 for(let j=0;j<3;j++){matrix.elements[j]*=width;matrix.elements[4+j]*=length}
 soft[0]=alpha
 sys.get('occlusion',ellipse,264,true).append(single,undefined,soft)
}
function notebook(){
 const g=new Kit()
 for(let i of [-1,1]){
  g.at(rot(.066,.052*i,0).setPosition(0,0,.017))
  g.box([.083*i,0,0],[.166,.198,.012],0x2e5755,.004)
  g.box([.083*i,0,.009],[.157,.186,.011],0xf9f2db,.002)
  for(let j=0;j<11;j++)g.box([.087*i,.078-j*.014,.015],[j%3?.122:.089,.0022,.0009],0x828c89)
 }
 return g.geometry()
}
function lunch(n){
 const g=new Kit()
 const steel=0xb9c6c5
 g.box([0,0,.009],[.386,.289,.018],0x566969,.008,14)
 g.box([0,0,.019],[.383,.279,.018],steel,.006,14)
 for(let i of [-1,1]){
  const x=i*.092
  g.rod([x,-.016,.024],[x,-.016,.066],.058,0xf4ead5,14,.082)
  g.ring([x,-.016,.067],[0,0,1],.082,.0036,0xf7edda,16,4)
  g.ball([x,-.016,.063],[.073,.077,.025],i===1?0xe8dfbd:[0xaa572e,0x4d793f,0xb68f39][n],10,6)
  for(let k=0;k<7;k++){
   let colour=i===1?0xf6eece:[0xda7e44,0xacc469,0xb54f3a,0x609446,0x9a4934][(k+n)%5]
   g.ball([x+.043*cos(k*2.4),-.016+.042*sin(k*2.4),.083],[.014,.012,.007],colour,5,3)
  }
 }
 return g.geometry()
}
const veil=[0,0,0,0]
export function book(sys,a){
 if(!a.seated||a.fit!=null&&a.fit<.634)return
 const meal=!!a.eat,n=(a.id||0)%3
 const [x,y,z]=offset(a.seated,0,meal?.448:a.desk==='lecture'?.505:.526,meal?.778:a.desk==='lecture'?.784:.788)
 positionMatrix(matrix,x,y,z,a.seated.yaw+.025*sin(x+2*y))
 veil[0]=a.user?0:a.veil||0
 sys.get(meal?'tray'+n:'notebook',meal?()=>lunch(n):notebook,meal?51:118).append(single,undefined,undefined,0,0,veil)
}
