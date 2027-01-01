"""Grouped ventilation runs. The skyline follows the supplied oblique view.
Positions hidden by the parapets are representative exterior detail only.
"""
import math
from .skin import F,Elevation,sheet,vent,NORTH,EAST,WEST

def metal(a):
    m=a.s.mat
    a.hood=m('#b9c1c4',rough=.272,metal=.74)
    a.seam=m('#838d92',rough=.39,metal=.62)
    a.flare=m('#dce1df',rough=.218,metal=.72)
    a.ombre=m('#9ca5a9',rough=.343,metal=.64)
    a.red=m('#965244',rough=.49,metal=.19)
    a.foil=m('#c5cacb',rough=.27,metal=.66)

def bend(a,x,y,z,w,h,r):
    # Rectangular duct bent through a quarter-circle. The tangent flanges
    # transition to a short horizontal run with a folded-metal return.
    d,b=a.shell,a.trim
    lo=x-w/2;hi=x+w/2
    def points(theta):
        pts=[]
        for u,rr in ((lo,r+h*.5),(hi,r+h*.5),(hi,r-h*.5),(lo,r-h*.5)):
            pts.append((u,y-rr*math.cos(theta),z+rr*math.sin(theta)))
        return pts
    prev=points(0)
    for k in range(1,7):
        q=points(k*math.pi/12)
        for i in range(4):
            d.face((prev[i-1],prev[i],q[i],q[i-1]),[a.foil,a.hood,a.ombre,a.seam][i])
        if k in (2,4):
            b.beam(q[0],q[1],.034,.029,a.flare)
        prev=q
    d.block(lo,y,z+r-h*.5,hi,y+1.361,z+r+h*.5,a.hood,a.flare)
    b.box(x,y+.178,z+r,w+.056,.053,h+.055,a.seam)

def header(a,left,right,y,z,width,height):
    """Box duct with riveted, shallow cross-broken sheet-metal faces."""
    d,b=a.shell,a.trim
    t=z+height/2;lo=z-height/2
    d.block(left,y-width/2,lo,right,y+width/2,t,a.ombre,a.foil)
    n=max(1,round((right-left)/1.97))
    for j in range(n):
        x0=left+(right-left)*j/n;x1=left+(right-left)*(j+1)/n
        x=(x0+x1)*.5
        for sign in (-1,1):
            edge=y+sign*(width/2+.009)
            p=[(x0,edge,lo),(x1,edge,lo),(x1,edge,t),(x0,edge,t)]
            for i in range(4):
                b.face([p[i-1],p[i],(x,edge+sign*.081,z)],(a.hood,a.seam,a.ombre,a.flare)[i])
        b.box(x0,y,z,.044,width+.063,height+.054,a.foil)
    b.box(right,y,z,.047,width+.063,height+.054,a.seam)

def fan(a,x,y,z):
    d,m,b=a.shell,a.m,a.trim
    d.box(x,y,z+.66,2.14,2.73,1.32,a.ombre,a.hood)
    d.box(x,y,z+.363,2.184,2.84,.442,a.foil)
    for s in (-1,1):
        yy=y+s*1.371
        sheet(d,x-.86,x+.86,yy,z+.136,z+1.181,m.gasket)
        for i in range(7):
            sheet(b,x-.84,x+.84,yy+s*.035,z+.168+i*.141,z+.211+i*.141,a.seam)
    d.post(x,y,z+1.311,z+1.577,.811,a.hood,12)
    d.post(x,y,z+1.574,z+1.61,.727,m.gasket,12)
    b.post(x,y,z+1.581,z+1.649,.169,a.ombre,8)
    for i in range(4):
        dx=.681*math.cos(i*.785);dy=.681*math.sin(i*.785)
        b.beam((x-dx,y-dy,z+1.624),(x+dx,y+dy,z+1.624),.033,.03,a.seam)

def run(a,u,v,ang,roof,n,step,seed,high):
    d,m,b,c=a.shell,a.m,a.trim,a.close
    a.at(u,v,ang,roof)
    length=(n-1)*step
    for y in (0,3.133):
        d.box(length/2,y,1.628,length+3.72,.287,.425,m.enamel)
        for i in sorted({*range(0,n,2),n-1}):
            x=step*i
            d.box(x,y,.756,.332,.353,1.511,m.side)
            b.box(x,y,.177,.55,.58,.353,m.stone)
    d.box(length/2,1.566,1.892,length+3.72,3.49,.134,a.seam)
    if n>1:
        b.box(length/2,3.17,1.123,length+3.72,.417,.517,a.hood)
        rail(a,-1.82,3.238,1.972,length+3.64)
    # Short headers and paired elbows leave interruptions at the stairs
    # instead of one comb-like row of identical vertical discharges.
    segments={1:[(0,3),(6,8)],2:[(2,6),(8,10)],0:[(3,6)],4:[(0,2),(5,8)],6:[(1,3)]}
    if not high and seed==1 and ang==WEST:
        # This is the visible face of the low wing. Its header is in front
        # of the fan boxes and broken by the paired louvred uprights.
        for j in (0,1,2,5,7,8,9,10,11):
            fan(a,j*step,1.587,1.943)
        for start,end in ((-.67,2*step+.672),(7*step-.67,11*step+.67)):
            header(a,start,end,.662,3.925,1.337,1.183)
            for x in (start+.67,end-.67):
                d.box(x,1.025,3.55,1.042,1.04,1.253,a.hood)
                d.box(x,2.444,3.804,1.085,1.171,1.329,a.foil)
        for j in (3,4,6):
            x=step*j
            d.box(x,2.31,2.783,1.456,1.542,1.692,a.ombre)
            bend(a,x,1.71,3.34,1.415,1.221,1.018)
            d.box(x,.69,2.656,1.39,1.226,1.431,a.foil)
            d.box(x,2.424,3.796,1.422,1.227,1.263,a.hood)
        return
    covered={}
    for first,last in segments[seed]:
        if last>=n:continue
        top=(4.63 if high else 4.1)+.093*((first+seed)%4)
        header(a,first*step-.8,last*step+.8,2.4,top,1.16,1.14)
        for j in range(first,last+1):covered[j]=(top,j in (first,last))
    for j in range(n):
        x=step*j
        code=(j*13+seed)%7
        width=1.24 if code%2 else 1.488
        if n==1 or (j not in covered and code in (0,2)):
            fan(a,x,1.55,1.944)
            continue
        k=1. if high else .852
        height=(2.29+.153*(code%3))*k
        z=1.943+height
        # Motors rest on rails, connected through short flexible couplings.
        d.block(x-.79,1.783,1.935,x+.79,3.069,3.328,a.ombre,a.hood)
        b.box(x,1.546,2.595,.981,.526,.882,a.red)
        d.box(x,.708,2.392,width+.17,1.441,.881,a.ombre)
        if j in covered:
            top,end=covered[j]
            d.block(x-.533,1.915,3.29,x+.533,2.964,top-.451,a.foil)
            if not end:
                d.box(x,.691,3.34,width+.04,1.225,1.184,a.hood,a.flare)
                vent(a,x-width*.414,x+width*.414,.056,2.934,3.765)
                b.box(x-width*.461,.049,3.34,.082,.064,1.104,a.red)
                continue
            z=top-.927
        d.block(x-width*.5,.08,2.625,x+width*.5,1.30,z,a.foil if code%2 else a.hood)
        b.box(x,.69,z-.151,width+.059,1.285,.073,a.flare)
        if j in covered or code in (1,4,6):
            bend(a,x,1.71,z,width,1.217,1.017)
            if j not in covered:
                d.block(x-.583,1.943,3.256,x+.583,3.023,z+.445,a.hood)
        else:
            d.box(x,.71,z+.172,width+.09,1.322,.391,a.hood,a.flare)
            p=[(x+side*.48*width,.065,h) for side,h in ((-1,2.88),(1,2.88),(1,z-.24),(-1,z-.24))]
            for i in range(4):
                b.face([p[i-1],p[i],(x,-.018,(z+2.64)/2)],(a.ombre,a.hood,a.foil,a.flare)[i])
            d.box(x,1.936,z-.44,1.01,1.43,.884,a.foil)
            d.box(x,2.55,(z+2.9)/2,1.21,1.1,z-2.934,a.hood)
        for t in (-.436,.436):c.box(x+t,1.71,(z+1.961)/2,.058,.058,z-1.947,m.steel)

def cabin(a,u,v,base,w,l,h,seed):
    a.at(u,v,0,base)
    m,d,b=a.m,a.shell,a.trim
    d.box(0,0,h*.5,w,l,h,m.enamel)
    d.box(0,0,h,w+.258,l+.258,.134,m.silver,m.weather)
    b.box(0,0,h-.176,w+.084,l+.084,.062,a.seam)
    for i,off in enumerate((0.,NORTH,WEST,EAST)):
        side=i<2
        a.at(u,v,off,base)
        x0=(w if side else l)*.5
        y=-(l if side else w)*.5
        x=-x0*.483
        d.box(x,y-.089,1.122,1.431,.193,2.234,a.ombre)
        b.box(x,y-.208,1.139,.026,.052,2.206,m.gasket)
        b.box(x,y-.696,2.46,2.071,1.435,.149,m.silver)
        for j in range(max(1,round(x0*.522))):
            x=.176+1.668*j
            vent(a,x,x+1.227,y-.067,.841,h-.56)
    a.at(u,v,0,base)
    if seed:
        d.post(.16,.59,h,h+.827,.448,a.hood,12)
        d.post(.16,.59,h+.823,h+1.18,.752,a.hood,12,.142)
        b.post(.16,.59,h+.268,h+.821,.463,m.gasket,12)

def rail(a,u,v,base,n):
    d=a.close
    d.frame=a.f.shift(u,v,z=base)
    d.box(n/2,0,.83,n,.041,.042,a.seam)
    d.box(n/2,0,.426,n,.035,.032,a.ombre)
    for j in range(round(n/2)+1):
        x=n*j/round(n/2)
        sheet(d,x-.022,x+.022,0,0,.834,a.seam)
        d.face([(x,-.02,0),(x,.02,0),(x,.02,.83),(x,-.02,.83)],a.seam)
    d.frame=a.f

def build(s,m):
    a=Elevation(s,m,'好学楼·屋面设备')
    metal(a)
    # At campus-scale distances the individual elbows are still part of
    # the silhouette. The railings and motor braces are near details.
    a.close.detail=3
    for top,u,v,w,l in [(31.8,266,332,109,32),(31.8,337,300,38,32),
                        (27.4,257,252,102,28),(27.4,257,280,30,30),(27.4,359,264,15,16)]:
        a.at(u,v,0,top)
        for j in range(1,round(w/7)):
            a.trim.box(j*w/round(w/7),l*.5,.019,.098,l-.52,.03,m.shadow)
        for j in range(1,round(l/7)):
            a.trim.box(w*.5,j*l/round(l/7),.024,w-.52,.103,.032,m.shadow)
    for p in [(278,345,31.8,12.2,9.21,3.16,1),(322,347,31.8,19.16,9.21,3.25,0),
              (357,320,31.8,12.33,11.97,3.13,1),(366,344,31.8,9.2,12.1,3.19,0),
              (279.4,298,27.4,8.17,15.15,3.05,0),(311,266,27.4,19.9,7.2,3.22,1),
              (348,272,27.4,8.6,9.68,3.03,0)]:
        cabin(a,*p)
    for x,y,ang,h,n,pitch,seed in [
        (276,359.8,NORTH,31.8,1,3.19,1),
        (312,359.8,NORTH,31.8,11,3.22,2),
        (306,336.79,NORTH,31.8,9,3.16,0),
        (332,359.85,NORTH,31.8,5,3.21,6),
        (356.32,359.7,NORTH,31.8,7,2.851,4),
        (342.3,304.,EAST,31.8,8,3.04,4),
        (369.75,328.4,WEST,31.8,9,3.1,2),
        (264,294.52,WEST,27.4,12,3.1,1),
        (269.1,294.52,WEST,27.4,10,3.1,4),
        (284,255.65,0,27.4,12,3.35,1),
        (286,276.53,NORTH,27.4,4,3.39,2),
        (340.8,275.25,NORTH,27.4,6,3.1,4)]:
        run(a,x,y,ang,h,n,pitch,seed,h>30)
