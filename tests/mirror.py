import base64
wait(460)
ev("""()=>{
 window.setup=i=>{
  game.enter(i);s.message=()=>{};if(i===3){s.key('KeyF');for(let j=0;j<218;j++)s.tick(1/60,keysOff)}
  const v=s.vehicle
  let k=0;for(let side of [-1,1]){
   let x=v.x+side*1.76*Math.cos(v.yaw)-(v.hl+8.5)*Math.sin(v.yaw)
   let y=v.y-side*1.76*Math.sin(v.yaw)-(v.hl+8.5)*Math.cos(v.yaw)
   if(s.traffic.add('car',x,y,v.yaw,side<0?0xda3e30:0x3982b1,2.75))k++
  }
  s.traffic.queryAround(v)
  s.key('KeyV')
  return [s.mode,k]
 }
 window.take=(yaw,pitch,n=32,c=keysOff)=>{
  s.cam.orbit(yaw+s.vehicle.yaw-s.cam.yaw,s.cam.pitch-pitch)
  for(let j=0;j<n;j++)s.tick(1/60,{...keysOff,...c})
  game.render(0,keysOff,false)
  return [game.composite(false).toDataURL('image/jpeg',.97).split(',')[1],e.r.getContext().getError(),e.rear.captures]
 }
}""")
for a,n in [('car',4),('bike',1),('bus',3)]:
 print(a,ev('n=>setup(n)',n))
 for i,(y,pitch,d,k) in enumerate([(0,-.174,43,{}),(-.578,-.182,20,{}),(.789,-.134,16,{}),(0,-.239,194,{'y':1}),(0,-.15,125,{'y':1})]):
  b,err,c=ev('a=>take(...a)',[y,pitch,d,k])
  (R/'work'/f'mirror-{a}-{i}.jpg').write_bytes(base64.b64decode(b))
  print(i,c,err)
print(p.errors)
