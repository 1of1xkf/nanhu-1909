// V59 contains two original sets of raised hands, each with an inset strip.
// Operate the metalwork already there. Both dials should read the HUD time
// from outside, including after the player scrubs the time slider.
// Lamp hours: https://zwb.cumt.edu.cn/info/1029/5727.htm
const TAU=2*Math.PI
export function clockDials(view){
 const clock=view.directory?.find(r=>r.g.name==='图书馆·钟盘')?.g
 const geo=clock?.geo
 if(!geo||clock.n!==1272||clock.t!==5568)return
 const {position:a,site:m}=geo.attributes,p=a.array,ids=m.array
 const {min,max}=geo.boundingBox
 const x=(min.x+max.x)*.5,y=(min.y+max.y)*.5,z=(min.z+max.z)*.5
 const parts=[]
 for(let i=0;i<m.count;i++){
  if(ids[i]!==482&&ids[i]!==483)continue
  parts.push(i)
 }
 if(parts.length!==64||!parts.every((i,k)=>i===parts[0]+k&&ids[i]===(k<32?482:483)))return
 const hands=[]
 for(let k=0;k<64;k+=8){
  const first=parts[k],side=p[first*3]>x?1:-1
  // The outer four corners define the original pointing direction.
  let du=0,dv=0
  for(let j=first+4;j<first+8;j++){du+=(p[3*j+1]-y)*side;dv+=p[3*j+2]-z}
  const radius=.25*Math.hypot(du,dv)
  if(radius<1.45||radius>2.25)return
  hands.push({first,side,minute:radius>1.85,angle:Math.atan2(du,dv)})
 }
 if(hands.filter(h=>h.minute).length!==4)return
 const origin=p.slice(parts[0]*3,(parts[0]+64)*3)
 let last=-1,lit=null
 return hour=>{
  if(!Number.isFinite(hour))return
  const sec=Math.floor(hour*3600)
  if(last===sec)return
  last=sec
  for(const h of hands){
   const phi=(sec%(h.minute?3600:43200))*TAU/(h.minute?3600:43200)-h.angle
   const c=Math.cos(phi),s=Math.sin(phi)*h.side
   for(let i=h.first;i<h.first+8;i++){
    const offset=3*(i-parts[0]),u=origin[offset+1]-y,v=origin[offset+2]-z
    p[i*3+1]=y+u*c+v*s
    p[i*3+2]=z+v*c-u*s
   }
  }
  a.clearUpdateRanges();a.addUpdateRange(3*parts[0],origin.length);a.needsUpdate=true
  const lights=hour>=17||hour<8
  if(lit!==lights){
   lit=lights
   ids.fill(lights?483:482,parts[32],parts[63]+1)
   m.clearUpdateRanges();m.addUpdateRange(parts[32],32);m.needsUpdate=true
  }
 }
}
