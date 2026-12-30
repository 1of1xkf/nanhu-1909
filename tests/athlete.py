from math import pi
def rec(n,**kwargs):
 ev('s=>show(s)',kwargs)
 shot('kit-'+n,51)
for i,role in enumerate(['kit','runner']):
 for j,a in enumerate([0,pi-.29,1.181,pi,.583]):
  rec(str(i)+'-'+str(j),both=True,role=role,angle=a,h=.91,d=3.11,fov=38,outfit=2+i,bag=False,time=2,speed=0 if j<3 else 3.7,step=.61 if j==3 else .16,move=0 if j<3 else 1)
print(p.errors)
