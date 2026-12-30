"""Buxian Hill. Retain V59's field paths, waterside and Tonggong Pavilion.
This is a visual landscape estimate, not surveyed elevations. No DEM change
reaches the creek or either road. Existing grid is in SW/NE triangles.
"""
import random
from math import pi,sin,cos,hypot,sqrt
from scipy.spatial import ConvexHull
from scene import *
MARK=Frame(-202.73,-372.37,-2.149)
RIDGE=(-232,-472,-152,-360)
TRAIL=[(-210.91,-370.08),(-207.86,-371.19),(-205.87,-373.08),(-205.12,-377.06),
       (-204.53,-382.12),(-201.82,-387.2),(-199.28,-393.75),(-195.84,-398.88),
       (-193.09,-401.61),(-190.21,-406.81),(-187.74,-409.63),(-187.,-411.4)]
def soft(pts,n=2):
    a=np.array(pts)
    for _ in range(n):
        p,q=a[:-1],a[1:]
        a=np.vstack([a[0],np.stack([p*.75+q*.25,p*.25+q*.75],axis=1).reshape((-1,2)),a[-1]])
    return a.tolist()
def grade(s):
    # Added height in centimetres north to south, x=-224,-216,...,-160.
    # Twin shoulder and gently flattened saddle. Pad under the eaves is kept
    # rigid so the table, footings, brass plaques and five risers stay level.
    profile=[
        [ 0,  0,  0,  0,  0,  0,  0,  0,  0], # -368
        [ 0,  4, 13, 14,  8, 10,  0,  0,  0],
        [ 5, 15, 40, 62, 45, 36, 15,  5,  0],
        [ 8, 46,110,123, 99, 70, 21, 10,  0],
        [ 7, 46,145,205,182,129, 65, 12,  0],
        [ 3, 29,176,305,292,230,108, 24,  0],
        [ 2, 22,166,347,395,370,180, 62,  0],
        [ 1, 21,186,379,454,454,265, 85,  0], # -424
        [ 0, 12,161,348,454,454,242, 61,  0],
        [ 0,  6,117,279,355,348,183, 48,  0],
        [ 0,  0, 68,169,215,231,125, 40,  0],
        [ 0,  0, 35, 62, 92,104, 61, 14,  0],
        [ 0,  0,  4, 10,  8,  8,  2,  0,  0], # -464
    ]
    xx,yy=s.terrain['origin']
    for j,row in enumerate(profile):
        for i,h in enumerate(row):
            y=-368-j*8;x=-224+i*8
            s.grid[int((y-yy)/8),int((x-xx)/8)]+=h*.01
    peak=7.999
    # Calibrate a flat 8 x 8 m plateau, large enough to contain the pavilion.
    for x in (-192,-184):
        for y in (-432,-424):
            s.grid[int((y-yy)/8),int((x-xx)/8)]=peak
    for m in s.meshes(bounds=RIDGE):
        if m.name in ('不显山·题名石','不显山·岩脉'):continue
        inside=m.bbox(RIDGE)
        if not inside.any():continue
        x,y,z=m.p.T
        rise=s.delta(x,y)
        used=np.abs(rise)>.00001
        if not used.any():continue
        if not m.name.startswith(('校地与草坪','绿地·南北组团','不显山·','同功亭·','步行·')):
            raise RuntimeError('Inspect unexpected hill mesh '+m.name)
        s.edit(m)['grade']=ranges(used)
        if m.name=='不显山·散铺与分缝':
            # Superseded marker mosaic and the old thin transverse dashes.
            # Keep the grey stone arc fragments along the pavilion garden.
            s.remove(m,m.mask((y>-413)|(m.site==2282)))
        if m.name=='不显山·林下支路与压边':
            s.tint(m,2325,s.mat('958a76','walk',1.52,.82))
            s.tint(m,2324,s.mat('837968','single',1.23,.81))
        if m.name=='步行·园路与人行道':
            ids=inside&(x<-167)&(y<-373)
            # A slate shoulder on the park side. Do not retint the entire campus.
            s.material(m,ids,s.mat('999583','pavers',2.25,.8))
    total=0
    for name,inst in s.inst.items():
        x,y=inst[:,:2].T
        moved=(x>-232)&(x<-152)&(y>-472)&(y<-360)
        if moved.any() and np.any(s.delta(x[moved].astype(float),y[moved].astype(float))):
            total+=np.count_nonzero(moved)
            s.instances[name]
    peakXY=(-187.,-427.)
    heights=[[round(float(s.height(*p)),3),round(float(s.height(*p,s.original)),3)] for p in (TRAIL[0],TRAIL[4],TRAIL[8],peakXY,(-187.,-459.))]
    s.metrics['buxian']=dict(graded=heights,nearInstances=int(total),peak=peakXY)
def meadow(s):
    # Higher albedo mature plumes at the east of the boulder. Loose rachis
    # clusters with many tapered side stems, not a solid cone.
    r=random.Random(94267);u=r.uniform
    for nm in ['不显山·蒲苇']:
        s.discard(nm,range(len(s.inst[nm])))
    d=s.begin('不显山·芒穗和弧叶',2,MARK)
    leaf=[s.mat(c,rough=.81)for c in ('4a662f','46582f','697339','626d35','8e874e')]
    fluff=[s.mat(c,rough=.83,glow=.044)for c in ('c9a360','f7d678','d4b173','d2a564','ebd095','f1d9a0')]
    for a,b,h,count in [(.859,.047,1.29,21),(1.147,.17,1.09,11),(.48,.42,1.03,8),(-1.19,.89,.715,6),(-1.76,2.18,.86,7)]:
        ground=float(s.height(*MARK.xy(a,b)))+(.055 if abs(a)<1.2 and b<.48 else -.02)
        for j in range(43 if count>10 else 27):
            A=u(0,TAU);cs=cos(A);sn=sin(A);L=h*u(.51,1.24);out=u(.12,.58)
            centre=(a+cs*u(.04,.12),b+sn*u(.04,.12))
            w=u(.008,.023);v=u(.16,.57)
            def blade(t,k):
                dist=out*h*t**1.36
                dx=sn*k*w*(1.-t**3);dy=-cs*k*w*(1.-t**3)
                return centre[0]+cs*dist+dx,centre[1]+sn*dist+dy,ground+L*(t-v*t**3)
            lm=r.choice(leaf)
            for i in range(6):
                t=i/6
                d.face([blade(t,-1),blade(t,1),blade(t+1/6,1),blade(t+1/6,-1)],lm)
        for j in range(count):
            ang=u(0,TAU);dx,dy=cos(ang),sin(ang);a0=a+u(-.145,.123);b0=b+u(-.134,.162)
            drift=u(.10,.395)*h;H=h*u(1.145,1.517);seed=u(.32,.46)
            def stem(t):return np.array([a0+dx*drift*t**1.88,b0+dy*drift*t**1.88,ground+H*t])
            for k in range(5):
                p=stem(k*.193);q=stem((k+1)*.193);w=np.array([.0043,.0022,0])
                d.face([p-w,p+w,q+w,q-w],leaf[4] if k<3 else fluff[2])
            for k in range(47):
                t=k/47;source=stem(1-seed*(1-t))
                g=k*2.39996;w=u(.008,.015)*h
                across=np.array([cos(g),sin(g),0.])
                L=h*u(.058,.124)*(1.14-.5*t)
                reach=u(.026,.078)*h*(1-t**2)**.66
                off=np.array([-sin(g),cos(g),0.])*w
                tip=source+across*reach+[dx*.033*h,dy*.033*h,L]
                mid=source*.51+tip*.49+across*.005
                dm=r.choice(fluff)
                d.face([source,mid+off,tip,mid-off],dm)
    # Broad, loosely spaced daisies along the shoulder visible from the name stone.
    for j in range(41):
        a,b=(u(-3.91,4.28),u(.81,2.59))
        x,y=MARK.xy(a,b)
        if LineString(TRAIL).distance(Point(x,y))<1.55 or x>-197 or y>-367.46:continue
        s.add('不显山·黄花',x,y,s.height(x,y)+.016,u(0,TAU),u(.61,1.048))
    for j in range(34):
        x,y=MARK.xy(u(.83,3.62),u(.44,2.9))
        if LineString(TRAIL).distance(Point(x,y))<1.51:continue
        s.add(r.choice(['野草','林下草','沿阶草','狗尾草']),x,y,s.height(x,y),u(0,TAU),u(.48,1.06))

def marker(s):
    f=MARK;h=float(s.height(f.x,f.y))
    red=s.mat('de321e',rough=.73,glow=.05)
    umber=s.mat('6e2118',rough=.83)
    stone=s.mat('dba377','single',1.19,.9,kind=15,tag=-.67)
    d=s.begin('不显山·砂岩题石',0,f);d.smooth=True
    words=s.begin('不显山·朱砂原题',1,f)
    for m in s.meshes('^不显山·(岩脉|题名石)$'):
        s.remove(m,np.ones(len(m.tri),dtype=bool))
        if m.name.endswith('题名石'):
            # Retain the Kai lettering from this map. Move the inscription to
            # the prepared plane on the denser stone and give it a rebated edge.
            x,y,z=f.local3(m.p)
            z-=s.height(*m.p.T[:2],s.original)
            for ix in m.tri[m.mask(m.site==2332)]:
                p=[(x[i]*1.268-.009,-.296+(y[i]+.294)*.934,h+.826+(z[i]-.801)*1.15)for i in ix]
                words.face(p,red if y[ix].max()<-.289 else umber)
    # An asymmetric, lightly pecked rock with a broad dressed centre, rounded
    # weathering at the shoulders and fine conchoidal fractures near its crest.
    silhouette=[(-.527,.035),(-.542,.13),(-.515,.285),(-.490,.485),(-.475,.673),(-.495,.725),
          (-.486,.89),(-.478,.978),(-.437,1.14),(-.376,1.212),(-.344,1.277),(-.314,1.295),
          (-.242,1.378),(-.161,1.403),(-.108,1.449),(-.002,1.49),(.084,1.533),(.153,1.529),
          (.225,1.505),(.277,1.464),(.318,1.386),(.38,1.25),(.42,1.202),(.451,1.075),
          (.472,1.058),(.492,.884),(.488,.774),(.523,.613),(.548,.494),(.543,.26),(.566,.124),(.535,.01),
          (.321,-.044),(.195,-.048),(-.09,-.052),(-.34,-.05)]
    rng=random.Random(513);u=rng.uniform
    outline=Polygon(silhouette).buffer(.006,quad_segs=1)
    # Continuous envelope. The flat inner face allows the original red lettering
    # to be checked at walking distance without floating strokes or Z fighting.
    outline=orient(outline,1)
    pts=np.array(outline.exterior.coords)[:-1]
    def row(scaleValue,depth,rough,shift=0):
        ring=[]
        for x,z in pts:
            X=x*scaleValue+shift+u(-.01,.01)*rough
            Z=(z-.756)*scaleValue+.756+u(-.033,.033)*rough
            Y=depth+u(-.037,.037)*rough+.02*rough*sin(23*x+9*z)
            ring.append((X,Y,h+Z))
        return ring
    rows=[row(.40,.275,.56,-.065),row(.77,.253,1.,-.068),row(.94,.18,.86,-.022),
          row(.989,.088,.86),row(1,-.056,.75),row(.968,-.158,.8),row(.907,-.214,.89),
          row(.872,-.235,.72),row(.805,-.254,.62),row(.755,-.272,.379),
          row(.69,-.281,.21),row(.636,-.288,.018)]
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for k in range(len(a)):
            d.face([a[k-1],a[k],b[k],b[k-1]],stone)
    for ret,R,z0 in [(True,rows[0],.31),(False,rows[-1],-.288)]:
        for j in range(len(R)):
            a,b=R[j-1],R[j]
            d.face([b,a,(.013,z0,h+.777)] if ret else [a,b,(.013,z0,h+.777)],stone)
    s.metrics['marker']=[f.x,f.y,round(h,4)]
    # Close the thin lawn sliver that used to cut across the junction
    # between the title stone, the lay-by and the fork.
    wedge=Polygon(f.outline([(-.648,-1.261),(-.655,-3.931),(.14,-4.723),
        (1.414,-4.889),(2.30,-2.258),(1.273,-.764)]))
    pad=s.begin('不显山·题石前坪',1)
    hillTiles(pad,wedge,.084,s.mat('a19682','walk',1.31,.81))
    pad.sides(wedge,lambda a,b:s.height(a,b)-.012,lambda a,b:s.height(a,b)+.084,2324)
    s.floor(wedge,.084)
    # A small fan of actual broken flagstones with shadowed joints.
    from shapely import voronoi_polygons
    from shapely.geometry import MultiPoint
    rng=random.Random(1920)
    ps=MultiPoint([(rng.uniform(-1.74,1.74),rng.uniform(-1.5,.8)) for _ in range(66)])
    fan=scale_oval(0,-.32,1.794,1.183)
    d=s.begin('不显山·题石碎拼',1,f)
    rock=[s.mat(c,'single',1.16,.82)for c in ('b7ae98','c0b59d','ada392','9c9583','c6baa3','afa790')]
    for cell in voronoi_polygons(ps).geoms:
        part=cell.intersection(fan).buffer(-.008,quad_segs=1)
        if part.area<.009:continue
        h2=rng.uniform(.096,.103)
        d.prism(part,lambda a,b:float(s.height(*f.xy(a,b)))+.063,lambda a,b:float(s.height(*f.xy(a,b)))+h2,rock[3],rng.choice(rock))
def scale_oval(x,y,rx,ry):
    return Polygon([(x+rx*cos(a*TAU/32),y+ry*sin(a*TAU/32))for a in range(32)])

def build(s):
    grade(s)
    marker(s)
    meadow(s)
    flags(s)
    woodland(s)
    flower_proxy(s)

# The loop consists of the separate shaded approach and a straighter
# through-route. Keep the junctions open to bikes and pedestrians.
DIRECT=[(-200.,-342.),(-192.,-381.),(-187.,-411.4),(-187.,-444.5),(-187.,-460.),(-186.,-469.)]
FRAGMENTS=[[(-197.33,-425.85),(-196.47,-423.71),(-194.61,-421.42),(-192.2,-420.13),(-189.11,-419.43)],
           [(-176.88,-428.09),(-176.32,-430.17),(-176.42,-432.06),(-177.61,-435.28),(-179.04,-436.32)]]

def hillTiles(d,shape,offset,m):
    # Cut across every DEM diagonal BEFORE triangulating, even on small slabs,
    # to avoid hanging corners where the curvature changes at convex shoulders.
    x0,y0,x1,y1=shape.bounds
    for x in range(math.floor(x0/8)*8,math.ceil(x1/8)*8,8):
        for y in range(math.floor(y0/8)*8,math.ceil(y1/8)*8,8):
            p=(x,y);q=(x+8,y+8)
            for a in [(x+8,y),(x,y+8)]:
                part=shape.intersection(Polygon([p,a,q]))
                if part.area>1.e-6:d.cap(part,lambda x,y:d.s.height(x,y)+offset,m)

def flags(s):
    # Locally sawn stone paving, with slightly staggered joints. The path's
    # original walkable surface is retained as the mortar bed.
    draw=s.begin('不显山·石板与转角',1)
    stones=[s.mat(c,'single',1.21,.9)for c in ('b4ac9e','b8aea1','ada491','bdb3a1','b7ac96','b6ab9a')]
    dark=[s.mat(c,'single',.91,.83)for c in ('837f72','8a867a','888377')]
    r=random.Random(23941)
    def pave(line,width,ds,probable,noGo=None):
        n=round(line.length/ds)
        step=line.length/n
        def cross(k):
            z=k*step
            u=line.interpolate(max(z-.22,0));v=line.interpolate(min(z+.22,line.length))
            p=np.array(line.interpolate(z).coords[0])
            w=np.array([u.y-v.y,v.x-u.x])
            return p,w/np.linalg.norm(w)
        for k in range(n):
            p,w=cross(k);q,t=cross(k+1)
            cut=(r.uniform(-.138,.15)+(.273 if k%2 else -.273))*width
            endpts=[-width,-width+.15,cut,width-.15,width]
            for i,(a,b) in enumerate(zip(endpts,endpts[1:])):
                g=Polygon([p+w*a,p+w*b,q+t*b,q+t*a])
                if not g.is_valid:g=g.buffer(0)
                g=g.buffer(-.0068,join_style=2)
                if noGo is not None:g=g.difference(noGo)
                if g.area<.006:continue
                hillTiles(draw,g,.0895 if i in (1,2) else .087,r.choice(probable if i in (1,2) else dark))
    curved=LineString(soft(TRAIL))
    straight=LineString([(-187.,-411.4),(-187.,-422.08)])
    pave(curved,.944,.684,stones,Point(MARK.x,MARK.y).buffer(1.39))
    pave(straight,1.197,.712,stones,curved.buffer(.965,cap_style=2))
    pave(LineString([(-187.,-431.92),(-187.,-444.5)]),1.197,.712,stones)
    d=s.begin('同功亭·收坡毛石',1)
    for side in (-1,1):
        # Close the two exposed ends of the existing raised grassy bank.
        for q in (-1,1):
            y=-427.+q*4.43
            for a in np.linspace(2.762,4.526,6)[:-1]:
                b=a+1.764/5
                def edgePos(w,top):
                    x=-187.+side*w
                    return x,y,s.height(x,y)-.013+(max(0.,1.-(w-2.76)/1.769)**1.65*.288 if top else -.045)
                pts=[edgePos(a,False),edgePos(b,False),edgePos(b,True),edgePos(a,True)]
                d.face(pts if side*q<0 else pts[::-1],2355)

def woodland(s):
    r=random.Random(908894)
    u=r.uniform
    branch=LineString(soft(TRAIL))
    keepout=unary_union([branch.buffer(1.19),LineString(DIRECT).buffer(1.41),
                         box(-190.18,-432.11,-183.82,-421.89),Point(MARK.x,MARK.y).buffer(2.06),
                         *[LineString(soft(a)).buffer(.54) for a in FRAGMENTS]])
    def clear(x,y,dist):
        return keepout.distance(Point(x,y))>dist and (y>-433.7 or x>-213.)
    trees=['香樟','栾树','青榆','林冠','枫香','水杉','雪松','青松','桧柏','银杏','梧桐','红叶杨']
    exist=[(float(x),float(y))for k in trees if k in s.inst for x,y in s.inst[k][:,:2] if -221.<x<-160. and -470.<y<-366.]
    planted=[]
    for x,y,name,scale in [(-189.83,-437.9,'香樟',1.04),(-184.18,-437.36,'青榆',.928),
            (-184.55,-441.51,'栾树',.82),(-192.09,-441.86,'银杏',.94),(-184.05,-453.3,'林冠',1.1),
            (-193.85,-447.47,'林冠',1.1),(-198.49,-438.06,'水杉',1.14),(-199.6,-433.21,'香樟',.83),
            (-183.72,-411.69,'青榆',.827),(-178.55,-416.15,'栾树',.79),
            (-195.56,-405.71,'枫香',.78),(-198.94,-403.38,'青榆',.85),
            (-187.04,-399.36,'香樟',1.07),(-183.12,-395.86,'栾树',.66),(-189.93,-389.43,'水杉',1.03),
            (-204.32,-388.78,'栾树',.79),(-208.71,-392.03,'林冠',1.04),(-209.3,-384.94,'青榆',.98),
            (-200.30,-381.24,'银杏',.85),(-190.33,-381.52,'青榆',.83),
            (-207.63,-378.65,'香樟',.92),(-210.31,-401.73,'林冠',1.),(-204.84,-410.98,'枫香',.85),
            (-198.45,-424.26,'栾树',.72),(-198.86,-396.83,'银杏',.63),
            (-172.76,-424.8,'青榆',1.04),(-193.,-420.87,'水杉',.854),
            (-197.59,-412.33,'林冠',1.08),(-203.63,-415.05,'青榆',.822)]:
        if not clear(x,y,.793) or any(hypot(x-a,y-b)<2.72 for a,b in exist):continue
        exist.append((x,y));planted.append([x,y])
        s.add(name,x,y,s.height(x,y)-.059,u(0,TAU),(scale,scale,scale*u(1.,1.125)))
        s.wall((x-.02,y),(x+.02,y),.342*scale,-.03,3.88)
    s.metrics['buxian']['trunks']=planted

    # Clustered woodland underplanting with low open clearings between groups.
    # Avoid puddles of colour made of individual perfectly spaced spheres.
    d=s.begin('不显山·林下叠石',1);d.smooth=True
    moss=[s.mat(c,'single',.76,.93,kind=13)for c in ('827d6a','918976','767968','91816e','9e9682','887e72')]
    piles=[]
    def stone(x,y,h,a):
        rx=h*u(.98,1.45);ry=h*u(.65,1.1);angle=a+u(-.43,.43)
        if not clear(x,y,max(rx,ry)*.928):return
        center=np.array([x,y,s.height(x,y)-h*.118])
        pts=[]
        for dz,rr,n,phi in [(1.135,.376,5,.26),(.725,.86,8,.16),(.126,1,9,.41),(-.5,.79,5,.2)]:
            for j in range(n):
                A=j/n*TAU+phi+u(-.143,.143);slope=cos(A)*.145
                X=cos(A)*rx*rr*u(.78,1.04)+.134*rx*dz;Y=sin(A)*ry*rr*u(.86,1.09)
                pts.append(center+[X*cos(angle)-Y*sin(angle),X*sin(angle)+Y*cos(angle),h*(dz+u(-.108,.108)+slope)])
        pts=np.asarray(pts);M=r.choice(moss)
        for i,j,k in ConvexHull(pts).simplices:
            A,B,C=pts[[i,j,k]]
            if max(A[2],B[2],C[2])<center[2]-h*.15:continue
            if np.dot(np.cross(B-A,C-A),A-center)<0:B,C=C,B
            d.face((A,B,C),M)
        if h>.358:
            s.wall((x-.48*rx*cos(angle),y-.48*rx*sin(angle)),(x+.48*rx*cos(angle),y+.48*rx*sin(angle)),1.52*ry,-.05,h+.04)
    for x,y,rx,ry in [(-208.03,-376.97,1.57,1.52),(-202.24,-381.86,1.62,2.64),
        (-205.26,-387.81,2.4,1.53),(-196.13,-392.43,1.24,2.25),(-201.62,-398.11,2.08,2.84),
        (-193.8,-404.83,1.82,1.65),(-198.67,-408.42,3.42,2.99),(-185.38,-406.91,2.72,2.65),
        (-190.21,-412.55,1.21,2.32),(-182.3,-415.,1.76,2.63),(-185.04,-420.,1.27,1.84),
        (-198.69,-427.54,3.3,2.26),(-202.6,-419.47,2.94,2.26),(-191.6,-428.74,1.16,1.86),
        (-182.4,-434.83,1.83,2.29),(-189.64,-435.03,1.37,2.52),(-192.43,-442.08,3.24,2.82),
        (-196.31,-421.05,2.41,1.34),(-176.48,-423.93,3.3,2.86),(-180.,-442.,3.7,1.93),
        (-208.6,-402.64,2.68,3.17),(-186.75,-396.39,3.1,2.31),(-211.78,-394.19,1.99,2.86)]:
        n=r.choice(['低灌','低灌','细叶黄杨','花丛','细叶黄杨'])
        for i in range(12):
            a=u(0,TAU);rr=u(.21,1.02);X=x+rx*rr*cos(a);Y=y+ry*rr*sin(a)
            H=u(.42,.98)*(.92 if i>4 else 1.12)
            if not clear(X,Y,.75*H):continue
            s.add(n if i<7 else r.choice(['低灌','细叶黄杨','林下草']),X,Y,s.height(X,Y)-.068,a,(H*1.19,H,H*u(.61,1.13)))
        for j in range(19):
            a=u(0,TAU);rr=u(.81,1.29);X=x+rx*rr*cos(a);Y=y+ry*rr*sin(a)
            if not clear(X,Y,.13):continue
            s.add(r.choice(['野草','狗尾草','沿阶草','树池麦冬','林下草']),X,Y,s.height(X,Y)+.009,a,u(.26,.648))
        if r.random()<.76:piles.append((x,y))
    for x,y in [*piles,(-189.72,-418.46),(-198.97,-402.98),(-204.19,-385.32),(-184.18,-421.83),(-189.99,-420.74),(-183.53,-424.68)]:
        g=r.choice([0,.54,1.46,2.7])
        for k in range(r.randint(3,7)):
            a=u(0,TAU);d0=.416*k
            stone(x+d0*cos(a),y+d0*sin(a),u(.376,.74)/(1+.25*k),g)
    # Plumes give way to yellow flower meadows before reaching the taller trees.
    for X,Y,rx,ry,k in [(-201.5,-375.5,1.46,2.33,19),(-199.53,-379.91,3.33,2.16,19),(-196.13,-386.82,2.68,1.62,16),
                  (-208.56,-379.79,1.44,2.44,16),(-210.5,-383.63,2.83,1.61,15),(-208.28,-391.98,2.78,2.983,12)]:
        for j in range(k):
            ang=u(0,TAU);x=X+rx*cos(ang)*u(.21,1.27);y=Y+ry*sin(ang)*u(.18,1.17)
            if not clear(x,y,.42):continue
            s.add('不显山·黄花',x,y,s.height(x,y)-.017,ang,u(.44,.95))


def flower_proxy(s):
    """One pentagon per corolla (same XYZ as the 24 full-detailed centres)."""
    name='不显山·黄花'
    src=Source(*s.groups[s.protos[name]['id']])
    heads=src.p[src.site==2339].reshape(-1,3,3).mean(axis=1)
    stalks=src.p[src.site==2334].reshape(-1,6,3)
    assert len(heads)==len(stalks)==24
    far=s.begin('不显山·黄花远景')
    far.proxy=name
    petals=[s.mat(c,rough=.83,glow=.052) for c in ['e0a331','f4bf46','e89d2b','ecad31']]
    for i,(center,stem) in enumerate(zip(heads,stalks)):
        a,b=stem[[0,1,4]].mean(axis=0),stem[[2,3,5]].mean(axis=0)
        assert np.linalg.norm(center-b)<.017
        dx,dy=-(b-a)[1],(b-a)[0]
        edge=np.array([dx,dy,0.])*.0062/max(.0001,hypot(dx,dy))
        far.face([a-edge,a+edge,b],2334)
        def leaf(j):
            t=j*TAU/5.+i*2.39996
            return center+[cos(t)*.037,sin(t)*.037,-.008+sin(t+i)*.0065]
        far.face([leaf(j) for j in range(5)],petals[i%4])
    assert len(far.index)==24*4*3
