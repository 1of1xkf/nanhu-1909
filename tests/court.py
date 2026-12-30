wait(610)
ev("""()=>{
 game.enter(21);hud.hintTime=0;window.match0=s.time
 window.until=(n)=>{for(let i=0,j=Math.round((n-(s.time-match0))*60);i<j;i++)s.tick(1/60,keysOff)}
}""")
for k,t in enumerate([.55,.92,1.23,1.69,2.13,2.8,3.08,3.33,3.48,3.71,4.09,4.52,4.792,5.13,7.83,8.6,8.74,9.61]):
 def shotkey():
  if k==0:
   ev('()=>{until(.67);s.key("KeyE")}')
  if k==5:ev('()=>{until(2.817);s.key("KeyE")}')
 v=ev("""t=>{until(t);game.render(0,keysOff,false);let w=s.sports.training[1];return [+(s.time-match0).toFixed(2),w.stage,w.owner===s.player,+(w.b.z-w.z).toFixed(2),s.nearest?.text]}""",t)
 print(k,v)
 shot('hoop-'+str(k))
 shotkey()
for i in [18,15,17,8]:
 ev("""i=>{game.enter(i);hud.hintTime=0;if(i===8){for(let j=0;j<535;j++)s.tick(1/60,{...keysOff,y:1});for(let j=0;j<24;j++)s.tick(1/60,keysOff)}s.key("KeyE");for(let j=0;j<85;j++)s.tick(1/60,keysOff);game.render(0,keysOff,false)}""",i)
 shot('hoop-view'+str(i))
print(p.errors)
