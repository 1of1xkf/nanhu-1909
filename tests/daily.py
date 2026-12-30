import math
def scene(n,i,hr,weather='sun',orbit=0,zoom=1,secs=1.2,item=None):
 v=ev("""a=>{
  game.options.weather=s.weather=a[3]
  game.enter(a[1]);hud.hintTime=0;s.timeOfDay(a[2]);s.life.jump(s)
  for(let j=0;j<a[6]*60;j++)s.tick(1/60,keysOff)
  s.cam.zoom=a[5];s.cam.orbit(a[4],0);s.cam.last=null
  s.cam.update(1/60,s,s.character,keysOff,true)
  s.character.accessory=a[7]
  game.render(0,keysOff,false)
  let c=e.actors
  let people=s.people.filter(k=>k.accessory)
  return [s.character.prop?.item,s.people.length,people.length,[...c.batches].filter(([k,v])=>k.startsWith('hand-')&&v.count).map(([k,v])=>[k,v.count]),c.live,c.instances]
 }""",[n,i,hr,weather,orbit,zoom,secs,item])
 print(n,v)
 shot('daily-'+n)
scene('overcast',0,8.05,'rain')
scene('shade',0,10.1,'rain',math.pi-.77,.68)
scene('umbrella',0,16.1,'rain',1.57,.83)
scene('lunch',9,12.08,'sun',-.638,.99)
scene('noon',9,12.08,'rain',-.638,1.11)
scene('classes',7,7.73,'sun',.5)
scene('night',3,20.11,'rain')
scene('inside',8,15.12,'rain')
for i in ['phone','cup','notes']:
 scene(i,0,14.1,'sun',2.463,.692,item=i)
print(p.errors)
