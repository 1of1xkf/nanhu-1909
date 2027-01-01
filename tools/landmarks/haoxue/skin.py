"""Haoxue: folded aluminium reveals, green curtain walls and insulated panels.

Use local elevation coordinates. The exterior is at negative y, x increases
to the right in each photograph. Glazing and shade blades have separate LODs.
"""
from pathlib import Path
import json
import math
from scene import Frame, Polygon, np, rnd

F=Frame(angle=math.radians(-38),z=-4.5192)
WEST=-math.pi/2
NORTH=math.pi
EAST=math.pi/2
HIGH=(11.18,16.37,21.52,26.67,31.8)
LOW=(11.18,16.54,21.94,27.4)
NPLAN=[(337,332),(337,300),(375,300),(375,364),(266,364),(266,332)]
SPLAN=[(257,252),(359,252),(359,264),(374,264),(374,280),(287,280),(287,310),(257,310)]
SBASE=[(262.52,252),*SPLAN[1:-1],(262.52,310)]
BRIDGE_FOOT=9.62
BRIDGE_TOP=22.68

def sheet(d,x0,x1,y,z0,z1,m):
    d.face([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],m)

class Finish:
    def __init__(self,s):
        m=s.mat
        self.white=m('#f5f3ed',rough=.52,metal=.084)
        self.enamel=m('#eeeae0',rough=.51,metal=.1)
        self.tiles=[m(c,rough=.51,metal=.09) for c in ('#efebe3','#eeebe4','#f0ede6','#f1ede4','#eeebe2')]
        self.side=m('#dddcd8',rough=.53,metal=.096)
        self.shadow=m('#c1c2bf',rough=.69)
        self.joint=m('#b1ada3',rough=.62)
        self.silver=m('#d9dbd7',rough=.35,metal=.46)
        self.zinc=m('#acb2b4',rough=.38,metal=.56)
        self.light=m('#f2f3ef',rough=.31,metal=.27)
        self.frame=m('#546160',rough=.27,metal=.39)
        self.gasket=m('#172c2d',rough=.48)
        self.black=m('#172329',rough=.29,metal=.45)
        self.vent=m('#7d8581',rough=.51,metal=.35)
        self.ceramic=[m(c,rough=.62,metal=.045) for c in ('#9e4837','#9a4234','#a04a39','#a34937')]
        self.ceramic_edge=m('#6e322b',rough=.59)
        self.ash=m('#8c8e8b','granite',1.9)
        self.paving=m('#d0cfc9','pavers',3.6)
        self.stone=m('#c8c7c1','granite',1.93)
        self.steel=m('#787f84',rough=.32,metal=.67)
        self.lightbar=m('#fff2d8',rough=.4,glow=2.5)
        self.navy=m('#27213f',rough=.43,metal=.17,glow=.22)
        self.rim=m('#514968',rough=.33,metal=.44)
        self.returned=m('#171622',rough=.5,metal=.53)
        self.spandrel=m('#143b3f',rough=.24,metal=.27,kind=1)
        self.frit=m('#297370',rough=.23,metal=.3,kind=1)
        self.glass=[m(c,rough=.2,metal=.34,kind=1) for c in (
            '#205558','#226a66','#275e5f','#2e7e79','#47968e','#32847c','#39776f','#4a9a8d')]
        self.study=[m(c,rough=.22,metal=.28,kind=1) for c in ('#254e4e','#2f736e','#519486','#3e7872','#6ba395')]
        self.open=m('#78a898',rough=.17,metal=.48,kind=1)
        self.blind=m('#86b0a5',rough=.3,metal=.24,kind=1)
        self.night=m('#93b2a2',rough=.26,metal=.27,glow=.64,kind=1)
        self.whiteglass=m('#9cbeb8',rough=.29,metal=.28,glow=.31,kind=1)
        self.liner=[m(c,rough=.51,metal=.05) for c in (
            '#1c474a','#245d5c','#1c4d51','#2d6667','#3d867f','#2c766c','#336464')]
        self.foyer=m('#729388',rough=.54,glow=.105)
        self.foyer_light=m('#aab8aa',rough=.39,glow=.36)
        self.panel_lamp=m('#e2e5ce',rough=.28,glow=1.05)
        self.weather=m('#aaa99f','cement',2.85)
        self.soffit=m('#d7d6cd',rough=.5,metal=.19)
        # Thin front skin, with solid glazing and baffles behind it.
        self.clear=m('#347d76',rough=.186,metal=.37,kind=1)
        next(v for v in s.mats.values() if v[0]==self.clear)[1][5]=.563
        self.tint=m('#449688',rough=.185,metal=.47,kind=1)
        next(v for v in s.mats.values() if v[0]==self.tint)[1][5]=.426

class Elevation:
    """Batch panels, primary geometry and close fittings by wing, not bay."""
    def __init__(self,s,m,title,room=False):
        self.s,self.m=s,m
        self.shell=s.begin(title,0)
        self.shell.module='landmarks'
        self.trim=s.begin(title+'·窗套',1)
        self.close=s.begin(title+'·五金',2)
        self.glass=None
        if room:
            self.glass=s.begin(title+'·玻璃前层',0,kind=1)
    def at(self,u,v,angle=0,z=0):
        self.f=F.shift(u,v,angle,z)
        for d in (self.shell,self.trim,self.close,self.glass):
            if d is not None:d.frame=self.f
        return self

def panels(a,x0,x1,z0,z1,y=0,w=1.22,h=2.03):
    """Small tonal changes and narrow sealant joints at real panel scale."""
    m,d=a.m,a.shell
    n,k=max(1,round((x1-x0)/w)),max(1,round((z1-z0)/h))
    # Butt joints share an edge with each panel. Even the far camera never
    # sees a second full sheet a few millimetres behind the first.
    dx=min(.008,(x1-x0)/n*.12);dz=min(.008,(z1-z0)/k*.12)
    for j in range(k+1):
        t=z0+(z1-z0)*j/k
        sheet(d,x0,x1,y,max(z0,t-dz),min(z1,t+dz),m.shadow)
    for i in range(n):
        l=x0+(x1-x0)*i/n
        r=x0+(x1-x0)*(i+1)/n
        for j in range(k):
            z=z0+(z1-z0)*j/k+dz
            t=z0+(z1-z0)*(j+1)/k-dz
            sheet(d,max(x0,l-dx),l+dx,y,z,t,m.shadow)
            if i==n-1:sheet(d,r-dx,r,y,z,t,m.shadow)
            sheet(d,l+dx,r-dx,y,z,t,m.tiles[(3*i+2*j+i*j+i//4)%len(m.tiles)])

def vent(a,x0,x1,y,z,t):
    sheet(a.trim,x0,x1,y,z,t,a.m.vent)
    n=max(2,round((t-z)/.072))
    for i in range(n):
        h=z+i*(t-z)/n
        sheet(a.close,x0,x1,y-.019,h,h+(t-z)*.61/n,a.m.silver)

def sash(a,l,r,y,z,t,drop=.205):
    m=a.m
    p,q,b,c=(l,y-drop,z),(r,y-drop,z),(r,y,t),(l,y,t)
    a.trim.face([p,q,b,c],m.open)
    # The thin border shares a plane parallel to the sash. Keep the hinge
    # hardware volumetric. These frames recur several hundred times.
    top=y-.018;bot=top-drop
    for pos,dz in ((bot,z),(top,t)):
        sheet(a.close,l-.024,r+.024,pos,dz-.024,dz+.024,m.silver)
    for x in (l,r):
        a.close.face([(x-.024,bot,z),(x+.024,bot,z),(x+.024,top,t),(x-.024,top,t)],m.silver)
    for x in (l+.035,r-.035):a.close.beam((x,y-.009,z+.18),(x,y-drop*.89,z+.11),.02,.025,m.steel)

def fin(d,m,x,y,z,t,width,depth,caps=True):
    l,r=x-width*.5,x+width*.5
    sheet(d,l,r,y-depth,z,t,m.white)
    for u in (l,r):
        d.face([(u,y,z),(u,y-depth,z),(u,y-depth,t),(u,y,t)],m.side)
    if not caps:return
    d.rect(l,y-depth,r,y,t,m.enamel)
    d.face([(l,y,z),(r,y,z),(r,y-depth,z),(l,y-depth,z)],m.shadow)

def transom(d,m,x0,x1,y,z,h=.058):
    sheet(d,x0,x1,y,z-h/2,z+h/2,m)

def casements(a,x0,x1,z,t,n,y=.24,offset=0):
    """Two isolated ribbons in the otherwise nearly solid end wall."""
    m,d=a.m,a.shell
    w=(x1-x0)/n
    sheet(d,x0,x1,y+.052,z,t,m.gasket)
    for i in range(n):
        l=x0+i*w;r=l+w
        sheet(d,l+.018,r-.018,y,z+.02,t-.02,m.glass[(i*i+offset+2*i+1)%7])
        if i in (1,4):
            vent(a,l,r,y-.023,t-.84,t)
            if i==1 or offset:sash(a,l+.035,r-.035,y-.037,z+.85,t-.84,.283)
        if i%3!=2:
            transom(a.trim,m.frame,l,r,y-.04,t-.86)
            transom(a.trim,m.frame,l,r,y-.04,z+.85)
        if i in (6,9):
            sheet(a.trim,l+.057,r-.057,y-.035,z+.916,t-.95,m.study[2])
    for j in range(n+1):
        x=x0+j*w
        d.box(x,y-.04,(z+t)/2,.068,.114,t-z,m.silver)
    for x in (x0,x1):
        d.box(x,y/2,(z+t)/2,.073,y+.05,t-z,m.enamel)
    for h in (z,t):d.box((x0+x1)/2,y/2,h,x1-x0+.08,y+.068,.075,m.silver)

def title(a):
    m,d=a.m,a.shell
    contours=json.loads(Path(__file__).with_name('outline.json').read_bytes())
    # Measured at 1.32 m from the left return, 1.48 m below the coping.
    def place(x,z,depth):return (3.725+x,-depth,30.81+z)
    for word,letters in contours.items():
        thick=.107 if word=='好學樓' else .059
        for rings in letters:
            p=Polygon(rings[0],rings[1:])
            d.sides(p,.001,thick-.009,m.returned,place)
            d.prism(p,thick-.009,thick,m.rim,m.navy,place)
    # A concealed, downward-facing wash across the identification letters.
    # Its cut-off cone leaves the rest of the blank wall dark after dusk.
    for at in (2.564,4.886):
        a.trim.box(at,-.476,33.207,.057,1.247,.065,m.zinc)
        a.trim.box(at,-1.077,33.193,.41,.151,.086,m.silver)
        a.close.box(at,-1.071,33.148,.346,.117,.018,m.panel_lamp)
        a.s.lights.append(dict(name='好学楼·楼名',pos=rnd(a.f.at(at,-1.073,33.119),4),
            rgb='#fff1dc',radius=5.56,watts=23.,day=0.,group='feature',
            normal=rnd([-.376*a.f.s,.376*a.f.c,-.92662],6),cone=88.))
    for x in (12.52,21.83):
        d.box(x,-.096,32.04,.354,.209,.12,m.steel)
        a.trim.box(x,-.137,31.971,.291,.125,.019,m.lightbar)

def gable(a):
    a.at(266,364,WEST)
    m,d=a.m,a.shell
    lo,hi=11.92,24.
    panels(a,0,32,9.84,21.52)
    for z,t in [(21.52,26.67),(26.67,33.2)]:
        panels(a,0,lo,z,t)
        panels(a,hi,32,z,t)
        panels(a,lo,hi,z,z+.11)
        panels(a,lo,hi,z+3.39,t)
        casements(a,lo,hi,z+.11,z+3.39,11,offset=int(z)%2)
    for h in HIGH[:4]:
        d.box(16,-.048,h,32.083,.163,.09,m.side)
        a.trim.box(16,-.067,h-.052,32,.154,.018,m.joint)
    d.box(16,.071,10.52,32,.17,1.356,m.enamel)
    title(a)

def reveals(a,x0,x1,z,t,n,seed,pattern='standard'):
    """Cantilevered white fins, bevelled sills and recessed, operable windows.

    A two-bay glazed break interrupts the regular screen at the larger
    teaching bays. The north side has deeper, folded cassette returns.
    """
    m,d,b,c=a.m,a.shell,a.trim,a.close
    top=pattern=='clerestory'
    boxy=pattern=='cassette'
    court=pattern=='court'
    pitch=(x1-x0)/n
    frame=.14 if not top else .22
    dep=.51 if boxy else .29 if top else .51 if court else .754
    y=dep-.095
    lo,hi=z+(.26 if top else .22),t-(.24 if top else .21)
    # An unbroken shadow line on each slab catches raking light.
    d.block(x0-.029,-.166,z-.065,x1+.029,y+.043,lo,m.enamel,m.light)
    d.block(x0,-.078,hi,x1,y+.07,t-.066,m.side,m.enamel)
    sheet(b,x0,x1,-.169,z+.017,z+.054,m.shadow)
    d.rect(x0,-.094,x1,y+.04,hi,m.shadow)
    x0+=.08;x1-=.08
    pitch=(x1-x0)/n
    i=0
    while i<n:
        double=(not (boxy or top)) and (i+seed%4)%8==5 and i+2<n
        k=2 if double else 1
        l=x0+pitch*i;r=l+pitch*k
        h=(i*127+seed*53+i*i*31)%101
        fin(d,m,l,y+.024,lo,hi,frame,dep+.018,caps=False)
        le=l+frame/2;ri=r-frame/2
        if double:
            le+=.26;ri-=.28
            d.block(l+.06,.012,lo,le,y+.03,hi,m.enamel)
            d.block(ri,.012,lo,r-.064,y+.03,hi,m.enamel)
            b.box((le+ri)/2,y-.03,(lo+hi)/2,.073,.087,hi-lo,m.silver)
        s=lo+(.09 if top or double else .54 if not boxy else .38)
        h1=hi-(.14 if top or double else .64 if not boxy else .49)
        # Sloping returns are geometry. At oblique angles the interior
        # panes are naturally screened by the milky-white aluminium.
        recess=.022 if top or double else .118 if boxy else .113
        left,right=le+recess,ri-recess
        y0=-.075
        d.face([(le,y0,lo),(ri,y0,lo),(right,y,s),(left,y,s)],m.side)
        d.face([(le,y0,hi),(left,y,h1),(right,y,h1),(ri,y0,hi)],m.shadow)
        for u,v in [(le,left),(ri,right)]:
            d.face([(u,y0,lo),(v,y,s),(v,y,h1),(u,y0,hi)],m.white)
        blank=boxy and ((i+seed)%11 in (3,4,9) or h>91)
        if blank:
            sheet(d,left,right,y,s,h1,m.tiles[i%4])
            transom(b,m.joint,left,right,y-.017,(h1+s)/2,.018)
        else:
            glass=m.study[(i*7+seed*11+h)%5]
            if h<13 or (i//3+seed*2)%9==4:glass=m.night
            if top:glass=m.glass[(h//23)%4]
            sheet(d,left,right,y,s,h1,glass)
            bar=s+(h1-s)*(.59 if h%2==0 else .47)
            transom(b,m.silver,left,right,y-.027,bar,.073)
            for j in (left,right):sheet(b,j-.024,j+.024,y-.026,s,h1,m.silver)
            if not (top or double or boxy):
                # The slim opaque band in the upper light varies with the
                # depth of the curtain and the openable pane below it.
                shade=m.blind if h%6==0 else m.study[2+h%3]
                sheet(b,left+.016,right-.016,y-.013,h1-.68,h1-.03,shade)
                transom(b,m.frame,left,right,y-.015,h1-.705,.034)
            if top:
                transom(d,m.enamel,left,right,y-.04,h1-.91,.31)
                sheet(b,left,right,y-.025,h1-.73,h1-.01,m.spandrel)
            elif not double and h%9 in (1,6):
                vent(a,left,right,y-.035,h1-.388,h1)
            elif not double and h%8==3:
                sheet(b,left,right,y-.02,h1-.8,h1-.02,m.blind)
            if double:
                transom(b,m.silver,left,right,y-.03,s+.518)
                transom(b,m.silver,left,right,y-.03,h1-.54)
            elif h in (8,10,13,27,31,38,52,63,86,95,82,75):
                sash(a,left+.03,right-.03,y-.069,s+.031,bar-.025,.32)
            if boxy:
                sheet(c,left-.022,left+.026,y-.032,s,h1,m.light)
        i+=k
    fin(d,m,x1,y+.024,lo,hi,frame,dep+.018,caps=False)

def grid(a,x0,x1,z,t,n,y=0,seed=0,frame=True,foyer=None):
    """Glazed lobby and service ribbons, aluminium caps with rubber gaskets."""
    d,m,b=a.shell,a.m,a.trim
    w=(x1-x0)/n
    for j in range(n):
        l=x0+w*j;r=l+w
        pick=(seed+7*j+j*j*13)%37
        col=m.glass[(pick%7)] if pick>3 else m.whiteglass
        if foyer is not None:
            sheet(a.glass,l,r,y,z,t,m.clear)
            # A real shallow reveal allows views past the mullions from the
            # arcade. Oversize, set-back partitions avoid any gaps at ends.
            bright=(j//4+seed)%4 in (1,2)
            sheet(d,l,r,y+3.04,z,t,m.foyer_light if bright else m.foyer)
            if j%3:
                sheet(d,l+.081,r-.081,y+2.992,z+.276,t-.629,m.liner[pick%7])
                transom(b,m.frame,l,r,y+2.978,t-1.561,.064)
            if j%5==1:
                d.box(l,1.914,(z+t)/2,.334,.39,t-z,m.foyer_light)
            if j%4==2:
                b.box((l+r)/2,1.547,t-.214,2.19,.225,.055,m.panel_lamp)
            if pick in (8,13,9) and j>0:
                b.box(l,y+1.134,z+.533,1.856,.51,.992,m.frit)
                b.box(l,y+1.134,z+1.054,1.969,.549,.079,m.side)
        else:
            sheet(d,l,r,y,z,t,col)
        if frame and pick==7 and t-z>2.4:sash(a,l+.044,r-.044,y-.07,z+.624,z+1.681,.227)
        if pick in (10,12,18) and t-z>1.5:vent(a,l+.04,r-.04,y-.02,t-.493,t-.035)
    if foyer is not None:
        d.rect(x0,y,x1,y+3.071,z+.029,m.side)
        d.rect(x0,y,x1,y+3.071,t-.035,m.foyer_light)
        for end,x in enumerate((x0,x1)):
            if end in foyer:continue
            d.face([(x,y,z),(x,y+3.051,z),(x,y+3.051,t),(x,y,t)],m.frit)
    for j in range(n+1):
        x=x0+j*w
        # Back, top and bottom are occluded by glass / the adjoining beam.
        sheet(b,x-.032,x+.032,y-.076,z,t,m.silver)
        for xj in (x-.032,x+.032):
            b.face([(xj,y-.076,z),(xj,y,z),(xj,y,t),(xj,y-.076,t)],m.zinc)
    for h in (z+.034,t-.03):
        transom(b,m.silver,x0,x1,y-.037,h,.06)
    if frame:transom(b,m.frame,x0,x1,y-.023,z+(t-z)*.554,.045)

def clay(a,x0,x1,y=-.41,z=.43,t=6.49):
    """Iron-red rainscreen, with three broken horizontal slits."""
    d,m,b=a.shell,a.m,a.trim
    n=max(3,round((x1-x0)/7.42))
    for i in range(3):
        u=z+(t-z)*i/3;v=z+(t-z)*(i+1)/3
        lo,hi=u+.357,u+.963
        for h,k in [(u+.014,lo),(hi,v-.012)]:
            d.block(x0,y,h,x1,y+.657,k,m.ceramic[(i+(h==hi))%4],m.ceramic_edge)
        for j in range(n+1):
            x=x0+(x1-x0)*j/n
            if j not in (0,n) and (j+i)%3==1:continue
            l,r=max(x0,x-.53),min(x+.53,x1)
            d.block(l,y+.001,lo,r,y+.654,hi,m.ceramic[i])
        sheet(d,x0,x1,y+.355,lo,hi,m.spandrel)
        for j in range(n*4):
            x=x0+(x1-x0)*(j+.5)/(n*4)
            sheet(b,x-.026,x+.026,y+.339,lo,hi,m.frame)
        transom(b,m.ceramic_edge,x0,x1,y-.014,hi+.49,.019)
        transom(b,m.ceramic_edge,x0,x1,y-.014,v-.002,.035)
    for x in (x0,x1):
        d.face([(x,y,z),(x,y+.63,z),(x,y+.63,t),(x,y,t)],m.ceramic_edge)
    d.box((x0+x1)/2,y+.291,t+.028,x1-x0+.07,.67,.054,m.steel)
