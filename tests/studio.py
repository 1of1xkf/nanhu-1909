from math import pi
for name,args in [
 ('back',dict(both=True)),('front',dict(both=True,angle=pi)),('faces',dict(both=True,angle=pi,eye=1.6,h=1.58,d=1.04,fov=38)),
 ('side',dict(female=True,angle=-pi/2)),('run',dict(speed=3.6,angle=pi/2,step=.525)),('sprint',dict(speed=5.5,angle=pi/2,step=.2)),
 ('sit',dict(angle=2.22,sit=True,bag=False)),('cycle',dict(female=True,angle=-1.53,vehicle='cycle',grips=[[-.27,.43,1.09],[.27,.43,1.09]],speed=3.2)),
 ('far',dict(lod=1,both=True,angle=pi)),('summer',dict(both=True,role='summer',angle=pi))]:
 print(name,ev('s=>show(s)',args))
 shot('av-'+name,85)
