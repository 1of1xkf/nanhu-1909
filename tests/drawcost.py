"""Trace actor submissions, CPU section times and terrain/actor primitive counts in repeatable scenes."""
import numpy as np
ev("""()=>{
 const pack=window.samples=[]
 const wrap=(o,key,tag)=>{
  if(!o?.[key])return
  const fn=o[key]
  o[key]=function(...p){
    const k=typeof tag==='function'?tag(...p):tag
    const begin=performance.now(),calls=e.r.info.render.calls,tri=e.r.info.render.triangles
    const out=fn.apply(this,p)
    if(k){
     trace[k]=(trace[k]||0)+performance.now()-begin
     trace[k+'C']=(trace[k+'C']||0)+e.r.info.render.calls-calls
     trace[k+'T']=(trace[k+'T']||0)+e.r.info.render.triangles-tri
    }
    return out
  }
 }
 window.trace={}
 const actor=(sc,c)=>{let x=sc===e.actors.scene?'cast':sc===e.sc?'map':''
  if(!x)return ''
  return x+(c===e.eye?'Main':c===e.twin?'Water':c===e.rear.cam?'Rear':'Shade')
 }
 wrap(e.r,'render',actor)
 wrap(cast,'draw','poses')
 wrap(s,'tick','sim')
 wrap(e,'draw','render')
 wrap(e.sight,'begin','frustum')
 wrap(e,'updateGeometry','geometry')
 wrap(hud,'draw','hud')
 window.play=a=>{
  game.options.weather=s.weather=a[0]===4?'rain':'sun'
  game.enter(a[0]);game.menu.instant=true
  if(a[0]===4)s.key('KeyV')
  window.input={...keysOff,orbitX:a[1],y:a[2],fast:false}
  for(let j=0;j<100;j++)game.render(1/60,window.input)
 }
 window.batch=n=>{
  for(let i=0;i<n;i++){
   window.trace={}
   const b=performance.now()
   game.render(1/60,input)
   trace.full=performance.now()-b
   trace.draw=e.r.info.render.calls;trace.tri=e.r.info.render.triangles
   trace.batches=e.actors.live;trace.instances=e.actors.instances;trace.actors=cast.count
   trace.rows=e.actors.atlas?.count||0
   trace.bytes=e.actors.atlas?e.actors.atlas.tex.image.data.byteLength:[...e.actors.batches.values()].reduce((a,t)=>a+(t.count?t.map.image.data.byteLength:0),0)
   samples.push(trace)
  }
 }
}""")
d={}
for loc,steer,y in [(9,1,0),(1,0,1),(4,0,1),(15,.5,0),(21,.4,0)]:
 ev('a=>play(a)',[loc,steer,y])
 start=time.perf_counter()
 for j in range(12):ev('batch(16)')
 data=ev('samples.splice(0)')
 shot('cost-'+os.getenv('LABEL','base')+'-'+str(loc))
 stats={}
 for k in sorted(set().union(*(r.keys() for r in data))):
  v=np.array([r.get(k,0) for r in data])
  stats[k]=np.round([v.mean(),np.percentile(v,50),np.percentile(v,95),np.percentile(v,99),v.max()],4).tolist()
 print(loc,'cost',*[k+'='+str(round(stats[k][0],2)) for k in ['actors','draw','tri','bytes','full','sim','poses','render','batches','castMain','castShade']],flush=True)
 d[loc]={'stats':stats,'frames':data,'seconds':time.perf_counter()-start}
 (R/'work'/('cost-'+os.getenv('LABEL','base')+'.json')).write_text(json.dumps(d,ensure_ascii=False),encoding='utf8')
assert not p.errors

