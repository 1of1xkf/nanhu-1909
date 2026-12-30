import math
wait(520)
def snap(name,code=''):
 print(name,ev("""()=>{
 """+code+"""
 game.render(0,keysOff,false)
 let a=s.focus
 return [s.mode,...[a.x,a.y,a.z-s.ground.nav.ground(a.x,a.y),s.cam.actual].map(x=>+x.toFixed(2)),s.people.filter(q=>Math.hypot(q.x-a.x,q.y-a.y)<22&&Math.abs(q.z-a.z)<2.5).length,s.nearest?.text]
 }"""))
 shot('walk-'+name)
def enter(i,t=.48,move='{}'):
 return 'game.enter('+str(i)+');hud.hintTime=0;soundwalk('+str(t)+','+move+');'
ev("""()=>window.soundwalk=(n,m)=>{for(let i=0;i<Math.ceil(n*50);i++)s.tick(.02,{...keysOff,...m})}""")
for i in [0,7,8,9,10,11]:
 snap(str(i)+'-0',enter(i))
 if i==0:
  snap('lib-stairs','soundwalk(7.54,{y:1})')
  snap('lib-door','soundwalk(7.78,{y:1})')
  snap('lib-thru','soundwalk(3.56,{y:1})')
  snap('lib-inside','soundwalk(2.37,{y:1})')
 if i==7:
  snap('bo-a','soundwalk(3.71,{y:1})')
  snap('bo-b','soundwalk(5.6,{y:1})')
 if i==8:
  snap('study','soundwalk(9.13,{y:1})')
  snap('study1','soundwalk(.44,{});s.key("KeyE");soundwalk(1.2,{})')
  snap('study2','s.cam.orbit(1.492,.121);s.cam.zoom=.765;soundwalk(.75,{})')
  snap('study3','s.key("KeyE");soundwalk(.97,{})')
 if i==9:
  snap('dine1','soundwalk(1.74,{y:1})')
  snap('dine2','soundwalk(1.59,{y:1})')
  snap('dine3','soundwalk(.33,{});s.cam.orbit(1.849,0);soundwalk(2.31,{y:1})')
 if i==10:
  snap('hall1','soundwalk(12.85,{y:1})')
  snap('hall2','soundwalk(7.62,{y:1})')
 if i==11:
  snap('mine1','soundwalk(8.29,{y:1})')
  snap('mine2','s.cam.orbit(-.99,0);soundwalk(1.7,{y:1})')
for name,x,y,z,yaw,hr in [
 ('exhibit',323.35,505.44,5.45,2.076,10.8),('rocks',343.95,500.59,5.45,-1.127,11),('reader',-89.7,188.86,4.95,2.212,15),('lunch',-472.07,-291.84,.157,-1.571,12.2),('buffet',-494.376,-296.62,.157,-1.586,12.02),('sport',-242,694,.16,-.907,15.8),('teacher',-316.615,31.666,.46,1.58,8.77)]:
 snap(name,f'game.enter(0,{{x:{x},y:{y},z:s.ground.nav.ground({x},{y})+{z},hour:{hr},yaw:{yaw},pitch:-.164}});hud.hintTime=0;soundwalk(.72,{{}})')
print(p.errors)
