def part(k,n=None):
 ev("""a=>{
 const pitch=s.sports.teams[0]
 let [name,x,y,yaw,time,zoom,pitch0]=a
 if(x!==null){
  let co=Math.cos(pitch.yaw),si=Math.sin(pitch.yaw),X=pitch.x+x*co+y*si,Y=pitch.y+y*co-x*si
  game.enter(5,{x:X,y:Y,z:pitch.z,yaw:pitch.yaw+yaw,pitch:pitch0??-.092,hour:16.85})
 }
 else game.enter(5)
 s.cam.zoom=zoom||1
 hud.hintTime=0
 for(let j=0;j<(time||1)*60;j++)s.tick(1/60)
 game.render(.0,keysOff,false)
 }""",k)
 print(k[0],ev("()=>[s.focus.x,s.focus.y,s.focus.z,s.people.filter(a=>a.kind=='track').length,s.sports.visible[0]?.b.passes,cast.count]"))
 shot('pitch-'+k[0])
for args in [
 ['orig',None], ['east',40.6,-37.5,-.012,1.4],['west',-39.6,33,3.19,1.45],
 ['dusk',37.6,-27,-.555,1.8],['passing',27.93,-7,-.801,1.77],['goal',13,-28.5,-.29,1.82],
 ['infield',2,-19,.921,1.32],['close',19.826,1.46,-.14,1.2],['far',-37.5,1,1.648,1.5],
]:part(args)
print('errors',p.errors)
