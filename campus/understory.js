import * as T from './vendor/three.module.js'
import vertex from './understory.glsl'
import {Sight} from './sight.js'
import {bushBins,bushTips,sampleClips,terminal,clipRange} from './clipping.js'

// Reuse the actual exported upper surfaces, including local cuts, world-level
// platforms, raised beds and sloped walks. No extra terrain raster is shipped.
// A tile stores references into the existing index arrays, not triangle copies.
const SIDE=8, STRIDE=256, PACK=1048576, W=32, SAMPLES=W*W
const tile=(i,j)=>i+128+(j+128)*STRIDE
const lo=x=>Math.max(-127,Math.floor(x/SIDE)),hi=x=>Math.min(126,Math.floor(x/SIDE))
function hash(x){
  let h=Math.imul(x^(x>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296
}
function index(groups,tags,hedges,cfg){
  const bins=new Array(STRIDE*STRIDE),clips=new Map()
  for(let gi=0;gi<groups.length;gi++){
    const g=groups[gi]
    if(g.proto||g.module==='context'||g.kind===1||g.lo[2]>28||g.name.startsWith('地貌·'))continue
    const idx=g.geo.index.array, p=g.geo.attributes.position.array,id=g.geo.attributes.site.array
    if(idx.length>PACK*3)continue
    const base=gi*PACK,exterior=g.clipped
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const x=p[a],y=p[a+1],u=p[b],v=p[b+1],s=p[c],t=p[c+1]
      const area=Math.abs((u-x)*(t-y)-(s-x)*(v-y))
      const clip=exterior&&hedges[id[idx[i]]]
      const projected=area>=.006 && (area>=.18||tags[id[idx[i]]])
      if(!projected&&!clip)continue
      if(Math.min(p[a+2],p[b+2],p[c+2])>28)continue
      const i0=lo(Math.min(x,u,s)),i1=hi(Math.max(x,u,s))
      const j0=lo(Math.min(y,v,t)),j1=hi(Math.max(y,v,t))
      const k=base+(i/3)
      for(let j=j0;j<=j1;j++)for(let m=i0;m<=i1;m++){
        const key=tile(m,j)
        if(clip){
          if(clips.has(key))clips.get(key).push(k)
          else clips.set(key,[k])
        }
        if(projected){
          if(bins[key])bins[key].push(k)
          else bins[key]=[k]
        }
      }
    }
  }
  // Compact the bins once. Holding millions of boxed indices and many
  // partially filled arrays is expensive on integrated GPUs.
  const starts=new Uint32Array(bins.length+1)
  for(let i=0;i<bins.length;i++)starts[i+1]=starts[i]+(bins[i]?.length||0)
  const refs=new Uint32Array(starts[bins.length])
  for(let i=0;i<bins.length;i++)if(bins[i])refs.set(bins[i],starts[i])
  return {starts,refs,clips,hedges,bush:bushBins(groups,cfg,tile)}
}
function canopies(cfg){
  const bins=new Array(STRIDE*STRIDE)
  for(const name of cfg.info.tree){
    const id=cfg.foliage[name]?.guild||0
    const a=cfg.inst[name]
    if(!id||!a)continue
    for(let i=0;i<a.length;i+=8){
      const x=a[i],y=a[i+1],z=a[i+2]
      const radius=Math.min(6.,Math.max(1.86,(a[i+4]+a[i+5])*2.43))
      const sheds=id!==3&&id!==8&&id!==9&&id!==10
      const tree={x,y,z,radius,id,sheds}
      for(let u=lo(x-radius);u<=hi(x+radius);u++)for(let v=lo(y-radius);v<=hi(y+radius);v++){
        const key=tile(u,v)
        if(bins[key])bins[key].push(tree)
        else bins[key]=[tree]
      }
    }
  }
  return bins
}
const X=new Float64Array(SAMPLES),Y=new Float64Array(SAMPLES),Z=new Float64Array(SAMPLES)
const GX=new Float32Array(SAMPLES),GY=new Float32Array(SAMPLES),Tag=new Uint8Array(SAMPLES)
const K=new Int32Array(SAMPLES)
// Sample the topmost projected triangle at jittered points. Ineligible
// surfaces such as roadways, roofs, steps and water still mask the grass.
function sprinkle(i,j,bins,trees,groups,tags){
  const originX=i*SIDE,originY=j*SIDE,key=tile(i,j)
  const cell=bins.refs.subarray(bins.starts[key],bins.starts[key+1])
  if(!cell.length&&!bins.clips.has(key)&&!bins.bush.rows.has(key))return new Float32Array()
  Z.fill(-Infinity);Tag.fill(0)
  for(let k=0;k<SAMPLES;k++){
    const s=K[k]=key*SAMPLES+k
    X[k]=originX+((k%W)+.07+.86*hash(s))*(SIDE/W)
    Y[k]=originY+((k>>5)+.07+.86*hash(s+81326971))*(SIDE/W)
  }
  for(let r=0;r<cell.length;r++){
    const word=cell[r],g=groups[Math.floor(word/PACK)]
    const geo=g.geo,idx=geo.index.array,p=geo.attributes.position.array
    const s=(word%PACK)*3,a=3*idx[s],b=3*idx[s+1],c=3*idx[s+2]
    const x=p[a],y=p[a+1],z=p[a+2]
    const ax=p[b]-x,ay=p[b+1]-y,az=p[b+2]-z
    const bx=p[c]-x,by=p[c+1]-y,bz=p[c+2]-z
    const inv=1/(ax*by-ay*bx)
    const dx=(az*by-ay*bz)*inv,dy=(ax*bz-az*bx)*inv
    const tag=dx*dx+dy*dy<.49?(tags[geo.attributes.site.array[idx[s]]]||0):0
    const i0=Math.max(0,Math.floor((x+Math.min(0,ax,bx)-originX)*(W/SIDE)))
    const i1=Math.min(W-1,Math.floor((x+Math.max(0,ax,bx)-originX)*(W/SIDE)))
    const j0=Math.max(0,Math.floor((y+Math.min(0,ay,by)-originY)*(W/SIDE)))
    const j1=Math.min(W-1,Math.floor((y+Math.max(0,ay,by)-originY)*(W/SIDE)))
    for(let v=j0;v<=j1;v++)for(let h=i0;h<=i1;h++){
      const k=v*W+h,u=X[k]-x,w=Y[k]-y
      const alpha=(u*by-w*bx)*inv,beta=(ax*w-ay*u)*inv
      if(alpha<0||beta<0||alpha+beta>1.)continue
      const level=z+u*dx+w*dy
      if(level<=Z[k])continue
      Z[k]=level;Tag[k]=tag;GX[k]=dx;GY[k]=dy
    }
  }
  const local=trees[key]||[],result=[]
  sampleClips(result,bins.clips.get(key),groups,bins.hedges,hash,PACK,originX,originY,Z)
  bushTips(result,key,bins.bush,hash)
  for(let k=0;k<SAMPLES;k++){
    const tag=Tag[k]
    if(!tag)continue
    const x=X[k],y=Y[k],z=Z[k],s=K[k]
    const hedge=tag===3||tag===5
    if(hedge&&bins.clips.has(key))continue
    // Narrow the last tuft along a kerb, pit rim or topiary lip. A steep
    // discontinuity could otherwise leave a fallen leaf floating past a step.
    let margin=1.,overhang=false
    for(const h of [-1,1,-W,W]){
      const t=k+h
      if(t<0||t>=SAMPLES||Math.abs((t%W)-(k%W))>1)continue
      const dx=X[t]-x,dy=Y[t]-y
      const gap=Math.abs(z+dx*GX[k]+dy*GY[k]-Z[t])
      if(gap<.033&&Tag[t]===tag)continue
      const d2=dx*dx+dy*dy
      if(d2<.087)margin=Math.min(margin,d2<.018?.17:.53)
      if(gap>.039&&d2<.047)overhang=true
    }
    const m=hash(s+187937119),n=hash(s+98172941),dir=hash(s+39871091)
    let edge=0,shade=0,leaf=0
    for(const tree of local){
      const dx=x-tree.x,dy=y-tree.y,r2=dx*dx+dy*dy
      if(Math.abs(tree.z-z)>1.3||r2>=tree.radius*tree.radius)continue
      const r=Math.sqrt(r2)
      shade=Math.max(shade,1.-r/1.42)
      if(!tree.sheds||r<.23)continue
      const d=1.-r/tree.radius
      const weight=d*(1+.21*(dx+.54*dy)/tree.radius)
      if(weight>edge){edge=weight;leaf=tree.id}
    }
    const patch=.48+.28*Math.sin(.965*x+1.74*y)+.16*Math.sin(4.13*y-3.17*x)+.08*Math.sin(8.81*x+3.14*y)
    if(tag!==4 && shade<.86){
      const density=hedge?.986:tag===2?.91:.43+.48*patch
      if(m<density){
        const height=hedge?.072+.099*n:(tag===2?.092:.049)+(.044+.118*patch)*n
        const type=hedge?tag:(m<.052&&tag===1?2:1)
        result.push(x,y,z,height*margin*(1-.53*shade),GX[k],GY[k],dir,type)
      }
    }
    if(!leaf||hedge||edge<=.03||overhang)continue
    // Concentrate the leaves close to the tree and the edge of its bed.
    // Paths only participate on positively listed pedestrian paving.
    const weight=edge*(.133+.68*patch)*(tag===4?.72:1.)
    if(hash(s+41073419)<weight)result.push(x,y,z,.057+.079*m,GX[k],GY[k],n,-leaf)
  }
  return new Float32Array(result)
}

function patch(leaf,capacity,mat,clipped=false){
  const pos=[],uv=[]
  function vertex(x,y,z,w,b){pos.push(x,y,z);uv.push(w,b)}
  function emit(a,b,c){for(const v of [a,b,c])vertex(...v)}
  if(clipped)terminal(emit)
  else if(leaf){
    // The shader bends this folded blade into a species-dependent outline.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6
      emit([0,0,.031,0,0],[Math.cos(a),Math.sin(a),0,1,i],[Math.cos(b),Math.sin(b),0,1,(i+1)%12])
    }
    emit([-.15,.022,.036,0,-1],[-.15,-.022,.036,0,-1],[-.7,0,.047,0,-1])
  }else{
    for(let i=0;i<10;i++){
      const a=2.39996*i,c=Math.cos(a),s=Math.sin(a)
      const d=.136+.856*hash(i+209),w=.026+.027*hash(i+317)
      const length=.59+.56*hash(i+811),x=d*c,y=d*s
      const lean=.29+.4*hash(i+1337)
      const end=[x+c*lean,y+s*lean,length*(1.-.31*d),1,i]
      const a0=[x-s*w,y+c*w,-.079,0,i],b0=[x+s*w,y-c*w,-.079,0,i]
      const a1=[x+c*lean*.28-s*w*.76,y+s*lean*.28+c*w*.76,length*.64,.62,i]
      const b1=[x+c*lean*.28+s*w*.76,y+s*lean*.28-c*w*.76,length*.64,.62,i]
      emit(a0,b0,a1);emit(b0,b1,a1);emit(a1,b1,end)
      if(i<6)emit([-.63*x-.047,-.76*y,-.048,0,i],[-.63*x+.047,-.76*y,-.048,0,i],[-x*.79-.21,-y*.96,.76*length,1,i])
    }
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('blade',new T.Float32BufferAttribute(uv,2))
  const stream=new T.InstancedInterleavedBuffer(new Float32Array(capacity*8),8,1)
  stream.setUsage(T.DynamicDrawUsage)
  g.setAttribute('stem',new T.InterleavedBufferAttribute(stream,4,0))
  g.setAttribute('crown',new T.InterleavedBufferAttribute(stream,4,4))
  g.instanceCount=0
  const mesh=new T.Mesh(g,mat)
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
  return {g,stream,mesh,capacity,n:0}
}

// Perspective and reflected views keep independent, reusable streams. The
// cached frustum includes the complete bend of each tuft, a short camera
// step and the largest sweep of its planes during a small turn.
class CoverPass{
  constructor(tufts,litter,clips){
    this.frustum=new T.Frustum()
    this.projection=new T.Matrix4()
    this.origin=new T.Vector3()
    this.rotation=new T.Quaternion()
    this.layers=[tufts,litter,clips].map((src,i)=>{
      const geo=new T.InstancedBufferGeometry()
      geo.setAttribute('position',src.g.attributes.position)
      geo.setAttribute('blade',src.g.attributes.blade)
      const d=new T.InstancedInterleavedBuffer(new Float32Array(src.capacity*8),8,1)
      d.setUsage(T.DynamicDrawUsage)
      geo.setAttribute('stem',new T.InterleavedBufferAttribute(d,4,0))
      geo.setAttribute('crown',new T.InterleavedBufferAttribute(d,4,4))
      return {src,geo,d,leaf:i===1,clip:i===2}
    })
  }
  apply(camera,q){
    const step=.25,turn=.034
    const dirty=!this.valid||this.origin.distanceToSquared(camera.position)>step*step||
      this.rotation.angleTo(camera.quaternion)>turn||!this.projection.equals(camera.projectionMatrix)
    if(dirty){
      this.origin.copy(camera.position)
      this.rotation.copy(camera.quaternion)
      this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.projection)
      this.projection.copy(camera.projectionMatrix)
      this.valid=true
    }
    for(const {src,geo,d,leaf,clip} of this.layers){
      if(dirty){
        let n=0
        const a=src.stream.array,b=d.array
        const radius=(clip?(q===2?20.:17.2):q===2?(leaf?20:12.2):(leaf?13.2:8.1))+step+.05
        const planes=this.frustum.planes
        select:for(let i=0;i<src.n*8;i+=8){
          const x=a[i],y=a[i+1],z=a[i+2]
          const dx=x-this.origin.x,dy=y-this.origin.y,dz=z-this.origin.z
          const dist2=dx*dx+dy*dy+dz*dz
          if(dist2>radius*radius)continue
          if(clip){
            const end=clipRange(a[i+6],q,a[i+7])+step+.05
            if(dist2>end*end)continue
          }
          const margin=step+.05+turn*Math.sqrt(dist2)+(leaf?1.68:clip?1.25:5.18)*a[i+3]
          for(let k=0;k<6;k++){
            const p=planes[k],v=p.normal
            if(v.x*x+v.y*y+v.z*z+p.constant < -margin)continue select
          }
          for(let k=0;k<8;k++)b[n++]=a[i+k]
        }
        geo.instanceCount=n/8
        if(n){d.clearUpdateRanges();d.addUpdateRange(0,n);d.needsUpdate=true}
      }
      src.mesh.geometry=geo
      src.mesh.visible=geo.instanceCount>0
    }
  }
}

export class Understory{
  constructor(data,u,material,fragment){
    this.groups=data.groups
    this.tags=data.cfg.coverTags||{}
    const mat=material(u,vertex,fragment,{defines:{UNDERGROWTH:1}})
    this.scene=new T.Scene()
    this.tufts=patch(false,9300,mat);this.leaves=patch(true,7400,mat)
    this.sprays=patch(false,19200,mat,true)
    this.scene.add(this.tufts.mesh,this.leaves.mesh,this.sprays.mesh)
    this.canopies=canopies(data.cfg)
    this.bins=index(data.groups,this.tags,data.cfg.hedges||{},data.cfg)
    this.cache=new Map()
    this.passes=[0,1].map(()=>new CoverPass(this.tufts,this.leaves,this.sprays))
  }
  draw(renderer,camera,minZ){
    if(!this.closeView){
      const records=[]
      for(const o of this.scene.children){
        if(!o.isInstancedMesh)continue
        const attrs=o.geometry.attributes
        const box=new T.Box3().setFromBufferAttribute(attrs.position)
        box.union(new T.Box3().setFromBufferAttribute(attrs.shootAnchor))
        records.push({o,box:box.expandByScalar(1.07)})
      }
      this.closeView=new Sight([],records)
    }
    this.passes[minZ===-Infinity?0:1].apply(camera,this.q)
    this.closeView.begin(camera,minZ)
    try{renderer.render(this.scene,camera)}finally{this.closeView.end()}
  }
  update(p,q,autumn){
    this.q=q
    for(const pass of this.passes)pass.valid=false
    this.closeView?.invalidate()
    const a=this.tufts,b=this.leaves,c=this.sprays
    const limit=q===2?23:21
    const activeGrass=q===2?15.2:11.8
    this.scene.visible=false
    a.n=b.n=c.n=0
    if(q===0||p.z>38)return
    for(let i=lo(p.x-limit);i<=hi(p.x+limit);i++)for(let j=lo(p.y-limit);j<=hi(p.y+limit);j++){
      const key=tile(i,j)
      if(this.bins.starts[key]===this.bins.starts[key+1]&&!this.bins.clips.has(key)&&!this.bins.bush.rows.has(key))continue
      let points=this.cache.get(key)
      if(!points){
        if(this.cache.size>=94)this.cache.delete(this.cache.keys().next().value)
        points=sprinkle(i,j,this.bins,this.canopies,this.groups,this.tags)
        this.cache.set(key,points)
      }
      for(let k=0;k<points.length;k+=8){
        const leaf=points[k+7]<0,clip=points[k+7]>=32
        if(leaf&&autumn<=0)continue
        const dx=points[k]-p.x,dy=points[k+1]-p.y,dz=points[k+2]-p.z
        const r=clip?(clipRange(points[k+6],q,points[k+7])+(q===2?2.81:3.69)):leaf?(q===2?23:17):activeGrass
        if(dx*dx+dy*dy+dz*dz>r*r)continue
        const o=clip?c:leaf?b:a
        if(o.n>=o.capacity)continue
        const dst=o.stream.array,t=o.n++*8
        for(let u=0;u<8;u++)dst[t+u]=points[k+u]
      }
    }
    for(const o of [a,b,c]){
      o.mesh.visible=o.n>0
      if(!o.n)continue
      this.scene.visible=true
    }
  }
}
