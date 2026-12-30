from math import pi
def rec(n,**kwargs):
 ev('s=>show(s)',kwargs)
 shot('style-'+n,39)
for female in [True,False]:
 for k in [0,1,2,3]:
  f=.947 if female else 1
  rec('mw'[int(female)]+str(k),angle=pi-.201,eye=1.63*f,h=1.619*f,d=.69,fov=38,female=female,alt=k,time=4,face=[0,.72,-.25,-.63][k])
for j,role in enumerate(['student','summer','runner','pullover','teacher','coat']):
 rec(role,both=True,angle=pi-.205,h=.92,d=3.1,fov=38,role=role,alt=j%4,bag=j%2==0,specs=j==4)
rec('pony',angle=0,female=True,eye=1.38,h=1.4,d=1.29)
rec('long',angle=.32,female=True,alt=3,eye=1.38,h=1.4,d=1.29)
rec('glasses',angle=pi-.31,female=True,specs=True,eye=1.5,h=1.51,d=.73)
rec('male',angle=pi+.71,specs=True,eye=1.5,h=1.581,d=.69)
print('errors',p.errors)
