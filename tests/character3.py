from math import pi
for name,args in [
 ('outside',dict(both=True,angle=pi,hour=15.7)),('back',dict(both=True,hour=11)),('man',dict(angle=pi,eye=1.63,h=1.573,d=.58,fov=44)),
 ('woman',dict(female=True,angle=2.97,eye=1.6,h=1.49,d=.61,fov=44)),('oblique',dict(both=True,eye=1.19,h=1.25,d=2,angle=2.27)),
 ('side',dict(female=True,angle=-1.52,step=.18,speed=2.9)),('grass',dict(alt=True,angle=pi,eye=1.45,h=1.34,d=1.45)),('near',dict(female=True,angle=-.31,h=1.22,eye=1.36,d=1.79))]:
 print(name,ev('s=>show(s)',args))
 shot('ac-'+name,55)
