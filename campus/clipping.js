// Fine terminal shoots are sampled on the existing bed surfaces, including
// vertical faces and the slope of the planted figures. No external plant atlas.
// A second source of terminals is the existing low shrub stock. Cache only
// the decoded axes for each prototype, plus an instance index per root.
export function bushBins(groups,cfg,tile){
  const rows=new Map(),profiles=[]
  for(const g of groups){
    if(!g.proto||g.category!=='bush')continue
    const kind=cfg.foliage[g.name]?.guild
    if(kind!==15&&kind!==16)continue
    const a=cfg.inst[g.name],geo=g.geo,p=geo.attributes.position.array
    const ix=geo.index.array,id=geo.attributes.site.array,axes=[]
    for(let k=0;k<ix.length-5;k+=3){
      const site=id[ix[k]]
      if((site>>12)!==1||(id[ix[k+5]]>>12)!==4)continue
      const mid=(v,w,j)=>(p[ix[k+v]*3+j]+p[ix[k+w]*3+j])*.5
      const x=mid(0,1,0),y=mid(0,1,1),z=mid(0,1,2)
      const u=mid(2,5,0)-x,v=mid(2,5,1)-y,w=mid(2,5,2)-z
      if(w<.226||u*u+v*v+w*w<.33)continue
      axes.push({x,y,z,u,v,w,id:site&4095})
    }
    const n=profiles.length
    profiles.push({a,axes})
    for(let k=0;k<a.length;k+=8){
      if(a[k+6]<.34)continue
      const key=tile(Math.floor(a[k]/8),Math.floor(a[k+1]/8))
      if(rows.has(key))rows.get(key).push(n,k)
      else rows.set(key,[n,k])
    }
  }
  return {rows,profiles}
}
export function bushTips(result,key,bins,hash){
  const items=bins.rows.get(key)
  if(!items)return
  for(let k=0;k<items.length;k+=2){
    const {a,axes}=bins.profiles[items[k]],i=items[k+1]
    const word=4*i+items[k]
    const x=a[i],y=a[i+1],z=a[i+2],c=Math.cos(a[i+3]),s=Math.sin(a[i+3])
    // Retain the same inward trim applied to the original cards in world.glsl.
    const rx=a[i+4]*.958,ry=a[i+5]*.958,rz=a[i+6]
    for(let m=0;m<axes.length;m++){
      const T=axes[m]
      const seed=Math.imul(word,585613)+7919*m
      const t=.693+.19*hash(seed)
      const u=(T.x+T.u*t)*rx,v=(T.y+T.v*t)*ry
      const dx=T.u*rx*c-T.v*ry*s,dy=T.u*rx*s+T.v*ry*c,dz=T.w*rz
      const q=1./(Math.sqrt(dx*dx+dy*dy+dz*dz)+dz)
      const len=Math.min(.111,.118*rz)*(.694+.349*hash(seed+377))
      result.push(x+c*u-s*v,y+c*v+s*u,z+(T.z+T.w*t)*rz,len,
                  dx*q,dy*q,hash(seed+113),8192+T.id)
    }
  }
}
export function sampleClips(result,faces,groups,codeBySlot,hash,pack,x0,y0,zBuffer){
  if(!faces)return
  for(let row=0;row<faces.length;row++){
    const word=faces[row],geo=groups[Math.floor(word/pack)].geo
    const ix=geo.index.array,p=geo.attributes.position.array
    const s=(word%pack)*3,id=geo.attributes.site.array[ix[s]]
    const type=codeBySlot[id]
    const a=ix[s]*3,b=ix[s+1]*3,c=ix[s+2]*3
    const x=p[a],y=p[a+1],z=p[a+2]
    const u=p[b]-x,v=p[b+1]-y,w=p[b+2]-z
    const e=p[c]-x,f=p[c+1]-y,g=p[c+2]-z
    let nx=v*g-w*f,ny=w*e-u*g,nz=u*f-v*e
    const twice=Math.sqrt(nx*nx+ny*ny+nz*nz)
    if(twice<.002)continue
    nx/=twice;ny/=twice;nz/=twice
    if(nz<-.64){
      if(type===6||type===7){nx=-nx;ny=-ny;nz=-nz}
      else continue
    }
    // Herb beds carry plants only on their upper surface, clear of the coping.
    if(type===8&&nz<.35)continue
    const density=type===7?58:type===6?17:type===8?21:type===5?46:type===4?47:39
    const seed=Math.imul(word,4357917)
    const count=Math.min(2400,Math.floor(density*.5*twice+hash(seed)))
    if(!count)continue
    const slope=1./Math.max(.2,1.+nz)
    const shift=hash(seed+34),start=hash(seed+28671)
    for(let k=0;k<count;k++){
      const r=Math.sqrt((k+shift)/count),t=(start+k*.618033989+.19*hash(seed+173*k+735))%1
      const m=r*t,n=r-m
      const cx=x+u*m+e*n,cy=y+v*m+f*n
      if(cx<x0||cx>=x0+8||cy<y0||cy>=y0+8)continue
      const cz=z+w*m+g*n
      const j=Math.floor((cx-x0)*4)+32*Math.floor((cy-y0)*4)
      if(zBuffer[j]-cz>(nz>.55?.24:.69))continue
      const len=(type===7?.058:type===8?.069:type===5?.101:.093)*(.72+.55*hash(seed+97*k+54797))
      // Stereographic coordinates keep a complete surface normal in two floats.
      result.push(cx,cy,cz,len,nx*slope,ny*slope,hash(seed+71*k+431),32+id)
    }
  }
}

// Thin the farthest shoots individually with a stationary seed. Keep this
// range identical to the vertex fade, including the standard quality tier.
export function clipRange(seed,q,code){
  if(code>=8192)return q===2?8.8:6.4
  const mix=Math.fround(seed*Math.fround(17.61))%1
  return (q===2?20:17.2)-9.*Math.max(0.,1.-mix*(q===2?3.57:2.))
}
export function terminal(emit){
  // Two crossed stem faces and four separate leaves, each with a continuous
  // ovate outline and a midrib in the shader. No square alpha cards.
  const top=[0,0,.774,1,-1]
  emit([-.036,0,-.195,0,-1],[.036,0,-.195,0,-1],top)
  emit([0,-.036,-.195,0,-1],[0,.036,-.195,0,-1],top)
  for(let j=0;j<4;j++){
    const a=j*2.37,x=Math.cos(a),y=Math.sin(a)
    const z=.088+j*.185,L=.719-.089*j,W=.327*L
    function corner(k,v){
      return [x*k*L-W*y*v,y*k*L+W*x*v,z+.368*k+v*(.047-.021*j),k,2*j+(v+1)*.5]
    }
    const p=corner(0,-1),q=corner(0,1),r=corner(1,1),s=corner(1,-1)
    emit(p,q,r);emit(r,s,p)
  }
}
