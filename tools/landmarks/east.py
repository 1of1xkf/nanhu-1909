"""East entrance. Bronze medallion, mounted inscription, gatehouse and crossing."""
import random
from shapely.affinity import scale,rotate,translate
from scene import *

def glyph(rows):
    return unary_union([Polygon(outer,holes).buffer(0) for outer,*holes in rows])
def solid(g):
    return g.buffer(.055,quad_segs=1).buffer(-.055,quad_segs=1).simplify(.04)
def centered(g):
    l,b,r,t=g.bounds
    return translate(g,-(l+r)*.5,-(b+t)*.5)
def fit(g,s):
    return scale(g,s,s,origin=(0,0))
def curve(x):return .38-.00159*x*x
def rebuild(s):
    # The original centre strip sat forward of the pier. Remove its faces and
    # emblem, including the 17 rectangular placeholders. Do not cover them.
    white=s.mat('ced1d5','single',1.25,.66)
    band=s.mat('c2bec0','single',1.54,.69)
    cut=s.mat('aaa8a6','single',1.27,.77)
    for m in s.meshes('^东门·(弧形石门|花岗石分缝|红字背栓)$'):
        x,y,z=GATE.local3(m.p)
        mask=(z>8.54)&(abs(x)<32.51)
        if m.name.endswith('石门'):mask&=~((abs(x)>32.23)&(z<8.66))
        q=m.p[mask].copy()
        q[:,2]+=curve(x[mask])
        s.move(m,mask,q)
        if m.name.endswith('石门'):
            middle=(abs(x)<1.741)&(y>-3.42)&(y<-2.78)&(z<9.001)
            sign=(m.site==640)&(z>9.07)&(x<17.42)
            old=m.mask(middle|sign)
            assert old.sum()>1200
            s.remove(m,old)
            s.tint(m,631,white);s.tint(m,632,band)
            # Leave the school name signature, the two stone lions and sundial intact.
            s.tint(m,640,s.mat('bd1426','metal',.8,.36,.18))
        elif m.name.endswith('背栓'):
            s.remove(m,m.mask(x<17.48))
        else:
            s.remove(m,m.mask((abs(x)<1.59)&(y>-3.12)&(y<-3.02)))
            s.tint(m,632,band);s.tint(m,635,cut)
    for m in s.meshes('^东门·玻璃雨棚桁架与石狮$'):
        x,y,z=GATE.local3(m.p)
        mask=(z>8.25)&(abs(x)<21)
        q=m.p[mask].copy();q[:,2]+=curve(x[mask]);s.move(m,mask,q)
    d=s.begin('东门石材·干挂分缝与阴角',1,GATE)
    for i in range(-4,4):
        x=(i+.5)*1.22
        d.box(x,-2.849,4.706,.015,.019,9.214,cut)
    # The top face of the centre pier is recessed behind the curved lintel.
    d.box(0,-2.86,9.237,10.61,.056,.084,cut)
    d.block(-24.93,4.445,9.19,24.93,5.29,13.036,white)
    d.box(0,4.845,13.057,49.91,.94,.068,cut)
    for k in range(-20,21):d.box(1.239*k,4.438,12.64,.017,.016,.795,cut)
    d.box(0,4.432,12.762,49.818,.013,.012,cut)
    # The rear lintel sits on the longitudinal return, rather than floating
    # over the curved roof ends. Close the soffit on both carriageways.
    link=s.begin('东门石材·背梁与转角',0,GATE)
    for side in (-1,1):
        for i in range(4,20):
            a=side*i*1.246;b=side*(i+1)*1.246
            back=lambda x:4.65-.00475*x*x-.093
            plate=Polygon([(a,back(a)),(b,back(b)),(b,4.523),(a,4.523)])
            link.prism(plate,9.214,lambda x,y:11.975-.00091*x*x,white,band,bottom=True)
            d.box(a,5.294,11.129,.017,.026,3.795,cut)
        for z in np.arange(9.867,13.,.597):
            d.box(12.48*side,5.295,z,24.92,.021,.018,cut)
        for i in range(12):
            z=.584+i*.659
            d.box(side*2.649,5.55,z,5.3,.026,.015,cut)
        for i in range(5):
            d.box(side*(i+.5)*1.121,5.548,4.62,.016,.025,9.156,cut)
    return json.loads((HERE/'seal-outline.json').read_text(encoding='utf8'))

def badge(s,ref):
    # Lathed rim profile, recessed field and extruded lettering. The plane
    # normals point down local -Y, facing Daxue Road.
    r=1.582;cx=5.961
    z0=-2.86
    base=s.begin('东门校徽·铸铜底盘与双道车边',0,GATE)
    gold=lambda c,r=.4,mt=.58:s.mat(c,'metal',.46,r,mt,tag=-.55)
    patina=gold('312922',.59,.38)
    dark=gold('191a1c',.55,.33);dark2=gold('1c1d20',.52,.35)
    rim=gold('98703d',.4,.63);edge=gold('e3b36d',.32,.6)
    bevel=gold('e9b76c',.33,.62);brass=gold('b68b46',.4,.55)
    oxid=gold('79522d',.5,.51);engrave=gold('161515',.65,.18)
    def lathe(profile,colors,n=144):
        base.sweep((0,z0,cx,profile),colors,n,axis='front')
    lathe([(0,-.012),(r-.022,-.012),(r,.011),(r,.099),(r-.019,.122),(r-.067,.122),
           (r-.080,.113),(r-.084,.106),(r-.086,.135),(r-.097,.147),(r-.112,.147),(r-.123,.131),(r-.123,.114),(0,.114)],
          [patina,patina,patina,rim,dark,oxid,patina,rim,edge,brass,rim,patina,dark])
    lathe([(1.105,.114),(1.094,.133),(1.087,.138),(1.069,.138),(1.062,.132),(1.059,.117),(0,.117)],
          [patina,edge,brass,oxid,patina,dark2])
    lathe([(1.453,.114),(1.449,.118),(1.437,.118),(1.432,.114)],[patina,rim,patina])
    # Inner ring ID is 2.11m, outer letter cap height is 16–32 cm.
    def p(x,y,d):return (x,z0-d,cx+y)
    lines=s.begin('东门校徽·地球经纬线',1,GATE)
    earth=Point(0,0).buffer(59.35,quad_segs=48).difference(glyph(ref['continents']))
    earth=earth.difference(box(-1.85,-43.76,1.65,-31.92))
    globe=fit(earth.buffer(.074,quad_segs=2).simplify(.038),.01742)
    # The solid devices are above the lower grid. Avoid a false bright contour
    # at the outside of the graticule by clipping along the inner meridian.
    marks=fit(glyph(ref['mark']),.01751).buffer(.0023,quad_segs=2)
    year=fit(glyph(ref['year']),.01755)
    globe=globe.intersection(Point(0,0).buffer(1.031,quad_segs=48)).difference(marks)
    lines.prism(globe,.116,.124,oxid,gold('8c7455',.47,.51),fn=p)
    front=s.begin('东门校徽·矿锤矿斧钢轨与创校年份',0,GATE)
    def relief(d,g,depth,frontmat,t,back=.115):
        # A small dark fillet on the field and a polished chamfer on the strike.
        g=g.simplify(.00065)
        foot=g.buffer(t*1.76,quad_segs=1,join_style='bevel').simplify(.0018)
        d.cap(foot,back+.0028,engrave,p)
        lip=g.buffer(t,quad_segs=1,join_style='bevel').simplify(.0011)
        d.sides(lip,back+.002,depth-t*.75,oxid,p)
        d.cap(lip.difference(g),lambda x,y:depth if g.distance(Point(x,y))<.0002 else depth-t*.75,bevel,p)
        d.cap(g,depth,frontmat,p)
    relief(front,marks,.176,gold('b88648',.38,.58),.0092,.123)
    relief(front,year,.148,brass,.003,.117)
    text=s.begin('东门校徽·中英文环字',1,GATE)
    # Keep the breathing space on both sides of each hand-written character.
    # The metal edge occupies a little more of the field than the print rim.
    letters=[]
    for group in ref['name']:
        q=glyph(group)
        a,b,u,v=q.bounds
        x=(a+u)*.5;y=(b+v)*.5
        scale0=1.275/math.hypot(x,y)
        letters.append(translate(fit(centered(q),.01495),x*scale0,y*scale0))
    cn=unary_union(letters).buffer(.0014,quad_segs=2).simplify(.0014)
    en=fit(glyph(ref['english']),.01668).buffer(.0011,quad_segs=1).simplify(.00132)
    for shape,depth,c in [(cn,.144,gold('bc914f')),(en,.137,gold('b68d50'))]:
        # Sides are in a darker alloy and letter faces catch the sun.
        text.sides(shape,.1138,depth,oxid,p)
        text.cap(shape,depth,c,p)
    s.metrics['badge']={'radius':r,'centre':rnd(GATE.at(0,z0-.114,cx)),'english':len(ref['english']),'han':len(ref['name'])}

def inscription(s,ref):
    # Restore the calligraphy in the crest to the horizontal entrance axis.
    d=s.begin('东门校名·红漆立体字',0,GATE)
    scarlet=s.mat('bc0c17','metal',.96,.57,.112)
    wine=s.mat('830d18','metal',.8,.48,.26)
    fast=s.mat('524740','metal',1.15,.39,.36)
    bolts=s.begin('东门校名·暗装锚栓',2,GATE)
    # The side strokes of 国 lean on the round seal. Set the horizontal
    # inscription from the centreline of its two uprights, leaving the cast
    # seal untouched. The letter and its anchors use the same new outline.
    for i,(q,ang,h) in enumerate(zip(ref['name'],(-70,-52.57,-14,14,42,70),(1.973,1.769,1.82,1.56,1.644,1.875))):
        centre=(i-2.5)*6.195
        run=solid(rotate(glyph(q),ang,origin=(0,0))).simplify(.035)
        run=fit(centered(run),h/(run.bounds[3]-run.bounds[1]))
        run=run.buffer(-.019,quad_segs=2).simplify(.0048)
        def cast(x,y,z):return centre+x,-2.80-.00475*(centre+x)**2-z,10.496+y+.00068*centre**2+curve(centre)
        d.prism(run,.063,.149,wine,scarlet,cast,True)
        for item in pieces(run):
            if item.area<.011:continue
            a,b,xx,yy=item.bounds
            n=max(1,round((yy-b)/.52))
            for j in range(n):
                sub=item.intersection(box(a-.1,b+j*(yy-b)/n,xx+.1,b+(j+1)*(yy-b)/n))
                if not sub.is_empty:
                    x,y=sub.representative_point().coords[0]
                    bolts.beam(cast(x,y,-.03),cast(x,y,.087),.039,.036,fast)
def build(s):
    ref=rebuild(s)
    badge(s,ref)
    inscription(s,ref)
    forecourt(s)

def forecourt(s):
    d=s.begin('东门安保·车道与黄网格',1,GATE)
    detail=s.begin('东门安保·读卡器与信号灯',2,GATE)
    arms=s.begin('东门安保·感应抬杆',1,GATE)
    flaps=s.begin('东门安保·行人闸翼',1,GATE)
    steel=s.mat('adbabc','metal',.87,.35,.51)
    frame=s.mat('3d4950','metal',1.1,.46,.49)
    black=s.mat('292d30',rough=.83)
    glass=s.mat('17394a','metal',.57,.21,.29)
    red=s.mat('c21b17','metal',.84,.43,.17)
    sign=s.mat('1b5994','metal',.62,.41,.17)
    amber=s.mat('ecb526','walk',1.75,.72)
    warm=s.mat('f2bf37',rough=.7)
    ivory=s.mat('e5e6db',rough=.57)
    jet=s.mat('131c24',rough=.41)
    green=s.mat('29d6a9',glow=1.43)
    led=s.mat('e63825',glow=1.28)
    white=s.mat('d2e2d8',glow=.87)
    # The raised granite island and working sundial remain in place.
    zone=box(-6.76,-24.05,6.76,-11.192)
    d.cap(zone.difference(zone.buffer(-.125,join_style='mitre')),.203,amber)
    strips=[]
    for i in range(-5,6):
        for w in (-1,1):
            y=-17.7+2.645*i
            strips.append(LineString([(-7,y-7*w),(7,y+7*w)]).buffer(.046,cap_style=2))
    d.cap(unary_union(strips).intersection(zone.buffer(-.124)),.203,amber)
    def cone(x,y):
        d.box(x,y,.133,.397,.397,.051,black)
        detail.sweep((x,y,0,[(.157,.158),(.101,.381),(.081,.455),(.055,.559),(.038,.632),(.027,.682)]),
                     [black,warm,black,warm,red],8,caps=True)
    for t in (-1,1):
        # Cast segmented speed cushions, studs and approach lines. 35 mm rubber.
        for y,x0,x1 in [(-15.6,8.38,18.92),(-7.61,8.38,16.625),(.35,8.38,16.625)]:
            n=round((x1-x0)/.35)
            xx=np.linspace(x0,x1,n+1)
            for j,(a,b) in enumerate(zip(xx,xx[1:])):
                m=black if j%2==0 else warm
                xa,xb=sorted((t*(a+.004),t*(b-.004)))
                pt=[(-.196,.106),(-.102,.139),(.106,.139),(.196,.106)]
                for (u,h),(v,k) in zip(pt,pt[1:]):
                    d.face([(xa,y+u,h),(xb,y+u,h),(xb,y+v,k),(xa,y+v,k)],m)
                if j%2==1:detail.rect(xa+.066,y-.025,xb-.066,y+.025,.141,ivory)
        for j in range(19):
            x=t*16.985;y=-8.01-.545*j
            d.box(x,y,.144,.215,.536,.078,black if j%2==0 else warm)
        for x,y in [(16.92,-10.1),(16.93,-7.6),(8.29,-6.2),(8.29,-1.5),(19.46,-10.26),(22.33,-11.71),(23.01,-10.47)]:
            cone(t*x,y)
        # Keep both travel lanes open when a car, cyclist or person approaches.
        for u,side in [(8.48,1),(16.678,-1)]:
            x=u*t;direction=t*side
            y=-9.81
            d.box(x,y,.158,.42,.497,.095,black)
            d.box(x,y,.747,.312,.36,1.11,frame)
            d.box(x,y,1.275,.346,.384,.088,steel)
            d.box(x,y-.197,.749,.226,.069,.779,ivory)
            detail.box(x,y-.215,1.169,.205,.064,.074,led)
            detail.box(x,y-.201,1.044,.233,.058,.09,jet)
            # The two booms close towards the middle of each carriageway.
            for j in range(12):
                xc=x+direction*(j+.50)*.310
                arms.box(xc,y-.292,1.075,.310,.079,.088,red if j%3==0 else ivory,ivory)
            arms.box(x+direction*1.87,y-.29,1.025,3.731,.052,.014,frame)
            d.box(x,y-.249,1.072,.196,.162,.161,black)
        # Two pedestrian turnstiles and the steel guide rails outside the island.
        for u in (17.726,18.747,19.763):
            x=t*u
            d.box(x,-5.676,.561,.204,1.294,.871,steel,frame)
            d.box(x,-5.68,.968,.221,1.286,.159,frame)
            d.box(x,-6.322,.597,.146,.034,.718,glass)
            d.box(x,-6.346,.93,.142,.023,.066,green if t>0 else led)
            detail.box(x,-6.071,1.059,.164,.287,.018,jet)
            detail.box(x,-6.03,1.072,.122,.132,.011,sign)
            detail.box(x,-6.227,1.069,.109,.032,.011,green)
            if u<19:
                detail.box(x+t*.108,-5.65,.665,.053,.18,.659,glass)
                flaps.box(x+t*.478,-5.522,.686,.702,.041,.616,glass)
                flaps.box(x+t*.478,-5.551,.691,.701,.016,.042,steel)
                flaps.box(x+t*.478,-5.551,.94,.701,.014,.024,steel)
        # Over-lane sensors and entry light strips on a bevelled steel housing.
        for u in [10.48,14.52]:
            x=t*u
            detail.box(x,-5.334,6.586,.61,.245,.26,frame)
            detail.box(x,-5.47,6.59,.536,.044,.183,jet)
            for dx in [-.169,-.056,.056,.169]:
                detail.box(x+dx,-5.498,6.59,.068,.02,.078,white)
        for x,y in [(20.03,-8.65),(20.03,-12.13),(20.03,-15.62),(20.03,-19.11),(20.03,-22.6)]:
            d.box(t*x,y,.107,.346,.365,.179,frame)
            d.post(t*x,y,.144,1.016,.047,steel,8)
            if y>-22:
                for z in [.384,.884]:
                    d.box(t*x,y-1.745,z,.038,3.488,.047,ivory)
                for j in range(12):detail.box(t*x,y-.283*(j+.62),.625,.022,.019,.492,ivory)
        # A narrow canopy fascia and square recessed lights around the glass panels.
        for u in np.linspace(8.16,19.15,7):
            d.box(t*u,-5.328,6.61,.083,.165,.292,steel)
            d.box(t*u,-5.314,6.421,.233,.144,.095,frame)
            detail.box(t*u,-5.324,6.367,.192,.146,.017,white)
    plant(s)
    # Pair of concealed warm wall washers aimed at the relief, not the road.
    for side in [-1,1]:
        dx,dy=-.346*side,.674
        v=math.sqrt(1.-dx*dx-dy*dy)
        a=GATE.at(side*2.187,-6.96,2.475)
        s.lights.append(dict(name='东门校徽·洗墙灯'+str(side),pos=rnd(a,3),
            rgb='#FFE8C4',radius=10.17,watts=115.,day=0.,group='feature',
            normal=rnd([dx*GATE.c-dy*GATE.s,dx*GATE.s+dy*GATE.c,v],6),cone=79.))
    signs(s,d,detail,sign,ivory,steel,red,jet)
    for t in [-1,1]:
        s.wall((20.03*t,-22.6),(20.03*t,-8.65),.095,.08,.95,GATE)
        for u in (8.48,16.678):
            s.wall((t*u,-10.015),(t*u,-9.61),.298,.04,1.308,GATE)
        for u in (17.726,18.747,19.763):
            s.wall((t*u,-6.28),(t*u,-5.05),.171,.06,1.076,GATE)
        s.wall((7.08*t,-10.48),(7.55*t,-10.48),.22,.065,1.712,GATE)
def plant(s):
    rng=random.Random(1529)
    for t in [-1,1]:
        for u,v,size in [(5.36,-9.85,.78),(5.42,-8.954,.64),(4.42,-10.241,.61),(3.79,-9.88,.74),(2.91,-10.365,.608),(2.59,-9.38,.843),
                        (32.96,-6.89,1.04),(33.86,-6.76,1.17),(34.91,-6.26,1.06)]:
            s.add('红叶丛' if u!=2.91 else '细叶黄杨',*GATE.at(t*u,v,.332 if u<5.65 else .105),rng.random()*TAU,(size,size*.84,size*.88))
        for j in range(5):
            u=t*(.45+.988*j)
            for v in [-5.22,-6.62]:
                s.add('细叶黄杨',*GATE.at(u,v,.776),rng.random()*TAU,(1.33,1.03,rng.uniform(1.45,1.83)))
def signs(s,d,b,blue,ivory,steel,red,jet):
    # Hand-drawn enamel strokes. No operating system font is required.
    strokes=[
      [[(1,3),(11,3)],[(6,.4),(2.1,7.2),(11,7.2)],[(6.58,4.63),(6.58,12.1)],[(.4,9.72),(11.5,9.72)]],
      [[(.3,3),(4.57,3)],[(2.72,.4),(.8,7.2),(4.4,7.2)],[(3.24,4.9),(3.24,12)],[(.2,10),(4.67,9.12)],
       [(5.02,1.62),(11.9,1.62)],[(5.3,11.95),(5.3,4.18),(11.48,4.18),(11.48,11.45),(10.68,11.45)],
       [(7.48,1.7),(7.42,7.11),(6.15,9.28)],[(7.37,7.02),(8.03,8.12)],[(9.64,1.68),(9.54,7.09),(8.31,9.59)],[(9.62,7.13),(10.65,8.96)]],
      [[(2.1,.1),(2.1,12.2)],[(.93,3.65),(.51,6.9)],[(3.01,3.17),(3.64,4.3)],
       [(4.68,.5),(10.73,.5),(10.73,4.35),(4.68,4.35),(4.68,.5)],[(4.94,2.42),(10.46,2.42)],
       [(3.94,5.55),(11.54,5.55),(11.54,7.53),(3.94,7.53),(3.94,5.55)],[(6.41,5.6),(6.41,7.47)],[(8.93,5.6),(8.93,7.47)],
       [(4.22,8.81),(10.86,8.81),(8.31,10.67),(3.81,12.04)],[(5.16,8.96),(7.18,10.65),(11.9,11.92)]],
      [[(4.13,.37),(2.9,1.91),(.38,3.47)],[(4.29,3.79),(2.3,6.09),(.31,7.55)],[(2.64,5.88),(2.64,12.21)],
       [(5.6,1.75),(11.14,1.75)],[(4.85,5.51),(11.95,5.51)],[(9.17,5.59),(9.17,11.31),(8.76,11.65),(7.09,11.55)]]]
    # White wayfinding arrows and speed-roundel in enamel in front of the side queue.
    for side in [-1,1]:
        x=7.322*side;y=-10.49
        d.box(x,y,.204,.553,.402,.237,steel)
        d.post(x,y,.254,1.672,.033,steel)
        d.box(x,y,1.124,.927,.070,1.19,ivory)
        d.box(x,y-.039,1.124,.883,.025,1.15,blue)
        b.box(x,y-.059,1.493,.832,.017,.015,ivory)
        b.box(x,y-.059,.988,.832,.017,.016,ivory)
        for u in (-.205,.205):
            def proj(a,c,dep):return x+u+a,y-.058-dep,c
            b.cap(Point(0,1.251).buffer(.173,quad_segs=7),.01,red,proj)
            b.cap(Point(0,1.251).buffer(.141,quad_segs=7),.013,ivory,proj)
            if u<0:
                b.cap(Point(.032,1.251).buffer(.068,quad_segs=5).difference(Point(.032,1.251).buffer(.044,quad_segs=5)),.021,jet,proj)
                b.box(x+u-.063,y-.078,1.248,.023,.013,.137,jet)
                b.box(x+u-.077,y-.078,1.3,.026,.013,.015,jet)
            else:b.box(x+u,y-.08,1.244,.293,.013,.059,red)
            b.box(x+u,y-.07,.765,.035,.015,.203,ivory)
            b.cap(Polygon([(-.104,.814),(.104,.814),(0,.923)]),.015,ivory,proj)
        for j,char in enumerate(strokes):
            for pts in char:
                ink=LineString([((j-1.5)*.199+(a-6.)*.0128,1.599+(6.-h)*.0128)for a,h in pts]).buffer(.0064,quad_segs=1,join_style=2)
                b.cap(ink,.015,ivory,lambda a,h,z:(x+a,y-.057-z,h))
