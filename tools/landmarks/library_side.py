"""South side of the library, the wing arcade and the foot of the clock tower.
Reference: CUMT JJC, 航拍南湖, photo of the west front looking down from
Xingjian West Rd. The shape of the plaza is visual reconstruction, not a survey.
Coordinates in the V59 library frame unless otherwise stated.
"""
from scene import *
from math import cos,sin,pi,hypot
import random
from shapely import affinity

F=LIB
R=65.45
WEST=-27.
TOP=-13.492
SLOPE=[-27.,-21.974,-16.948,-13.492]
STREET=.074
T3=math.asin(17.7/R)+(6.2+1.49+3.57)/R
BAY=5.72/R
PAVE=442
TRIM=485
CAP=428
STEEL=429

def arc(t,d=0):
    return R-(R+d)*cos(t),-(R+d)*sin(t)
def ring(d,a,b,w,u,lo,hi,mat,n=9,top=None):
    def loop(t):return [(*arc(t,v),z)for v,z in [(w,lo),(u,lo),(u,hi),(w,hi)]]
    prev=loop(a)
    d.face(prev,mat)
    for t in np.linspace(a,b,n+1)[1:]:
        v=loop(t)
        for i in range(4):d.face([prev[i-1],v[i-1],v[i],prev[i]],top if i==3 and top else mat)
        prev=v
    d.face(prev[::-1],mat)
def roundrect(x0,y0,x1,y1,r):
    return box(x0+r,y0+r,x1-r,y1-r).buffer(r,quad_segs=4)
def lerp(a,b,w):
    return a+(b-a)*w
def trim(d,x0,y0,x1,y1,base,h,seed,mat=491,tilt=0.,rounded=.26):
    """One clipped, irregularly domed mass. Retain V59 hedge micro-leaves.
    x0..x1, y0..y1 in the unskewed plane, run along the service lane."""
    if not callable(base):
        base=lambda x,height=base:height
    rng=random.Random(seed);ran=rng.uniform
    w=x1-x0;l=y1-y0
    n=math.ceil(w/.47);m=math.ceil(l/.5)
    c=min(rounded,w*.22,l*.24)
    iris=(ran(0,6.28),ran(0,6.28))
    def point(i,j):
        # Project only the outer corners onto circular arcs, so the central
        # rows are unwarped and no sloped edge sticks out of the coping.
        x=lerp(x0,x1,i/n);y=lerp(y0,y1,j/m)
        dx=x-min(x1-c,max(x0+c,x));dy=y-min(y1-c,max(y0+c,y))
        length=hypot(dx,dy)
        if length>c:x-=dx*(1-c/length);y-=dy*(1-c/length)
        z=base(x)
        A=iris[0]+x;B=iris[1]+y
        wz=.035*sin(A*2.46+B)*cos(B*1.1)+.039*cos(A*.94+B*.657)+ran(-.024,.024)
        depth=min(x-x0,x1-x,y-y0,y1-y)
        f=min(1,max(0.,depth/(.421*h+.083)))
        # Round-over above the clipped vertical edge, softened by protruding leaves.
        zz=z+h*(.807+.16*math.sqrt(max(f*(2-f),0)))+wz
        return x,y+tilt*x,zz
    pts=[[point(i,j)for j in range(m+1)]for i in range(n+1)]
    for i in range(n):
        for j in range(m):
            d.face([pts[i][j],pts[i+1][j],pts[i+1][j+1],pts[i][j+1]],mat)
    perimeter=[row[0]for row in pts[:-1]]+pts[-1][:-1]+[row[-1]for row in pts[:0:-1]]+pts[0][:0:-1]
    def down(k,p):
        x,y,z=p
        v=y-x*tilt
        def roundedEdge(dist):return min(1.,max(-1.,dist/.054))
        x2=x+(roundedEdge((x0+x1)/2-x)*k if min(x-x0,x1-x)<c*.61 else 0.)
        v2=v+(roundedEdge((y1+y0)/2-v)*k if min(v-y0,y1-v)<c*.61 else 0.)
        return x2,v2+tilt*x2,base(x2)-.048 if k>0 else z-min(h*.25,.135)
    for i,b in enumerate(perimeter):
        a=perimeter[i-1];aa=down(-.041,a);bb=down(-.041,b)
        d.face([aa,bb,b,a],mat);d.face([down(.071,a),down(.071,b),bb,aa],mat)
def bank(s):
    # Work only inside the paired inclined beds, and leave the slender curved
    # plantings on the raised terrace intact. Match the outline of BOTH returns.
    count=0
    for m in s.meshes('^图书馆·馆前广场与台基$'):
        x,y,z=F.local3(m.p)
        pick=np.isin(m.site,[490,491])&(np.abs(y)>23.5)&(np.abs(y)<36.35)&(x<-11.61)&(x>-28)
        assert not (pick[m.tri].any(axis=1)^m.mask(pick)).any()
        s.remove(m,m.mask(pick));count+=int(pick.sum())
    assert count==5840,count
    hedges=s.begin('馆前台阶·整坡修剪绿篱',0,F,clipped=True)
    d=s.begin('馆前台阶·花岗岩压顶及收口',1,F)
    def bankheight(x):
        return float(np.interp(x,SLOPE,np.linspace(STREET,4.05,4)))+.234
    for side in (-1,1):
        lo,hi=sorted([side*24.08,side*35.67])
        trim(hedges,WEST+.142,lo+.195,TOP-.153,hi-.201,bankheight,.723,665+side,rounded=.75)
        # Return the stone slab down to the plaza at the front, and finish
        # the exposed top edge where the hedge meets the upper terrace.
        d.block(WEST-.089,lo,.009,WEST+.089,hi,.361,436)
        d.block(WEST-.132,lo-.067,.361,WEST+.137,hi+.067,.488,CAP)
        d.block(TOP-.091,lo,3.983,TOP+.086,hi,4.389,436)
        d.block(TOP-.125,lo-.06,4.389,TOP+.128,hi+.061,4.484,CAP)
        for j in range(1,12):
            v=lerp(lo,hi,j/12.)
            d.block(WEST-.133,v-.008,.363,WEST+.138,v+.008,.489,TRIM)
    # Ground-floor wall: long shadowed plinth and panel expansion joints,
    # not a second freestanding wall in front of it.
    d.block(TOP,-35.963,.06,10.43,-35.926,.368,426)
    d.block(TOP,-35.974,.364,10.43,-35.931,.411,TRIM)
    d.block(TOP,-35.957,4.534,10.43,-35.935,4.61,426)
    for x in np.linspace(TOP+.072,10.376,11):
        d.block(x-.011,-35.945,.411,x+.011,-35.937,4.539,426)
    for a,b in zip(SLOPE,SLOPE[1:]):
        za=bankheight(a);zb=bankheight(b)
        d.face([(a,-35.684,.067),(b,-35.684,.067),(b,-35.684,.243),(a,-35.684,.243)],426)
        for x in np.linspace(a,b,4,endpoint=False)[1:]:
            t=float((x-a)/(b-a));z=lerp(za,zb,t)
            d.block(x-.009,-35.686,.24,x+.009,-35.666,z+.155,426)

def shear(poly,k):
    return affinity.affine_transform(poly,[1,0,k,1,0,0])
def rim(d,g,low,mid,hi,c):
    d.prism(g,low,mid,426,426)
    d.prism(g.buffer(.026,quad_segs=1),mid,hi,CAP,c)
    d.cap(g.buffer(-.128,quad_segs=1),hi+.007,489)
def planters(s,main):
    # Follow the existing row of planes; retain every original trunk and use
    # the gaps between them as openings from the kerb to the library.
    rng=random.Random(4103)
    s1=s.begin('钟楼西侧·下广场花池及树篦',0,F)
    d=s.begin('钟楼西侧·行道绿篱',0,F,clipped=True)
    spec=s.begin('钟楼西侧·树篦与排水槽',2,F)
    k=-.04912;X=[(-40.94,-24.27),(-21.33,4.138)]
    brand=s.mat('c3b8aa','single',1.68,.75)
    hedge=[]
    for i,(a,b) in enumerate(X):
        shape=shear(roundrect(a,-48.97,b,-45.68,.58),k)
        hedge.append(shape)
        rim(s1,shape,.013,.263,.369,brand)
        s.block(shape,.01,.802,F)
        # A tight band facing the plaza; the larger trees stand behind.
        trim(d,a+.187,-47.269,b-.181,-45.851,.355,.625,i+78,491,k,.49)
        trim(d,a+.28,-48.79,b-.297,-47.901,.348,.49,i+240,491,k,.29)
        for x in np.arange(a+.5,b-.25,.608):
            y=-47.594+k*x+rng.uniform(-.118,.108)
            s.add('树池麦冬',*F.at(x,y,.346),rng.random()*TAU,rng.uniform(.394,.567))
        for v in [-48.998,-45.68+.028]:
            for x in np.arange(a+.92,b-.631,1.02):
                q=shear(box(x-.008,v-.148 if v>-48 else v,x+.008,v if v>-48 else v+.148),k)
                spec.cap(q,.3703,TRIM)
    # Room for the existing plane at the bend. The seat backs are toward the
    # hedge so a seated player looks out onto the stone bank and arcade.
    benchXY=[]
    for x in (-31.68,-16.92,-5.15):
        y=-44.98+k*x
        ang=F.angle+math.atan(k)+pi
        p=F.at(x,y,.087)
        s.add('长凳',*p,ang)
        s.block(shear(box(x-.886,-45.257,x+.886,-44.705),k),.035,.914,F)
        benchXY.append(rnd(p,3))
    s.metrics['southSeats']=benchXY
    # Semi-flush steel tree grate at the end of the open arcade.
    x,y=F.local(*s.inst['香樟'][39,:2].astype(float))
    assert abs(x-9.06)<.08 and abs(y+44.13)<.08
    grate=box(x-.905,y-.905,x+.905,y+.905)
    ring0=grate.buffer(.138,join_style=2)
    dark=s.mat('363435','soil',.67,.94)
    s1.prism(ring0.difference(grate),.054,.121,426,CAP)
    s1.cap(grate,.054,dark)
    for i in range(-14,15):
        v=x+i*.06
        y0=.908
        gap=math.sqrt(max(.296**2-(i*.06)**2,0))
        spec.block(v-.016,y-y0,.065,v+.016,y-gap,.092,STEEL)
        spec.block(v-.016,y+gap,.065,v+.016,y+y0,.092,STEEL)
    for j in [-.64,-.32,.32,.64]:
        spec.block(x-.901,y+j-.008,.074,x+.901,y+j+.008,.096,STEEL)
    # The tree island in the corner is tapered to keep the turning lane free.
    corner=Polygon([(13.57,-49.76),(15.22,-51.11),(21.56,-58.36),(22.982,-60.12),
        (24.62,-60.13),(24.14,-58.208),(22.25,-54.32),(19.13,-50.85),(15.81,-49.69)])
    corner=corner.buffer(.126,quad_segs=3)
    rim(s1,corner,.019,.214,.319,brand)
    s.block(corner,.01,.601,F)
    for p in np.arange(0,corner.exterior.length,.643):
        j=corner.buffer(-.493).exterior.interpolate(p)
        scale=rng.uniform(.31,.538)
        s.add(rng.choice(['低灌','细叶黄杨','树池麦冬']),*F.at(j.x,j.y,.292),rng.random()*TAU,scale)
    # Remove only original small groundcover specimens under the new plaza.
    for name in ['低灌','红叶丛','沿阶草','野草','狗尾草','树池麦冬','林下草','花丛','细叶黄杨']:
        a=s.inst[name]
        xx,yy,zz=F.local3(a.astype(float)[:,:3])
        cut=main.buffer(.03)
        sel=shapely.contains_xy(cut,xx,yy)&(zz<.5)
        s.discard(name,np.where(sel)[0])
    return unary_union([*hedge,grate,corner])
def paving(s):
    # Threshold on the south-east corner of the original plaza. Continue
    # plain warm granite up to the recessed ground floor, preserving the
    # turning bay, both pedestrian edges and the original entrance stairs.
    d=s.begin('钟楼西侧·延伸广场及翼廊铺地',0,F)
    spec=s.begin('钟楼西侧·嵌带与排水',1,F)
    walk=[(-44.61,-35.271),(-41.91,-38.39),(-26.988,-38.39),(-26.988,-35.60),
        (10.306,-35.60)]
    walk.extend([arc(t,-.052)for t in np.linspace(.576,1.142,32)])
    walk.extend([(35.97,-64.89),(31.79,-66.62),(26.92,-65.28),(23.91,-61.14),
        (17.54,-53.584),(15.78,-51.625),(14.85,-50.767),(13.894,-50.295),
        (12.78,-49.926),(11.42,-49.648),(-39.98,-47.146),(-41.50,-46.77),(-42.907,-46.761),(-44.646,-44.98)])
    main=Polygon(walk)
    assert main.is_valid
    beds=planters(s,main)
    surface=main.difference(beds)
    d.prism(surface,.021,.081,426,PAVE)
    s.floor(surface,.081,F)
    # Match the main forecourt's original granite expansion strips. Slightly
    # different cycle along the curve where the radial grid takes over.
    for x in [-41.72,-35.11,-28.52,-21.974,-16.948,-11.18,-6.93,-2.70,1.53,5.76]:
        spec.cap(box(x-.082,-50.,x+.082,-35.72).intersection(surface),.0885,TRIM)
    for y in [-38.45,-42.81]:
        spec.cap(box(-44.58,y-.079,8.825,y+.079).intersection(surface),.093,TRIM)
    for x in [-41.72,-35.11,-28.52]:
        spec.rect(x-.093,-38.49,x+.093,-37.996,.090,TRIM)
    for delta in (2.78,4.42):
        shape=Polygon([arc(t,delta)for t in np.linspace(.577,1.142,33)]+[arc(t,delta+.127)for t in np.linspace(1.142,.577,33)])
        spec.cap(shape.intersection(surface),.097,TRIM)
    paving=s.mat('a8a29b','single',1.27,.795)
    for t in np.arange(T3+2*BAY,T3+7.865*BAY,BAY/2):
        shape=Polygon([arc(t,.061),arc(t,11.29),arc(t+.00172,11.29),arc(t+.00172,.061)])
        spec.cap(shape.intersection(surface),.091,paving)
    # Kerb-side trench drain along the return, crossing below the parapet.
    # Slender cast bars are restricted to the closest LOD.
    slot=s.mat('393939',rough=.87,metal=.33)
    iron=s.mat('767471','single',.42,.64,metal=.41)
    drain=s.begin('钟楼西侧·沟盖防滑格栅',2,F)
    spec.rect(-26.89,-36.64,9.424,-36.433,.0855,slot)
    for v in (-36.65,-36.472):
        spec.rect(-26.89,v,9.424,v+.039,.092,iron)
    for x in np.arange(-26.886,9.366,.079):
        drain.rect(x,-36.64,x+.036,-36.438,.095,iron)
    # Parking and through-carriageway are outside this strip.
    s.metrics['southCourt']={'paved_m2':round(surface.area,1),'bed_m2':round(beds.area,1)}

def build(s):
    bank(s)
    paving(s)
    arcade(s)
    tower(s)

def light(s,xyz,w=24.,radius=7.,rgb='#FFE0B8',kind='road',angle=144.):
    s.lights.append(dict(name='馆西下广场·%02d'%len(s.lights),pos=rnd(xyz,3),rgb=rgb,
        radius=radius,watts=w,day=0.,group=kind,normal=[0.,0.,-1.],cone=angle))
def arcade(s):
    # In the aerial the curved wing reads as a narrow, shaded loggia. Carry
    # the horizontal fascia round the edge without altering the interior.
    d=s.begin('图书馆翼楼·弧廊檐下',0,F)
    f=s.begin('图书馆翼楼·玻璃分格与筒灯',1,F)
    frame=s.mat('4b4c48',rough=.45,metal=.41)
    shade=s.mat('84776d','single',1.502,.75)
    warm=s.mat('ffefc9',rough=.26,glow=1.79)
    trim=s.mat('f0e3d1','single',1.55,.637)
    a=T3+1.571*BAY;b=T3+5.11*BAY
    ring(d,a,b,.067,.91,4.313,4.554,436,27,CAP)
    ring(d,a,b,.867,.93,4.304,4.369,shade,27)
    ring(d,a,b,.156,.862,4.274,4.334,shade,27)
    ring(d,a,b,.918,.948,4.522,4.594,trim,27)
    # Each existing window follows the chord, not the arc. Align all new
    # extrusions to the chord to prevent the tips vanishing into the glass.
    for j in [1,2,3,4]:
        t=T3+j*BAY
        t0=t+.09*BAY;t1=t+.93*BAY
        u,v=arc(t0,.144),arc(t1,.144)
        def on(frac,k=.023):
            return lerp(u[0],v[0],frac)-k*cos(t+.51*BAY),lerp(u[1],v[1],frac)-k*sin(t+.51*BAY)
        for w in [0.,.251,.50,.749,1.]:
            p=on(w)
            f.beam((*p,.304),(*p,3.542),.071,.076,frame)
        for z,th in [(.337,.057),(2.57,.081),(3.43,.049)]:
            f.beam((*on(.0),z),(*on(1.),z),.058,th,frame)
        if j<2:continue
        for m in [.276,.731]:
            t2=t+m*BAY
            x,y=arc(t2,.586)
            f.post(x,y,4.258,4.279,.104,STEEL,10)
            f.post(x,y,4.247,4.26,.083,warm,10)
        light(s,F.at(*arc(t+.512*BAY,1.069),4.145),23.,6.37,'#FFE0AF')
    # Lower forecourt lamps have the same neutral black posts as the main
    # library court. Hoods are shielded above the eye and aimed at the walk.
    for x in [-26.96,-11.32,1.275]:
        y=-46.346-.04912*x
        d.post(x,y,.33,.571,.143,STEEL,10)
        d.post(x,y,.55,4.37,.07,STEEL,10,.051)
        f.beam((x,y,4.12),(x,y+.697,4.301),.074,.083,STEEL)
        d.box(x,y+.753,4.317,.245,.594,.114,STEEL)
        f.box(x,y+.763,4.252,.201,.527,.036,warm)
        light(s,F.at(x,y+1.05,4.185),48.,10.17,'#FFE4C7')
    # Quieter wall washes illuminate feet, retaining stone and benches.
    for x in [-10.65,-2.79,5.127]:
        f.box(x,-35.99,1.02,.496,.103,.24,frame)
        f.box(x,-36.044,1.01,.421,.031,.086,warm)
        f.box(x,-36.061,1.088,.521,.173,.083,frame)
        light(s,F.at(x,-36.21,.993),5.4,3.09,'#FFE3AC')
def tower(s):
    # The report hall and clock are on the WGS-aligned section of the map,
    # not in the library's rotated coordinate system.
    W=Frame(0,0,0,4.45)
    d=s.begin('钟楼下·报告厅石裙与路肩',0,W)
    detail=s.begin('钟楼下·窗框与檐口',1,W)
    hedge=s.begin('钟楼下·桧柏树池',0,W,clipped=True)
    rng=random.Random(287);
    curb=s.mat('bcb1a3','single',1.13,.77)
    warm=s.mat('ffe6b5',rough=.32,glow=1.47)
    # Wrap around both sides of the lecture hall in front of the clock.
    # Openings for the service route remain on the existing stone apron.
    d.block(-155.23,111.38,.011,-154.57,134.08,.355,426,436)
    d.block(-155.25,111.237,.011,-131.76,111.82,.355,426,436)
    for side in (0,1):
        def pt(a,b,z):return (-154.66-b,122.92+a,z) if side==0 else (-143.31+a,111.82-b,z)
        span=10.82 if side==0 else 11.082
        for h,w,th,mat in [(4.38,.691,.246,436),(4.219,.631,.069,STEEL),(.315,.565,.073,TRIM),(2.69,.495,.054,STEEL)]:
            d.beam(pt(-span,w/2,h),pt(span,w/2,h),w,th,mat)
        for a in range(-8,10,4):
            x,y,_=pt(a,.422,0)
            detail.box(x,y,2.26,.078,.08,3.85,STEEL)
            x,y,_=pt(a,.53,0)
            detail.post(x,y,4.197,4.247,.147,STEEL,10)
            detail.post(x,y,4.186,4.199,.107,warm,10)
            if a%8==0:
                light(s,W.at(*pt(a,1.,4.114)),26.5,7.553)
    # Finish the tiny exposed grass pocket between the old stone path and
    # the return of the hall, and give the plane a proper recessed tree pit.
    apron=Polygon([(-158.91,141.3),(-152.08,141.14),(-150.48,138.04),(-148.45,134.01),(-155.16,134.01),(-155.43,111.79),
                   (-157.17,111.79),(-157.25,138.45)])
    d.prism(apron,.012,.073,426,PAVE)
    s.floor(apron,.073,W)
    # The curve leaves a narrow wedge at the joint with the squared wing.
    # Carry the plinth into that recess and keep the lower footway clear.
    d.block(-154.68,133.996,.028,-148.65,134.207,.351,426,CAP)
    inset=Polygon([(-154.282,134.237),(-148.989,134.237),(-150.574,137.103),
                   (-151.43,138.311),(-152.197,138.462),(-154.282,136.728)]).buffer(-.203).buffer(.203,quad_segs=4)
    rim(d,inset,.014,.246,.328,curb)
    s.block(inset,.015,.653,W)
    trim(hedge,-154.095,134.426,-150.199,135.992,.316,.527,540,491,rounded=.402)
    foliage=random.Random(1237)
    for a in range(52):
        x=foliage.uniform(-154.124,-149.334);y=foliage.uniform(134.58,138.23)
        if inset.exterior.distance(Point(x,y))<.165 or not inset.contains(Point(x,y)):continue
        kind=foliage.choice(['细叶黄杨','花丛','低灌']) if y>135.7 else '红叶丛'
        s.add(kind,*W.at(x,y,.308),foliage.random()*TAU,foliage.uniform(.622,.998))
    # Dark vertical junipers visible at the foot of the stone fins. Mix
    # heights to soften the line; never project crowns into the service road.
    def bed(x0,y0,x1,y1,trees):
        shape=roundrect(x0,y0,x1,y1,.329)
        rim(d,shape,.014,.173,.257,curb)
        s.block(shape,.016,.595,W)
        strip=x1-x0<y1-y0
        trim(hedge,x0+.177,y0+.176,x1-.177,y1-.176,.255,.421,len(trees)*173,491,rounded=.195)
        for i,(x,y,H) in enumerate(trees):
            a=rng.random()*TAU
            s.add('桧柏',*W.at(x,y,.183),a,(.51+H*.17,.444+H*.15,H))
            s.wall((x-.03,y),(x+.03,y),.259,0.,4.19)
            for j in (-1,1):
                u,v=(x+j*.518,y+rng.uniform(-.49,.48)) if strip else (x+rng.uniform(-.43,.48),y+.421*j)
                s.add(rng.choice(['低灌','细叶黄杨']),*W.at(u,v,.207),rng.random()*TAU,rng.uniform(.416,.652))
    bed(-157.83,114.13,-155.71,121.74, [(-156.68,115.23,.58),(-156.75,116.96,.82),(-156.81,118.78,.655),(-156.67,120.54,.732)])
    bed(-157.81,124.8,-155.73,134.71,[(-156.84,125.851,.581),(-156.79,127.86,.722),(-156.71,129.43,.635),(-156.69,131.342,.824),(-156.763,133.49,.562)])
    bed(-153.64,108.92,-145.71,110.95,[(-152.43,109.97,.66),(-150.71,109.87,.573),(-148.68,109.917,.733),(-146.68,109.902,.56)])
    bed(-141.65,108.96,-132.21,110.93,[(-140.392,109.999,.715),(-138.69,109.946,.599),(-136.54,109.935,.79),(-134.618,109.857,.653),(-133.268,109.994,.566)])
    # Existing trees between the turn and the tower are left in place.
    for x,y,theta in [(-160.84,137.84,0),(-150.9,106.10,.06),(-144.21,105.01,.05),(-135.80,103.11,-.04)]:
        edge=roundrect(x-.895,y-.893,x+.895,y+.893,.163)
        rim(d,edge,.012,.121,.185,curb)
        for i in range(18):
            a=i*TAU/18
            s.add('树池麦冬',*W.at(x+.595*cos(a),y+.595*sin(a),.189),rng.random()*TAU,rng.uniform(.242,.417))
        s.floor(edge,.187,W)
