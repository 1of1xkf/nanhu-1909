from math import pi
for name,args in [
 ('car',dict(angle=2.36,hour=15.1,d=5.19,eye=1.17)),
 ('rear',dict(angle=-.24,hour=15.65,eye=1.92,d=6.27)),
 ('door',dict(angle=1.4,door=1,d=4.5,eye=1.69)),
 ('carview',dict(at=[-.39,.18,1.153],fov=81,tilt=-.097,empty=True)),
 ('side',dict(angle=1.667,eye=.74,d=5.35)),
 ('bus',dict(auto='bus',angle=-2.36,d=7.34,h=1.17,eye=1.37,door=1,passx=1)),
 ('busrear',dict(auto='bus',angle=.414,d=8.4,h=1.16,eye=2.4)),
 ('busdoor',dict(auto='bus',angle=-1.61,d=5.916,h=1.14,eye=1.46,door=1,passx=1,hour=17.35)),
 ('interior',dict(auto='bus',angle=1.52,at=[-.246,-.705,1.46],fov=72,tilt=-.046,passx=1,hour=19.7,lights=1)),
 ('inside',dict(auto='bus',angle=-.017,at=[.04,-1.111,1.576],tilt=-.16,fov=72,passx=1,lights=1)),
 ('wind',dict(auto='bus',angle=.067,at=[-.593,1.931,1.546],tilt=-.18,fov=77,lights=1,empty=True)),
 ('after',dict(auto='bus',angle=-2.436,d=6.2,h=1.31,eye=1.62,passx=1,lights=True,door=1))]:
 args.setdefault('auto','car')
 args['pass']=args.get('passx',0)
 print(name,ev('s=>show(s)',args))
 shot('car-'+name,85)
