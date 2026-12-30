import base64
wait(420)
ev("""()=>{
 window.EYES=(spot,sex=false)=>{s.message=()=>{};s.options.female=sex;s.style();game.enter(spot);hud.hintTime=0}
 window.examine=(pitch,yaw,d=.505,ctrl=keysOff)=>{let n=Math.ceil(60*d);s.cam.orbit(yaw||0,s.cam.pitch-pitch);for(let j=0;j<n;j++)s.tick(d/n,{...keysOff,...ctrl});game.render(0,keysOff,false)
 return [s.mode,s.cam.first,e.r.getContext().getError(),game.composite(false).toDataURL('image/jpeg',.93).split(',')[1]]}
}""")
def snap(tag,script):
 m,f,e,b=ev("()=>{"+script+"}")
 print(tag,m,+f,e)
 (R/'work'/f'eyes-{tag}.jpg').write_bytes(base64.b64decode(b))
for name,location in [('bike',1),('share',6),('car',4),('bus',3),('walk',0),('desk',15),('lunch',16)]:
 for sex in (0,1):
  pose=""
  if name in ('bus','desk','lunch'):pose="s.key('Key"+("F" if name=='bus' else "E")+"');for(let j=0;j<222;j++)s.tick(1/60,keysOff);"
  a=name+str(sex)
  snap(a,f"EYES({location},{sex});"+pose+"s.key('KeyV');return examine(-.123,0)")
  snap(a+'d',"return examine(-.62,0)")
  if not sex:snap(a+'x',"return examine(-.966,.417)")
  if name in ('car','bus','bike','share') and not sex:
   snap(a+'s',"return examine(-.38,-.417,.352,{x:1,y:1})")
print(p.errors)
