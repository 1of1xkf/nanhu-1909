"""In-engine close-ups, saved from the fully rendered WebGL canvas.
Run e.g. python tests/hero_views.py v1 male.
"""
import sys,base64,os,math,json
from pathlib import Path
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
src="""a=>{
 const first=s.location!==a.spot||a.reset||s.options.female!==a.female
 Object.assign(game.options,{female:a.female,maleFace:a.face||0,femaleFace:a.face||0,
   style:a.style||0,outfit:a.outfit||0,alt:a.alt||0,bag:a.bag!==false,glasses:!!a.specs,
   weather:a.weather||'sun',timeRate:0})
 s.style();s.weather=game.options.weather
 if(first)game.enter(a.spot)
 s.timeOfDay(a.hour||14.75);game.menu.instant=true;game.recording=true;hud.visible=false
 if(first){s.life.jump(s);s.traffic.queryAround(s.focus)}
 const n=a.frames??(first?27:0)
 for(let j=0;j<n;j++)s.tick(1/60,{...keysOff,...a.keys})
 const o=s.character=s.role()
 if(a.blink!=null)o.blink=a.blink
 if(a.gaze!=null)o.gaze=a.gaze
 if(a.t!=null)o.time=a.t
 const sc=s.costume.scale
 const c=s.cam.frame
 if(!a.follow){
  const h0=(a.center??1.638)*sc
  const dest=a.dest??[0,0,0]
  const yaw=o.yaw+a.a,dist=a.d??.915
  const x=o.x+dest[0]*Math.cos(o.yaw)+dest[1]*Math.sin(o.yaw)
  const y=o.y+dest[1]*Math.cos(o.yaw)-dest[0]*Math.sin(o.yaw)
  const z=o.z+h0+dest[2],lift=a.lift??.012
  Object.assign(c,{pos:[x-dist*Math.sin(yaw),y-dist*Math.cos(yaw),z+lift],yaw,pitch:Math.atan2(-lift,dist),roll:0,fov:a.fov||23.1})
 }
 e.u.portraitLight.value=a.light||0
 game.render(0,keysOff,false)
 if(first)game.render(0,keysOff,false)
 const snap=e.canvas.toDataURL('image/jpeg',.994).split(',')[1]
 return [snap,{gl:e.r.getContext().getError(),q:e.q,lod:cast.sys.avatarLod,actor:o.role,female:o.female,
  sun:e.u.sunColor.value,sky:e.u.skyColor.value,world:[o.x,o.y,o.z],light:e.u.portraitLight.value,hour:s.hour,
  mode:s.mode,hero:[...cast.sys.liveList].filter(b=>b.key.startsWith('hero')&&b.count).map(b=>[b.key,b.geo.index.count/3])}]
}"""
class Session:
 def __init__(self,p,tag,female=False):
  self.p=p;self.dest=R/'work/hero1909/views'/tag;self.dest.mkdir(parents=True,exist_ok=True);self.female=female;self.records=[]
 def shoot(self,name,**kw):
  a=dict(spot=0,female=self.female,a=math.pi-.14,blink=0,t=4.2)
  a.update(kw)
  snap,meta=self.p.evaluate(src,a)
  assert meta['gl']==0 and not self.p.errors,self.p.errors
  (self.dest/(name+'.jpg')).write_bytes(base64.b64decode(snap))
  self.records.append([name,a,meta])
  (self.dest/'views.json').write_text(json.dumps(self.records,ensure_ascii=False,indent=2),encoding='utf8')
  return meta
def run(tag,gender='male',entry='index.html',mode='base',w=1040,h=960,q=1):
 fem=gender=='female'
 with open_game(entry=entry,query=f'qa&manual&start=0&q={q}',width=int(w),height=int(h)) as p:
  session=Session(p,tag,fem);shot=session.shoot;pi=math.pi
  if mode.endswith('.py'):
   exec(Path(mode).read_text(encoding='utf8'),dict(p=p,ev=p.evaluate,session=session,shot=shot,fem=fem,pi=pi))
  else:
   print(shot('front',reset=True,a=pi,light=.0),flush=True)
   shot('three',a=pi-.43,light=1)
   shot('profile',a=pi-1.37)
   shot('other',a=pi+.66,hour=10.64)
   shot('back',a=.06,spot=5,d=3.36,fov=34.4,center=.939,lift=.235,hour=15.1,keys={'y':1,'walk':True},frames=59,reset=True)
   if mode=='base':return
   shot('face',reset=True,a=pi-.07,d=.645,center=1.634,fov=23.7)
   shot('eyes',a=pi-.07,d=.476,center=1.658,fov=17.5)
   shot('blink',a=pi-.15,d=.611,blink=1)
   shot('night',spot=15,hour=20.28)
   shot('specs',specs=True)
   shot('rain',weather='rain',frames=200)
   for f in range(1,4):shot('face'+str(f),face=f,a=pi-.14)
   for i in [0,1,2,3,4,5,6]:
    for k in range(2):
     shot('style'+str(i)+'-'+str(k),spot=5,a=pi-.36 if not k else .41,d=3.52,center=.947,fov=33.1,lift=.22,style=i,bag=i!=2)
if __name__=='__main__':run(*sys.argv[1:])
