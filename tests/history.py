"""Use collision-resolved input on a walk between the two galleries."""
import base64,json,math
def grab(name,cmd=''):
 data=ev("""()=>{"""+cmd+"""
 game.render(0,keysOff,false)
 let p=s.player,c=s.cam.frame
 return [[p.x,p.y,p.z,s.cam.actual,s.cam.first,s.people.filter(a=>Math.abs(a.z-p.z)<1.29&&Math.hypot(a.x-p.x,a.y-p.y)<19).length,hud.name,e.r.getContext().getError()],game.composite(true).toDataURL('image/jpeg',.951).split(',')[1]]
 }""")
 (R/'work'/('history-'+str(name)+'.jpg')).write_bytes(base64.b64decode(data[1]))
 print(name,[round(x,2) if isinstance(x,float) else x for x in data[0]])
wait(510)
ev("""()=>{
 window.at=m=>{
  let a=s.ground.cfg.views[m],f=a.target.map((x,i)=>x-a.pos[i])
  game.enter(0,{x:a.pos[0],y:a.pos[1],z:a.pos[2]-1.688,hour:10.38,yaw:Math.atan2(f[0],f[1]),pitch:Math.atan2(f[2],Math.hypot(f[0],f[1]))-.055})
  hud.hintTime=0;advance(1.137)
 }
 window.advance=(d,input=keysOff)=>{for(let i=0;i<Math.round(d*60);i++)s.tick(1/60,{...keysOff,...input})}
 s.message=()=>{}
}""")
for i in [104,264,265,266,267,268,269,270,271,272]:
 grab(i,f'at({i});')
grab('open','at(264);s.key("KeyV");advance(.5);advance(1.32,{y:1})')
grab('door','advance(.64,{y:1})')
grab('bull','advance(.967,{y:1});advance(.39);s.cam.orbit(.746,.063);advance(.6);')
grab('lower','at(272);advance(1.32,{y:1})')
grab('upper','advance(1.5,{y:1})')
print(p.errors)
