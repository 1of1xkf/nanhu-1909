import math,json
wait(680)
ev("""()=>window.advance=(n,m={})=>{for(let i=0;i<Math.round(n*60);i++)s.tick(1/60,{...keysOff,...m})}""")
def snap(name,code='',wait=100):
 print(name,ev("""()=>{
 """+code+"""
 game.render(0,keysOff,false)
 let a=s.focus
 return [s.mode,...[a.x,a.y,a.z-s.ground.nav.ground(a.x,a.y),s.cam.actual,s.cam.yaw].map(x=>+x.toFixed(2)),s.nearest?.text,e.actors.live,e.actors.instances,[...e.actors.batches].filter(([k,m])=>m.count>=m.capacity).map(([k,m])=>k)]
 }"""))
 shot('life-'+name,wait)
def enter(i,t=1):
 return 'game.enter('+str(i)+');hud.hintTime=0;advance('+str(t)+');'
def seat(name,act=''):
 snap(name+'-ready',act)
 snap(name+'-sit','s.key("KeyE");advance(1.1)')
 snap(name+'-side','s.cam.orbit(1.20,.036);s.cam.zoom=.666;advance(.77)')
 snap(name+'-front','s.cam.orbit(1.066,-.17);advance(.65)')
 snap(name+'-pov','s.key("KeyV");advance(.73)')
 snap(name+'-exit','s.key("KeyE");advance(1.44)')
seat('class',enter(15))
seat('lib',enter(8)+'advance(8.93,{y:1});advance(.32)')
seat('arena',enter(18))
snap('exhibit',enter(17))
snap('dining',enter(16))
seat('meal',"""let candidates=s.ground.indoor.filter(a=>a.eat&&!a.taken&&Math.abs(a.z-s.player.z)<.7)
 let d=(q)=>Math.hypot(q.x-s.player.x,q.y-s.player.y)
 let t=candidates.sort((a,b)=>d(a)-d(b)).find(a=>d(a)>5.7&&d(a)<14&&s.exitAt(a))
 let q=s.exitAt(t)
 s.player.put(q,t.yaw);s.cam.reset(t.yaw,-.17);advance(.43)
 """)
snap('podium','game.enter(0,{x:-300.13,y:31.25,z:s.ground.nav.ground(-300.13,31.25)+.6,yaw:-1.74,hour:8.52,first:true});hud.hintTime=0;advance(1)')
snap('class2','game.enter(0,{x:-303.27,y:31.58,z:s.ground.nav.ground(-303.27,31.58)+4.48,yaw:2.08,hour:8.54});hud.hintTime=0;advance(1)')
print(p.errors)
