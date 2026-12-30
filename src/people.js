import * as T from '../campus/vendor/three.module.js'
import {groom} from './groom.js'
import {fromBase64} from '../campus/data.js'
import {Kit,TAU,cos,sin,mat4,rot,mix,sm,smooth,clamp,sat,PI,srgb} from './kit.js'

function studentPack(){
 return new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=new URL('assets/student.js',document.baseURI)
  el.onload=()=>{resolve(globalThis.NanhuPeople);delete globalThis.NanhuPeople;el.remove()}
  el.onerror=()=>reject(Error('缺少角色数据 assets/student.js'))
  document.head.appendChild(el)
 })
}
export async function loadPeople(){
 const {data,index,map,skeleton}=await studentPack()
 const stream=new Blob([fromBase64(data)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const [buf,bmp]=await Promise.all([new Response(stream).arrayBuffer(),createImageBitmap(new Blob([fromBase64(map)],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})])
 const tex=new T.Texture(bmp)
 tex.flipY=false;tex.anisotropy=4;tex.needsUpdate=true
 function append(kit,name){
  if(!index[name])return
  const [off,n,count]=index[name],dv=new DataView(buf),base=kit.p.length/3
  let i=off
  for(let j=0;j<n;j++,i+=24){
   for(let k=0;k<3;k++){
    kit.p.push(dv.getInt16(i+k*2,true)*.0001)
    kit.n.push(dv.getInt8(i+6+k)/127)
    kit.color.push(1)
   }
   kit.meta.push(dv.getUint16(i+10,true)/65535,dv.getUint16(i+12,true)/65535,dv.getUint8(i+9))
   for(let k=0;k<4;k++){kit.joints.push(dv.getUint8(i+14+k));kit.weights.push(dv.getUint8(i+18+k)/255)}
  }
  const arr=new Uint16Array(buf,i,count)
  for(let j=0;j<count;j++)kit.index.push(base+arr[j])
 }
 return {tex,append,skeleton}
}
function backpack(g,detail,small,cut){
 const light=0xffffff,leather=0x56412e,metal=0xb8bcc1,black=0x282a2d
 const b=small?.14:.153
 const back=-.124+(cut?.014:0)
 // Reinforced bottom, rounded flap, outer pouch, two shoulder webbings.
 g.bone(2).loft([
  [0,back-.065,1.025,.002,.002],[0,back-.065,1.029,b*.88,.074],
  [0,back-.067,1.051,b,.09],[0,back-.064,1.18,b*1.014,.093],
  [0,back-.053,1.338,b*.965,.081],[0,back-.044,1.4,b*.788,.066],
  [0,back-.042,1.421,b*.53,.055],[0,back-.035,1.432,.007,.008]
 ],light,detail?24:12,13,.59)
 g.box([0,back-.155,1.132],[b*1.76,.066,.161],0xe4e1d9,.026,13)
 for(const s of [-1,1]){
  const path=[[s*.124,back-.04,1.31],[s*.127,-.127,1.437],[s*.12,-.088,1.491],[s*.123,-.002,1.515],[s*.126,.064,1.499],[s*.125,.106,1.466],[s*.125,.137,1.379],[s*.13,.14,1.311],[s*.15,.131,1.215],[s*.174,.067,1.169],[s*.169,-.067,1.093],[s*.131,back-.025,1.066]]
  const at=g.p.length/3
  g.line(path,[.023,.023,.028,.028,.027,.027,.026,.023,.022,.014,.012,.012],0xabacae,detail?9:5,13)
  for(let i=at;i<g.p.length/3;i++){
   const j=Math.floor((i-at)/(detail?9:5))
   const strength=j>=9?.57:.4
   for(let k=1;k<3;k++)g.p[i*3+k]=path[j][k]+(g.p[i*3+k]-path[j][k])*strength
  }
  if(!detail)continue
  g.box([s*.139,.139,1.266],[.044,.028,.038],0x26292a,.006)
  g.box([s*.139,.155,1.266],[.029,.005,.022],0x757775,.001)
  g.line([[s*b*.94,back-.139,1.06],[s*b*.983,back-.129,1.246],[s*b*.93,back-.116,1.338],[s*b*.797,back-.109,1.389],[s*b*.55,back-.094,1.415],[0,back-.09,1.418]],.0039,black,6)
  g.line([[s*b*.91,back-.065,1.05],[s*b*1.02,back-.058,1.203],[s*b*.966,back-.054,1.328],[s*b*.82,back-.044,1.394],[s*b*.57,back-.045,1.421],[0,back-.05,1.436]],.0043,black,6)
  g.box([s*b*.947,back-.115,1.286],[.014,.008,.04],metal,.002,14)
  g.box([s*b*.947,back-.119,1.247],[.011,.006,.061],leather,.002)
  g.box([s*b,back-.055,1.125],[.049,.1,.134],0xb6b5ad,.021,13)
 }
 if(!detail)return
 g.line([[-.057,back,1.405],[-.039,back-.013,1.462],[.03,back-.01,1.471],[.053,back,1.418]],.011,0x37373c)
 g.rod([b+.006,back-.063,1.17],[b+.006,back-.063,1.251],.029,0x8d9ca6,12,.029,14)
 g.rod([b+.006,back-.063,1.251],[b+.006,back-.063,1.272],.025,0x373f4b,12)
 g.box([0,back-.188,1.175],[.233,.005,.007],black)
 g.box([-.085,back-.194,1.16],[.011,.007,.034],metal,.002,14)
 g.box([0,back-.15,1.286],[.106,.012,.044],0xe4dbbd,.005)
 g.panel([-.05,back-.158,1.267],[.05,back-.158,1.267],[.05,back-.158,1.306],[-.05,back-.158,1.306],light,20,[0,0,.25,.125])
 g.rod([.071,back-.186,1.105],[.071,back-.195,1.105],.017,0xdeddda,18,.017,14)
 g.rod([.071,back-.195,1.105],[.071,back-.197,1.105],.015,small?0xf1b751:0x4b9584,18)
 g.rod([.039,back-.183,1.129],[.039,back-.194,1.129],.009,0xeaa198,12)
}
function glasses(g,n){
 const c=0x292830
 for(const s of [-1,1]){
  const x=.033*s
  const rim=[]
  for(let i=0;i<=16;i++){
    const a=TAU*i/16
    rim.push([x+.0253*cos(a),.109-.0076*s*cos(a),1.6503+sin(a)*(.018+n*.0025)])
  }
  g.bone(3).line(rim,.00133,c,7)
  g.line([[s*.057,.102,1.658],[s*.067,.084,1.658],[s*.075,.006,1.646],[s*.073,-.007,1.637]],.0018,c,4)
 }
 g.line([[-.009,.1165,1.656],[0,.119,1.659],[.009,.1165,1.656]],.00139,c,6)
}
function extras(g,female,detail,role){
 if(role==='runner'||role==='worker'){
  g.bone(3)
  g.loft([[0,.002,1.688,.084,.108],[0,.002,1.732,.088,.11],[0,-.002,1.784,.062,.08],[0,-.002,1.793,.006,.006]],0xf3f5f6,detail?22:12,11,.94)
  g.ball([0,.102,1.684],[.079,.081,.008],0xf3f2ef,14,5,11)
 }
 if(detail&&role==='student'){
  g.bone(2)
  if(!female)g.line([[-.158,.081,1.409],[-.151,.108,1.405],[-.147,.127,1.369]],.005,0xe7e0cd)
  // Sports watch with metal clasp on left wrist.
  g.bone(8).rod([-.185,0,.899],[-.185,0,.925],.041,0x272832,12)
  g.box([-.225,0,.912],[.011,.037,.042],0x858681,.004,14)
  g.box([-.231,0,.912],[.003,.033,.037],0x192126,.001,14)
 }
}
// A wardrobe is shared by everyone using that garment. Hair, spectacles,
// clothes and personal effects have independent instance lists. Changing a
// colour or giving someone glasses never rebuilds a body mesh.
export function studentPart(assets,female,role,lod,part,alt){
 const g=new Kit(),detail=lod===0,gender=female?'female':'male'
 const add=key=>assets.append(g,gender+'_'+key+'_'+lod)
 const court=role==='runner'||role==='kit',sport=court||role==='summer'
 if(part==='body'){
  add(sport||role==='worker'?'summer':'skin')
  const shirt=court?'kit':role==='worker'?'male_worksuit01':role==='teacher'?'male_casualsuit03':role==='coat'?'male_casualsuit05':sport?female?'female_casualsuit01':'male_casualsuit06':role==='pullover'?'male_casualsuit02':'male_casualsuit01'
  add(shirt);if(court)add('calves');add(court?'shoes06':'shoes05')
  if(shirt==='male_casualsuit01')hood(g,lod<2)
  if(lod<2)extras(g,female,detail,role)
 }else if(part==='head'||part==='portrait'){
  const j=alt&3
  add((part==='portrait'?'hero':'head')+j)
  add('eye'+j)
  add('brow'+j)
  if(female)add('lash'+j)
 }else if(part==='bag'){
  backpack(g,lod<2,female,sport)
 }else if(part==='specs'){
  glasses(g,+female)
 }else if(part==='hair'){
  const type=alt|0
  if(lod===1){
   add('high-poly')
   add(female?type===1?'eyebrow010':'eyebrow005':type===1?'eyebrow005':'eyebrow001')
  }
  if(type===4){add(female?'ponytail01':'short01')}
  else add((female?['ponytail01','bob01','bob02','long01']:['short03','short01','short02','short04'])[type&3])
  if(detail)groom(g,female,type)
 }
 return g.geometry()
}
export const outfits=[
 [0x315477,0x51586b,0xf4f1dc,0xa77c4e,0x241f24],
 [0xfff3df,0x50617e,0xc27951,0x37645f,0x2c211f],
 [0x9f393d,0x324967,0xecdbc4,0x3d444c,0x271f1c],
 [0x427574,0x374154,0xc39267,0xe1c599,0x2a2723],
 [0xe8e5dc,0x868577,0x314d63,0x253653,0x15181c],
 [0x3f4862,0x696459,0xd3c4a8,0x803c34,0x2a241f],
 [0xbf8759,0x353f42,0xf5e3bd,0x494548,0x231f1a],
 [0x554e62,0x6a7480,0xf3dfba,0xc49c7f,0x322824],
 [0x889699,0x32485a,0xffead2,0x354862,0x2a2427],
 [0xd4a9a1,0x545665,0xede2d1,0xefddc0,0x38231d],
 [0x212a35,0x38383b,0xf5f1d6,0x535056,0x211b1b],
 [0xd6c294,0x2c3339,0x546272,0x364739,0x241d23],
 [0x89a0bc,0x2b3744,0xd5d5cf,0x85413b,0x231e21],
 [0x9eaf85,0x424047,0xf1eac1,0x32354e,0x382924],
 [0x875465,0x494853,0xf5f3ee,0xebe6dc,0x221d21],
 [0x536059,0x536070,0xd7d3c6,0xddb275,0x181817]
].map(row=>row.map(srgb))


// Shoulder hood, folded collar and draw cords, shaped to the bound shirt.
function hood(g,detail){
 const n=detail?26:12
 g.bone(2)
 const begin=g.p.length
 g.loft([
  [0,-.076,1.369,.055,.018],[0,-.085,1.401,.123,.051],
  [0,-.072,1.46,.158,.079],[0,-.026,1.495,.156,.127],
  [0,-.018,1.511,.134,.131],[0,-.017,1.539,.111,.119],
  [0,-.015,1.548,.099,.106],[0,-.012,1.538,.086,.092],
  [0,-.01,1.509,.067,.08],[0,-.003,1.468,.051,.056]
 ],0xf1f1ee,n,28,.91)
 g.loft([[0,.009,1.432,.069,.08],[0,.004,1.472,.09,.089],[0,.01,1.49,.072,.077],[0,.011,1.523,.062,.055],[0,.012,1.526,.045,.049]],0xf8f6e7,14,0)
 for(let i=begin;i<g.p.length;i+=3){
  const f=smooth(-.082,.079,g.p[i+1])
  g.p[i+2]-=.013+.047*f*f
  g.p[i+1]-=.006*f
 }
 if(!detail)return
 for(const s of [-1,1]){
  g.line([[s*.076,-.102,1.52],[s*.112,-.058,1.524],[s*.105,.046,1.492],[s*.071,.094,1.467],[s*.027,.119,1.44],[s*.004,.129,1.437]],.008,0xe9e8e5,7,28)
  g.line([[s*.027,.119,1.44],[s*.036,.141,1.425],[s*.042,.145,1.367],[s*.039,.142,1.321+s*.016]],.00275,0xe1ddd2,6)
  g.rod([s*.039,.142,1.32+s*.016],[s*.039,.143,1.299+s*.016],.0038,0xb8b2a9,6,.0036,14)
 }
}
