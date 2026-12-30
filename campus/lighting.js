import * as T from './vendor/three.module.js'
// Static campus lights. A compact lookup by 8 m tile and height keeps distant
// landmarks lit in night views, including their reflections and interior ceilings.
export function lightTextures(lights,pal){
  const boundaries=[-30,0,4.8,10,18,30,80],slices=boundaries.length-1
  const width=256,height=256*slices
  const max=16,index=new Uint16Array(width*height*max)
  // Append four RGBA32F texels per lamp after all material and finish data.
  // Both stages sample the same pal, keeping the linked program at 16 units.
  const lampRow=pal.userData.lampRow??=pal.image.height
  const stride=4*pal.image.width, rows=lampRow+Math.ceil(16*lights.length/stride)
  const table=new Float32Array(stride*rows)
  table.set(pal.image.data.subarray(0,lampRow*stride))
  const atlas=table.subarray(lampRow*stride),cells=new Map()
  const tile=x=>Math.max(0,Math.min(255,Math.floor(x/8)+128))
  lights.forEach((l,j)=>{
    const color=new T.Color(l.rgb)
    const cut=l.normal?Math.cos(l.cone*Math.PI/360):-1.45
    const area=l.group==='road'?.112:l.group==='sport'?.101:l.group==='room'?.162:.21
    const w=l.watts*area
    const [x,y,z]=l.pos,r=l.radius
    atlas.set([x,y,z,1/(r*r),color.r*w,color.g*w,color.b*w,l.day,...(l.normal||[0,0,0]),cut,
      l.group==='room'?.31:1,l.group==='feature'?1:0,0,0],j*16)
    for(let a=0;a<slices;a++){
      if(z-r>boundaries[a+1]||z+r<boundaries[a])continue
      const dz=Math.max(0,boundaries[a]-z,z-boundaries[a+1])
      for(let k=tile(y-r);k<=tile(y+r);k++)for(let i=tile(x-r);i<=tile(x+r);i++){
        const dx=x-((i-128)*8+4),dy=y-((k-128)*8+4)
        if(Math.max(0,Math.abs(dx)-4)**2+Math.max(0,Math.abs(dy)-4)**2+dz*dz>r*r)continue
        const key=(a*256+k)*256+i
        let bucket=cells.get(key)
        if(!bucket)cells.set(key,bucket=[])
        bucket.push({id:j+1,s:w/(2.2+dx*dx+dy*dy+dz*dz),day:l.day>0.})
      }
    }
  })
  for(const [key,items] of cells){
    items.sort((a,b)=>Number(b.day)-Number(a.day)||b.s-a.s)
    for(let j=0;j<Math.min(max,items.length);j++)index[key*max+j]=items[j].id+(items[j].day?32768:0)
  }
  const tileLights=new T.DataTexture(index,width*4,height,T.RGBAIntegerFormat,T.UnsignedShortType)
  pal.image.data=table
  pal.image.height=rows
  tileLights.needsUpdate=pal.needsUpdate=true
  return {tileLights,lampRow}
}
