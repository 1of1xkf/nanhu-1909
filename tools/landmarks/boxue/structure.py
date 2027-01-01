"""Structure, collision, balustrades and glazings derived from a single plan."""
import math
from types import SimpleNamespace
from shapely.geometry import box,LineString,Point
from shapely.ops import unary_union
from scene import Frame, WORLD, pieces, rings, rnd
from .layout import GROUND,STOREY,level,zfloor,LINKS,ENTRIES,STAIRS,nick
from .cut import Openings

ANGLE={'N':0.,'W':math.pi/2,'E':-math.pi/2,'S':math.pi}
# Original V59 solids authored in the landmark range. Never remove entries
# by splicing: the original game uses stable block indices for seats and cars.
RELEASE=[608,609,610,*range(624,632),644,655,658,659,*range(662,665),669,
         *range(678,685),*range(687,692),*range(710,716),719,720,721,723,726,
         *range(753,765),767,768,769,908,909]
def paint(s):
    # A modest daylight fill compensates for the old unoccupied cores in
    # the baked irradiance volume. At night keep luminaires cool, walls warm.
    def mat(color,*args,glow,**kw):
        return s.mat(color,*args,glow=glow*1.62 if glow<1 else glow,
                     tag=min(1.17,.185+glow*.65),**kw)
    return SimpleNamespace(
        wall=mat('#e9e5d9',rough=.85,glow=.072),
        paper=mat('#e9ebe3',rough=.8,glow=.09),
        ceiling=mat('#e3e3d9',rough=.86,glow=.095),
        lining=mat('#b6c4c1',rough=.72,glow=.055),
        border=mat('#606765','granite',1.45,rough=.52,glow=.055),
        floor=mat('#c4c2b6','porcelain',1.48,rough=.55,glow=.075),
        tile=mat('#c0c2bd','porcelain',1.64,rough=.5,glow=.065),
        stone=mat('#a7a297','granite',1.24,rough=.72,glow=.052),
        rubber=mat('#424949',glow=.075),
        rail=mat('#a6b1b4',metal=.36,glow=.068),steel=mat('#4a5359',metal=.28,glow=.09),
        timber=mat('#976141','planks',2.1,rough=.64,glow=.10),
        oak=mat('#e0c19b','planks',1.74,rough=.55,glow=.13),
        seat=mat('#326196',rough=.68,glow=.14),lecture=mat('#3a7993',glow=.12),
        leaf=mat('#658982',glow=.105), burgundy=mat('#a24a49',glow=.11),
        green=mat('#244b43',rough=.87,glow=.105),
        screen=mat('#e2e4dc',rough=.88,glow=.24),
        monitor=mat('#1e272e',rough=.41,glow=.10),light=mat('#fffdf4',rough=.62,glow=1.13),
        sign=mat('#18394b',glow=.16),trim=mat('#dfb87d',glow=.26),shade=mat('#506d82',glow=.086),
        zone=[0]+[mat(c,glow=.106) for c in ['#37596e','#446a6a','#586981','#8a624b','#376579']])

def walkline(s,a,b,w,z0,z1):
    if math.dist(a,b)>.001:s.wall(a,b,w,z0,z1)

def edgeframe(a,b,up=0.):
    return Frame(*a,math.atan2(b[1]-a[1],b[0]-a[0]),up)

def spans(lines):
    if lines.is_empty:return
    if hasattr(lines,'geoms'):
        for curve in lines.geoms:yield from spans(curve)
    elif lines.geom_type in ('LineString','LinearRing'):
        pts=list(lines.coords)
        for a,b in zip(pts,pts[1:]):
            if math.dist(a,b)>.014:yield a,b

def doorvoid(wing,x,y,face,width=2.74,depth=2.1):
    return box(x-depth,y-width/2,x+depth,y+width/2) if face in 'EW' else box(x-width/2,y-depth,x+width/2,y+depth)
def gates(k,b):
    if k==1:
        for a,x,y,xx,yy in ENTRIES:
            if a[0]!=b:continue
            if a=='1A':
                yield doorvoid(a,-332.43 if x< -260 else -245.09,y,'W',2.39,.44),False
            elif a=='1B':yield doorvoid(a,-333.1,y,'W',2.86,1.78),True
            elif a=='3A':yield doorvoid(a,-331.91,y,'W',2.87,1.31),True
            elif a=='2A':yield doorvoid(a,-148.75,y,'E',3.42,.67),True
            elif a=='2C':yield doorvoid(a,-137.96,y,'E',2.9,1.95),True
            else:
                dx={'4A':-160.81,'4C':-161.35,'5A':-101.36,'5B':-101.36}[a]
                yield doorvoid(a,dx,y,'W',2.95,1.12),True
    for a,c,d,t,u,m,w,floors in LINKS:
        if k not in floors or b not in (a[0],c[0]):continue
        # y-axis links are specified south to north, independently of name.
        for r in [t,u]:
            if d=='x':p=doorvoid('',r,m,'E',min(w-.32,3.31),1.26)
            else:p=doorvoid('',m,r,'N',min(w-.32,3.28),1.28)
            yield p,True

class Project:
    def __init__(self,s):
        self.s=s
        self.m=paint(s)
        self.holes=Openings(s)
        self.data=dict(rooms=[],stairs=[],links=[],entries=ENTRIES,signs=[],banks=[],zones=[],lounge=[],
                       release=RELEASE,walls=[1306,1307,1308,1309,1317],levels=[],version=1,
                       terrain=GROUND,floor=zfloor(1),storey=STOREY)
        nav=s.cfg['navigation']
        assert nav['ranges']['landmarks']['blocks']==[557,1102]
        self.data['wallCheck']=[[i,*nav['walls'][i]] for i in self.data['walls']]
        self.data['check']=[[i,*nav['blocks'][i][0][0],*nav['blocks'][i][1:3]] for i in RELEASE]
        assert len(set(RELEASE))==len(RELEASE)
    def label(self,msg,x,y,z,face,w,h,back=None):
        # Anchor in world xyz. 'face' names the side looking toward the viewer.
        self.data['signs'].append([msg,round(x,3),round(y,3),round(z+GROUND,3),face,round(w,3),round(h,3)])
        if back:self.data['signs'][-1].append(back)
    def drawing(self,name,frame,detail=3):
        d=self.s.begin(name,detail,frame)
        d.module='boxue'
        return d
    def bridges(self):
        s,m=self.s,self.m
        for a,b,axis,t,u,c,w,floors in LINKS:
            for k in floors:
                f=Frame(t,c,0,GROUND) if axis=='x' else Frame(c,t,math.pi/2,GROUND)
                d=self.s.begin(nick(a)+'至'+nick(b)+'空中连廊 '+str(k)+'F',1,f)
                z=level(k)+.237
                l=u-t
                # Blend to the existing portico slab heights. The liminal
                # strips overlap the floor by less than one walking step.
                d.block(-.15,-w*.5,z-.156,l+.15,w*.5,z,m.ceiling,m.stone)
                s.floor(box(-.15,-w*.5,l+.15,w*.5),z,f)
                if (a,b)==('4A','5A'):
                    # Meet the existing curtain-wall rails at the edges of the
                    # ceiling. The walking strip is narrower than the glazing.
                    d.block(.28,-2.39,z+3.488,l-.28,2.39,z+3.58,m.ceiling)
                    for j in range(9):
                        dx=l*(j+.5)/9
                        d.box(dx,0,z+3.444,1.25,.42,.10,m.rail)
                        d.box(dx,0,z+3.377,1.17,.339,.045,m.light)
                if (a,b)==('1A','2A'):
                    # V59's high pergola had a post crossing the walkway at
                    # eye level. Retain the roof and transfer it to two jambs.
                    for px in (-244.383,-228.793):
                        self.holes.add((px-.26,c-.57,px+.26,c+.57),z-.03,z+3.805,only=(255,))
                        for sy in (-1,1):
                            dx=px-t
                            yy=sy*1.842
                            d.box(dx,yy,z+1.852,.401,.362,3.754,m.wall)
                            s.wall((dx-.19,yy),(dx+.19,yy),.36,z,z+3.79,f)
                        d.box(px-t,0,z+3.69,.429,4.067,.243,m.wall)
                for sign in (-1,1):
                    y=sign*(w*.5-.055)
                    s.wall((.08,y),(l-.08,y),.123,z-.17,z+1.13,f)
                    d.box(l*.5,y,z+.15,l,.123,.34,m.border)
                    for h in (.51,.85,1.08):d.box(l*.5,y,z+h,l,.06,.06,m.rail)
                    steps=max(2,round(l/2.25))
                    for j in range(steps+1):
                        d.box(.07+(l-.14)*j/steps,y,z+.56,.048,.054,1.057,m.steel)
                self.data['links'].append([a,b,k,*rnd(f.xy(-1.42,0)),*rnd(f.xy(l+1.42,0)),w])
    def stairs(self):
        s,m=self.s,self.m
        for wing,lower,upper,x,y,face,w,run in STAIRS:
            f=Frame(x,y,ANGLE[face],GROUND)
            self.data['stairs'].append([wing,lower,upper,x,y,face,w,run])
            for k in range(lower,upper):
                if wing=='1A' and k==1:continue
                z=zfloor(k)
                step=STOREY/24
                landing=1.83 if w>4.1 else 1.66
                t=run+landing
                d=self.drawing(nick(wing)+' 折返楼梯 '+str(k),f)
                # Remove the buried horizontal caps of the original solid
                # blocks, including the former second-floor gallery dead end.
                shaft=box(*f.xy(-w*.5+.01,.018),*f.xy(w*.5-.01,t-.02))
                self.holes.add(shaft.bounds,z+.02,z+STOREY+.17)
                if wing=='1A' and k==2:
                    self.holes.add((-330.67,23.22,-328.39,23.544),4.486,5.562,only=(310,))
                    s.wall((-332.3635,23.389),(-330.60,23.389),.175,4.48,5.48)
                for sign in (-1,1):
                    xl,xr=(-w/2,-.085) if sign==-1 else (.085,w/2)
                    # One landing, 12 treads each way. Identical rectangles
                    # in the graphics and the Nav grid keep feet on the nosings.
                    for i in range(12):
                        a=run*i/12;b=run*(i+1)/12
                        h=z+step*(i+1 if sign<0 else 24-i)
                        d.block(xl,a,h-.275,xr,b,h,m.ceiling,m.stone)
                        lip=a+.045 if sign<0 else b-.045
                        d.rect(xl+.02,lip-.024,xr-.02,lip+.024,h+.004,m.rubber)
                        s.floor(box(xl,a,xr,b),h,f)
                    h0=z+(step if sign<0 else STOREY)
                    h1=z+STOREY/2+(0 if sign<0 else step)
                    d.beam(((xl+xr)/2,0,h0-.25),((xl+xr)/2,run,h1-.25),xr-xl,.11,m.wall)
                    for v in (xl+.055,xr-.055):
                        for h in (.47,.96):
                            d.beam((v,0,h0+h),(v,run,h1+h),.058,.065,m.rail if h<.5 else m.timber)
                        for i in range(7):
                            e=i/6
                            d.box(v,run*e,h0*(1-e)+h1*e+.426,.041,.049,1.06,m.steel)
                        s.wall((v,0),(v,run),.115,z-.09,z+STOREY+.97,f)
                    u=sign*(w/2-.055)
                    s.wall((u,run),(u,t),.133,z-.10,z+STOREY+1.01,f)
                    d.box(u,(t+run)*.5,z+STOREY/2+.48,.133,t-run,1.03,m.lining)
                half=z+STOREY*.5
                s.wall((-w/2,t-.05),(w/2,t-.05),.14,z-.1,z+STOREY+1.,f)
                s.floor(box(-w/2,run,w/2,t),half,f)
                d.block(-w/2,run,half-.23,w/2,t,half,m.wall,m.stone)
                d.box(0,t-.064,half+.46,w,.13,.96,m.lining)
                d.box(0,t-.064,half+.975,w,.148,.065,m.timber)
                # Continue the railing around the upper void. The short
                # concrete parapet above belongs to the half-landing only.
                upper_z=z+STOREY
                edge=w*.5-.056
                fascia=STOREY-(level(k+1)-.358-z)
                d.box(0,t+.036,upper_z-fascia/2,w,.107,fascia,m.ceiling)
                for sign in (-1,1):
                    d.box(sign*(w/2+.035),t*.5,upper_z-fascia/2,.088,t,fascia,m.ceiling)
                for h in (.514,1.014):
                    material=m.timber if h>.8 else m.rail
                    d.box(0,t-.053,upper_z+h,w,.076,.066,material)
                    for sign in (-1,1):
                        d.box(edge*sign,t*.5,upper_z+h,.068,t,.066,material)
                for sign in (-1,1):
                    for u in (.33,1.):
                        d.box(edge*sign*u,t-.053,upper_z+.50,.05,.05,1.,m.steel)
                    for i in range(1,5):
                        d.box(edge*sign,i*t*.2,upper_z+.50,.05,.05,1.,m.steel)
                # No walking into the underside or off the upper stair edge.
                for at,left,right in [(z,.02,w/2),(z+STOREY,-w/2,-.02)]:
                    if at==z and k!=lower or at!=z and k+1!=upper:continue
                    s.wall((left,.023),(right,.023),.144,at-.059,at+1.,f)
                    d.box((left+right)/2,.023,at+.46,right-left,.142,.94,m.lining)
                    d.box((left+right)/2,.023,at+.97,right-left,.158,.065,m.timber)
                for k2 in ([k,k+1] if k==upper-1 else [k]):
                    px,py=f.xy(0,-.25)
                    where=('设备层  ↑' if k2==5 else nick(wing)+'  6F') if lower==5 else nick(wing)+'  '+str(k2)+'F'+('  ↑' if k2<upper else '')
                    self.label(where,
                               px,py,zfloor(k2)+2.93,{'N':'S','S':'N','E':'W','W':'E'}[face],2.04,.43)
                    for v in (-.73,.73):d.box(v,-.25,zfloor(k2)+3.414,.037,.044,.62,m.rail)
    def floor(self,p,b):
        return Storey(self,p,b)

class Storey:
    def __init__(self,project,p,b):
        self.job=project;self.m=m=project.m;self.s=s=project.s
        self.p=p;self.b=b;self.k=k=p.k
        self.z=z=zfloor(k)
        self.cut=project.holes
        self.rc=shape=p.shape(b)
        self.rooms=[r for r in p.rooms if r.wing.startswith(b)]
        self.h=level(k+1)-.358-z
        tag=nick(b)+' '+str(k)+'F'
        self.tag=tag
        self.frame=Frame(0,0,0,GROUND+z)
        self.d=d=project.drawing(tag+' 教学空间',self.frame)
        self.glass=s.begin(tag+' 玻璃',2,self.frame,kind=1)
        self.glass.module='boxue'
        # Switch to just this thin dark backing beyond the occupied zone.
        # It closes the newly cut openings without drawing whole classrooms.
        self.far=s.begin(tag+' 远窗',0,self.frame)
        self.far.module='boxue-far'
        # Openings in the boundary of the *union* of cores, so a room shared
        # by two cadastral rectangles never gets a second partition by mistake.
        skips=[]
        for rect,trim in gates(k,b):
            if not shape.boundary.intersects(rect):continue
            skips.append(rect)
            if trim:
                self.cut.add(rect.bounds,z-.011,z+(2.82 if k==1 else 3.12))
        legacy=box(-343,18.55,-240,39) if b=='1' and k<3 else box(0,0,0,0)
        core=shape.buffer(-.117,join_style=2).difference(legacy)
        self.cut.hollow(core,z-.014,z+self.h+.105)
        if not legacy.is_empty and legacy.area:
            lo=-298.73 if k==1 else -258.017
            self.cut.add((lo,22.32,-245.19,34.808),z-.081,z+self.h+.275)
            # Remove the decorative dummy room labels and jambs along this
            # section of the two lower corridors. Keep the original benches.
            self.cut.add((lo,22.285,-245.21,23.18),z-.078,z+3.85,only=(310,))
        voids=[]
        for a,li,hi,x,y,face,w,run in STAIRS:
            if a[0]!=b or not li<k<=hi:continue
            f=Frame(x,y,ANGLE[face]);depth=run+(1.83 if w>4.1 else 1.66)
            voids.append(box(*f.xy(-w/2,0),*f.xy(w/2,depth)))
        above=[]
        for a,li,hi,x,y,face,w,run in STAIRS:
            if a[0]!=b or not li<=k<hi:continue
            f=Frame(x,y,ANGLE[face])
            above.append(box(*f.xy(-w/2,-.03),*f.xy(w/2,run+(1.83 if w>4.1 else 1.66))))
        floor=shape.difference(unary_union(voids))
        under=shape.difference(unary_union(above))
        if legacy.area:
            extra=box(-298.71 if k==1 else -258.01,22.691,-245.11,34.906)
            floor=floor.difference(legacy).union(extra)
            # Reconnect the original floor surface under the removed dummy
            # doors. The untouched gallery sits 76 mm lower than this lining.
            x0=extra.bounds[0]
            d.block(x0-.022,22.269,-.101,-245.146,22.712,-.072,m.stone,m.floor)
            under=under.difference(legacy).union(box(x0,22.269,-245.11,34.906))
        d.cap(floor,0,m.floor)
        d.cap(under,self.h,m.ceiling,rev=True)
        s.floor(floor,z)
        for name,rects in p.footprints.items():
            if name.startswith(b):
                for rect in rects:project.data['zones'].append([name,k,*rect])
        self.paths=shape.boundary.difference(unary_union(skips))
        self.shell(legacy)
        if b=='5' and k in (2,3):
            # The public floor diagram leaves the north bay facing the
            # stairs as a student lounge, not a second teaching room.
            for x in (-96.8,-92.87,-88.94):
                y=-150.72
                d.box(x,y,.29,3.20,.765,.251,m.zone[5])
                d.box(x,y+.304,.704,3.18,.145,.58,m.lecture)
                for u in (-1.38,1.38):d.box(x+u,y,.127,.114,.68,.244,m.steel)
                for u in (-1.05,0,1.05):
                    d.box(x+u,y-.07,.461,1.025,.634,.109,m.lecture)
                    project.data['lounge'].append(rnd([x+u,y-.07,GROUND+z,k]))
                s.block(box(x-1.6,y-.40,x+1.6,y+.398),z,z+1.,self.frame)
            for x in (-95.0,-90.1):
                d.box(x,-153.69,.433,1.43,.781,.087,m.oak)
                for u in (-.58,.58):d.box(x+u,-153.69,.217,.086,.622,.432,m.steel)
                s.block(box(x-.715,-154.08,x+.715,-153.3),z,z+.48,self.frame)
                d.box(x,-153.77,self.h-.06,1.23,.48,.10,m.light)
        if k==6:
            for rects in p.footprints.values():
                l,v,r,t=rects[0]
                for j in range(3):
                    y=t-1.38-j*1.08
                    d.box(r-.88,y,1.044,1.02,1.04,2.088,m.lining)
                    d.box(r-1.405,y,1.08,.05,.947,1.84,m.rail)
                    d.box(r-1.441,y-.289,1.14,.038,.076,.224,m.steel)
                    for h in (1.54,1.61,1.68):d.box(r-1.44,y,h,.022,.609,.029,m.steel)
                s.block(box(r-1.45,t-4.08,r-.35,t-.85),z,z+2.09,self.frame)
                d.box(r-2.44,v+2.61,self.h-.083,.48,1.42,.151,m.light)
        for x,y,u,v in p.lights:
            if not shape.contains(Point(x,y)):continue
            for i in range(1+int(math.dist((x,y),(u,v))//5.45)):
                a=i/max(1,int(math.dist((x,y),(u,v))//5.45))
                X=x+(u-x)*a;Y=y+(v-y)*a
                if under.covers(Point(X,Y)):
                    d.box(X,Y,self.h-.058,1.16 if x!=u else .48,.48 if x!=u else 1.16,.103,m.light)
        for a,x,y,face,label,back in p.signs:
            if a[0]!=b:continue
            project.label(label,x,y,z+2.887,face,2.38,.42,back)
            along=face in 'NS'
            for t in (-.99,.99):d.box(x+(t if along else 0),y+(0 if along else t),3.31,.046,.046,.62,m.rail)
    def shell(self,legacy):
        m=self.m;s=self.s;z=self.z
        for a,b in spans(self.paths):
            if legacy.area and min(a[1],b[1])>18.60:
                lo=-298.70 if self.k==1 else -258.02
                if max(a[0],b[0])<=lo or max(a[1],b[1])<22.68:continue
                a=(max(lo,a[0]),max(a[1],22.68))
                b=(max(lo,b[0]),max(b[1],22.68))
            length=math.dist(a,b)
            if length<.018:continue
            walkline(s,a,b,.265,z-.10,z+STOREY)
            f=edgeframe(a,b,GROUND+z)
            if not self.rc.contains(Point(*f.xy(length/2,.065))):f=edgeframe(b,a,GROUND+z)
            self.wall(f,length)
    def wall(self,f,length):
        d=self.d;m=self.m;h=self.h
        d.frame=f;g=self.glass;g.frame=f
        # The inner lining is on the occupied side of the masonry. Place
        # glazing in the long window bays and keep service returns opaque.
        def plain(a,b):
            if b-a>.001:d.block(a,.04,-.03,b,.185,h+.045,m.wall)
        d.block(0,.176,0,length,.205,.148,m.border)
        bays=list(self.cut.windows(f,length,self.z+GROUND)) if length>1.42 else []
        if not bays:
            plain(0,length)
        else:
            # A bay is divided into vertical panes with a clerestory above.
            # Real openings let the user see the courtyard, rather than
            # looking into the fake 'lit room' facade at arm's length.
            low=1.12;top=2.924
            d.block(0,.041,-.04,length,.184,low,m.wall)
            d.block(0,.041,top,length,.184,h+.055,m.wall)
            last=0.
            for j,(x,u) in enumerate(bays):
                plain(last,x)
                last=u
                aperture=box(*f.xy(x,-.46),*f.xy(u,.195))
                self.cut.add(aperture.bounds,self.z+low-.01,self.z+top+.01,window=True)
                g.face([(x,.05,low),(u,.05,low),(u,.05,top),(x,.05,top)],699)
                self.far.frame=f
                self.far.face([(x-.08,.055,low-.08),(u+.08,.055,low-.08),
                               (u+.08,.055,top+.08),(x-.08,.055,top+.08)],684)
                d.block(x-.09,-.063,low-.071,u+.09,.302,low+.044,m.lining)
                d.block(x,-.061,top-.086,u,.16,top,m.steel)
                d.block(x,-.019,2.626,u,.115,2.682,m.steel)
                panes=max(1,round((u-x)/1.47))
                for i in range(panes+1):
                    xx=x+(u-x)*i/panes
                    d.block(xx-.031,-.047,low,xx+.031,.108,top,m.steel)
                if u-x>2.1 and j%2==0:
                    d.box(x+.061,.201,1.994,.342,.089,2.431,m.shade)
            plain(last,length)
        d.frame=self.frame;g.frame=self.frame
