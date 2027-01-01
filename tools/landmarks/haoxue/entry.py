"""Ground level: porch, service steps, planting beds and passable arcade."""
from scene import Polygon,box,rnd
from .skin import F,WEST,NORTH,Elevation,sheet,transom,vent

def doors(a,x,z,n=4):
    m,d,c=a.m,a.shell,a.close
    w=n*1.081
    d.block(x-w/2-.159,-.182,z-.044,x+w/2+.159,.008,z+3.361,m.silver)
    for j in range(n):
        l=x-w/2+w*j/n;r=l+w/n
        sheet(d,l+.032,r-.032,-.191,z+.091,z+2.616,m.glass[1+j%2])
        sheet(d,l+.022,r-.022,-.191,z+2.674,z+3.254,m.glass[3])
        transom(a.trim,m.frit,l,r,-.201,z+1.269,.088)
        transom(c,m.light,l,r,-.205,z+1.321,.012)
        h=l+.152 if j%2 else r-.152
        c.box(h,-.288,z+1.414,.033,.037,1.114,m.silver)
        for k in (-.429,.429):c.box(h,-.236,z+1.414+k,.032,.111,.032,m.steel)
    d.box(x,-.782,z+3.412,w+1.131,1.717,.114,m.side,m.silver)
    a.trim.box(x,-1.664,z+3.385,w+1.186,.071,.102,m.steel)
    for h in (-1,1):
        a.trim.beam((x+h*w*.434,-.046,z+3.979),(x+h*w*.434,-1.502,z+3.463),.03,.033,m.steel)
    a.trim.box(x,-.753,z+3.34,w*.742,.079,.047,m.lightbar)

def fence(a,x0,x1,y,z,h=1.04):
    m,d,b=a.m,a.shell,a.trim
    d.box((x0+x1)/2,y,z+h,x1-x0+.08,.081,.079,m.light)
    d.box((x0+x1)/2,y,z+.146,x1-x0,.071,.069,m.side)
    n=round((x1-x0)/.126)
    for j in range(n+1):
        x=x0+(x1-x0)*j/n
        if j%13==0 or j==n:d.box(x,y,z+.504*h,.074,.094,h,m.enamel)
        else:b.box(x,y,z+h*.545,.039,.063,h*.875,m.light)

def vestibule(a):
    m,d,s=a.m,a.shell,a.s
    a.at(266,348,WEST)
    # Existing floors 3025-3030 in V59 define the stair and landing.
    slabs=(-5.24,-4.89,-4.55,-4.205,-3.86,-3.52,0.)
    for j,h in enumerate((.23,.38,.53,.68,.83,.83)):
        y,back=slabs[j:j+2]
        d.block(-10.46,y,.006,10.46,back,h,m.ash,m.stone)
        if j<5:
            a.trim.box(0,y+.037,h+.005,20.92,.08,.011,m.side)
            a.close.box(0,y+.054,h+.012,20.86,.023,.005,m.steel)
    for k in (-1,1):
        x=k*10.46
        d.block(x-.134,-5.23,0,x+.134,.017,1.01,m.stone,m.light)
        d.box(x,-2.64,1.17,.21,5.247,.294,m.side)
        d.box(x,-2.648,1.333,.196,5.239,.052,m.white)
        a.trim.beam((x,-5.12,1.35),(x,-3.636,1.79),.05,.058,m.steel)
        a.trim.box(x,-1.858,1.79,.06,3.548,.064,m.silver)
        for yy in (-3.637,-.259):a.trim.box(x,yy,1.558,.047,.053,.446,m.silver)
    for l,r in ((-10.32,-3.26),(3.26,10.32)):
        fence(a,l,r,-3.772,.838,1.29)
        s.wall((l,-3.772),(r,-3.772),.082,.812,2.126,a.f)
    doors(a,.0,.83)
    # Smaller glazed door in the north service elevation and its three steps.
    a.at(287.94,364,NORTH)
    for j in range(3):
        y=-2.528+.366*j
        high=.261+.153*j
        d.block(-3.116,y,.012,3.116,-.035,high,m.ash,m.stone)
        s.floor(box(-3.116,y,3.116,-.041),high,a.f)
    doors(a,0,.567)
    for k in (-1,1):
        x=k*3.205
        d.box(x,-1.27,.381,.213,2.533,.631,m.stone)
        s.wall((x,-2.509),(x,0),.195,.03,.694,a.f)
        fence(a,x-.036,x+.036,-.247,.566)
        a.trim.box(x,-1.135,1.471,.048,1.796,.053,m.steel)
        a.trim.box(x,-1.978,1.052,.051,.052,.881,m.steel)
    # Glazed lobby to the south, with a folded red portal, set inside the
    # shade of the gallery. It never closes the central east-west walkway.
    a.at(262.52,310,NORTH)
    doors(a,-7.37,.137,6)
    for x in (-11.60,-3.12):
        d.block(x-.323,-1.507,.071,x+.323,.038,7.28,m.ceramic[1])
        s.block(box(x-.323,-1.507,x+.323,.038),0,7.28,a.f)
    d.block(-11.923,-1.509,6.631,-2.797,.058,7.387,m.ceramic[1])
    for j in range(37):
        x=-23.91+j*.307
        d.box(x,-.359,4.861,.12,.557,9.483,m.ceramic[2])
    s.block(box(-24,-.634,-12.80,.01),0,9.54,a.f)

def bollard(a,x,v):
    d,m=a.trim,a.m
    d.box(x,v,.152,.37,.37,.076,m.gasket)
    for j in range(5):
        d.post(x,v,.187+j*.117,.304+j*.117,.129-j*.012,m.black if j%2==0 else a.yellow,9,.117-j*.012)
    d.post(x,v,.769,.79,.082,m.frame,10)

def ground(a):
    a.at(0,0)
    d,m,s=a.shell,a.m,a.s
    # Existing ground paths converge at v=320 and 348. Joining them with a
    # single paved apron keeps the gap beneath both bridges uninterrupted.
    apron=Polygon([(248,311),(254.24,311),(254.24,251.86),(262.51,251.86),
        (262.51,310),(283.7,310),(283.7,332),(266,332),(266,364),
        (336.04,364),(336.04,369.72),(248,369.72)])
    beds=[
        (250.24,313.42,254.83,317.05),
        (250.11,324.71,255.43,334.16),
        (249.76,339.2,255.21,345.01),
        (250.69,351.13,256.41,366.11),
        (260.24,359.85,265.35,362.54),
        (267.54,364.21,282.81,366.34),
        (293.4,364.16,331.45,366.24)]
    for x0,v0,x1,v1 in beds:
        border=box(x0+.56,v0+.56,x1-.56,v1-.56).buffer(.56,quad_segs=4)
        inner=border.buffer(-.157)
        apron=apron.difference(inner)
        d.prism(border.difference(inner),-.039,.253,m.ash,m.stone)
        d.cap(inner,.159,a.green)
        s.floor(border,.166,F)
        dx,dy=x1-x0,v1-v0
        n=round(max(dx,dy)/1.093)
        for j in range(n):
            q=(j+.5)/n
            u=x0+.65 if dx<dy else x0+dx*q
            v=v0+dy*q if dx<dy else v0+.64
            s.add('细叶黄杨',*F.at(u,v,.155),j*2.17,(.79+.04*(j%3),.772,.472+.041*(j%5)))
    # Move the small flower group out of the former verge into the new bed.
    for i in range(3419,3423):
        x,y,_,yaw,sx,sy,sz,variant=map(float,s.inst['花丛'][i])
        u,v=F.local(x,y)
        assert 248<u<252 and 358<v<361
        s.discard('花丛',[i])
        s.add('花丛',*F.at(251.71+(i%2)*1.4,363.52+(i%3)*.58,.17),yaw,(sx,sy,sz),variant)
    # Keep original trunk and collision centres. The canopy along the avenue
    # reaches the lower gallery band in the completed building's street view.
    for i,r in enumerate((1.15,1.23,1.18,1.31,1.23,1.28,1.15,1.13),293):
        x,y,z,yaw,sx,sy,sz,variant=map(float,s.inst['香樟'][i])
        u,v=F.local(x,y)
        assert 248<u<249.1 and abs(v-280-(i-293+(i>=297)+(i>=299))*9.8)<.5
        s.discard('香樟',[i])
        s.add('香樟',x,y,z,yaw,(sx*r,sy*r,sz*r),variant)
    # Leave the existing street tree trunks exposed within circular tree pits.
    for u,v in [(248.4,328.9),(248.6,338.6),(248.7,358.2),(249,368),(248.3,309.3)]:
        from scene import Point
        ring=Point(u,v).buffer(.801,quad_segs=5)
        apron=apron.difference(ring)
        d.prism(ring.buffer(.119).difference(ring),-.051,.144,m.shadow,m.stone)
    d.prism(apron,-.066,.128,m.ash,m.paving)
    s.floor(apron,.128,F)
    # Paving control joints and threshold edge bands align with both routes.
    for v in (317.21,322.78,345.53,350.55):
        a.trim.box(257,v,.136,17.95,.144,.015,m.ash)
    for u in (257.13,259.66):
        a.trim.box(u,281.22,.132,.158,57.48,.014,m.ash)
    for j in range(5):
        bollard(a,254.599,258.42+11.24*j)
    for j in range(9):
        if j in (3,4):continue
        bollard(a,259.66+j*8.591,368.846)
    a.trim.box(299.11,368.31,.131,71.07,.112,.013,a.yellow)
    s.add('枫香',*F.at(254.41,327.07,.16),.32,(.868,.839,.812))
    s.wall((254.36,327.07),(254.46,327.07),.354,.116,2.614,F)
    for j,v in enumerate((352.69,356.876,361.435)):
        u=253.02+(.36 if j==2 else 0.)
        s.add('香樟',*F.at(u,v,.159),1.14*j,(.489,.507,.612))
        s.wall((u-.033,v),(u+.033,v),.232,.16,2.01,F)
        for x,y in ((.71,.44),(-.71,.44),(0,-.8)):
            a.close.beam((u+x,v+y,.14),(u,v,1.981),.059,.059,m.steel)
    for u,v in [(268.1,321.),(278.84,320.7),(261.18,348.21),(269.86,313.4),(285.84,367.2)]:
        s.lights.append(dict(name='好学楼·入口灯',pos=rnd(F.at(u,v,5.767),4),
            rgb='#ffedd1',radius=10.8,watts=65.,day=0.,group='road',normal=[0,0,-1],cone=140.))

def build(s,m):
    a=Elevation(s,m,'好学楼·西门台阶与前场')
    a.yellow=s.mat('#e2ac35',rough=.6)
    a.green=s.mat('#68724e','lawn',2.21)
    ground(a)
    vestibule(a)
