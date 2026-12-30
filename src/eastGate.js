// The two pairs of booms share a small dynamic position buffer. Pivots are
// expressed in the same ENU coordinates as the static guard islands. No work
// per vertex once stopped, or when the player and camera are away from the gate.
const a=52.5*Math.PI/180,C=Math.cos(a),S=Math.sin(a)
const localX=(x,y)=>(x-338.51)*C+(y+162.665)*S
const localY=(x,y)=>(y+162.665)*C-(x-338.51)*S
const zPivot=-2.9506+1.075
export function entryBarriers(directory){
 const geo=directory?.find(q=>q.g.name==='东门安保·感应抬杆')?.g.geo
 if(!geo)return
 const attr=geo.attributes.position,rest=attr.array.slice()
 const offsets=[]
 for(let i=0;i<rest.length;i+=3){
  const x=localX(rest[i],rest[i+1]),u=Math.abs(x),outer=u>12.58
  const pivot=outer?16.678:8.48
  offsets.push([x>0?1:0,(outer?-1:1)*(x>0?1:-1),(u-pivot)*(outer?-1:1),rest[i+2]-zPivot])
 }
 geo.boundingBox.max.z+=3.87
 geo.boundingSphere.radius+=3.87
 const flap=directory.find(q=>q.g.name==='东门安保·行人闸翼')?.g.geo
 const fp=flap?.attributes.position,fr=fp?.array.slice(),wing=[]
 if(flap){
  flap.boundingSphere.radius+=.82
  flap.boundingBox.expandByScalar(.82)
  for(let i=0;i<fr.length;i+=3){
   const x=localX(fr[i],fr[i+1]),u=Math.abs(x),side=x<0?-1:1,outer=u>18.746
   wing.push([2+(x>0?2:0)+(outer?1:0),side,u-(outer?18.873:17.852),localY(fr[i],fr[i+1])+5.523])
  }
 }
 const state=Array(6).fill(0),need=state.slice(),last=Array(6).fill(-1),hold=state.slice()
 let clock=-1
 function approach(v,vehicle){
  if(!v||Math.abs(v.z-zPivot)>4.2)return
  const x=localX(v.x,v.y),u=Math.abs(x)
  if(u>17.43&&u<20.23){
   const dist=Math.abs(localY(v.x,v.y)+5.522)
   for(let j=0;j<=1;j++){
    if(Math.abs(u-18.24-j*1.016)>.705||dist>4.13)continue
    const k=2+(x>0?2:0)+j
    need[k]=Math.max(need[k],Math.min(1,(4.13-dist)/2.56));hold[k]=clock+1.05
   }
  }
  if(u<(vehicle?7.12:8.18)||u>(vehicle?17.54:17.26))return
  const y=Math.abs(localY(v.x,v.y)+10.1),i=x>0?1:0
  const d=vehicle?Math.max(10,Math.min(36,(v.hl||2)+4.8+Math.abs(v.speed||0)*1.09)):6.9
  if(y<d){need[i]=Math.max(need[i],Math.min(1,(d-y)/Math.max(.25,d-(vehicle?6.9:3.1))));hold[i]=clock+1.61}
 }
 return (s,c,menu)=>{
  if((c.pos[0]-347)**2+(c.pos[1]+169)**2>265**2){clock=-1;return}
  const dt=clock<0?.016:Math.max(0,Math.min(.08,s.time-clock))
  clock=s.time;need.fill(0)
  if(!menu&&!s.cam.flying)approach(s.vehicle||s.character,!!s.vehicle)
  for(const v of s.traffic.near)if(v.traffic)approach(v,true)
  for(const p of s.people||[])approach(p,false)
  let changed=false
  for(let i=0;i<state.length;i++){
   if(need[i]>0)state[i]=Math.min(1,Math.max(need[i],state[i]+dt*(i>=2?3.35:1.86)))
   else if(clock>hold[i]||hold[i]-clock>2)state[i]=Math.max(0,state[i]-dt*.83)
   if(state[i]!==last[i])changed=true
   last[i]=state[i]
  }
  if(!changed)return
  const rad=state.map((u,i)=>u*u*(3-2*u)*(i<2?1.446:1.562))
  const cos=rad.map(Math.cos),sin=rad.map(Math.sin)
  for(let j=0,k=0;j<offsets.length;j++,k+=3){
   const [i,sign,d,h]=offsets[j]
   const dx=sign*((cos[i]-1)*d-sin[i]*h)
   attr.array[k]=rest[k]+dx*C
   attr.array[k+1]=rest[k+1]+dx*S
   attr.array[k+2]=zPivot+sin[i]*d+cos[i]*h
  }
  attr.needsUpdate=true
  for(let j=0,k=0;j<wing.length;j++,k+=3){
   const [i,sign,d,h]=wing[j]
   const dx=sign*((cos[i]-1)*d-sin[i]*h),dy=sin[i]*d+(cos[i]-1)*h
   fp.array[k]=fr[k]+dx*C-dy*S
   fp.array[k+1]=fr[k+1]+dx*S+dy*C
  }
  if(fp)fp.needsUpdate=true
 }
}
