"""Measure actual rAF intervals in a running game. Never replace the render loop or its delta."""
import numpy as np,os,time,json
from pathlib import Path
from load_meter import Meter
meter=Meter()
samples=[]
shotid=os.getenv('LABEL','initial')
length=float(os.getenv('SECONDS_EACH','6.5'))
levels=list(map(int,os.getenv('LEVELS','102').strip()))
which=os.getenv('SCENES','grove,river,steps,rush,storm,cabin').split(',')
conditions={
 'grove': [1,'sun',None,'w',1260],
 'swans': [25,'sun',16.55,None,570],
 'river': [2,'sun',None,'w',980],
 'steps': [0,'sun',7.83,'w',1320],
 'lecture': [15,'sun',8.45,'ArrowRight',1120],
 'rush': [9,'sun',12.1,'ArrowRight',860],
 'park': [5,'sun',16.91,'w',730],
 'storm': [4,'rain',15.8,'w',1370],
 'visor': [4,'rain',15.8,'w',1370],
 'helmet': [1,'sun',None,'w',1260],
 'wheel': [3,'sun',19.9,'w',4200],
 'hall': [8,'sun',14.0,'ArrowLeft',1400],
 'drone': [12,'sun',10,'e',1620],
 'cabin': [3,'sun',19.9,None,7100]
}
info=ev("""()=>{let g=e.r.getContext();return {renderer:g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),resolution:[innerWidth,innerHeight],ua:navigator.userAgent,refresh:matchMedia('(update: fast)').matches,rate:s.options.timeRate,density:s.options.density,touch:game.touch}}""")
print('info',info)
for q in levels:
 ev("q=>{game.options.quality=q;e.setQuality(q)}",q);wait(531)
 for name in which:
  if os.getenv('PROFILE_RELEASE') and q!=1 and name!='grove':continue
  i,w,h,k,extra=conditions[name]
  ev("""a=>{
   game.options.weather=s.weather=a[1]
   game.enter(a[0])
   if(a[2]){s.timeOfDay(a[2]);s.life.jump(s)}
   game.startAudio()
   game.menu.instant=true
  }""",[i,w,h])
  if name=='cabin':key('e')
  if name=='wheel':key('f')
  if name=='drone':key('g')
  wait(extra)
  if name in ('wheel','visor','helmet'):key('v');wait(490)
  if k:p.keyboard.down(k)
  wait(420)
  marker=len(meter.records)
  rear,mir=ev('[e.rear.captures,e.reflector?.rendered??e.mirrorPasses??0]')
  begin=ev("""()=>{game.frameStats.length=0; return [e.canvas.width,e.canvas.height,e.target.samples,s.time,e.mirrorPasses||0,s.focus.x,s.focus.y,s.focus.z]}""")
  wait(length*1000)
  end=ev("""()=>[s.time,e.mirrorPasses||0,s.focus.x,s.focus.y,s.focus.z,s.mode,game.paused,s.weather,s.rain,s.hour]""")
  if k:p.keyboard.up(k)
  rows=ev('game.frameStats.splice(0)')
  if len(rows)<2 or end[6]:raise RuntimeError(('no frames',p.errors))
  data=np.asarray(rows)[1:,:]
  dt=data[:,1]
  stats={'q':q,'test':name,'render':begin[:3],'mode':end[5],'weather':end[7],'hour':round(end[9],2),'move_m':round(np.linalg.norm(np.asarray(begin[5:])-end[2:5]),1),'mirrors':end[1]-begin[4],'seconds':round(dt.sum()*.001,3),'simulated':round(end[0]-begin[3],3),'frames':len(dt),'FPS':round(1000/dt.mean(),1),'p50_ms':round(np.percentile(dt,50),1),'p95_ms':round(np.percentile(dt,95),1),'p99_ms':round(np.percentile(dt,99),1),'max_ms':round(dt.max(),1),'over20ms':int((dt>20).sum()),'over33ms':int((dt>33.45).sum()),'actors':round(data[:,4].mean(),1),'vehicles':round(data[:,5].mean(),1)}
  stats['rear']=ev('e.rear.captures')-rear
  stats['reflectDraws']=ev('e.reflector?.rendered??e.mirrorPasses??0')-mir
  stats.update(avgDraws=round(data[:,6].mean(),1),avgTriangles=round(data[:,7].mean()),p99Triangles=round(np.percentile(data[:,7],99)),slow1FPS=round(1000/np.sort(dt)[-max(1,round(.01*len(dt))):].mean(),1))
  hardware=meter.records[marker:]
  for col in ('freeMB','vramMB','gpu','gpuWatts','gpuC'):
   series=[r[col] for r in hardware if col in r]
   if series:stats[col]=[min(series),round(np.mean(series),2),max(series)]
  stats['glError']=ev('e.r.getContext().getError()')
  stats['first']=ev('s.cam.first')
  samples.append({'stats':stats,'dt_ms':np.round(dt,3).tolist(),'device':hardware})
  dst=R/'work'/('fps-'+shotid+'.json')
  dst.write_text(json.dumps({'info':info,'samples':samples,'errors':p.errors},ensure_ascii=False,indent=1),encoding='utf8')
  print(q,name,begin[:3],'fps',stats['FPS'],'p95/99/max',stats['p95_ms'],stats['p99_ms'],stats['max_ms'],'slow',stats['over33ms'],'move',stats['move_m'],'actors',stats['actors'],'mirrors',stats['reflectDraws'],'triangles',stats['avgTriangles'],'ramAvail',stats.get('freeMB',[]),'gpu',stats.get('gpu',[]),flush=True)
  if os.getenv('SHOTS_SAMPLES'):shot(f'fps-{q}-{name}')
 print('errors',p.errors)
meter.close()
