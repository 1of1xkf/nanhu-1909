// Build once off the main thread. Only plain typed arrays cross the boundary.
// The worker is bundled as a local Blob so offline file:// play needs no server.
import {sikaBody,guardHair,rosettes} from './yardCoat.js'
import {sikaHead,headTexture} from './yardHead.js'
import {yardBird,birdTexture} from './yardBirds.js'
import {yardPlaces} from './yardPlaces.js'
function texture(name,map){
 const {data,width,height}=map.image
 const {wrapS,wrapT,anisotropy}=map
 postMessage({name,data,width,height,wrapS,wrapT,anisotropy},[data.buffer])
}
function geometry(name,mesh){
 const index=mesh.index.array
 const attributes=Object.entries(mesh.attributes).map(([key,a])=>[key,a.array,a.itemSize,a.normalized])
 postMessage({name,index,attributes},Array.from(new Set([index.buffer,...attributes.map(a=>a[1].buffer)])))
}
self.onmessage=({data:{shapes,fibres}})=>{
 texture('yardHair',guardHair(fibres))
 texture('yardSpots',rosettes())
 texture('yardHeadMap',headTexture())
 texture('yardBirdMap',birdTexture())
 for(let lod=2;lod>=0;lod--){
  for(let j=0;j<=1;j++)geometry('body'+j+'-'+lod,sikaBody(!!j,lod,shapes))
  for(const [seed,kind] of ['fawn','doe','stag'].entries())
   geometry(kind+'-'+lod,sikaHead({kind,lod,seed}))
  for(let seed=8;seed<yardPlaces.length;seed++){
   const s=yardPlaces[seed]
   geometry(s.species+seed+'-'+lod,yardBird({...s,lod,seed}))
  }
 }
 postMessage({done:true})
 self.close()
}
