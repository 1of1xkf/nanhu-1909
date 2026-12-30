from math import pi
for name,args in [
 ('sun',dict(both=True,angle=0,hour=11,eye=1.6)),('ahead',dict(alt=True,angle=pi,eye=1.55,h=1.59,d=.65,fov=37)),
 ('look',dict(female=True,angle=pi,eye=1.6,h=1.53,d=.67,fov=36)),('back',dict(female=True,angle=0,eye=1.32,h=1.33,d=1,fov=48)),
 ('shadow',dict(both=True,eye=2.7,d=3.28,angle=1,hour=9.3)),('on',dict(step=.22,speed=1.4,hour=16,eye=1.4,d=3.4,angle=-.4)),
 ('short',dict(alt=True,role='summer',both=True,angle=pi)),('jacket',dict(alt=True,role='coat',angle=pi,bag=False))]:
 print(name,ev('s=>show(s)',args))
 shot('ab-'+name,55)
