"""The white-framed west gallery, its shaded colonnade and the east link."""
from scene import box, Polygon, rnd
from .skin import (F,WEST,NORTH,EAST,BRIDGE_FOOT as B,BRIDGE_TOP as T,
                   sheet,grid,fin,sash,transom,Elevation)

# The western wall steps out to the face of the five-storey block. There
# is no additional floor under it. The two usable levels span the passage.
U=257.19
V=358.06
OUTLINE=Polygon([(U,310),(282,310),(282,332),(266,332),(266,V),(U,V)])
COLUMNS=[(258.57,y) for y in (354.31,344.98,335.72,326.22,316.95)]
COLUMNS+=[(265.67,312.45),(265.67,329.47),(274.11,312.45),(274.11,329.47),
          (280.86,312.45),(280.86,328.47)]

def glass_return(a,w,n,front=False):
    m,d,f,g=a.m,a.shell,a.trim,a.glass
    pitch=w/n
    # The dark spandrel is behind the projecting blades. Two wall faces
    # cross the outside corner; keep its inner liner back from the end cap.
    for z,t in [(B,11.02),(15.16,16.49),(20.14,T)]:
        for i in range(n):
            l=i*pitch;r=l+pitch
            sheet(d,l,r,.014,z,t,m.spandrel if i%6 else m.glass[0])
        for zz in (z+.043,t-.043):
            transom(f,m.gasket,0,w,-.021,zz,.043)
    for j,(z,t) in enumerate([(11.02,15.16),(16.49,20.14)]):
        d.block(.035,.027,z-.12,w-.033,2.48,z,m.side,m.frit)
        d.block(.035,.019,t,w-.032,2.45,t+.115,m.gasket)
        # Reveal depth behind the tinted outer leaves. Floor beams, interior
        # stair stringers and soffit are visible from moving street viewpoints.
        for i in range(n):
            l=i*pitch;r=l+pitch
            tone=(i*19+j*5+i*i)%17
            shade=(m.liner[1],m.liner[3],m.liner[5],m.study[2],m.study[4])[tone%5]
            if i%8==4 or (j and i%11==6):shade=m.night
            sheet(d,l,r,2.34,z,t,shade)
            sheet(g,l,r,.0,z,t,m.tint)
            if i%3!=2:
                for h in (z+.19,z+1.87,t-.79):
                    transom(f,m.gasket,l,r,-.033,h,.047)
            elif j==0:
                transom(f,m.frame,l,r,-.022,t-.92,.054)
            if (i+5*j)%9==4:
                d.box(l+.02,1.37,(z+t)/2,.274,.384,t-z,m.whiteglass)
            if (i+2*j)%7==3:
                d.box(l+pitch*.5,1.04,t-.26,pitch*.87,.107,.069,m.lightbar)
            if i in ((1,6,12,13,21,29,32) if not j else (9,26)):
                sash(a,l+.099,r-.099,-.052,z+.227,z+1.851,.262)
        transom(d,m.frit,.009,w-.009,.021,t-.437,.853)
        transom(f,m.frame,.009,w-.009,-.028,t-.876,.054)
        # Close the first end reveal only at the wing. The projecting
        # corner is shared, so it remains transparent in both directions.
        d.face([(w,.011,z),(w,2.36,z),(w,2.36,t),(w,.011,t)],m.frit)
        if front:
            for i in range(4):
                x=2.97+i*9.45
                d.box(x,1.27,z+.54,5.43,.817,1.02,m.study[(i+j)%4])
            if j==0:
                for step in range(19):
                    x=22.85+step*.312
                    q=z+.13+step*.167
                    d.box(x,.85,q,.329,.783,.208,m.whiteglass)
                for h in (0.,1.02):
                    d.beam((22.67,.419,z+h),(28.726,.419,z+h+3.24),.064,.109 if h else .325,m.silver)
                for k in range(7):
                    f.box(22.997+.902*k,.415,z+.696+.484*k,.04,.036,1.039,m.silver)
            if j:
                for i in (3,9,13,25,31):
                    sheet(d,i*pitch+.08,(i+1)*pitch-.08,.23,z+.55,t-.915,m.study[4])
    # Black pressure plate between glass and the silver-white shading fins.
    for i in range(n+1):
        x=pitch*i
        if i==n and not front:continue
        fin(d,m,x,.035,B-.031,T+.033,.142,.681)
        sheet(f,x-.092,x+.092,-.015,B,T,m.frame)
        for zz in (11.04,15.16,16.49,20.14):
            sheet(a.close,x-.071,x+.071,-.653,zz-.01,zz+.01,m.zinc)
    d.box(w/2,-.014,B+.023,w+.047,.158,.118,m.silver)
    d.box(w/2,-.014,T-.023,w+.047,.158,.087,m.light)

def column(s,d,c,m,u,v,h,r=.574):
    d.sweep((u,v,0,[(r,-.066),(r,h)]),m.white,24)
    d.sweep((u,v,0,[(r+.029,.071),(r+.029,.34),(r,.341)]),m.stone,24)
    for z in (2.45,4.88,7.28):
        c.sweep((u,v,0,[(r+.005,z),(r+.005,z+.021)]),m.shadow,24)
    c.sweep((u,v,0,[(r,h-.085),(r+.07,h-.085),(r+.07,h)]),m.silver,24)

def rear_grid(a,w,h0,h1):
    m=a.m;n=round(w/1.42)
    mid=(h0+h1)*.5
    for z,t,i in [(h0,mid,1),(mid,h1,6)]:
        grid(a,0,w,z,t,n,y=.039,seed=i)
        sheet(a.shell,0,w,.007,z,z+.976,m.spandrel)
        sheet(a.shell,0,w,.007,t-.448,t,m.frit)
    for i in range(n+1):
        fin(a.shell,m,w*i/n,.097,h0,h1,.113,.481)

def terrace(a):
    s,m,d,c=a.s,a.m,a.shell,a.close
    a.at(0,0)
    d.cap(OUTLINE,T,m.weather)
    d.sides(OUTLINE,T-.229,T,m.silver)
    for u,v,w in [(258.43,331.5,40.4),(260.28,331.5,40.4),(262.24,331.5,40.4),(264.28,331.5,40.4)]:
        c.box(u,v,T+.008,.041,w,.019,m.ash)
    for v in (316.4,325.39,334.38,343.37,352.36):
        c.box(261.63,v,T+.015,8.63,.058,.024,m.side)
    for i in range(4):
        u=268.041+i*3.239
        d.box(u,321,T+.17,2.77,16.4,.328,m.zinc)
        d.box(u,321,T+.364,2.52,16.1,.086,m.glass[4])
        for j in range(10):a.trim.box(u,313.52+j*1.66,T+.431,2.58,.071,.045,m.silver)
    for v,q,off in [(313.21,.724,.62),(328.84,.96,-.85),(339.34,1.06,.53),(349.51,.836,-.02)]:
        d.box(263.48,v,T+.273,1.16,4.44,.52,m.stone)
        a.trim.box(263.48,v,T+.55,1.019,4.34,.062,m.frame)
        for i in (-1,0,1):
            s.add('细叶黄杨',*F.at(263.48,v+i*1.33,T+.564),v+i,(.66,.65,.544))
        s.add('香樟',*F.at(263.48,v+off,T+.535),v*.437,(.268*q,.286*q,.325*q))
    # Fine handrail set back behind the dark perimeter fascia.
    for u,v,angle,w in [(258.91,356.64,WEST,46.64),(266,356.64,NORTH,7.09),(280.8,310,EAST,22)]:
        f=a.at(u,v,angle).trim
        f.box(w/2,0,T+.933,w,.043,.043,m.steel)
        f.box(w/2,0,T+.266,w,.044,.052,m.zinc)
        for i in range(round(w/1.79)+1):
            f.box(i*w/round(w/1.79),0,T+.47,.038,.045,.94,m.steel)

def build(s,m):
    a=Elevation(s,m,'好学楼·西侧玻璃连廊',True)
    a.at(0,0)
    d,b,c=a.shell,a.trim,a.close
    d.cap(OUTLINE,B,m.soffit,rev=True)
    for v in (314.2,319.77,325.34,330.91,336.48,342.05,347.62,353.19):
        length=24.81 if v<331 else 8.81
        b.box(U+length/2,v,B-.015,length,.019,.025,m.joint)
        for x in ([260.25,268.17,278.] if v<331 else [260.25,264.31]):
            b.box(x,v-.48,B-.059,.154,1.412,.08,m.frame)
            b.box(x,v-.48,B-.111,.116,1.34,.025,m.lightbar)
    for u,v in COLUMNS:
        column(s,d,c,m,u,v,B)
        s.block(box(u-.497,v-.497,u+.497,v+.497),0,B,F)
    s.block(OUTLINE,B,T,F)
    glass_return(a.at(U,V,WEST),V-310,35,True)
    glass_return(a.at(266,V,NORTH),266-U,6)
    rear_grid(a.at(282,310,EAST),22,B,T)
    terrace(a)
    for u,v in [(261.25,346),(261.02,320.94),(276.73,320.94),(261.25,334.82),(261.25,355.1)]:
        s.lights.append(dict(name='好学楼·廊下灯带',pos=rnd(F.at(u,v,B-.28),4),
              rgb='#FFEFD5',radius=14.5,watts=103.,day=0.,group='road',normal=[0,0,-1],cone=139.))
    # Retain the original eastern bridge's four pillars and navigation bounds.
    a=Elevation(s,m,'好学楼·东连廊')
    a.at(0,0)
    d=a.shell
    d.block(356,280,10.5,373,300,10.71,m.soffit)
    d.block(356,280,20.67,373,300,20.9,m.silver,m.weather)
    for x in (357.145,371.86):
        for v in (282.56,297.44):
            column(s,d,a.close,m,x,v,10.5,.47)
    for u in (359.8,364.5,369.2):
        a.trim.box(u,290,10.472,.146,17.67,.043,m.lightbar)
        d.box(u,290,20.977,3.97,16.97,.157,m.side)
        d.box(u,290,21.082,3.785,16.801,.064,m.glass[5])
        for i in range(11):a.trim.box(u,282.5+i*1.5,21.124,3.881,.064,.053,m.silver)
    rear_grid(a.at(356,300,WEST),20,10.54,20.85)
    rear_grid(a.at(373,280,EAST),20,10.54,20.85)
