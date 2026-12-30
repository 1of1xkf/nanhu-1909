# Used by tests/hero_views.py as a camera sequence. Follow an actual hand
# bone with the game camera, then switch to the player's first person view.
def palm():
 return ev("""()=>{
  const c=cast.sys,bank=c.atlas.tex.image.data
  const hit=c.liveList.find(b=>b.key.startsWith('hero')&&b.key.endsWith('hands')&&b.count)
  const row=hit.queue[0],m=bank.subarray(row*416+15*16,row*416+16*16)
  const o=s.character,a=o.yaw
  let [x,y,z]=[0,1,2].map(i=>m[12+i]+m[i]*.153+m[i+8]*.813)
  x-=o.x;y-=o.y;z-=o.z
  return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]
 }""")
for spot,n in [(0,'atRest'),(6,'share'),(1,'eBike'),(4,'wheel')]:
 print(shot(n+'-whole',spot=spot,a=pi-.9,center=1.002,lift=.21,d=2.71,fov=40,frames=46,reset=True),flush=True)
 anchor=palm()
 for j,(ang,lift) in enumerate([(-pi*.51,.09),(-.49,.216),(pi+.58,.10),(-1.6,-.17)]):
  shot(n+'-'+str(j),a=ang,lift=lift,center=0,d=.448 if spot!=4 else .334,spot=spot,dest=anchor,fov=28.7 if spot!=4 else 36.)
 if spot:
  ev("()=>{s.cam.reset(s.character.yaw,-.411,1);s.cam.mixTime=0}")
  shot(n+'-pov',spot=spot,frames=55,follow=True)
shot('newface',a=pi-.22,center=1.624,d=.68)
shot('turn',a=pi-.44,spot=5,d=2.89,fov=39,center=1.009,frames=58,keys={'y':1,'boost':True})
