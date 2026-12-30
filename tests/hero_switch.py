"""Exercise both wardrobes and real first-person / jumping input.
Otherwise unmodified real-time loop. Report rAF intervals separately
from the game's intentionally throttled menu redraws.
"""
from pathlib import Path
import json,sys,time
import numpy as np
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
from hero_perf import PdhMemory
label=sys.argv[1]
entry=sys.argv[2] if len(sys.argv)>2 else 'index.html'
dest=R/'work/hero1909/switch';dest.mkdir(exist_ok=True,parents=True)
assert not (dest/(label+'.json')).exists()
data={}
def flush():
 (dest/(label+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')
with open_game(entry,query='qa&q=1',width=1920,height=1080) as p:
 pid=next(i['id'] for i in p.context.browser.new_browser_cdp_session().send('SystemInfo.getProcessInfo')['processInfo'] if i['type'].lower()=='gpu')
 meter=PdhMemory(pid)
 ev=p.evaluate
 ev("""()=>{
  window.sampled=[]
  const loop=t=>{sampled.push(t);requestAnimationFrame(loop)}
  requestAnimationFrame(loop)
  window.budget=()=>{
    let geo=0,vbo=0,driver=0
    for(const [id,b]of cast.sys.batches)if(id.startsWith('hero')){
      geo++
      const g=b.geo
      vbo+=g.index.array.byteLength
      for(const a of Object.values(g.attributes))vbo+=a.array.byteLength
    }
    return {meshes:geo,bytes:vbo,memory:{...e.r.info.memory},programs:e.r.info.programs.length,
     lod:cast.sys.avatarLod,mode:s.mode,outfit:{...s.costume},first:s.cam.first,gl:e.r.getContext().getError()}
  }
 }""")
 def segment(tag,fn,ms=320):
  ev("sampled.length=0")
  fn()
  p.wait_for_timeout(ms)
  ev("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
  ds,info=ev("""()=>[sampled.slice(1).map((x,i)=>+(x-sampled[i]).toFixed(3)),budget()]""")
  assert len(ds)>0 and not p.errors and not info['gl'],(tag,info,p.errors)
  data[tag]={'frames':len(ds),'p95':round(float(np.percentile(ds,95)),1),'max':max(ds),'stats':info,'times':ds,'gpuMiB':meter.sample()}
  print(tag,info['meshes'],round(info['bytes']/1048576,1),info['programs'],info['first'],data[tag]['p95'],max(ds),flush=True)
  flush()
 wait=p.wait_for_timeout;key=p.keyboard.press
 wait(420)
 segment('start',lambda:p.get_by_text('走进南湖',exact=True).first.click(),1930)
 assert not ev('game.paused') and ev('!!game.sound.ctx')
 wait(650)
 segment('idle',lambda:None,700)
 for i in range(4):
  segment('switch'+str(i),lambda:key('v'),850)
  assert bool(data['switch'+str(i)]['stats']['first'])==(i%2==0)
 p.keyboard.down('w')
 segment('walk',lambda:key('Space'),1200)
 p.keyboard.up('w')
 key('m');wait(350)
 segment('open',lambda:p.get_by_text('人物与载具',exact=True).first.click(),800)
 def pick(row,col):
  p.locator('#content > .row').nth(row).locator('button').nth(col).click()
 for sex in [0,1]:
  if sex:segment('female',lambda:pick(0,1))
  for i in range(4):segment(f'{sex}-face{i}',lambda:pick(1,i),150)
  for i in range(4):segment(f'{sex}-hair{i}',lambda:pick(4,i),160)
  for i in range(7):segment(f'{sex}-clothes{i}',lambda:pick(2,i),176)
  for row in [5,6]:
   for i in [0,1]:segment(f'{sex}-accessory{row}-{i}',lambda:pick(row,i),180)
  segment(f'{sex}-dye',lambda:pick(3,8+sex),210)
 segment('resume',lambda:p.locator('#content').get_by_text('继续游戏',exact=True).first.click(),950)
 assert not ev("game.paused") and ev('s.costume.female&&s.costume.specs&&s.costume.bag')
 for i in range(2):segment('after'+str(i),lambda:key('v'),820)
 meter.close()
