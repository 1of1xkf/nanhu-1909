"""Reproducible WebGL frame strips for an offline two-view scrubber.
These are real engine snapshots, not the wall-clock performance test.
Run from the game directory: python tests/hero_scrub.py before after
"""
from pathlib import Path
import sys,base64,json,hashlib
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
DEST=R/'交付/写实主角升级/动作帧'
rows=[
 ('sprint','男生冲刺',5,0,0,2.835,3.63,.925,38,44,96),
 ('jump','起跳落地',5,0,0,1.515,4.12,1.087,38,38,90),
 ('jog','女生慢跑',5,1,2,-1.28,3.33,.932,36,42,96),
 ('walk','背包步行',5,0,0,.167,3.52,.918,35,26,106),
 ('cycle','单车踩踏',6,1,1,2.01,3.82,.932,38,77,105),
 ('ebike','电动车骑行',1,0,0,2.445,2.25,1.19,37,44,94),
 ('turn','起步转身',5,0,3,2.88,3.57,.916,37,16,114),
 ('up','图书馆上楼',19,1,0,-1.27,3.27,.983,39,61,95),
 ('close','男生近景',5,0,0,3.67,.927,1.624,27,0,146),
 ('inspect','女生近景',5,1,0,2.81,1.018,1.604,29,0,146),
]
start="""a=>{
 const [name,label,spot,female,style,ang,dist,center,fov,warm,count]=a
 Object.assign(game.options,{female:!!female,style,weather:'sun',glasses:false,timeRate:0,outfit:0,bag:true,alt:0,maleFace:0,femaleFace:0})
 s.style();s.weather='sun';game.enter(spot);s.timeOfDay(spot===1?9.12:spot===19?14.62:spot===6?8.07:10.71)
 s.life.jump(s);game.menu.instant=true;hud.visible=false;game.recording=true
 const p=s.player,heading=s.cam.yaw,near=['close','inspect'].includes(name)
 for(let i=0;i<8;i++)s.tick(1/60,keysOff)
 let n=-warm
 window.capturePair=frames=>{
  const result=[]
  while(n<count&&result.length<frames){
   const t=n/count
   const fast=['sprint','jump','ebike'].includes(name)
   const cmd={...keysOff,y:near?0:1,fast,walk:['up','walk'].includes(name)}
   if(name==='turn'){
    const need=n<0?0:Math.max(0,Math.min(1,(n-20)/16))
    const angle=s.cam.yaw-heading-1.851*need
    cmd.y=n<0||n>77?0:Math.cos(angle)
    cmd.x=n<0||n>77?0:-Math.sin(angle)
   }
   if(name==='jump'&&n===14)s.key('Space',cmd)
   s.tick(1/60,cmd)
   if(n++<0)continue
   const actor=s.character,c=s.cam.frame
   const yaw=(name==='turn'?heading:actor.yaw)+ang+(near?.966*(t-.5):0)
   const gaze=actor.z+center*actor.scale-(name==='jump'?.447*p.rise:0)
   const z=gaze+(near?.008:name==='ebike'?.177:.227)
   Object.assign(c,{pos:[actor.x-dist*Math.sin(yaw),actor.y-dist*Math.cos(yaw),z],yaw,pitch:Math.atan2(gaze-z,dist),roll:0,fov})
   game.render(0,keysOff,false)
   if(n===1)game.render(0,keysOff,false)
   const jpg=e.canvas.toDataURL('image/jpeg',near?.962:.932).split(',')[1]
   result.push([jpg,{i:n-1,xyz:[actor.x,actor.y,actor.z],step:actor.step,rise:p.rise,mode:s.mode,v:actor.speed,gl:e.r.getContext().getError()}])
  }
  return result
 }
}"""
def run(version,subset):
 entry='work/hero1909/original/index.html' if version=='before' else 'index.html'
 dst=DEST/version;dst.mkdir(exist_ok=True,parents=True)
 bundle=R/entry
 key=hashlib.sha256((bundle.parent/'assets/nanhu.js').read_bytes()).hexdigest()
 with open_game(entry=entry,query='qa&manual&start=5&q=1',width=624,height=750)as p:
  for row in rows:
   name=row[0]
   if subset and name not in subset:continue
   folder=dst/name;folder.mkdir(exist_ok=True,parents=True)
   p.evaluate(start,row)
   frames=[]
   while len(frames)<row[-1]:
    items=p.evaluate('n=>capturePair(n)',7)
    assert items and not p.errors,p.errors
    for jpg,meta in items:
     assert len(jpg)>1000 and not meta['gl'] and meta['i']==len(frames),meta
     (folder/('%03d.jpg'%len(frames))).write_bytes(base64.b64decode(jpg))
     frames.append(meta)
   (folder/'index.json').write_text(json.dumps(dict(bundle=key,shot=row,records=frames),ensure_ascii=False),encoding='utf8')
   print(version,name,len(frames),frames[-1]['mode'],max(i['rise']for i in frames),flush=True)
if __name__=='__main__':
 args=sys.argv[1:]; versions=[s for s in args if s in ('before','after')]
 for v in versions or ['before','after']:run(v,set(args)-set(versions))
