"""Re-render immutable instants with and without visibility optimizations.
Run python tests/hero_visibility.py LABEL [index.html]. No postprocessing.
"""
from pathlib import Path
import sys, json
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
def run(tag='v1',entry='index.html'):
 dest=R/'work/hero1909/visibility';dest.mkdir(parents=True,exist_ok=True)
 with open_game(entry=entry,query='qa&manual&start=0&q=1',width=1920,height=1080) as p:
  ev=p.evaluate
  ev("""()=>{
    const W=e.canvas.width,H=e.canvas.height,gl=e.r.getContext()
    const grab=(shell,tight,guard,planes=false)=>{
      if(e.roomPlanes)e.roomPlanes.active=planes
      e.shellDepth.active=shell;cast.sys.tight=tight;e.reflector.guarded=guard;e.reflector.crop=guard
      game.menu.instant=true;e.lastMirror=null;e.reflector.last=-1;e.sight.invalidate()
      game.render(0,keysOff,false)
      const out=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out)
      return out
    }
    const diff=(a,b)=>{
      let count=0,big=0,max=0,sum=0,above4=0
      for(let j=0;j<a.length;j+=4){
        const d=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))
        count+=+(d>0);big+=+(d>24);above4+=+(d>4);max=Math.max(max,d);sum+=d
      }
      return {count,big,above4,max,mae:sum/(W*H)}
    }
    window.compare=a=>{
      if(a.reset){
       game.enter(a.spot);s.life.jump(s);game.menu.instant=true
       s.timeOfDay(a.hour)
      }
      for(let j=0;j<a.frames;++j)s.tick(1/60,{...keysOff,orbitX:1})
      game.render(0,keysOff,false)
      const ref=grab(false,false,false),refT=e.r.info.render.triangles
      let repeat=diff(ref,grab(false,false,false))
      const occ=diff(ref,grab(true,false,false))
      const tight=diff(ref,grab(false,true,false)),tightT=e.r.info.render.triangles
      const guardRef=grab(true,true,true),guard=diff(ref,guardRef)
      const saved=e.roomPlanes?.triangles||0,chars=e.roomPlanes?.actorSavings||0
      const room=diff(guardRef,grab(true,true,true,true))
      const savedT=(e.roomPlanes?.triangles||0)-saved,actorT=(e.roomPlanes?.actorSavings||0)-chars
      const on=e.reflector.useCrop,threshold=e.mirror.scissor.y
      const mask=e.reflector.floorMask,tiles=mask?.blocks.length,coverage=mask?.ratio
      const keep=e.reflector.strip
      e.reflector.strip=function(cam,t){this.crop=false;keep.call(this,cam,t)}
      const border=diff(guardRef,grab(true,true,true))
      e.reflector.strip=keep
      return {a,room,savedT,actorT,tiles,coverage,refT,tightT,polish:e.u.polish.value,on,threshold,border,repeat,occ,tight,guard,error:gl.getError()}
    }
  }""")
  tests=[]
  for spot,hour,n in [(15,8.45,24),(16,12.1,8),(9,12.1,5),(1,9.1,3),(5,16.91,4),(4,16.25,3),(8,13.33,4),(10,14.2,3)]:
   for i in range(n):
    result=ev("a=>compare(a)",dict(spot=spot,hour=hour,reset=not i,frames=round(222/n)))
    assert not result['error'] and not p.errors,p.errors
    tests.append(result)
   print(spot,*[k+':'+str(max(i[k]['max'] for i in tests[-n:])) for k in ['repeat','occ','tight','guard','border','room']],flush=True)
   (dest/(tag+'.json')).write_text(json.dumps(tests,indent=1),encoding='utf8')
if __name__=='__main__':run(*sys.argv[1:])
