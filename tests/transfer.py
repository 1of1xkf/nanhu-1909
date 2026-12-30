"""Inspect actor and camera throughout the actual gameplay transitions."""
import statistics
def arm(i,sec,action='KeyE',orbit=0):
 ev("""({i,sec,action,orbit})=>{
 game.enter(i); hud.hintTime=0; s.cam.orbit(orbit,0)
 for(let j=0;j<sec*60;j++)s.tick(1/60)
 s.key(action);game.render(.001)
 }""",dict(i=i,sec=sec,action=action,orbit=orbit))
def samples(name,t,n):
 v=ev("""([name,dt,n])=>{
 let f=()=>s.cam.frame.pos.slice()
 let pos=f(),prev=pos,res=[]
 for(let i=0;i<n;i++){
  let d=0,k=0,r=Math.round(dt*60)
  for(let j=0;j<r;j++){
   s.tick(dt/r);let now=f();d=Math.max(d,Math.hypot(...now.map((a,b)=>a-prev[b])));prev=now
  }
  game.render(0,keysOff,false)
  res.push([game.composite(true).toDataURL("image/jpeg",.91).split(",")[1],s.cam.actual,d,s.transition?.u,s.cam.hiddenPlayer])
 }
 return res
}""",[name,t/n,n])
 import base64
 for i,row in enumerate(v):
  (R/'work'/f'tr-{name}-{i}.jpg').write_bytes(base64.b64decode(row[0]))
 print(name,'arm, max delta, hidden',[(round(a,2),round(d,2),int(h)) for _,a,d,t,h in v])
for i,name,t,n in [[3,'bus',3.72,22],[1,'bike',1.25,7],[4,'car',2,9],[0,'scoot',1.36,7]]:
 arm(i,1.11)
 samples(name,t,n)
 ev("s.key('KeyE')")
 samples(name+'r',t,n)
print('errors',p.errors)
