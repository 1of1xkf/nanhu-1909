// The upstream V59 packs stay intact. Apply the site deltas once before Nav,
// the vegetation bins, shadow batches, vehicles or the renderer read the data.
import {geometry,decodePack} from '../campus/data.js'
import {packed,bytes} from './landmarkData.js'

function checkLayout(data,q){
 const {cfg,groups}=data,t=cfg.navigation.terrain
 if(cfg.palette.length+cfg.contacts.slots.length!==q.first||t.step!==8||t.cols!==295||t.rows!==295)return false
 const corner=q.metrics?.lixing?.corner
 if(corner){
   const rows=cfg.navigation.blocks[corner.block]
   if(!rows||rows[0].length!==corner.count||rows[2]!==10.2||rows[0][corner.at].some((v,i)=>Math.abs(v-corner.original[i])>.001))return false
 }
 for(const school of [q.metrics?.boxue,q.metrics?.haoxue]){
   if(!school)continue
   for(const [id,x,y,a,b] of school.check){
     const box=cfg.navigation.blocks[id]
     if(!box||box[0][0][0]!==x||box[0][0][1]!==y||box[1]!==a||box[2]!==b)return false
   }
   for(const [id,...row] of school.wallCheck){
     const line=cfg.navigation.walls[id]
     if(!line||row.some((x,j)=>x!==line[j]))return false
   }
 }
 for(const g of q.groups)if(g.proxyOf&&!groups.some(h=>h.proto&&h.name===g.proxyOf))return false
 for(const row of q.edits){
  const g=groups[row.i]
  if(!g||g.name!==row.name||g.n!==row.n||g.t!==row.t||g.proto)return false
 }
 for(const [name,v] of Object.entries(q.inst))if(cfg.inst[name]?.length!==v.count*8)return false
 return true
}

function editGroup(g,row,rise){
 const {position,site}=g.geo.attributes
 const ids=site.array
 if(row.remove.length){
  const a=g.geo.index.array
  let keep=0,k=0
  for(const [u,v] of row.remove.sort((a,b)=>a[0]-b[0])){
   for(;k<3*u;k++)a[keep++]=a[k]
   k=Math.max(k,3*v)
  }
  for(;k<a.length;k++)a[keep++]=a[k]
  g.geo.index.array=a.slice(0,keep)
  g.t=g.geo.index.count=keep
 }
 for(const [old,id] of row.tint)for(let i=0;i<ids.length;i++)if(ids[i]===old)ids[i]=id
 for(const [id,ranges] of row.change)for(const [u,v] of ranges)ids.fill(id,u,v)
 if(row.grade||row.move.length){
  if(row.grade)for(const [start,end] of row.grade)for(let i=start;i<end;i++){
   const a=position.array,j=3*i
   a[j+2]+=rise(a[j],a[j+1])
  }
  for(const [i,x,y,z] of row.move)position.setXYZ(i,x,y,z)
  g.geo.computeBoundingBox();g.geo.computeBoundingSphere()
  g.lo=g.geo.boundingBox.min.toArray();g.hi=g.geo.boundingBox.max.toArray()
 }
}
function addMaterials(data,q,lite){
 const {cfg,maps}=data,table=maps.pal.image.data
 for(const [i,p,f] of q.mats){
  cfg.palette[i]=p;cfg.finishes[i]=f
  for(let j=0;j<12;j++)table[(j>>2)*16384+i*4+(j&3)]=p[j]
  if(!lite){
   for(let j=0;j<4;j++)table[49152+i*4+j]=f[j]
   if(f[3]>0)table[32768+i*4]=f[4]
  }
 }
 for(const [i,delta] of q.dem)table[65536+i]+=delta*cfg.navigation.terrain.unit
 maps.pal.needsUpdate=true
}
export function gradeAndPlant(cfg,q){
 const nav=cfg.navigation,t=nav.terrain
 const delta=new Float32Array(t.z.length)
 for(const [i,value] of q.dem){
  delta[i]=value*t.unit
  t.z[i]+=value
 }
 const {origin:[x0,y0],step,cols}=t
 const rise=(x,y)=>{
  const a=(x-x0)/step,b=(y-y0)/step
  const u=a-Math.floor(a),v=b-Math.floor(b),i=Math.floor(a)+Math.floor(b)*cols
  const z=delta[i],e=delta[i+1],h=delta[i+cols],d=delta[i+cols+1]
  return (u>=v?z+(e-z)*u+(d-e)*v:z+(h-z)*v+(d-h)*u)||0
 }
 nav.siteRise=rise
 nav.siteRoutes=q.walk
 // Only the part of the former workshop podium above the new west terrace
 // is recessed. Keep the original block index and all other collision ids.
 const corner=q.metrics?.lixing?.corner
 if(corner)nav.blocks[corner.block][0].splice(corner.at,1,...corner.replacement)
 const school=q.metrics?.boxue
 if(school){
   // Same indexing convention as the parking release: keep the original
   // mapper's block / wall ranges stable for all existing seat identities.
   for(const i of school.release)nav.blocks[i][1]=nav.blocks[i][2]=9999
   for(const i of school.walls)nav.walls[i][5]=nav.walls[i][6]=9999
   cfg.boxue=school
 }
 const lab=q.metrics?.haoxue
 if(lab){
   for(const [i] of lab.check)nav.blocks[i][1]=nav.blocks[i][2]=9999
   for(const [i] of lab.wallCheck)nav.walls[i][5]=nav.walls[i][6]=9999
   for(const rows of [cfg.views,nav.views])for(const view of rows||[]){
     if(view.name==='基础实验楼')view.name='好学楼'
     if(view.name==='实验教学区'&&view.description)view.description=view.description.replace('基础实验楼','好学楼')
   }
 }
 for(const [kind,entries] of Object.entries(q.nav))nav[kind].push(...entries)
 for(const light of cfg.lights||[]){
  const p=light.pos
  if(p)p[2]+=rise(p[0],p[1])
 }
 if(cfg.lights&&q.lights)cfg.lights.push(...q.lights)
 for(const view of cfg.views||[]){
  for(const p of [view.pos,view.target])if(p)p[2]+=rise(p[0],p[1])
 }
 for(const [name,V] of Object.entries(q.inst)){
  const old=cfg.inst[name],skip=new Set(V.remove)
  const arr=new Float32Array(old.length+(V.add.length-skip.size)*8)
  let n=0
  for(let i=0;i<old.length;i+=8){
   if(skip.has(i/8))continue
   for(let j=0;j<8;j++)arr[n++]=old[i+j]
   arr[n-6]+=rise(old[i],old[i+1])
  }
  for(const a of V.add){arr.set(a,n);n+=8}
  cfg.inst[name]=arr
 }
}
export async function finishLandmarks(data,lite){
 const [q,body]=await decodePack(packed,true,bytes)
 if(!checkLayout(data,q)){
  // A future map import must never remove unrelated triangles.
  console.warn('校园基线变化，本次沿用新地图原貌。请重新核对并烘焙 tools/landmarks/bake.py。')
  data.changes={incompatible:true}
  return
 }
 addMaterials(data,q,lite)
 gradeAndPlant(data.cfg,q)
 for(const row of q.edits)editGroup(data.groups[row.i],row,data.cfg.navigation.siteRise)
 for(const g of q.groups){
  if(g.proxyOf){
   // Both InstancedMeshes have room for the entire patch. The view partitions
   // it per camera and sends each plant to exactly one of the two buffers.
   data.cfg.inst[g.name]=data.cfg.inst[g.proxyOf]
   data.groups.find(h=>h.name===g.proxyOf&&h.proto).category=g.category
  }
  g.geo=geometry(g,body)
  if(g.smooth)g.geo.computeVertexNormals()
  if(g.module==='boxue-prop')(data.classFurniture??=[]).push(g.geo)
  else data.groups.push(g)
 }
 data.siteLampCount=q.lights?.length||0
 data.changes=q.metrics
}

// The imported night map only contains the original lights. The last four
// floats of each light record (campus/lighting.js) include the fraction baked
// into that map. Leave the base atlas alone and enable full local incident
// light on the new paving for *only* the new luminaires, once on connect.
export function finishSiteLights(data){
 const pal=data.maps.pal,lampRow=pal.userData.lampRow
 if(lampRow==null||!data.siteLampCount)return
 const n=data.cfg.lights.length,m=pal.image.data,base=lampRow*pal.image.width*4
 if(m.length<base+16*n)return
 for(let i=n-data.siteLampCount;i<n;i++)m[base+i*16+12]=0
 pal.needsUpdate=true
}
