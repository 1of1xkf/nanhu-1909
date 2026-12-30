// Two-wheel models in metres. Wheel, fork, crank, pedal and stand pivots
// share the same anchors used by the rider's hand and leg targets.
import {Kit,PI,TAU,sin,cos,abs,mat4,positionMatrix,pivot,clamp,mix,smooth,sm,rot,v3,sat,srgb} from './kit.js'
const white=0xffffff,tyre=0x262629,tread=0x1b1d21,hub=0xaaaaac,steel=0x87919a,silver=0xbec6c9,rubber=0x26282c,trim=0x4b5053,gloss=0x252931
const X=[1,0,0],Y=[0,1,0]
import {mirror} from './rear.js'
export const wheelInfo={
 share:{type:'share',name:'共享单车',r:.327,front:.554,rear:-.545,neck:.415,grip:.314,height:1.096,seat:.885,sit:-.167,crank:[0,.019,.316]},
 cycle:{type:'cycle',name:'自行车',r:.344,front:.55,rear:-.54,neck:.432,grip:.352,height:1.053,seat:.9,sit:-.154,crank:[0,.019,.316]},
 ebike:{type:'ebike',name:'电动车',r:.229,front:.587,rear:-.59,neck:.454,grip:.37,height:1.061,seat:.765,sit:-.162,crank:null}
}
export const bikePalettes={
 share:[0x2890cc,0x154775,0xf1ca41,0x484445,0x262524],
 cycle:[0xac593c,0x733e31,0x593627,0x54423a,0x241e1c],
 ebike:[0xc4e1d7,0x2f5054,0xf7eac9,0x3a4a4a,0x2d2724]
}
export function paintVehicle(type,c){
 let pal=bikePalettes[type]||[0xe4e4e0,0x285854,0xbd8753,0x34383b,0x222322]
 if(c)pal=[c,...pal.slice(1)]
 return pal.map(srgb)
}
function wheel(g,r,y,motor,front,L){
 const p=[0,y,r],D=L===0,H=L<2
 const count=[38,26,16][L],S=[10,7,5][L]
 const width=motor?.048:.022
 g.ring(p,X,r-width,width,tyre,count,S,15)
 g.ring(p,X,r-width*2.1,.012,motor?0xa5a8a4:steel,count,5,14)
 if(D)for(const d of [-1,1]){
  g.ring([d*width*.87,y,r],X,r-width*1.43,motor?.0027:.0024,motor?0x48474a:0xd0cbc2,36,4)
  g.ring([d*.011,y,r],X,r-width*2.4,.0034,0xdcd8d2,36,5,14)
 }
 const spoke=motor?6:(L===0?28:L===1?14:8)
 for(let i=0;i<spoke;i++){
  const a=i*TAU/spoke,h=r-2*width-.007,m=motor?.059:.028
  g.rod([(i%2-.5)*(motor?.026:.067),y+m*cos(a+.34),r+m*sin(a+.34)],[0,y+h*cos(a),r+h*sin(a)],motor?.019:.0017,motor?gloss:0x858b8a,D?6:4,motor?.013:.0017,motor?0:14,false)
 }
 const R=motor?(front?.062:.136):.022
 g.rod([-.042,y,r],[.042,y,r],R,front?trim:gloss,H?20:10,R,14)
 g.rod([-.076,y,r],[.076,y,r],.014,silver,8,.014,14)
 if(motor&&D){
  g.rod([.047,y,r],[.053,y,r],.081,steel,22,.081,14)
  g.rod([.054,y,r],[.058,y,r],.046,0x1a1d20,16)
  g.ring([.055,y,r],X,.072,.003,0x3f4145,24,5)
  for(let n=0;n<10;n++)g.rod([.053,y+.061*cos(n*.628),r+.061*sin(n*.628)],[.054,y+.061*cos(n*.628),r+.061*sin(n*.628)],.004,gloss,6)
 }
 if(!motor&&H)g.box([0,y+.196,r+.088],[.013,.07,.021],0xf4ad38,.003)
}
function basket(g,y,z,c,detail,motor){
 const b=motor?.183:.176,r=.131
 const pts=(h,m)=>[[-b*m,y-r*m,h],[b*m,y-r*m,h],[b*m,y+r*m,h],[-b*m,y+r*m,h],[-b*m,y-r*m,h]]
 const top=pts(z+.193,1),base=pts(z,.812)
 g.line(top,.009,c,6);g.line(base,.006,c,5)
 g.box([0,y,z],[b*1.64,.217,.011],c)
 const n=detail?12:6
 for(let i=0;i<4;i++)for(let j=0;j<n;j++){
  const p=j/n,a=top[i].map((v,k)=>mix(v,top[i+1][k],p)),d=base[i].map((v,k)=>mix(v,base[i+1][k],p))
  g.rod(a,d,.0026,c,4,.0025,0,false)
 }
 if(detail)for(let j=1;j<5;j++)g.line(pts(z+.193*j/5,.812+.188*j/5),.0023,c,4)
 g.box([0,y-r+.01,z+.109],[.187,.014,.121],0x2a2e30,.006)
 if(detail){
  g.box([0,y+r-.003,z+.117],[.166,.012,.055],motor?0xe6ebdf:0x345969,.003)
  g.panel([.08,y+r+.004,z+.091],[-.08,y+r+.004,z+.091],[-.08,y+r+.004,z+.144],[.08,y+r+.004,z+.144],white,20,[.5,.25,.75,.375])
 }
}
function handle(g,m,L){
 const H=L<2,D=L===0,eb=m.type==='ebike'
 const z=m.height,y=m.grip
 g.bone(2)
 const a=m.neck
 g.rod([0,a+.042,.752],[0,a,z-.027],.019,silver,10,.018,14)
 if(eb){
  g.loft([[0,a,.838,.037,.051],[0,a,.938,.055,.078],[0,a,1.01,.102,.105],[0,a,1.064,.125,.083],[0,a,1.084,.083,.071],[0,a,1.094,.012,.032]],white,D?20:12,10,.83)
  g.rod([0,a+.066,1.012],[0,a+.13,1.012],.084,gloss,22,.082,14)
  g.rod([0,a+.131,1.012],[0,a+.14,1.012],.07,0xe1e8ed,20,.065,17)
  g.ring([0,a+.129,1.012],Y,.076,.007,0xd3d6dc,25,5,14)
  g.ring([0,a+.139,1.012],Y,.062,.005,0xfff4c4,26,5,17)
  if(H){
   g.at(rot(.638,0,0).setPosition(0,a-.091,1.097))
   g.box([0,0,0],[.18,.115,.026],gloss,.012)
   g.box([0,.003,.013],[.15,.089,.005],0x101c23,.002,14)
   g.panel([-.064,-.037,.016],[.064,-.037,.016],[.064,.043,.016],[-.064,.043,.016],white,29)
   g.at(null)
  }
 }else{
  g.rod([0,a,.84],[0,a,z],.018,0x5e6262,10,.019,14)
  g.rod([0,a,z],[0,a-.043,z],.021,trim,8)
  g.rod([0,a+.034,.868],[0,a+.099,.874],.031,gloss,12)
  g.rod([0,a+.092,.874],[0,a+.102,.874],.027,0xffefcc,12,.026,17)
 }
 for(const s of [-1,1]){
  g.line([[0,a-.022,z-.037],[s*.127,a-.014,z-.032],[s*.192,y+.014,z],[s*.321,y,z]],.013,eb?rubber:silver,8,14)
  g.rod([s*.194,y+.011,z],[s*.322,y,z],.018,eb?rubber:m.type==='cycle'?0x6d4431:0x1f2c35,9,.019,15)
  g.rod([s*.189,y+.013,z],[s*.198,y+.012,z],.025,trim,8,.024,14)
  if(H){
   g.line([[s*.186,y+.011,z],[s*.203,y+.066,z-.003],[s*.232,y+.069,z-.011],[s*.307,y+.055,z-.018]],.005,silver,6,14)
   if(!eb){
    g.line([[s*.19,y+.04,z],[s*.13,a+.08,z-.063],[s*.061,a+.089,z-.096],[0,a+.036,.867],[0,a-.01,.767]],.003,gloss,4)
   }else{
    g.line([[s*.179,y+.023,z],[s*.214,y+.047,z+.108],[s*.278,y+.083,z+.171],[s*.321,y+.053,z+.181]],.0068,gloss,7,14)
    if(D)mirror(g,[s*.32,y+.028,z+.19],.139,.089,-s*.287,.234,s+1,.92,.028)
    else g.ball([s*.32,y+.043,z+.191],[.081,.028,.053],0x252927,14,7)
    g.ball([s*.184,a+.035,1.032],[.032,.027,.017],0xf0a13c,10,6)
   }
  }
 }
 if(D&&!eb){
  g.rod([-.142,y+.054,z],[-.142,y+.054,z+.031],.013,trim,6)
  g.ball([-.142,y+.054,z+.037],[.026,.026,.014],silver,10,6,14)
 }
 const radius=m.r
 for(const s of [-1,1]){
  const strip=[[s*.061,m.front,radius],[s*.062,m.front-.073,radius+.31],[s*.025,a+.026,.735],[0,a,.88]]
  if(eb){
   g.rod(strip[0],strip[1],.024,gloss,8)
   g.rod(strip[1],[s*.06,a+.013,.758],.015,steel,8,.015,14)
  }else g.line(strip,.014,white,8,10)
 }
 if(m.type==='share')basket(g,.593,.752,0x263b44,D,false)
 if(eb)basket(g,.635,.665,0x2e3838,D,true)
}
function fender(g,y,z,r,w,from,to,c,slot,n=20){
 const base=g.p.length/3
 for(let i=0;i<=n;i++){
  const a=mix(from,to,i/n)
  for(let j=0;j<5;j++){
   const t=(j/4-.5)*2.68,d=r+.013+w*.49*cos(t)
   g.vert([w*sin(t),y+d*cos(a),z+d*sin(a)],[sin(t),cos(t)*cos(a),cos(t)*sin(a)],c,[i/n,j/4],slot)
   const k=base+i*5+j
   if(i&&j)g.quad(k-6,k-1,k,k-5)
  }
 }
}
function bikeFrame(g,m,L){
 const y=m.sit,r=m.r,D=L===0,H=L<2,share=m.type==='share',a=[0,m.rear,r],b=m.crank
 g.bone(0)
 const c=[0,y+.032,.773],d=[0,m.neck+.057,.656],e=[0,m.neck,.878]
 g.rod(b,c,share?.041:.023,white,10,share?.031:.022,10)
 g.rod(b,d,share?.042:.025,white,10,share?.043:.024,10)
 g.rod(d,e,.029,white,10,.03,10)
 if(!share)g.rod(c,[0,m.neck+.017,.811],.018,white,9,.019,10)
 else g.line([[0,-.082,.555],[0,.062,.491],[0,.274,.511],[0,.457,.718]],.024,white,9,10)
 g.rod(c,[0,y,m.seat-.032],.014,silver,10,.013,14)
 g.rod([0,y+.018,.77],[0,y+.015,.8],.022,gloss,10)
 g.ball([0,y-.041,m.seat-.028],[.102,.104,.031],share?rubber:0x653b28,H?18:9,7,15)
 g.ball([0,y+.056,m.seat-.03],[.049,.112,.028],share?rubber:0x653b28,12,6,15)
 for(const s of [-1,1]){
  g.rod([s*.053,m.rear,r],c,.012,white,7,.012,10)
  g.rod([s*.053,m.rear,r],[s*.032,b[1],b[2]],.013,white,7,.016,10)
  if(H){
   g.rod([s*.052,m.rear,r],[s*.028,m.rear-r*.91,r+.115],.003,trim,4)
   g.rod([s*.052,m.rear,r],[s*.14,m.rear-.091,.725],.006,silver,5,.006,14)
  }
  if(share){
   const x=s*.061
   for(let j=0;j<16;j++){
    const u=.16+j*.178,v=u+.178
    g.panel([x,m.rear+.09*cos(u),r+.09*sin(u)],[x,m.rear+.337*cos(u),r+.337*sin(u)],[x,m.rear+.337*cos(v),r+.337*sin(v)],[x,m.rear+.09*cos(v),r+.09*sin(v)],white,10)
   }
   g.box([x,m.rear,r+.201],[.008,.19,.047],0xeeeadd,.003)
  }
 }
 g.box([0,m.rear-.02,r+.379],[.122,.35,.023],share?gloss:steel,.008,14)
 if(D)for(const x of [-.051,.051])g.rod([x,m.rear-.198,r+.4],[x,m.rear+.186,r+.4],.006,trim,6)
 g.box([0,m.rear-.214,r+.337],[.077,.025,.041],0xa6151a,.008,18)
 fender(g,m.rear,r,r,.034,.13,3.19,share?white:0xbbbbb9,share?10:14)
 g.bone(2);fender(g,m.front,r,r,.034,1.,2.96,share?white:0xbcbcb9,share?10:14)
 g.bone(0)
 if(H){
  g.rod([.069,m.rear,r+.04],[.069,b[1],b[2]+.084],.006,gloss,6)
  g.rod([.069,m.rear,r-.04],[.069,b[1],b[2]-.084],.006,gloss,6)
  g.rod([.06,m.rear,r],[.076,m.rear,r],.048,trim,14)
 }
 g.rod([-.079,b[1],b[2]],[.079,b[1],b[2]],.021,steel,8,.021,14)
 g.bone(4)
 g.ring([.067,b[1],b[2]],X,.082,.009,silver,H?25:12,5,14)
 for(let i=0;i<5;i++)g.rod([.067,b[1],b[2]],[.067,b[1]+.082*cos(i*1.257),b[2]+.082*sin(i*1.257)],.008,steel,5)
 for(const s of [-1,1]){
  g.bone(4).rod([s*.077,b[1],b[2]],[s*.086,b[1],b[2]+s*.149],.012,0x797c81,7,.009,14)
  g.bone(s>0?5:6).box([s*.124,b[1],b[2]+s*.149],[.105,.077,.021],tread,.008)
  if(H)g.box([s*.124,b[1]-.04,b[2]+s*.149],[.061,.004,.012],0xdaa236)
 }
}

function scooter(g,m,L){
 const n=L?14:24,H=L<2
 g.bone(0)
 // Moulded fairing, footwell and a lowered central battery case.
 g.loft([[0,-.164,.239,.08,.133],[0,-.166,.263,.159,.213],[0,-.214,.403,.18,.285],[0,-.28,.51,.22,.365],[0,-.298,.615,.221,.394],[0,-.322,.676,.199,.345],[0,-.323,.704,.163,.289],[0,-.324,.715,.023,.108]],white,n,10,.71)
 g.loft([[0,-.305,.649,.16,.294],[0,-.329,.684,.182,.344],[0,-.335,.708,.183,.347],[0,-.327,.716,.166,.327]],gloss,n,15,.81)
 g.loft([[0,-.303,.695,.173,.335],[0,-.312,.748,.18,.342],[0,-.314,.772,.153,.333],[0,-.328,.783,.135,.253],[0,-.332,.784,.005,.055]],0x493d38,n,15,.85)
 g.loft([[0,.231,.119,.132,.244],[0,.207,.135,.159,.27],[0,.161,.19,.188,.298],[0,.146,.202,.181,.302],[0,.177,.206,.132,.204]],white,n,10,.54)
 g.box([0,.157,.214],[.357,.524,.027],0x333b3e,.013,15)
 g.loft([[0,.38,.126,.108,.054],[0,.381,.168,.157,.095],[0,.397,.23,.174,.094],[0,.429,.471,.184,.083],[0,.454,.692,.164,.063],[0,.462,.812,.152,.077],[0,.459,.87,.108,.048],[0,.461,.889,.03,.013]],white,n,10,.74)
 g.loft([[0,.357,.24,.136,.03],[0,.367,.31,.135,.048],[0,.392,.475,.146,.043],[0,.391,.635,.132,.042],[0,.402,.71,.123,.044],[0,.405,.73,.062,.034]],0x334245,n,15,.66)
 g.box([0,.357,.64],[.22,.033,.09],0x29383d,.015)
 g.box([0,.332,.628],[.151,.024,.015],0x50585b,.005)
 if(H){
  for(let i=-4;i<=4;i++)g.rod([.031*i,-.05,.228],[.031*i,.308,.228],.0036,0x555858,5)
  g.ball([0,.335,.8],[.026,.025,.027],0x35383c,9,6,14)
  g.line([[0,.33,.8],[0,.298,.74],[.02,.305,.738],[.019,.322,.761]],.007,0xafb0ad,6)
 }
 g.bone(2)
 fender(g,m.front,m.r,m.r,.069,.35,2.99,white,10)
 g.bone(0)
 fender(g,m.rear,m.r,m.r,.072,.18,3.07,gloss,0)
 for(const s of [-1,1]){
  g.rod([s*.07,m.rear,m.r],[s*.092,-.173,.269],.031,trim,8,.044)
  g.line([[s*.132,-.445,.649],[s*.152,-.553,.743],[s*.152,-.697,.726],[s*.081,-.728,.724],[0,-.728,.724]],.012,0x8a8c8e,7,14)
  g.line([[s*.164,-.416,.46],[s*.202,-.287,.51],[s*.197,-.138,.496],[s*.18,-.042,.455]],.007,white,6,11)
  g.box([s*.163,-.596,.568],[.041,.069,.041],0xffad35,.013)
  if(H){
   g.rod([s*.111,-.585,.232],[s*.171,-.486,.504],.019,0x9da1a3,7,.021,14)
   for(let j=0;j<5;j++){
    const v=j/7
    g.ring([s*(.127+.039*v),-.551+.072*v,.312+.162*v],[s*.1,.29,.954],.023,.004,0x383b3a,8,4)
   }
   g.rod([s*.171,-.135,.297],[s*.216,-.158,.294],.013,trim,5)
   g.box([s*.221,-.17,.31],[.04,.133,.026],rubber,.01)
  }
 }
 // Rear reflectors, lamp cluster, number plate, and backrest.
 g.box([0,-.663,.817],[.26,.087,.119],0x353a3a,.035,15)
 g.rod([-.07,-.684,.725],[-.07,-.674,.818],.012,steel,8,.012,14)
 g.rod([.07,-.684,.725],[.07,-.674,.818],.012,steel,8,.012,14)
 g.box([0,-.692,.586],[.244,.049,.091],0x562529,.023)
 g.box([0,-.721,.598],[.194,.022,.037],0xdd2621,.009,18)
 g.box([0,-.712,.507],[.172,.027,.081],0x243331,.008)
 g.panel([-.078,-.728,.474],[.078,-.728,.474],[.078,-.728,.54],[-.078,-.728,.54],white,20,[.25,.25,.5,.375])
}
export function makeCycle(type,L=0){
 const g=new Kit(),m=wheelInfo[type],eb=type==='ebike'
 g.bone(1);wheel(g,m.r,m.rear,eb,false,L)
 g.bone(3);wheel(g,m.r,m.front,eb,true,L)
 handle(g,m,L)
 if(eb)scooter(g,m,L)
 else bikeFrame(g,m,L)
 g.bone(7).rod([-.057,-.186,.244],[-.16,-.293,.001],.009,trim,6)
 g.box([-.16,-.293,.009],[.052,.038,.012],trim,.004)
 return g.geometry()
}
export function helmet(g){
 const r=.135
 g.bone(3)
 const begin=g.p.length
 g.loft([[0,-.019,1.625,.095,.102],[0,-.016,1.651,.104,.121],[0,-.012,1.697,.112,.141],[0,-.006,1.74,.108,.145],[0,-.008,1.783,.088,.126],[0,-.01,1.816,.05,.081],[0,-.01,1.825,.0001,.0001]],0xefe8dc,24,23,.95)
 for(let i=begin;i<g.p.length;i+=3)g.p[i+2]+=.065*smooth(.0,.081,g.p[i+1])*(1-smooth(1.658,1.746,g.p[i+2]))
 for(const d of [-1,1]){
  g.rod([d*.076,-.002,1.649],[d*.108,-.002,1.649],.029,gloss,13,.023)
  g.line([[d*.086,-.003,1.651],[d*.073,.033,1.585],[d*.033,.049,1.548],[0,.053,1.546]],.0063,0x302f2e,5)
 }
 g.ball([0,.087,1.708],[.103,.084,.009],0xe7e4d9,21,6)
 g.box([0,-.134,1.68],[.072,.008,.021],0xad392c,.003)
 return g.geometry()
}
const scratch=Array.from({length:8},mat4),stand=[-.057,-.186,.244],foot=v3()
const vlight=v3(),vdir=v3()
export function drawCycle(sys,v,root,L=0){
 const m=wheelInfo[v.type],eb=v.type==='ebike'
 const B=scratch,ang=v.wheel||0,st=v.steer||0,ped=v.pedal||0
 B[0].copy(root)
 pivot(B[1],root,[0,m.rear,m.r],-ang)
 pivot(B[2],root,[0,m.neck,m.r],0,0,-st)
 pivot(B[3],B[2],[0,m.front,m.r],-ang)
 if(!eb){
  pivot(B[4],root,m.crank,-ped)
  for(let i=0;i<2;i++){
   const d=i===0?1:-1
   pivot(B[5+i],B[4],[d*.124,m.crank[1],m.crank[2]+d*.149],ped)
  }
 }else for(let j=4;j<=6;j++)B[j].copy(root)
 pivot(B[7],root,stand,-1.23*(v.rider||v.traffic?1:v.fit||0))
 sys.get(v.type+'_'+L,()=>makeCycle(v.type,L),L?72:14).append(B,v.palette||paintVehicle(v.type),[v.lights?1:0,v.brake?1:0,Math.round((v.speed||0)*3.6),0])
 if(v.lights&&L<2){
  sys.addLamp(vlight.set(0,m.neck+.144,eb?1.015:.875).applyMatrix4(B[2]),vdir.set(0,1,-.168).transformDirection(B[2]).multiplyScalar(eb?.69:.29),v)
 }
}
export function cyclePose(v,s){
 const m=wheelInfo[v.type],d=s.scale||1
 const steer=v.steer||0,eb=v.type==='ebike'
 s.grips=[];s.soles=[]
 for(let sign of [-1,1]){
  let y=m.grip-m.neck-.063*d
  s.grips.push([(sign*.247*cos(steer)+y*sin(steer))/d,(m.neck+y*cos(steer)-sign*.247*sin(steer))/d,(m.height+.033*d)/d])
  const p=(v.pedal||0)+(sign===1?0:PI)
  s.soles.push([sign*(eb?.105:.125)/d,eb?.111/d:(-.052+.149*sin(p))/d,eb?.318/d:(.423+.149*cos(p))/d])
 }
 s.seatY=m.sit/d
 s.seatH=m.seat/d+.088
 s.steer=steer;s.pedal=v.pedal||0;s.vehicle=v.type
 s.restFoot=(v.standing??1)*(1-smooth(.06,1.16,abs(v.speed||0)))
 return s
}
