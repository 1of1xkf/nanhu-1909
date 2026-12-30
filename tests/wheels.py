from math import pi
for name,args in [
 ('ebike',dict(female=True,bike='ebike',angle=1.82,hour=15.55)),
 ('front',dict(female=True,bike='ebike',angle=-2.63,eye=1.32)),
 ('back',dict(female=True,bike='ebike',angle=-.23,eye=1.73,h=1.29,d=3.76)),
 ('side',dict(bike='share',angle=-pi*.5,pedal=1.7)),
 ('knees',dict(female=True,bike='cycle',angle=-1.32,pedal=0,eye=.88)),
 ('hands',dict(bike='share',angle=2.65,eye=1.39,d=1.44,h=1.14,pedal=-1.61,steer=.22)),
 ('night',dict(bike='ebike',angle=.42,eye=1.54,h=1.04,d=3.9,fov=53,hour=20.7,lights=True)),
 ('jack',dict(bike='share',angle=pi,eye=1.08,hour=12)),
 ('turn',dict(female=True,bike='share',angle=2.2,eye=1.48,steer=-.25,hour=10)),
 ('empty',dict(bike='ebike',angle=-2,empty=True,eye=1.33,h=.65,d=2.34,hour=14))]:
 print(name,ev('s=>show(s)',args))
 shot('cy-'+name,58)
