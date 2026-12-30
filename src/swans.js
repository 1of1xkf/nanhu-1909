// Jinghu. Distances in surveyed campus metres. One row in the existing pose
// atlas per bird. Blended neck segments move independently of the wing coverts.
import {Vector4} from '../campus/vendor/three.module.js'
import {Kit,positionMatrix,mat4,rot,pivot,sin,cos,atan2,hypot,smooth,PI,TAU,mix} from './kit.js'
const level=-1.05,home=[57.7,58.7],H=2.491
const birds=[
 // Species, scale, phase on the pool, time offset for breathing / grazing.
 [0,1.04,.19,0],[0,.95,.735,5.1],
 [1,.977,2.18,13.6],[1,1.044,2.71,18.6],
 [0,1.02,4.21,23.7],[0,.927,4.746,8.6],
 [1,1.01,.04,4.28],[1,.934,.67,16.51]
]
function swan(black,near){
 const g=new Kit()
 const plumage=black?0x343438:0xedece4,back=black?0x292931:0xf7f5ee
 const shade=black?0x22242a:0xd4d7d7,wing=black?0x414047:0xf7f5ed
 const tip=black?0x4c4b51:0xe2e2dd,ink=0x13151b,white=0xf3eee1
 const bill=black?0xd94239:0xe38839
 const sections=(rows,c=plumage,n=18,slot=42)=>g.loft(rows,c,near?n:Math.max(6,n>>1),slot,1,1)
 // A low belly, buoyant breast and tapered tail carried above the surface.
 sections([[0,-.665,.195,.008,.006],[0,-.58,.17,.116,.032],[0,-.478,.137,.158,.079],
  [0,-.349,.11,.204,.158],[0,-.17,.105,.243,.202],[0,.008,.101,.252,.209],
  [0,.16,.108,.229,.213],[0,.279,.116,.189,.202],[0,.373,.129,.135,.162],
  [0,.425,.136,.076,.102],[0,.448,.142,.001,.001]],(i,j)=>j<3?shade:plumage,26)
 for(const d of [-1,1]){
  g.bone(d<0?4:5)
  sections([[d*.092,-.553,.307,.007,.003],[d*.117,-.486,.281,.05,.043],
   [d*.126,-.388,.245,.093,.091],[d*.134,-.245,.223,.127,.128],
   [d*.147,-.087,.207,.119,.133],[d*.151,.071,.179,.091,.107],
   [d*.145,.217,.14,.032,.065],[d*.133,.269,.145,.001,.006]],back,20)
  // Long primaries follow the curve of the folded wing. Black swans carry
  // a narrow pale edge and upturned, curled tertials at the back.
  if(near){
   for(let i=0;i<8;i++){
    const t=i/7,w=.098+.127*t,h=.329-.193*t
    const curl=(black?.049:.009)*(1-t)*(.84+.16*cos(i*2.8))
    const end=-.562+.148*t+.017*sin(i*4.47)
    sections([[d*(w-.02),end,h+.027+curl,.004,.002],
     [d*(w-.018),end+.013,h+.027+curl*.813,.021,.006],
     [d*(w-.008),end+.057,h+.024+curl*.244,.045,.015],
     [d*w,end+.101,h+.019,.052,.021],
     [d*(w+.021),-.321+.068*t,h,.056,.034],
     [d*(w+.025),-.174+.066*t,h-.012,.04,.036],
     [d*w,.027,h-.045,.004,.004]],i===7&&black?0xcac8be:(i%2?wing:tip),10)
   }
   for(let i=0;i<4;i++){
    let x=.104+i*.04,z=.342-i*.025
    for(let j=0;j<3;j++){
     const y=-.307+.09*j+.04*i,high=z-.011*j*j
     sections([[d*x,y-.082,high+.003,.006,.003],[d*x,y-.048,high+.004,.034,.012],
       [d*x,y,high-.002,.045,.018],[d*(x-.008),y+.074,high-.015,.043,.021],
       [d*(x-.047),y+.144,high-.07,.004,.003]],(i+j)%2?wing:back,9)
    }
   }
  }
 }
 // Continuous S-shaped neck. Weights are computed by cross-section, not
 // height, so the underside of the chin never binds back to the shoulders.
 const path=[[.195,.136,.138],[.26,.222,.132],[.328,.277,.102],[.378,.349,.074],
  [.395,.419,.059],[.387,.484,.055],[.356,.542,.051],[.322,.599,.048],
  [.301,.656,.046],[.297,.711,.045],[.308,.764,.045],[.339,.805,.046],
  [.385,.832,.047],[.429,.836,.052],[.466,.824,.051],[.496,.805,.045]]
 const n=near?16:8,start=g.p.length/3
 g.bone(1).line(path.map(([y,z])=>[0,y,z]),path.map(v=>v[2]),plumage,n,42)
 for(let i=start;i<g.p.length/3;i++){
  let j=Math.floor((i-start)/n),b=j<4?0:j<10?1:2
  let t=b===0?smooth(0,4,j):b===1?smooth(4,10,j):smooth(10,14,j)
  g.joints[i*4]=b;g.joints[i*4+1]=b+1;g.weights[i*4]=1-t;g.weights[i*4+1]=t
 }
 g.bone(3)
 g.ball([0,.492,.806],[.065,.099,.067],plumage,near?22:12,near?13:7,42)
 sections([[0,.528,.796,.048,.048],[0,.564,.789,.047,.041],
  [0,.598,.776,.037,.031],[0,.645,.747,.035,.022],[0,.674,.738,.032,.014],
  [0,.689,.737,.019,.01],[0,.696,.737,.003,.003]],(i,j)=>!black&&j<2?ink:j===4&&black?white:j===6?ink:bill,16,24)
 if(!black)g.ball([0,.579,.818],[.034,.031,.031],ink,14,8)
 if(near){
  for(const d of [-1,1]){
   if(!black)g.line([[.058*d,.526,.812],[.051*d,.547,.803],[.031*d,.575,.787]],[.013,.018,.026],ink,9)
   g.ball([.06*d,.521,.814],[.0085,.011,.011],black?0x8c4838:ink,12,8)
   g.ball([.066*d,.522,.814],.0071,ink,12,8,23)
   g.ball([.072*d,.524,.817],.00194,white,7,5)
   g.ball([.031*d,.615,.779],[.003,.008,.003],0x552e27,9,6)
   g.line([[d*.031,.601,.761],[d*.032,.634,.747],[d*.03,.667,.738],[d*.015,.69,.736]],.002,0x3b2222,5)
  }
 }
 return g.geometry()
}


function lodge(){
 const g=new Kit()
 const cedar=0x995934,pine=0xba8050,beam=0x59392c,trim=0xd7aa73,iron=0x43474a
 const timber=(x,y,z,w,d,h,c,r=.004)=>g.box([x,y,z],[w,d,h],c,r,41)
 const boards=[0xa06a44,0xae7651,0x9c6440,0xaf784d,0xaa6f45]
 // Low pontoon on two dark floats, with slip-resistant ramps into both bays.
 for(const d of [-1,1]){
  timber(d*1.127,0,.016,.45,2.37,.237,0x453834,.05)
  timber(d*1.617,0,.093,.074,2.49,.172,beam)
  timber(0,d*1.224,.098,3.217,.079,.167,beam)
 }
 for(let j=0;j<17;j++)timber(0,(j-8)*.142,.148,3.19,.137,.065,boards[j%5])
 for(const d of [-1,1]){
  const x=d*.594
  g.at(rot(-.236,0,0).setPosition(x,1.183,.157))
  for(let i=0;i<6;i++){
   timber(0,i*.179,0,.824,.177,.054,boards[(2*i)%5])
   timber(0,i*.179+.064,.036,.814,.03,.022,trim)
  }
  for(let j of [-1,1])timber(j*.42,.446,-.006,.046,1.096,.079,beam)
  g.at(null)
  for(let y of [-1.075,.126,1.073]){
   timber(1.518*d,y,.413,.094,.094,.502,cedar)
   timber(1.518*d,y,.683,.121,.121,.045,trim)
   timber(1.518*d,y,.708,.103,.101,.021,beam)
  }
  timber(1.518*d,0,.574,.062,2.24,.062,pine)
  timber(1.518*d,0,.359,.048,2.24,.049,pine)
  for(let y of [-.919,.484]){
   timber(1.171*d,y,.71,.118,.117,1.092,beam)
   timber(1.171*d,y,.251,.147,.153,.134,0x765236)
  }
 }
 for(let j=0;j<8;j++){
  const z=.247+j*.129
  for(const d of [-1,1]){
   timber(d*1.159,-.214,z,.058,1.38,.126,boards[j%5])
   if(j<6)timber(d*1.052,.474,z,.246,.067,.127,boards[(j+2)%5])
  }
  timber(0,-.914,z,2.36,.071,.127,boards[(j+3)%5])
  if(j>=6)timber(0,.474,z,2.337,.069,.127,cedar)
  else timber(0,.474,z,.447,.069,.127,pine)
 }
 timber(0,-.231,.187,2.261,1.36,.027,0x72503b)
 timber(0,-.232,.606,.062,1.364,.849,0x664535)
 for(const d of [-1,1]){
  for(const k of [-1,1])timber(.59*d+.357*k,.523,.573,.064,.052,.791,trim)
  timber(.59*d,.525,.96,.796,.059,.076,trim)
  timber(.59*d,.531,1.033,.849,.063,.052,beam)
  timber(.59*d,.517,.217,.773,.095,.059,0x70412e)
  for(const j of [-1,1])g.rod([d*.59+j*.313,.549,.81],[d*.59+j*.191,.549,.929],.025,trim,6)
  // Side windows, dark recess and circular wooden surround.
  g.rod([d*1.182,-.18,.793],[d*1.204,-.18,.793],.214,0x281e1a,28)
  g.ring([d*1.211,-.18,.793],[1,0,0],.218,.024,trim,32,8)
  for(const j of [-1,0,1])timber(d*1.215,-.18+.088*j,.793,.026,.02,j?.368:.41,pine)
  timber(d*1.218,-.18,.793,.026,.41,.02,pine)
  timber(d*1.146,.591,1.05,.031,.028,.228,beam)
  g.rod([d*1.146,.59,.831],[d*1.146,.59,.978],.051,0xffcd82,8,.054,43)
  for(let z of [.829,.975])g.rod([d*1.146,.59,z],[d*1.146,.59,z+.021],.069,iron,8)
 }
 for(let y of [-.945,.509]){
  timber(0,y,1.218,2.573,.124,.112,beam)
  for(let j=0;j<6;j++)timber(0,y,1.303+j*.09,2.31-j*.39,.056,.092,boards[j%5])
  timber(0,y+.055,1.453,.062,.059,.462,trim)
 }
 for(const d of [-1,1]){
  // Overlapping slate courses, deep verge and a rain lip at the eaves.
  g.at(rot(0,d*.434,0).setPosition(0,-.229,1.826))
  timber(.784*d,0,.003,1.617,2.112,.079,beam)
  for(let j=0;j<8;j++){
   const x=(j+.5)*.2*d
   g.box([x,0,.054],[.205,2.133,.046],j%2?0x505251:0x464c4e,.009)
   g.box([x+.088*d,0,.081],[.028,2.14,.021],0x373e44,.006)
  }
  for(let k=-6;k<=6;k++)g.rod([0,k*.171,.087],[1.619*d,k*.171,.087],.023,0x575958,9)
  for(let j of [-1,1])timber(.784*d,1.068*j,-.016,1.64,.071,.109,cedar)
  timber(1.579*d,0,-.019,.056,2.174,.128,trim)
  g.at(null)
 }
 g.rod([0,-1.37,1.901],[0,.923,1.901],.074,0x45494c,14)
 return g.geometry()
}
const base=mat4(),bones=Array.from({length:6},mat4)
export function drawLake(sys,s,c){
 const x=c.pos[0],y=c.pos[1],t=s.time
 const wakes=sys.engine.u.swanWakes.value
 if(hypot(x-home[0],y-home[1])<186){
  positionMatrix(base,...home,level+.007*sin(t*1.64),H,.005*sin(t*.71),.004*sin(t*.923))
  sys.get('jinghu-house',lodge,1).append([base])
 }
 const record=s.swans??=birds.map(()=>({}))
 for(let i=0;i<birds.length;i++){
  const [black,scale,angle,lag]=birds[i],west=i>=6
  const dx=west?-28.2:66.88,dy=west?34.5:53.176
  if(Math.abs(x-dx)>143||Math.abs(y-dy)>143){wakes[i].set(1e4,1e4,0,1);continue}
  const u=t+lag,theta=angle+(west?-.081:.086)*t+.056*sin(t*.215+birds[i&~1][3])+.029*cos(t*.317+lag)
  const rx=(west?4.28:5.99)+(i%2)*.417,ry=(west?2.4:2.82)+(i%2)*.38
  const px=dx+rx*cos(theta),py=dy+ry*sin(theta)
  const heading=atan2(-rx*sin(theta),ry*cos(theta))+(west?PI:0)+.042*sin(2.2*u)
  const range=hypot(px-x,py-y,c.pos[2]-level)
  wakes[i].set(px,py,sin(heading),cos(heading))
  Object.assign(record[i],{x:px,y:py,yaw:heading,black})
  if(range>129)continue
  const near=range<(sys.engine.q===0?11:27)
  const dip=smooth(.865,.999,cos(.222*u+1.3))*smooth(.08,.68,cos(.107*u+.24))
  const turn=.222*sin(u*.631)+.094*cos(u*1.412)
  positionMatrix(bones[0],px,py,level+.008*sin(u*2.716),heading,.017*sin(u*1.85)+.066*dip,.021*cos(u*2.32),scale)
  pivot(bones[1],bones[0],[0,.324,.294],-.051*sin(u*1.83)-.996*dip,turn*.226,turn*.217)
  pivot(bones[2],bones[1],[0,.338,.559],.058*sin(u*1.81-.49)-.87*dip,turn*.42,turn*.74)
  pivot(bones[3],bones[2],[0,.442,.821],-.068+.088*sin(u*1.048)-.33*dip,-turn*.21,turn)
  const flex=.027+.029*sin(u*1.814)+.143*smooth(.948,1,cos(u*.513))
  pivot(bones[4],bones[0],[-.054,.047,.245],-.49*flex,flex,-.27*flex)
  pivot(bones[5],bones[0],[.054,.047,.245],-.49*flex,-flex,.27*flex)
  sys.get('swan-'+black+'-'+near,()=>swan(black,near),4).append(bones)
 }
}


// Perturb only the Jinghu surface. The original moving reflections, depth,
// wind and sunlight evaluate the combined normal, including each bow wave.
export function installWakes(e){
 const m=e.mats[2],src=m.fragmentShader.replace(/\r\n/g,'\n')
 const normal='vec3 N=normalize(vec3(slope,1.));',finish='return result;'
 const start=src.indexOf('vec3 lakeColor('),stop=src.indexOf('vec3 poolColor(',start)
 const lake=src.slice(start,stop)
 if(start<0||stop<0||!lake.includes(normal)||!lake.includes(finish))throw Error('镜湖水面接口已变更，请检查天鹅尾波。')
 e.u.swanWakes={value:birds.map(()=>new Vector4(1e4,1e4,0,1))}
 const fragment=[
 'float pocket=0.;',
 'if(r<58.&&abs(p.z+1.05)<.04&&((abs(p.x-67.)<11.&&abs(p.y-53.)<8.)||(abs(p.x+28.)<9.&&abs(p.y-34.)<7.))){',
 ' for(int i=0;i<8;i++){',
 '  vec4 state=swanWakes[i];vec2 dBird=p.xy-state.xy;',
 '  if(dot(dBird,dBird)>12.)continue;',
 '  vec2 crossDir=vec2(state.w,-state.z);',
 '  float back=-dot(dBird,state.zw),side=dot(dBird,crossDir);',
 '  float dist=length(vec2(side,back*.54));',
 '  pocket=max(pocket,1.-smoothstep(.127,.353,dist));',
 '  float arch=abs(side)-.231-.259*back;',
 '  float wake=smoothstep(-.392,.14,back)*(1.-smoothstep(.44,3.12,back))*(1.-smoothstep(.02,.269,abs(arch)));',
 '  float fade=1.-smoothstep(.042,.195,pixelSpan);',
 '  slope+=fade*(sign(side)*crossDir+.259*state.zw)*sin(arch*36.-1.72*phase+float(i))*wake*.104;',
 '  slope+=fade*dBird*inversesqrt(.004+dot(dBird,dBird))*sin(dist*37.-phase*3.)*(1.-smoothstep(.22,.57,dist))*.055;',
 ' }',
 '}',
 normal].join('\n')
 m.fragmentShader=src.slice(0,start)+'uniform vec4 swanWakes[8];\n'+lake.replace(normal,fragment).replace(finish,'return result*(1.-.364*pocket);')+src.slice(stop)
}

