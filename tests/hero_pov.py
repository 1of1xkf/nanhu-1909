"""Repeated in-game viewpoint changes at rest, sprinting and riding.
Record intervals between submitted frames, including the transition itself.
"""
from pathlib import Path
import hashlib,json,sys
import numpy as np
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
root=R/'work/hero1909'
def run(tag,entry='index.html'):
 out=root/'switch'/(tag+'.json');out.parent.mkdir(exist_ok=True,parents=True)
 assert not out.exists(),out
 data={'bundle':hashlib.sha256((R/entry).with_name('assets').joinpath('nanhu.js').read_bytes()).hexdigest(),'cases':[]}
 with open_game(entry=entry,query='qa&start=0&q=1',width=1920,height=1080) as p:
  ev=p.evaluate;wait=p.wait_for_timeout
  data['env']=ev("()=>[e.canvas.width,e.canvas.height,e.q,s.options.density,game.touch,!!s.costume.female]")
  assert data['env']==[1920,1080,1,1,False,False],data
  wait(2230)
  for name,spot,hour,keys,warm in [('stand',0,7.83,[],500),('sprint',5,16.91,['w','Shift'],900),('ride',2,17.18,['w','Shift'],2300)]:
   ev("a=>{game.options.weather=s.weather='sun';game.enter(a[0]);s.timeOfDay(a[1]);s.life.jump(s);game.menu.instant=true;game.startAudio()}",[spot,hour])
   wait(1750)
   for k in keys:p.keyboard.down(k)
   wait(warm)
   first=ev("s.cam.first")
   assert not first
   ev("""()=>{game.frameStats.length=0;window.toggleFrames=[]
    if(!window.captureSwitch){
     window.captureSwitch=e=>{if(e.code==='KeyV'&&!e.repeat)toggleFrames.push(game.frameStats.length)}
     addEventListener('keydown',captureSwitch,true)
    }
   }""")
   wait(80)
   view=[]
   for i in range(12):
    p.keyboard.press('v');wait(604)
    v=ev("()=>[s.cam.first,s.mode,s.focus.speed,e.r.info.programs.length,e.r.info.memory.geometries,e.r.info.memory.textures]")
    assert v[0]==(i%2==0),(name,i,v)
    view.append(v)
   intervals,counts,ok=ev("()=>[game.frameStats.map(t=>+t[1].toFixed(3)),toggleFrames,!game.busy&&!game.paused&&!e.r.getContext().getError()]")
   for k in reversed(keys):p.keyboard.up(k)
   assert ok and not p.errors and len(counts)==12 and all(b-a>6 for a,b in zip(counts,counts[1:]+[len(intervals)]))
   dt=np.array(intervals[counts[0]:])
   info=dict(name=name,frames=len(dt),seconds=round(dt.sum()/1000,3),fps=round(1000/dt.mean(),2),
    p95=round(float(np.percentile(dt,95)),3),p99=round(float(np.percentile(dt,99)),3),
    peak=round(float(dt.max()),3),late=int((dt>33.45).sum()),switches=len(view),
    perSwitchMax=[max(intervals[a:b])for a,b in zip(counts,counts[1:]+[len(intervals)])])
   print(info,flush=True)
   data['cases'].append(dict(info=info,view=view,dt=intervals,counts=counts))
   out.write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf-8')
if __name__=='__main__':run(*sys.argv[1:])
