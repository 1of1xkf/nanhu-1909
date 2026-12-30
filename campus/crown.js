import * as T from './vendor/three.module.js'

// Recover a shoot's rachis from the four UV corners of each original leaf
// card. Add a tapered secondary twig with several folded laminae. The card
// remains as the inner canopy, and all close geometry grows from this shoot.
function secondary(g,code){
  const {position:p,site:id}=g.attributes,ix=g.index.array
  const points=[],corners=[],anchors=[],indices=[]
  const point=i=>new T.Vector3().fromBufferAttribute(p,ix[i])
  let anchor,mat,rand=97151+code*11423,lowest=1e5,shoots=0
  const r=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0; return rand/4294967296}
  const at=(a,e,d)=>a.clone().addScaledVector(e,d)
  function tri(a,b,c,flag){
    const k=corners.length
    for(const v of [a,b,c]){
      points.push(v.x,v.y,v.z);corners.push(mat+flag*4096)
      anchors.push(anchor.x,anchor.y,anchor.z)
      lowest=Math.min(lowest,v.z)
    }
    indices.push(k,k+1,k+2)
  }
  function leaf(origin,dir,width,up,size){
    const offset=(u,w,v)=>at(at(at(origin,dir,u*size),width,w*size),up,v*size)
    const mid=offset(.56,0,.073)
    const main=code===7?[[.24,0],[.51,.46],[.774,.473],[1.,.267],[.916,0]]:
               code===6||code===2?[[.189,0],[.223,.277],[.657,.551],[.609,.171],[1.,0]]:
               code===12?[[0.,0],[.453,.087],[1.,0]]:
               [[0.,0],[.352,.212],[.657,.174],[1.,0]]
    for(const d of [-1,1]){
      let a=origin
      for(let j=0;j<main.length;j++){
        const [u,v]=main[j]
        if(j===0&&u===0.)continue
        const b=offset(u,d*v,-.104*u*u+.076*v)
        tri(a,mid,b,d===-1?5:6)
        a=b
      }
    }
  }
  for(let i=0;i<ix.length-5;i+=3){
    const site=id.getX(ix[i])
    if((site>>12)!==1 || (id.getX(ix[i+5])>>12)!==4)continue
    mat=site&4095
    const a=point(i).lerp(point(i+1),.5)
    const b=point(i+2).lerp(point(i+5),.5)
    const delta=b.clone().sub(a),L=delta.length()
    if(L<.8||L>2.84||Math.min(a.z,b.z)<3.35||a.z>9.3||r()>.272)continue
    const along=delta.clone().normalize()
    const cross=point(i+1).sub(point(i)).normalize()
    const up=new T.Vector3().crossVectors(along,cross).normalize()
    anchor=a
    const direction=along.clone().addScaledVector(up,.19*(r()-.5)).normalize()
    const tip=at(a,direction,L*(.9+.117*r()))
    for(const side of [cross,up])tri(at(a,side,-.0094),at(a,side,.0094),tip,7)
    for(let k=0;k<7;k++){
      const t=.438+.084*k+.064*r(),sign=(k%2?1:-1)
      const turn=(r()-.5)*1.86
      const wide=cross.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up,Math.sin(turn))
      const normal=new T.Vector3().crossVectors(direction,wide).normalize()
      const dir=direction.clone().multiplyScalar(.51+.65*r()).addScaledVector(wide,sign).normalize()
      const axis=new T.Vector3().crossVectors(dir,normal).normalize()
      leaf(a.clone().lerp(tip,t),dir,axis,normal,
           (.118+r()*.064)*(code===2?1.23:code===12?.833:1.))
    }
    if(++shoots>=80)break
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(points,3))
  out.setAttribute('shootAnchor',new T.Float32BufferAttribute(anchors,3))
  out.setAttribute('site',new T.Uint16BufferAttribute(corners,1))
  out.setIndex(indices)
  out.userData.lowest=lowest
  out.userData.shoots=shoots
  return out
}

export function closeLeaves(forest,scene,material){
  for(const record of forest){
    if(record.kind!=='tree')continue
    const code=record.profile?.guild||0
    if(!code||code===8||code===9||code===10||code===11)continue
    const g=secondary(record.o.geometry,code)
    if(!g.index.count)continue
    const mesh=new T.InstancedMesh(g,material,48)
    mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0;mesh.visible=false
    mesh.name=record.o.name+'·近枝'
    scene.add(mesh);record.close=mesh
  }
}
