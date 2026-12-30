import base64
wait(500)
ev("""()=>{
 window.rigRain=(spot,w,h)=>{
  s.options.weather=w;game.enter(spot);s.timeOfDay(h)
  s.message=()=>{}
  if(spot===3){s.key("KeyF");for(let i=0;i<242;i++)s.tick(1/60,keysOff)}
  s.key('KeyV');s.cam.pitch=-.226
 }
 window.driveRain=(n,y,look=0,br=false)=>{
  for(let i=0;i<n;i++)s.tick(1/60,{...keysOff,y,brake:br})
  if(look){s.cam.pitch=look;s.cam.orbit(0,0);s.tick(1/60,keysOff)}
  game.render(0,keysOff,false)
  return [game.composite(false).toDataURL('image/jpeg',.971).split(',')[1],e.r.getContext().getError(),s.vehicle.speed,s.rain]
 }
}""")
for a,n,h in [('car',4,13.64),('night',4,18.36),('bus',3,17.32),('bike',1,9.15)]:
 ev('args=>rigRain(...args)',[n,'sun' if a=='bike' else 'rain',h])
 for i,(t,y,k,b) in enumerate([(45,0,-.263,0),(181,1,-.216,0)]+[(7,1,0,0)]*10+[(173,0,-.29,1),(50,-1,-.31,0)]):
  if a=='bike' and i not in [0,1,12,13]:continue
  pic,e,v,w=ev('args=>driveRain(...args)',[t,y,k,b])
  (R/'work'/f'wiper-{a}-{i}.jpg').write_bytes(base64.b64decode(pic))
  if e or i in (0,12,13):print(a,i,e,round(v,1),round(w,2))
print(p.errors)
