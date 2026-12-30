for i,hour,sky in [(1,11,'sun'),(1,11,'cloud'),(1,11,'rain'),(2,17.1,'sun'),(2,17.7,'rain'),(1,20,'rain'),(3,20,'sun'),(9,13,'rain'),(8,14,'rain'),(0,16.2,'sun')]:
 args={'hour':hour,'weather':sky,'start':i,'style':{'autumn':int(i==2)}}
 print(ev('play',args))
 shot(f'w{i}-{sky}-{hour}',115)
print(ev('()=>[sound.ready,sound.ctx.state,w.cloud,e.u.rain,e.u.wet.value,s.life.all.length,s.life.near.length,s.traffic.moving.length]'))
