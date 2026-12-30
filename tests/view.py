import base64, json
wait(530)
ev("""()=>{
 window.SNAP=d=>{let n=Math.max(1,Math.round(d*60));for(let j=0;j<n;j++)s.tick(d/n,keysOff);game.render(0,keysOff,false);return [game.composite(false).toDataURL('image/jpeg',.94).split(',')[1],e.r.getContext().getError(),e.u.eyeWeight.value]};game.enter(3);s.message=()=>{};s.key('KeyF') }""")
def sample(name,times):
 for i,d in enumerate(times):
  b,err,w=ev('d=>SNAP(d)',d)
  (R/'work'/f'view-{name}-{i}.jpg').write_bytes(base64.b64decode(b))
  if err or w>.001:print(name,i,err,round(w,2))
sample('drive',[.231]*16)
ev("s.key('KeyV')")
sample('cut',[.0333]*7+[.41])
ev("s.key('KeyE')")
sample('exit',[.231]*14)
ev("()=>{game.enter(3);s.key('KeyV');SNAP(.46);s.key('KeyF')}")
sample('first',[.222]*16)
ev("()=>{game.enter(4);SNAP(.54);s.key('KeyV')}")
sample('car',[.03333]*7+[.2])
ev("s.key('KeyE')")
sample('out',[.152]*14)
print('errors',p.errors)
