// Nanhu compact electric saloon and the campus shuttle. The cabin, doors, tyres,
// dashboard and lamp clusters are modelled in the same frame as the seats.
import {Kit,v3,mat4,rot,positionMatrix,pivot,PI,TAU,cos,sin,abs,mix,clamp,smooth,sat,minus,cross,norm} from './kit.js'
import {blades,sweep} from './windscreen.js'
import {mirror} from './rear.js'
import {wheelMatrix,grasp} from './steer.js'
const white=0xffffff,black=0x17191c,tar=0x202124,graphite=0x2a3037,chrome=0xadbbbe,steel=0x57606a,
 rubber=0x212125,glass=0x394d58,ice=0xfffde8,red=0xff241d,cream=0xe0dfd6
const X=[1,0,0],Y=[0,1,0]
export const cars={
 car:{type:'car',name:'轿车',r:.328,front:1.345,rear:-1.341,track:.80,halfW:.916,length:4.52,seat:[-.399,.048,.542],dash:[-.405,.556,.884],entry:[-1.25,.22,0],height:1.495},
 bus:{type:'bus',name:'校园小巴',r:.349,front:1.881,rear:-1.874,track:.907,halfW:1.042,length:5.86,seat:[-.596,1.82,.878],dash:[-.598,2.331,1.251],entry:[1.46,1.037,0],height:2.635}
}
export const busSeats=[ [.721,-.445,.901],[-.66,.481,.901],[-.66,-.445,.901],[.704,-1.368,.901],[-.67,-1.368,.901],[.704,-2.31,.945],[-.67,-2.31,.945],[.271,-2.31,.945],[-.22,-2.31,.945] ]
function tyre(g,m,x,y,L){
 const D=L===0,H=L<2,n=D?36:H?22:13,d=Math.sign(x),p=[x,y,m.r]
 const pr=(off)=>[x+d*off,y,m.r]
 const size=m.type==='bus'?.108:.103
 g.rod(pr(-size),pr(size),m.r-.014,rubber,n,m.r-.014,15)
 g.ring(p,X,m.r-.063,.067,0x16191b,n,H?8:5,15)
 if(H)for(const s of [-1,1])g.ring(pr(.061*s),X,m.r-.047,.047,0x212329,n,7,15)
 g.rod(pr(size),pr(size+.008),.229,graphite,n,.223,14)
 g.ring(pr(size+.012),X,.221,.011,chrome,n,5,14)
 g.rod(pr(size+.008),pr(size+.021),.079,steel,13,.063,14)
 if(H){
  g.rod(pr(size+.007),pr(size+.012),.169,0x525358,18,.167,14)
  g.rod(pr(size+.013),pr(size+.033),.052,0x21232a,12,.045,14)
  for(let j=0;j<10;j++){
   const a=TAU*j/10
   const point=(r,t,k)=>[x+d*(size+k),y+r*cos(a+t),m.r+r*sin(a+t)]
   g.panel(point(.045,-.245,.032),point(.215,.112,.013),point(.219,.32,.013),point(.064,.199,.03),0xadb5bb,14)
   if(D){
    g.rod(point(.056,.005,.03),point(.213,.101,.013),.007,0x707880,4,.005,14)
    if(!(j%2))g.rod(point(.037,0,.03),point(.037,0,.042),.009,chrome,6,.009,14)
   }
  }
  if(D)g.ring(pr(size+.029),X,.052,.004,white,16,5,14)
 }else g.rod(pr(size+.011),pr(size+.022),.164,steel,8,.098,14)
}
function seat(g,x,y,z,bus,D,flip=1){
 // z is the hip joint. A passenger is not simply hidden behind tinted glass.
 const w=bus?.412:.489,back=bus?0x26505b:0x383433,cloth=bus?0x467b81:0x524d49,edge=bus?0xc6d4d1:0x84776c
 const b=bus?.049:.063,p=y-.154*flip
 g.box([x,y+.055*flip,z-.111],[w,.41,.105],back,D?.043:.0,15)
 if(D)g.box([x,y+.069*flip,z-.065],[w-.054,.341,.045],cloth,.021,24)
 g.at(rot(.15*flip,0,0).setPosition(x,p-.035*flip,z+.194))
 g.box([0,0,0],[w,.105,.559],back,D?.047:0)
 if(D){
  g.box([0,b*flip,.016],[w-.06,.043,.458],cloth,.017,24)
  for(let h=0;h<5;h++)g.box([0,(b+.023)*flip,.078*h-.143],[w-.121,.003,.003],0x393f42)
 }
 g.at(null)
 if(bus){
  const a=[x-w*.35,p-.084*flip,z+.451],c=[x+w*.35,p-.084*flip,z+.451]
  g.line([a,[a[0],a[1],z+.533],[c[0],c[1],z+.533],c],.015,0xe1c084,D?7:5,24)
  g.rod([x,y,.328],[x,y,z-.139],.033,steel,8,.032,14)
 }else{
  for(let i of [-1,1])g.rod([x+i*.064,p-.082,z+.418],[x+i*.064,p-.098,z+.537],.008,steel,6,.008,14)
  g.box([x,p-.102,z+.535],[.284,.132,.178],back,D?.06:0)
 }
}
function dashboard(g,m,H){
 const bus=m.type==='bus'
 const [x,y,z]=m.dash
 g.bone(0).box([x,y+.157,z-.085],[.335,.164,.189],graphite,.041)
 g.rod([x,y+.122,z-.102],[x,y,z],.036,black,12,.054)
 g.box([x,y+.107,z+.045],[.334,.026,.127],0x142026,.012)
 if(H){
  g.panel([x-.116,y+.092,z+.004],[x+.116,y+.092,z+.004],[x+.116,y+.092,z+.108],[x-.116,y+.092,z+.108],white,29)
  g.box([x+.396,y+.083,z-.003],[.275,.039,.183],black,.011)
  g.panel([x+.274,y+.061,z-.08],[x+.518,y+.061,z-.08],[x+.518,y+.061,z+.078],[x+.274,y+.061,z+.078],white,21,[0,.5,.25,.75])
  for(let i=0;i<5;i++)g.box([x+.294+i*.046,y+.061,z-.113],[.032,.014,.022],steel,.005)
  g.line([[x+.301,y+.043,z-.237],[x+.318,y-.036,z-.173],[x+.318,y-.058,z-.13]],.018,graphite,8)
  g.ball([x+.318,y-.064,z-.126],[.027,.042,.029],steel,9,6)
 }
 g.bone(6)
 g.at(rot(-.48,0,0).setPosition(x,y,z))
 g.ring([0,0,0],Y,bus?.189:.168,.016,0x1f2326,H?30:16,7,15)
 g.box([0,0,0],[.129,.074,.098],0x38373a,.027)
 g.box([0,-.04,0],[.043,.004,.016],chrome,0,14)
 for(let i=0;i<3;i++){
  const a=i===2?-PI*.5:i*PI
  g.rod([.036*cos(a),0,.036*sin(a)],[(bus?.186:.166)*cos(a),0,(bus?.186:.166)*sin(a)],.026,graphite,7,.017)
 }
 g.at(null).bone(0)
}
function transverse(g,rows,c,tag,n=20,ex=.84){
 g.loft(rows,c,n,tag,ex,1)
}
function label(g,x,y,z,w,h,uv,reverse=false,luminate=false){
 const s=(reverse?-1:1)*w/2
 g.panel([x-s,y,z-h/2],[x+s,y,z-h/2],[x+s,y,z+h/2],[x-s,y,z+h/2],white,luminate?21:20,uv)
}
function sideLabel(g,d,x,y,z,w,h,uv,lit=false){
 const b=w/2*d
 g.panel([x*d,y-b,z-h/2],[x*d,y+b,z-h/2],[x*d,y+b,z+h/2],[x*d,y-b,z+h/2],white,lit?21:20,uv)
}
function section(t,table){
 for(let j=1;j<table.length;j++){
  const a=table[j-1],b=table[j]
  if(t>b[0])continue
  const s=sat((t-a[0])/(b[0]-a[0]))
  return a.map((v,i)=>mix(v,b[i],s))
 }
 return table[table.length-1]
}
const shoulders=[[-2.24,.74,.754],[-2.187,.818,.802],[-2.088,.866,.829],[-1.875,.895,.855],[-1.4,.912,.876],[-.94,.9,.87],[-.44,.915,.863],[.55,.91,.844],[.976,.891,.828],[1.266,.91,.799],[1.72,.883,.756],[1.958,.845,.695],[2.118,.793,.658],[2.221,.694,.635]]
const doors=[-.235,.92]
function flank(g,d,L){
 const ns=L===0?15:L===1?10:6
 // Rounded cut line for both wheel arches, filled by the rotating tyres.
 const strips=[[-2.24,-1.71,3],[-1.71,-.971,ns],[-.971,doors[0],4],[doors[0],doors[1],7],[doors[1],.976,1],[.976,1.714,ns],[1.714,2.22,4]]
 for(let i=0;i<strips.length;i++){
  const [y0,y1,n]=strips[i],base=g.p.length/3,door=i===3&&d<0
  g.bone(door?5:0)
  for(let j=0;j<=n;j++){
   const cut=i===1||i===5,y=mix(y0,y1,cut?.5-.5*cos(j/n*PI):j/n),[,w,z]=section(y,shoulders)
   const h=cut?.325+.363*sin(j/n*PI):.162+.051*(smooth(1.81,2.2,abs(y)))
   const rows=[[-.028,h],[-.005,mix(h,z,.13)],[0,mix(h,z,.69)],[-.001,z-.056],[-.019,z-.016],[-.062,z]]
   const normals=[[.91,-.32],[1,-.05],[.997,.07],[.955,.16],[.74,.59],[.255,.956]]
   for(let k=0;k<rows.length;k++){
    const [x,t]=rows[k],[nx,nz]=normals[k]
    g.vert([d*(w+x),y,t],[d*nx,.085*Math.sign(y),nz],k===0?0xafafaf:white,[0,0],10)
    let at=base+j*6+k
    if(j&&k)g.quad(at-7,at-1,at,at-6)
   }
  }
 }
 g.bone(0)
 for(let m of [-1.341,1.345]){
  for(let i=0;i<ns;i++){
   const arch=a=>[d*.895,m+.363*cos(a),.328+.361*sin(a)]
   const p=arch(i*PI/ns),q=arch((i+1)*PI/ns)
   g.panel(p,q,[d*.62,q[1],q[2]],[d*.62,p[1],p[2]],black)
   if(L<2)g.rod(p,q,.011,0x323337,5)
  }
 }
 g.rod([d*.889,-.968,.177],[d*.89,.975,.177],.026,graphite,7)
 for(const y of [-1.218,-.249,.913]){
  const [,w,z]=section(y,shoulders)
  g.line([[d*(w-.042),y,z],[d*(w+.004),y-.021,z-.096],[d*(w+.005),y+.072,abs(y)>1?.7:.253]],.0045,0x35373b,4)
 }
 for(const y of [-1.06,.006]){
  g.bone(y>-.22&&d<0?5:0).box([d*.919,y,.746],[.025,.162,.028],chrome,L?.0:.011,14)
 }
 g.bone(0)
}
function saloon(g,windows,L){
 const D=L===0,H=L<2,n=D?22:14
 // Front, rear and side panes have a slight tint and unobstructed sightlines.
 const front=[[-.807,.983,.825],[.807,.983,.825],[.631,.237,1.384],[-.631,.237,1.384]]
 const back=[[.817,-1.679,.871],[-.817,-1.679,.871],[-.615,-.948,1.36],[.615,-.948,1.36]]
 if(windows){
  g.panel(...front,glass,37);g.panel(...back,glass,16)
 }else{
  g.box([0,-.071,.203],[1.672,3.23,.154],black)
  g.box([0,-.95,.467],[1.63,1.12,.574],graphite)
  g.box([0,1.49,.414],[1.421,1.231,.374],tar)
  g.box([0,.915,.65],[1.68,.482,.288],0x373739,H?.082:0)
  g.box([0,.083,.416],[.206,.96,.327],0x393537,H?.053:0)
  g.box([0,-.04,.596],[.164,.391,.065],0x59514b,.032)
  g.box([0,-1.657,.502],[1.589,.783,.562],graphite)
  for(const d of [-1,1])flank(g,d,L)
  // Stamped roof, bonnet and raised boot lid.
  transverse(g,[[0,-1.026,1.339,.548,.015],[0,-.958,1.362,.662,.052],[0,-.815,1.392,.691,.061],[0,-.53,1.417,.7,.068],[0,-.12,1.418,.708,.069],[0,.14,1.392,.685,.065],[0,.266,1.358,.653,.043],[0,.282,1.357,.597,.024]],white,10,n,.46)
  function skin(rows){
   const a=g.p.length/3
   for(let j=0;j<rows.length;j++){
    const [y,w,z]=rows[j]
    for(let i=0;i<=10;i++){
     const x=i/5-1
     g.vert([w*x,y,z+.048*(1-x*x)],[x*.106,y>1?.168:-.064,1],white,[0,0],10)
     let k=a+j*11+i
     if(i&&j)g.quad(k-12,k-1,k,k-11)
    }
   }
  }
  skin(shoulders.filter(a=>a[0]>.9).map(([y,w,z])=>[y,w-.049,z-.003]))
  skin(shoulders.filter(a=>a[0]<-1.25).map(([y,w,z])=>[y,w-.049,z-.005]))
  // Bridge the shoulder profiles to the pressed, radiused bumpers. The upper
  // edge shares the actual bonnet samples, including the curvature at centre.
  for(const end of [-1,1]){
   const [y,w,z]=end===1?shoulders[13]:shoulders[0],start=g.p.length/3
   for(let i=0;i<=10;i++){
    const t=i/5-1, u=t*t
    const profile=[
     [(w-.049)*t,z+.048*(1-u)-.004,.0,.52],
     [(w-.017)*t,z+.036*(1-u)-.019,.005,.38],
     [(w-.010)*t,z-.079,.009,.08],
     [(w-.012)*t,.435,.003,.04],
     [(w-.006)*t,.373,.007,.17],
     [(w-.007)*t,.258,.009,-.04],
     [(w-.024)*t,.204,-.023,-.58],
     [(w-.032)*t,.194,-.10,-.84]]
    for(let j=0;j<profile.length;j++){
     let [x,h,r,k]=profile[j]
     g.vert([x,y+end*r,h],[.22*t,end,k],j===7?0xababab:white,[0,0],10)
     const a=start+i*8+j
     if(i&&j)g.quad(a-9,a-1,a,a-8)
    }
   }
   g.box([0,y-.157*end,.396],[w*2-.052,.314,.37],white,.036,10)
  }
  g.box([0,2.188,.3],[1.119,.128,.212],black,.06)
  g.box([0,2.229,.51],[1.111,.044,.103],graphite,.014)
  g.box([0,-2.193,.286],[1.406,.126,.14],graphite,.057)
  if(H)for(let j=0;j<5;j++)g.box([0,2.251,.231+j*.035],[1.005,.017,.012],0x40444a)
  g.box([0,-2.239,.672],[1.5,.028,.034],0xb21b16,.011,18)
  g.box([0,-2.25,.523],[.489,.018,.142],black,.008)
  g.box([0,2.245,.4],[.489,.031,.135],black,.009)
  label(g,0,-2.263,.523,.458,.12,[0,.25,.25,.375])
  label(g,0,2.264,.4,.458,.12,[0,.25,.25,.375],true)
  g.ring([0,2.258,.515],Y,.037,.007,chrome,16,5,14)
  g.ring([0,-2.259,.682],Y,.038,.006,chrome,16,5,14)
  for(const pts of [front,back])for(let i=0;i<4;i++){
   g.rod(pts[i],pts[(i+1)%4],.037,white,8,.036,10)
  }
  // Interior trim and steering.
  for(const side of [-1,1]){
   seat(g,side*.394,.04,.542,false,H)
   if(H)seat(g,side*.394,-.936,.561,false,D)
  }
  if(H){
   mirror(g,[-.034,.407,1.246],.241,.067,-.365,-.072,1,.29,.025)
   g.rod([-.023,.424,1.261],[-.018,.402,1.319],.008,black,8)
   dashboard(g,cars.car,D)
  }
 }
 for(let d of [-1,1]){
  const f=[[d*.854,-.197,.85],[d*.844,.922,.829],[d*.657,.247,1.362],[d*.69,-.216,1.403]]
  const b=[[d*.834,-1.531,.867],[d*.854,-.27,.85],[d*.691,-.295,1.403],[d*.649,-.875,1.358]]
  if(windows){
   g.bone(d===-1?5:0).panel(...f,glass,16)
   g.bone(0).panel(...b,glass,16)
   continue
  }
  g.bone(0)
  g.panel([d*.834,-1.732,.858],[d*.825,-1.486,.854],[d*.648,-.87,1.38],[d*.606,-1.046,1.328],white,10)
  g.panel(b[1],f[0],f[3],b[2],tar)
  for(let p of [f,b]){
   g.bone(d<0&&p===f?5:0)
   for(let i=0;i<4;i++)g.rod(p[i],p[(i+1)%4],.017,black,7)
   g.rod(p[0],p[1],.009,chrome,6,.009,14)
  }
  g.bone(d<0?5:0)
  g.line([[d*.84,.753,.842],[d*.944,.749,.911],[d*1.011,.729,.912]],.026,graphite,7)
  if(D)mirror(g,[d*1.038,.671,.928],.196,.105,-d*.389,.154,d+1,.554,.097,white,10)
  else g.ball([d*1.004,.728,.93],[.114,.079,.063],white,8,7,10)
  g.bone(0)
  // Wraparound lights.
  const A=[d*.403,2.241,.537],B=[d*.701,2.226,.526],C=[d*.868,1.971,.646],E=[d*.413,2.239,.614]
  g.panel(A,B,[d*.695,2.234,.618],E,graphite,14)
  g.panel(B,[d*.879,1.969,.601],C,[d*.695,2.235,.617],graphite,14)
  g.line([A,B,C],.014,ice,6,17)
  g.line([E,[d*.68,2.237,.613],C],.012,ice,6,17)
  for(const x of [.554,.655])g.ball([d*x,2.238-(x-.55)*.015,.583],[.057,.022,.031],0xdfe8f5,8,5,17)
  g.line([[d*.402,-2.245,.674],[d*.758,-2.22,.686],[d*.857,-2.099,.743],[d*.888,-1.926,.776]],.034,0xbe1a15,7,18)
  g.line([[d*.512,-2.24,.616],[d*.76,-2.206,.645],[d*.85,-2.099,.701]],.017,red,7,19)
  g.box([d*.641,-2.219,.38],[.152,.037,.026],0x861b12,.009,18)
  if(H)g.line([[d*.48,2.196,.655],[d*.557,1.87,.766],[d*.681,1.217,.828],[d*.713,.982,.846]],.006,0xbababa,5,10)
 }
 if(!windows)g.box([0,-1.651,.94],[.429,.041,.021],0xc71720,.006,19)
}

const stopYellow=0xf4ba49,blueGreen=0x205c61,sage=0x61a29d,warm=0xf2ecdb
function shuttle(g,panes,L){
 const H=L<2,D=L===0
 // Rail at the doorway is outside the clear aisle. Door panels slide apart
 // along exterior guides, leaving the full width of both steps accessible.
 const wind=[[.954,2.896,1.018],[-.954,2.896,1.018],[-.939,2.621,2.185],[.939,2.621,2.185]]
 const tail=[[-.914,-2.887,1.148],[.914,-2.887,1.148],[.914,-2.878,2.189],[-.914,-2.878,2.189]]
 if(panes){
  g.panel(...wind,0x53636c,38);g.panel(...tail,0x44525f,16)
 }else{
  g.bone(0)
  // Chassis, anti-slip flooring, battery skirt and wheel housings.
  g.box([0,.016,.341],[1.912,5.544,.143],0x464d51,H?.036:0)
  g.box([0,-.301,.203],[1.51,4.541,.16],graphite,H?.038:0)
  g.box([0,0,.431],[1.884,5.405,.046],0x6f716d)
  for(let d of [-1,1]){
   for(let y of [-1.874,1.881]){
    g.box([d*.805,y,.548],[.348,.874,.478],blueGreen,H?.097:0)
   }
   for(const [y,len] of (d===1?[[-2.526,.601],[-.432,1.994],[2.549,.573]]:[[-2.526,.601],[.002,2.975],[2.549,.573]])){
    g.box([d*.953,y,.542],[.149,len,.652],white,H?.037:0,10)
    g.box([d*1.024,y,.323],[.025,len,.168],blueGreen)
    g.box([d*1.031,y,.431],[.014,len,.028],sage)
   }
   for(let y of [-1.874,1.881]){
    for(let i=0;i<18;i++){
     const u=-.22+i*(PI+.44)/18,v=u+(PI+.44)/18
     const edge=(a,r)=>[d*1.028,y+r*cos(a),.352+r*sin(a)]
     const p=edge(u,.389),q=edge(v,.389)
     g.panel(p,q,[q[0],q[1],.884],[p[0],p[1],.884],white,10)
     if(H)g.rod(p,q,.017,tar,6)
    }
   }
   for(let [y,len]of (d>0?[[-1.109,3.387],[2.085,1.299]]:[[0,5.53]])){
    g.box([d*.965,y,.965],[.118,len,.294],white,.04,10)
    g.box([d*1.023,y,1.069],[.013,len,.042],blueGreen)
    g.box([d*.899,y,.888],[.018,len,.34],0xc1c5c5)
    g.rod([d*.897,y-len/2,1.035],[d*.897,y+len/2,1.035],.026,0x465258,8)
   }
   g.box([d*.973,-.075,2.296],[.124,5.526,.274],white,.046,10)
   g.box([d*1.024,-.075,2.23],[.03,5.534,.089],blueGreen)
   g.box([d*1.017,-.075,2.364],[.03,5.524,.023],sage)
   g.box([d*.971,-2.799,1.593],[.137,.191,1.336],white,.046,10)
   g.rod([d*.975,2.811,1.012],[d*.963,2.59,2.312],.073,white,9,.079,10)
   // Exterior stripe follows the lake ripple printed on the side of the shuttle.
   const end=d===1?.56:1.67
   const wave=(f,t)=>[d*1.035,f,.881+.059*sin(2.1*f+.54)+t]
   for(let j=0;j<26;j++){
    const y=mix(-2.786,end,j/26),z=mix(-2.786,end,(j+1)/26)
    g.panel(wave(y,-.034),wave(z,-.034),wave(z,.015),wave(y,.015),sage)
    g.panel(wave(y,-.053),wave(z,-.053),wave(z,-.045),wave(y,-.045),stopYellow)
   }
   sideLabel(g,d,1.039,-.411,.642,1.62,.324,[.25,0,.75,.125])
   if(H)sideLabel(g,d,1.039,-2.125,.994,.605,.14,[.5,.25,.75,.375])
   // Mirrors and marker lamps.
   g.line([[d*.974,2.528,1.94],[d*1.155,2.549,1.965],[d*1.187,2.661,1.945],[d*1.187,2.66,1.801]],.018,tar,7)
   if(D)mirror(g,[d*1.183,2.613,1.712],.163,.279,-d*.365,-.097,d+1,.331,.079)
   else g.box([d*1.178,2.657,1.713],[.182,.098,.316],black,.035)
   for(let h of [-2.64,-1.124,2.464])g.box([d*1.04,h,.346],[.015,.092,.043],0xdc952c,.007,18)
  }
  // Radiused front cowl, destination board, wipers and LED strips.
  g.box([0,2.674,.657],[2.015,.514,.865],white,H?.14:0,10)
  g.box([0,2.798,.344],[2.005,.314,.265],blueGreen,H?.099:0)
  g.box([0,2.903,.895],[1.857,.082,.245],blueGreen,.039)
  g.box([0,2.888,.934],[1.844,.123,.14],0x20464c,.045)
  g.box([0,2.939,.478],[1.149,.049,.166],tar,.024)
  g.box([0,2.563,2.302],[1.981,.252,.307],white,.087,10)
  g.box([0,2.663,2.291],[1.672,.094,.217],0x162226,.036)
  label(g,0,2.714,2.291,1.402,.19,[0,.125,.5,.25],true,true)
  label(g,0,2.952,.882,.652,.172,[.5,.125,1,.25],true)
  label(g,0,2.968,.486,.442,.122,[.25,.25,.5,.375],true)
  for(let d of [-1,1]){
   g.box([d*.734,2.911,.654],[.39,.105,.19],graphite,.048)
   g.rod([d*.696,2.955,.655],[d*.696,2.98,.655],.071,0xe1e8e5,16,.068,17)
   g.box([d*.851,2.963,.654],[.09,.028,.094],0xed991f,.012)
   g.box([d*.704,2.951,.339],[.244,.022,.038],ice,.009,17)
   g.box([d*.803,2.69,2.408],[.124,.015,.038],0xe2973e,.005,18)

  }
  g.box([0,2.565,.986],[1.897,.578,.315],0x3b4345,.071)
  g.box([0,2.564,1.135],[1.84,.44,.055],0x525550,.026)
  // Roof and the rear window frame.
  g.box([0,-.076,2.435],[2.066,5.634,.232],white,.106,10)
  g.box([0,-.639,2.56],[1.492,2.624,.169],white,.073,10)
  if(H)for(let i=0;i<9;i++)g.box([0,-1.677+.056*i,2.649],[1.031,.025,.012],steel)
  g.box([0,-2.718,.695],[2.038,.376,.978],white,.117,10)
  g.box([0,-2.78,2.306],[2.053,.229,.321],white,.086,10)
  g.box([0,-2.821,.371],[2.024,.237,.262],blueGreen,.085)
  g.box([0,-2.895,1.076],[1.974,.048,.101],blueGreen,.017)
  label(g,0,-2.912,.801,1.031,.207,[.5,.125,1,.25])
  label(g,0,-2.919,.531,.466,.129,[.25,.25,.5,.375])
  label(g,0,-2.901,2.273,1.215,.201,[0,.125,.5,.25],false,true)
  for(let d of [-1,1]){
   g.box([d*.853,-2.878,.798],[.143,.103,.479],tar,.04)
   for(let j=0;j<3;j++){
    let z=.658+j*.14
    g.ball([d*.855,-2.932,z],[.052,.021,.06],j===2?0xee9a39:0xe02116,10,5,j===1?19:18)
   }
   for(let side of [-1,1])g.box([d*.88,-2.879,1.658],[.05,.045,1.057],graphite)
  }
  g.box([0,-2.89,2.183],[.413,.039,.036],0xe33422,.009,19)
  g.box([0,-2.543,.797],[1.834,.077,.696],cream)
  // Open stairwell on the right. Handrails do not obstruct the first row.
  g.box([.976,1.009,.209],[.494,.908,.088],0x415154,.023)
  g.box([.875,1.009,.302],[.307,.88,.094],0x666361,.021)
  for(let j=0;j<2;j++)g.box([1.202-.177*j,1.009,.263+.087*j],[.033,.846,.015],stopYellow,.005)
  for(const y of [.56,1.472]){
   g.box([1.004,y,1.234],[.09,.07,2.076],blueGreen,.016)
   if(H)g.line([[.968,y,.552],[.788,y,.766],[.788,y,1.307],[.964,y,1.499]],.022,stopYellow,7)
  }
  // Grab rails, ticket reader, warm interior strips and passenger seats.
  if(H){
   g.box([0,-.11,2.31],[1.921,5.345,.059],0xe2ded2)
   for(let d of [-1,1]){
    g.rod([d*.346,-2.31,2.093],[d*.346,1.48,2.093],.018,0x9aadaf,7,.018,14)
    for(let j=0;j<5;j++){
     let y=-2.27+j*.989
     g.box([d*.592,y,2.265],[.171,.703,.041],0xf7ddae,.017,22)
     g.rod([d*.346,y,2.082],[d*.346,y,2.292],.013,chrome,6,.013,14)
     if(D&&j<4){
      g.box([d*.346,y+.26,2.021],[.026,.032,.154],0x594e42)
      g.ring([d*.346,y+.26,1.913],X,.066,.013,stopYellow,13,6)
     }
    }
   }
   for(let y of [-1.789,.183,1.501]){
    g.rod([-.288,y,.385],[-.288,y,2.298],.019,stopYellow,8)
   }
   g.rod([.543,1.587,.414],[.543,1.587,1.33],.021,stopYellow,8)
   g.box([.543,1.579,1.286],[.187,.138,.273],0x203e45,.035)
   g.box([.545,1.504,1.299],[.141,.014,.14],0x75ab97,.005,21)
   g.box([.007,2.353,2.138],[1.536,.093,.206],0x20282a,.018)
   g.panel([-.714,2.302,2.056],[.714,2.302,2.056],[.714,2.302,2.219],[-.714,2.302,2.219],white,32)
   dashboard(g,cars.bus,D)
  }
  seat(g,-.596,1.82,.878,true,H)
  if(L<2)for(let [x,y,z]of busSeats)seat(g,x,y,z,true,D)
 }
 for(let d of [-1,1]){
  const ends=d===1?[-2.718,-1.715,-.594,.548]:[-2.718,-1.715,-.594,.498,1.47]
  for(let j=0;j<ends.length-1;j++){
   const a=ends[j],b=ends[j+1],x=d*1.01
   if(panes)g.panel([x,a,1.09],[x,b,1.09],[x,b,2.199],[x,a,2.199],glass,16)
   else{
    for(const y of [a,b])g.box([x,y,1.638],[.069,.058,1.136],0x222e32,.013)
    g.box([x,(a+b)/2,1.92],[.04,b-a,.031],tar)
   }
  }
  const quad=[[d*1.007,1.482,1.092],[d*.98,2.827,1.092],[d*.966,2.599,2.197],[d*1.007,1.482,2.197]]
  if(panes)g.panel(...quad,glass,16)
  else for(let i=0;i<4;i++)g.rod(quad[i],quad[(i+1)%4],.036,tar,6)
 }
 for(let s of [-1,1]){
  g.bone(s===1?7:5)
  const y=1.014+s*.216
  if(panes)g.panel([1.056,y-.221,.529],[1.056,y+.221,.529],[1.056,y+.221,2.124],[1.056,y-.221,2.124],0x456065,16)
  else{
   for(let d of [-1,1])g.box([1.055,y+.202*d,1.261],[.058,.04,1.967],tar,.011)
   g.box([1.054,y,.41],[.068,.441,.251],blueGreen,.016)
   g.box([1.054,y,2.162],[.063,.443,.117],blueGreen,.015)
   g.box([1.054,y,1.116],[.064,.438,.074],0xe6bf76,.009)
   g.box([1.055,y,.689],[.049,.443,.033],tar,.009)
  }
 }
}
export function makeAuto(type,L=0,panes=false){
 const m=cars[type],g=new Kit()
 if(type==='bus')shuttle(g,panes,L)
 else saloon(g,panes,L)
 if(!panes){
  if(L<2)blades(g,type==='bus')
  let i=1
  for(const y of [m.front,m.rear])for(const x of [-m.track,m.track])tyre(g.bone(i++),m,x,y,L)
 }
 return g.geometry()
}
const bones=Array.from({length:10},mat4),fork=mat4(),light=v3(),direction=v3()
export function drawAuto(sys,v,root,L){
 const type=v.type,m=cars[type],bus=type==='bus',angle=v.wheel||0,st=v.steer||0,o=v.door||0
 const B=bones
 B[0].copy(root)
 let i=0
 for(const y of [m.front,m.rear])for(const x of [-m.track,m.track]){
  pivot(fork,root,[x,y,m.r],0,0,i<2?-st:0)
  pivot(B[++i],fork,[x,y,m.r],-angle)
 }
 if(bus){
  B[5].copy(root).multiply(fork.makeTranslation(.06*smooth(0,.22,o),-.448*o,0))
  B[7].copy(root).multiply(fork.makeTranslation(.06*smooth(0,.22,o),.448*o,0))
 }else pivot(B[5],root,[-.881,.91,.86],0,0,-o*1.08)
 wheelMatrix(B[6],root,m.dash,st)
 const phase=L<2?sweep(B,root,bus,v,sys.state):0
 const lamps=[v.lights?1:0,v.brake?1:0,Math.round((v.speed||0)*3.6),bus?v.traffic?v.signIndex??v.stop??12:12:0]
 sys.get(type+L,()=>makeAuto(type,L),20).append(B,v.palette,lamps)
 sys.get(type+'Glass'+L,()=>makeAuto(type,L,true),20,true).append(B,v.palette,lamps,0,phase)
 if(v.lights&&L<2){
  sys.addLamp(light.set(0,bus?2.981:2.265,.632).applyMatrix4(root),direction.set(0,1,-.081).transformDirection(root).multiplyScalar(bus?1.12:.97),v)
 }
}
export function autoPose(v,s,seat=null){
 const m=cars[v.type],sc=s.scale||1,pos=seat||m.seat
 s.seatY=pos[1]/sc;s.seatX=pos[0]/sc;s.seatH=pos[2]/sc
 s.vehicle=seat?null:v.type;s.sit=true;s.bag=false
 s.steer=v.steer||0;s.inside=v.lights?.7:.25
 s.soles=[-1,1].map(d=>[(pos[0]+d*.129)/sc,(pos[1]+(seat?.344:.466))/sc,((v.type==='bus'?.462:.272)+.093)/sc])
 if(!seat){
  s.grips=[grasp(m,-1,v.steer||0,sc),grasp(m,1,v.steer||0,sc)]
 }
 return s
}
