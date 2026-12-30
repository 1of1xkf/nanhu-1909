ev("""()=>{s.time=21.05;s.hour=7.31;s.weather='sun'
 const c={pos:[52,32,8],yaw:Math.atan2(-176,84),pitch:.035,fov:38}
 w.sync(s,c,true);cast.draw(s,c,true);e.draw(c,s.time)
}""")
shot('cover',157)
print(ev("""()=>[s.life.all.length,s.life.paths.length,e.eye.aspect]"""))
