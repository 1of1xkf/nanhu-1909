// Open face campus e-bike helmet. All control stations are in millimetres,
// in the same unscaled bind space as the character. Convert exactly once.
import {Kit,TAU,cross,norm,minus,plus,mul,smooth,sin,cos} from './kit.js'
const shell=0xe9e5db,edging=0x3a3837,foam=0x252427,trim=0x8e928e,nylon=0x303038
function patch(g,U,V,at,c,mat,wrap=false){
 const data=[]
 for(let j=0;j<=V;j++){
  const r=[];data.push(r)
  for(let i=0;i<=U;i++)r.push(at(i/U,j/V,i,j))
 }
 const base=g.p.length/3
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const row=data[j],p=row[i]
  const x=minus(row[i<U?i+1:wrap?1:U],row[i?i-1:wrap?U-1:0])
  const y=minus(data[Math.min(j+1,V)][i],data[Math.max(j-1,0)][i])
  const k=base+i+j*(U+1)
  g.vert(p,norm(cross(x,y)),typeof c==='function'?c(i,j):c,[i/U,j/V],mat)
  if(i&&j)g.quad(k-U-2,k-U-1,k,k-1)
 }
}
// A woven tape bends around the mandible. Using a round cord here makes
// the strap disappear into the jaw when the character turns their head.
function webbing(g,female,variant,near){
 const sw=female?[0,4.5,-4.9,-2.4][variant]:[0,3.,-4.1,-1.7][variant]
 const ww=[.7,2.8,-1,.93][variant]
 const path=female?[
  [92,9,1645],[87,12,1617],[75,23,1606],[64,32,1594],[57,40,1582],
  [49,49,1569],[41,55,1559],[33,60,1552],[24,63,1547],[0,64,1544]
 ]:[
  [92,9,1645],[87,12,1617],[76,23,1607],[69,34,1591],[61,43,1576],
  [54,51,1564],[46,57,1554],[36,62,1544],[25,65,1536],[0,66,1530]
 ]
 const one=path.map(([x,y,z])=>{
  const d=1-smooth(1578,1616,z)
  return [x+ww*smooth(0,36,x)*d,y,z+sw*d]
 })
 const full=[...one,...one.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z])]
 const off=g.p.length/3
 const section=[[-7.8,1.1],[7.8,1.1],[8.9,.69],[8.9,-.68],[7.8,-1.1],[-7.8,-1.1],[-8.9,-.68],[-8.9,.69]]
 const seam=[[],[]],N=section.length
 for(let i=0;i<full.length;i++){
  const p=full[i],t=norm(minus(full[Math.min(full.length-1,i+1)],full[Math.max(0,i-1)]))
  const n=norm(cross(t,[0,1,0])),b=norm(cross(n,t))
  const at=(x,y)=>plus(p,plus(mul(b,x),mul(n,y)))
  for(let j=0;j<N;j++){
   const [x,y]=section[j],nx=Math.max(-1,Math.min(1,x-Math.sign(x)*7.8))
   g.vert(at(x,y),norm(plus(mul(n,y),mul(b,nx))),nylon,[x/18,i],95)
   if(i){
    const r=off+i*N,a=r+j,d=r+(j+1)%N
    g.quad(a-N,d-N,d,a)
   }
  }
  seam[0].push(at(6.7,1.12));seam[1].push(at(-6.7,1.12))
 }
 if(near)for(const line of seam)g.line(line,.28,0x5a5758,4,95)
 const chin=one.at(-1)
 g.box([0,chin[1],chin[2]-1.2],[32,20,5.2],foam,2.32,92)
 g.box([0,chin[1]+9.,chin[2]-1.78],[16,3.,3.7],0xa54330,1.1,92)
}
export function heroHelmet(female,lod=0,variant=0){
 const g=new Kit().bone(3)
 const near=!lod,M=near?72:40,K=near?24:14
 // Low rolled trim, ear cutouts and high brow. The crown and the
 // front peak have distinct profiles so the dome has no folded ledge.
 const rows=[
  [89,107,-11,1622,1],[97,112,-11,1621,1],[99,114,-11,1624,1],
  [101,117,-11,1634,.97],[105,124,-10,1650,.913],
  [107,129,-8,1672,.73],[108,131,-7,1700,.50],
  [105,131,-7,1726,.27],[101,129,-7,1745,.14],
  [93,123,-7,1763,.065],[81,111,-7,1778,.027],[66,95,-7,1790,.01],
  [47,70,-7,1800,0],[26,41,-7,1806,0],[9,14,-7,1808.4,0],[.01,.01,-7,1808.68,0]]
 const profile=(a,j,inflate=0)=>{
  const [rx,ry,y,z,brow]=rows[j],f=sin(a),x=cos(a)
  const rise=66*smooth(.013,.82,f)+3.2*f+2.3*f*f
  return [(rx+inflate)*x,y+(ry+inflate)*f,z+rise*brow]
 }
 patch(g,M,rows.length-1,(u,v,i,j)=>profile(u*TAU,j),(i,j)=>j===0?0x88847c:j===1?0xd2cec3:shell,94,true)
 const loop=(r,tint,mat,j,infr=0,shift=0)=>{
  const path=Array.from({length:M+1},(_,i)=>plus(profile(i*TAU/M,j,infr),[0,0,shift]))
  g.line(path,r,tint,near?8:5,mat)
 }
 loop(3.12,edging,92,1,-.62,-.81)
 loop(1.38,0x868784,91,2,-.31,-.48)
 loop(4.78,foam,92,0,-2.08,.42)
 const edge=[]
 const lid=(u,v,depth)=>{
  const a=.25+(TAU*.5-.50)*(1.-u),t=cos(a),w=sin(a)
  const [x,y,z]=profile(a,3,-1.6)
  const flare=w*w*w
  return [x+v*t*(3.3+w*4.1),y+v*(5+50*flare),z+2.4-v*(3.2+6*flare+8*t*t*w)+depth]
 }
 patch(g,M/2,3,(u,v)=>lid(u,v,0),shell,94)
 patch(g,M/2,2,(u,v)=>lid(u,v,-3.7),0x514e4c,92)
 for(let i=0;i<=M/2;i++)edge.push(lid(i/(M/2),1,-1.78))
 g.line(edge,2.04,0xd1ccc2,near?8:5,94)
 for(const d of [-1,1]){
  const cap=(x,x1,r,tint,mat)=>g.rod([x*d,0,1651],[x1*d,0,1651],r,tint,K,r*.977,mat)
  cap(79,98,25,foam,92);cap(98,105,21,edging,92);cap(104,109,17,shell,94)
  cap(109,110.6,9,trim,91);cap(110.6,111.2,6.5,0x686661,91)
  if(near){
   cap(111.2,111.5,3,0x272727,92)
   g.box([111.56*d,0,1651],[.4,4.,1.1],trim,.14,91)
  }
  // Twin recessed vents above the brow, and a rear reflector.
  for(let n=0;n<2;n++){
   const a=Math.PI*.5+d*(.298+.162*n)
   const slit=[8,9,10,11].map((j,i)=>profile(a,j,[.21,.59,.65,.24][i]))
   g.line(slit,[.4,4.21,4.1,.3],0xb7b3a8,near?9:6,94)
   g.line(slit.map(p=>plus(p,[d*1.09,1.58,1.7])),[.13,2.94,2.84,.11],0x3a3938,near?8:5,92)
  }
 }
 const rear=(u,v,r)=>{const a=(u-.5)*.815;return [Math.sin(a)*(109+r),-8-Math.cos(a)*(128.6+1.98*v+r),1666+12*v+8*a*a]}
 patch(g,K,1,(u,v)=>rear(u,v,1),edging,92)
 patch(g,K,1,(u,v)=>rear(.044+u*.912,.16+.68*v,1.24),0xb34735,90)
 webbing(g,female,variant,near)
 for(let i=0;i<g.p.length;i++)g.p[i]*=.001
 return g.geometry()
}
