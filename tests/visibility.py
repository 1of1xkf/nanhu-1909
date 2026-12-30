"""One graphics trace sampled at selected starts, independent of wall time."""
from collections import Counter
import json
ev("""()=>{
 const rows=window.rows=[]
 const prev=e.waterView.visible.bind(e.waterView)
 let now
 e.waterView.visible=function(camera,refresh){
  const real=prev(camera,refresh),z=camera.position,copy=this
  let distance=0
  if(this.sheets){distance=1e5;for(let i=0;i<this.sheets.length;i+=3)distance=Math.min(distance,Math.hypot(z.x-this.sheets[i],z.y-this.sheets[i+1]))}
  let cause=refresh?'refresh':!this.point?'fail':this.frame-this.hit<7?'live':this.frame-this.latest>7?'missing':this.fov!==camera.fov?'fov':z.distanceToSquared(this.point)>.8?'speed':this.facing.angleTo(camera.quaternion)>.036?'turn':this.bank?'bank':real?'other':'skip'
  now={i:s.location,cause,result:real,d:distance,p:Array.from(z),miss:this.frame-this.latest,hit:this.frame-this.hit,delta:Math.abs((this.fov||0)-camera.fov),fov:camera.fov}
  rows.push(now);return real
 }
 const call=e.scene.bind(e)
 let lastPass=0
 e.scene=function(c,t){
  const begin=e.r.info.render,tri=begin.triangles,k=performance.now()
  call(c,t)
  if(!now)return
  now[c===e.eye?'eye':'lake']={calls:begin.calls,ms:performance.now()-k,tri:begin.triangles-tri}
  if(c===e.eye)now=null
 }
 window.oneFrame=(n,i,spin)=>{
  const v={...keysOff,y:spin?0:1,orbitX:spin?1:0}
  for(let k=0;k<n;k++)game.render(1/60,v)
 }
}""")
for i,spin in [(1,0),(4,0),(9,1),(2,0),(8,1),(13,1),(21,1)]:
 ev('i=>game.enter(i)',i)
 for j in range(10):
  ev('a=>oneFrame(...a)',[4,i,spin]);wait(8)
 records=ev('rows.splice(0)')
 if not records:print(i,'n/a');continue
 print(i,'lake',sum('lake' in a for a in records),'result',sum(a['result'] for a in records),'causes',Counter(a['cause'] for a in records),'range',round(records[-1]['d']),'hits',min(a['hit'] for a in records),'miss',max(a['miss'] for a in records),'tri',[round(records[-1].get(k,{}).get('tri',0)/1000) for k in ['eye','lake']])
 (R/'work'/f'visibility-{i}.json').write_text(json.dumps(records),encoding='utf8')
print('gl',ev("e.r.getContext().getError()"),p.errors)
