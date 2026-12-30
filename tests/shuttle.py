wait(520)
def snap(label,code=''):
 print(label,ev("""()=>{
 """+code+"""
 game.render(0,keysOff,false)
 let v=s.vehicle,b=v?.boarding
 return [s.time.toFixed(2),s.mode,v?.stop,b?.seat,b?.elapsed.toFixed(2),s.cam.pov,cast.count]
 }"""))
 shot('bus-'+label)
ev("""()=>{window.walkT=d=>{for(let j=0;j<d*60;j++)s.tick(1/60,keysOff)};game.enter(3);hud.hintTime=0;walkT(1.12)}""")
snap('stop')
snap('begin','s.key("KeyE");walkT(3.47);')
snap('aisle','s.key("KeyV");walkT(.77);')
snap('wind','s.key("KeyV");walkT(3.42);')
print(ev("""()=>{
 function next(){
  for(let j=0;j<65*60;j++){
   s.tick(1/60,keysOff)
   if(s.vehicle?.boarding)return [s.time,s.vehicle.stop,s.vehicle.boarding.duration,s.vehicle.boarding.out]
  }
  return [s.time,s.vehicle.stop,0]
 }
 window.nextBus=next;return next()
}"""))
snap('arrive','s.key("KeyV");s.key("KeyV");s.cam.yaw=s.vehicle.yaw;s.cam.pitch=-.129')
for i in range(10):
 snap('exit'+str(i),'walkT(.4)')
snap('look','s.key("KeyV");walkT(1)')
print(ev("nextBus()"))
snap('arrival2','s.key("KeyV");s.key("KeyV");s.cam.yaw=s.vehicle.yaw+.213')
for i in range(12):
 snap('board'+str(i),'walkT(.368)')
print(p.errors)
