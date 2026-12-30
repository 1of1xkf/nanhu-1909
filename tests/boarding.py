import base64,json
wait(660)
def frames(name,code,n=13,press='KeyE'):
 ev("""()=>{s.message=()=>{};"""+code+""";s.cam.update(.01,s,s.role(),keysOff,true);hud.hintTime=0;game.render(.017,keysOff)}""")
 info=ev("""key=>{
 const prompt=s.nearest?.text
 s.key(key)
 const t=s.transition,plan=t?.approach
 return [s.mode,prompt,(plan?.duration||0)+(t?.duration||0),plan?.rack?.sign,s.vehicle?.id]
 }""",press)
 print(name,info)
 if not info[2]:return
 dt=(info[2]+.213)/n
 for k in range(n):
  result=ev("""dt=>{
   let now=Math.max(1,Math.round(dt*60))
   for(let i=0;i<now;i++)s.tick(dt/now,keysOff)
   game.render(0,keysOff,false)
   return game.composite(true).toDataURL('image/jpeg',.94).split(',')[1]
  }""",dt)
  (R/'work'/f'board-{name}-{k}.jpg').write_bytes(base64.b64decode(result))
frames('car',"""game.enter(4);let v=s.vehicle;s.release()
 let x=v.x+1.71*Math.cos(v.yaw),y=v.y-1.71*Math.sin(v.yaw)
 s.player.put(s.ground.spawn(x,y,v.z),v.yaw-1)
 s.cam.reset(v.yaw-2.234,-.344);s.cam.zoom=1.45""",18)
frames('rack',"""let v=s.traffic.parked.find(c=>c.id===6),x=v.x-Math.sin(v.yaw)*1.56,y=v.y-Math.cos(v.yaw)*1.56
 game.enter(0,{x,y,z:v.z,yaw:v.yaw,hour:13.38,pitch:-.35});s.cam.orbit(-.843,0);s.cam.zoom=1.127""",15)
frames('start','game.enter(0)',12)
frames('driver','game.enter(3)',15,'KeyF')
frames('passenger','game.enter(3)',13)
print(p.errors)
