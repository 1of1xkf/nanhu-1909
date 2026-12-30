"""Nanhu: compare the original or current offline build with real browser rAF.
Run e.g. python tests/hero_perf.py original work/hero1909/original/index.html
Uses q=1, desktop defaults, fresh context, unmodified game loop and real key input.
"""
import sys,ctypes as c, time,json,hashlib,os
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
from load_meter import Meter
from datetime import datetime
DIR=R/'work/hero1909/perf';DIR.mkdir(parents=True,exist_ok=True)
class PdhMemory:
 # Query only this isolated browser GPU process, separately from whole-GPU NVML readings.
 class Value(c.Structure):
  _fields_=[('instance',c.c_wchar_p),('status',c.c_uint),('value',c.c_longlong)]
 def __init__(self,pid):
  d=self.lib=c.WinDLL('pdh')
  q=self.q=c.c_void_p()
  h=self.h=c.c_void_p()
  self.name='pid_%d_'%pid
  assert d.PdhOpenQueryW(None,0,c.byref(q))==0
  assert d.PdhAddEnglishCounterW(q,r'\GPU Process Memory(*)\Dedicated Usage',0,c.byref(h))==0
  self.sample()
 def sample(self):
  d=self.lib
  if d.PdhCollectQueryData(self.q):return
  sz,n=c.c_uint(),c.c_uint()
  f=d.PdhGetFormattedCounterArrayW
  f(self.h,0x400,c.byref(sz),c.byref(n),None)
  if not sz.value:return
  b=c.create_string_buffer(sz.value)
  if f(self.h,0x400,c.byref(sz),c.byref(n),b):return
  a=c.cast(b,c.POINTER(self.Value))
  v=[a[j].value for j in range(n.value) if a[j].instance.startswith(self.name) and a[j].status in (0,1)]
  if v:return round(sum(v)/1048576,2)
 def close(self):self.lib.PdhCloseQuery(self.q)
class Monitor(Meter):
 def __init__(self,pid):
  try:self.active=PdhMemory(pid)
  except Exception as e:self.active=None;print('PDH unavailable',e)
  super().__init__()
 def sample(self):
  super().sample()
  if self.active:
   n=self.active.sample()
   if n!=None:self.records[-1]['browserGpuMiB']=n
 def close(self):
  super().close()
  if self.active:self.active.close()
cases=[
 ('library',0,7.83,['w'],.45),
 ('avenue',1,9.12,['w'],.45),
 ('lecture',15,8.45,['ArrowRight'],.45),
 ('lunch',9,12.10,['ArrowRight'],.45),
 ('track',5,16.91,['w','Shift'],.45),
 ('ride',2,17.18,['w','Shift'],2.30),
 ('dining',16,12.10,['ArrowRight'],.45),
]
def run(label,entry='index.html',secs='8',subset=''):
 secs=float(secs)
 target=DIR/(label+'.json')
 assert not target.exists(),target
 source=R/entry
 info={'begin':datetime.now().isoformat(),'entry':entry,'sha256':hashlib.sha256((source.parent/'assets/nanhu.js').read_bytes()).hexdigest(),'label':label}
 samples=[]
 with open_game(entry=entry,query='qa&start=0&q=1',width=1920,height=1080) as p:
  ev=p.evaluate;wait=p.wait_for_timeout
  pid=next((i['id'] for i in p.context.browser.new_browser_cdp_session().send('SystemInfo.getProcessInfo')['processInfo'] if i['type'].lower()=='gpu'),-1)
  meter=Monitor(pid)
  if os.getenv('HERO_FEMALE')=='1':
   ev('()=>{game.options.female=true;s.style()}')
  info.update(ev("""()=>{const g=e.r.getContext();return {renderer:g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),resolution:[innerWidth,innerHeight],buffer:[g.drawingBufferWidth,g.drawingBufferHeight],ua:navigator.userAgent,quality:e.q,options:s.options,touch:game.touch}}"""))
  print(info,flush=True)
  assert info['quality']==1 and info['options']['density']==1 and not info['touch']
  try:
   wait(2200)
   for name,spot,hour,keys,warm in cases:
    if subset and name not in subset.split(','):continue
    ev("""a=>{
     game.options.weather=s.weather='sun';game.enter(a[0]);s.timeOfDay(a[1]);s.life.jump(s);game.menu.instant=true;game.startAudio()
    }""",[spot,hour])
    wait(1750)
    for k in keys:p.keyboard.down(k)
    wait(warm*1000)
    start=ev("""()=>{game.frameStats.length=0;return {render:[e.canvas.width,e.canvas.height],time:s.time,hour:s.hour,at:[s.focus.x,s.focus.y,s.focus.z],mode:s.mode,speed:s.focus.speed,person:s.costume,first:s.cam.first}}""")
    assert start['render']==[1920,1080],start
    assert start['person']['female']==(os.getenv('HERO_FEMALE')=='1'),start
    idx=len(meter.records)
    started=time.perf_counter()
    wait(secs*1000)
    rows,end=ev("""()=>[game.frameStats.splice(0),{time:s.time,at:[s.focus.x,s.focus.y,s.focus.z],speed:s.focus.speed,first:s.cam.first,mode:s.mode,deferred:game.pacing?.saved||0,active:!game.paused&&!game.busy,error:e.r.getContext().getError(),textures:e.r.info.memory.textures,geometries:e.r.info.memory.geometries}]""")
    wall=time.perf_counter()-started
    hw=meter.records[idx:]
    for k in reversed(keys):p.keyboard.up(k)
    assert len(rows)>6 and end['active'] and end['error']==0 and not p.errors,(end,p.errors)
    a=np.array(rows,dtype=float)[1:]
    dt=a[:,1]
    mv=np.linalg.norm(np.diff(a[:,2:4],axis=0),axis=1).sum()
    stat={'name':name,'frames':len(dt),'seconds':round(dt.sum()/1000,3),'fps':round(1000/dt.mean(),2),'p95':round(np.percentile(dt,95),2),'p99':round(np.percentile(dt,99),2),'max':round(float(dt.max()),2),'over33':int((dt>33.45).sum()),'distance':round(mv,1),'kmh':round(mv*3600/dt.sum(),1),'npcs':round(a[:,4].mean(),1),'draws':round(a[:,6].mean(),1),'triangles':round(a[:,7].mean())}
    for col in ['browserGpuMiB','vramMB','gpu','gpuWatts','gpuC','freeMB']:
     series=[r[col] for r in hw if col in r]
     if series:stat[col]=[min(series),round(float(np.mean(series)),2),max(series)]
    samples.append(dict(stats=stat,externalSeconds=round(wall,3),spot=spot,hour=hour,keys=keys,warm=warm,start=start,end=end,dt=np.round(dt,3).tolist(),hardware=hw))
    print(json.dumps(stat),flush=True)
    target.write_text(json.dumps(dict(info=info,samples=samples,errors=p.errors),ensure_ascii=False,indent=1),encoding='utf8')
    if os.getenv('HERO_SCENES'):p.shot('hero1909/perf/'+label+'-'+name+'.jpg',10)
  finally:meter.close()
if __name__=='__main__':run(*sys.argv[1:])
