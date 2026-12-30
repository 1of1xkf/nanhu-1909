"""Count retained CPU copies and upload events. Display memory separately."""
import json
from pathlib import Path
from load_meter import Meter
meter=Meter()
status=[]
ev("""()=>{
 window.bytesReport=()=>{
  let maps={},attributes={},notResident=0,tallies={},tex=[]
  let list={...game.data.maps,dome:e.u.dome.value,student:e.actors.assets.tex}
  for(const [name,t] of Object.entries(list)){
   if(!t?.isTexture) continue
   let m=t.image,mem=m?.data?.byteLength||m instanceof ImageBitmap&&m.width*m.height*4||m instanceof HTMLCanvasElement&&m.width*m.height*4||0
   maps[name]=[m?.width,m?.height,m?.depth||1,mem]
  }
  const uniq=new Set()
  for(let g of game.data.groups){
   const group=g.module,t=tallies[group]??(tallies[group]={bytes:0,n:0})
   t.n++
   for(const [n,a]of Object.entries({...g.geo.attributes,index:g.geo.index})){
    if(!a||uniq.has(a))continue
    uniq.add(a)
    const b=a.array?.byteLength||0
    t.bytes+=b;attributes[n]=(attributes[n]||0)+b
   }
  }
  return {maps,tallies,attributes,memory:e.r.info.memory,stats:e.streaming?.stats,js:performance.memory?.usedJSHeapSize,gl:e.r.getContext().getError()}
 }
}""")
def sample(i):
 rec=ev('bytesReport()')
 status.append([i,rec])
 mb=lambda obj:{k:round(v/1048576,1) for k,v in obj.items()}
 print(i,mb({k:v[3] for k,v in rec['maps'].items()}),mb(rec['attributes']),rec.get('stats'),rec['memory'],rec['gl'],flush=True)
sample(-1)
for i in [0,1,2,3,4,8,9,21,22,24]:
 ev("""i=>{
  e.setQuality(i===3?2:i===1?0:1)
  game.enter(i)
  for(let k=0;k<4;k++){
   s.cam.orbit(.47,.03);game.render(1/60,{...keysOff,y:1})
  }
 }""",i)
 sample(i)
 if i in [1,8,21,24]:shot('mem-'+str(i))
meter.close()
print('errors',p.errors)
(R/'work'/('memory-'+os.getenv('LABEL','normal')+'.json')).write_text(json.dumps({'status':status,'samples':meter.records,'errors':p.errors},indent=1,ensure_ascii=False),encoding='utf-8')
assert not p.errors and all(a[1]['gl']==0 for a in status)

