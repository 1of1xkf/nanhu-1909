"""Low-cost teaching rooms. Visual rows and seat colliders have one source."""
import math
from shapely.geometry import box,LineString
from scene import Frame,rnd
from .layout import STUDY,nick,GROUND,level
from .structure import spans

# Frame: viewer in corridor, local +Y into classroom, local X to their right.
def doorframe(room,z):
    l,b,r,t=room.rect
    a,x,y,w,d={
        'S':(0,l,b,r-l,t-b),'N':(math.pi,r,t,r-l,t-b),
        'E':(math.pi/2,r,b,t-b,r-l),'W':(-math.pi/2,l,t,t-b,r-l)
    }[room.side]
    return Frame(x,y,a,z),w,d

def entrances(r,w):
    if r.legacy:
        return {'1A101':[(-321.135,22.805),(-300.873,22.805)],
                '1A201':[(-321.075,22.805),(-300.858,22.805)],
                '1A202':[(-297.276,22.805),(-280.502,22.805)],
                '1A203':[(-276.92,22.805),(-260.147,22.805)]}[r.name]
    # Clearance at stair backs, inside corners, the recessed central door,
    # and the original corridor seating on Bo 1 A.
    if r.wing=='1A' and r.rect[1]>29:return [w-1.135]
    if r.wing=='2A' and r.rect[1]>26:return [w-1.135]
    if r.wing=='3A' and r.kind=='wc':return [w-1.38]
    if r.wing=='4A' and r.kind=='wc':return [1.53]
    if r.wing=='1C' and r.side=='W':return [2.09]
    if r.name=='5A407':return [r.rect[3]+160.18]
    if r.kind=='auditorium':return [1.94,w-1.94]
    if r.wing=='5A' and r.side=='W':return [w-.5*( -160.18-r.rect[1])]
    if r.wing in ('5B','5C') and r.side=='W':return [w*.5]
    if r.wing=='4B' and r.side=='E':return [-205.20-r.rect[1]]
    if r.wing=='4C' and r.side=='E' and r.kind!='wc':return [-248.63-r.rect[1]]
    if r.wing=='2C' and r.k==4:return [w*.5]
    if r.kind in ('office','wc','study','tutorial','cafe'):return [w*.5]
    if w<8:return [w*.5]
    if w<13.45:return [w-1.55]
    return [1.63,w-1.63]

def templates(job):
    s=job.s;m=job.m
    for i,color in enumerate((m.seat,m.lecture,m.leaf,m.burgundy)):
        # One compact shared chair + desk mesh for every room of this type.
        # Table front is toward -Y, character position is the seat centre.
        d=s.begin('公教桌椅'+str(i))
        d.module='boxue-prop'
        sh=.058
        d.box(0,-.395,.748,.597,.391,.067,m.oak)
        d.box(0,-.565,.595,.565,.041,.272,m.timber if i!=2 else m.lining)
        for sign in (-1,1):
            x=.229*sign
            d.box(x,-.312,.365,.047,.066,.722,m.steel)
            d.box(x,-.106,.046,.062,.594,.081,m.steel)
            d.box(x,.062,.247,.043,.052,.427,m.steel)
        d.box(0,.002,.424,.467,.369,.068,color)
        d.box(0,.178,.666,.455,sh,.414,color)
        d.box(0,.183,.884,.421,.054,.031,color)

class Classroom:
    def __init__(self,q,r):
        self.q=q;self.r=r;self.s=s=q.s;self.m=m=q.m
        z=q.z
        f,w,d=doorframe(r,GROUND+z)
        self.f=f
        self.w=w;self.d=d
        self.o=o=q.d
        self.num=len(q.job.data['rooms'])
        centers=entrances(r,w)
        doors=centers if r.legacy else [rnd(f.xy(c,0)) for c in centers]
        self.info=info=dict(id=r.name,wing=r.wing,level=r.k,kind=r.kind,rect=rnd(r.rect),
                            side=r.side,doors=doors,seats=0,legacy=r.legacy)
        q.job.data['rooms'].append(info)
        if r.legacy:return
        o.frame=f
        # Contracted wall faces meet without doubled co-planar surfaces where
        # two rooms share a divider. Where the exterior is glazed, no extra
        # classroom partition is put in front of it.
        def partition(x1,y1,x2,y2,offsetX,offsetY):
            wall=LineString([f.xy(x1,y1),f.xy(x2,y2)])
            for a,b in spans(wall.intersection(q.inner)):
                # Stop where the interior lining begins, without leaving a slit
                # down the edge of each divider next to the window sill.
                lo,hi=f.local(*a);u,v=f.local(*b)
                end=.384
                if abs(u-lo)>.01:
                    lo-=end if lo>.001 else 0
                    u+=end if u<x2-.001 else 0
                else:
                    hi-=end if hi>.001 else 0
                    v+=end if v<y2-.001 else 0
                self.side(lo,hi,u,v,offsetX,offsetY)
        partition(0,0,0,d,.049,0)
        partition(w,0,w,d,-.049,0)
        partition(0,d,w,d,0,-.049)
        # Trim the stone edge at windows and cover the floor inside each room.
        o.rect(.07,.087,w-.07,d-.07,.006,m.tile)
        width=min(1.76 if r.kind in ('tier','auditorium') else 1.61,w-.91)
        start=0.
        for j,c in enumerate(centers):
            l=c-width/2;u=c+width/2
            assert l>.06 and u<w-.06,(r,c,w)
            self.front(start,l)
            self.door(l,u,j)
            start=u
        self.front(start,w)
        if r.kind=='wc':self.utility()
        elif r.kind in ('office','cafe'):self.staff()
        else:self.teaching()
        o.frame=q.frame
    def side(self,x,y,u,v,ox,oy):
        m=self.m;o=self.o
        a,b=sorted((x,u));c,d=sorted((y,v))
        o.box((a+b)/2+ox,(c+d)/2+oy,self.q.h*.5,b-a+abs(ox)*1.965,d-c+abs(oy)*1.965,self.q.h,m.paper)
        o.box((a+b)/2+2*ox,(c+d)/2+2*oy,.077,b-a+.027,d-c+.027,.154,m.border)
        self.s.wall((x,y),(u,v),.19,self.q.z,self.q.z+self.q.h,self.f)
    def front(self,l,u):
        if u-l<=.005:return
        o=self.o;m=self.m;z=self.q.z
        o.block(l,-.088,0,u,.091,self.q.h,m.wall)
        o.block(l,-.103,0,u,.107,.143,m.border)
        o.block(l,-.094,.921,u,-.089,1.002,m.lining)
        self.s.wall((l,0),(u,0),.19,z,z+self.q.h,self.f)
    def door(self,l,u,j):
        m=self.m;o=self.o;r=self.r
        # Open, flush jambs. No pivoting leaf obstructs a continuous player
        # path. The door number is read from both the hall and the minimap.
        for x in (l,u):o.box(x,0,1.237,.103,.244,2.474,m.timber)
        o.block(l-.056,-.114,2.41,u+.054,.116,2.53,m.timber)
        o.block(l,-.085,2.53,u,.085,self.q.h,m.wall)
        o.block(l+.045,-.102,2.598,u-.045,-.087,2.95,m.shade)
        o.box((l+u)/2,-.125,2.771,.041,.06,.362,m.rail)
        self.s.wall((l,0),(u,0),.19,self.q.z+2.41,self.q.z+self.q.h,self.f)
        caption=r.name[1:] if r.name[2].isdigit() else r.name[2:]
        x,y=self.f.xy((l+u)*.5,-.152)
        self.q.job.label(caption,x,y,self.q.z+2.769,r.side,min(u-l-.14,1.30),.354)
        # Side colour coding, readable at eye level when approaching obliquely.
        x=l-.19 if l>.32 else u+.19
        if .12<x<self.w-.12:
            o.box(x,-.13,1.598,.167,.067,.913,m.zone[int(r.wing[0])])
            o.box(x,-.166,1.936,.142,.011,.049,m.trim)
    def lamps(self,w,d):
        m=self.m;o=self.o
        n=max(1,round(w/4.16));l=max(1,round(d/4.15))
        for i in range(n):
            for j in range(l):
                x=w*((i+.5)/n-.5);y=d*(j+.5)/l
                o.box(x,y,self.q.h-.067,1.194,.387,.096,m.rail)
                o.box(x,y,self.q.h-.13,1.108,.338,.044,m.light)
    def utility(self):
        w,d=self.w,self.d;o=self.o;m=self.m;z=self.q.z
        n=max(1,int((w-1.61)//1.35));l=1.21*n
        for i in range(n+1):
            x=w-.33-i*1.21
            o.box(x,d-1.02,1.032,.077,1.74,1.92,m.lining)
            if i<n:
                o.box(x-.597,d-1.87,1.057,1.12,.068,1.771,m.shade)
                o.box(x-.16,d-1.916,1.23,.062,.036,.144,m.rail)
        self.s.block(box(w-.38-l,d-1.935,w-.27,d-.21),z,z+2.04,self.f)
        length=min(3.6,d-2.44)
        if length>.72:
            y=length*.5+.42
            o.box(.52,y,.828,.703,length,.139,m.lining)
            o.box(.23,y,1.665,.052,length,.928,m.shade)
            for i in range(max(1,int(length))):
                yy=.4+(i+.5)*length/max(1,int(length))
                o.box(.56,yy,.915,.391,.531,.055,m.paper)
                o.box(.352,yy,1.019,.071,.078,.253,m.rail)
            self.s.block(box(.13,.42,.87,length+.42),z,z+.94,self.f)
        o.box(w*.5,d*.46,self.q.h-.08,1.04,.528,.151,m.light)
    def staff(self):
        w,d=self.w,self.d;o=self.o;m=self.m;z=self.q.z
        if self.r.kind=='cafe':
            o.box(w/2,d-.74,1.2,w-1.34,.663,2.4,m.timber)
            for h in (.82,1.25,1.73,2.17):o.box(w/2,d-1.10,h,w-1.42,.13,.078,m.oak)
            o.box(w/2,d-2.5,.558,w-4.24,.82,1.104,m.zone[4])
            o.box(w/2,d-2.5,1.132,w-4.13,.921,.082,m.oak)
            self.s.block(box(2.08,d-2.97,w-2.08,d-2.05),z,z+1.163,self.f)
            self.s.block(box(.63,d-1.18,w-.63,d-.31),z,z+2.42,self.f)
        else:
            o.box(w/2,d-1.46,.74,1.89,.72,.077,m.oak)
            for dx in (-.85,.85):o.box(w/2+dx,d-1.46,.375,.105,.624,.721,m.timber)
            o.box(w/2+.36,d-1.49,1.017,.573,.122,.417,m.monitor)
            o.box(w/2,d-.775,.445,.51,.485,.116,m.seat)
            o.box(w/2,d-.566,.693,.53,.128,.63,m.seat)
            self.s.block(box(w/2-.94,d-1.82,w/2+.94,d-.53),z,z+1.20,self.f)
            if w>4.9:
                o.box(.51,d*.62,1.05,.645,1.84,2.10,m.lining)
                self.s.block(box(.187,d*.62-.92,.849,d*.62+.92),z,z+2.10,self.f)
        o.box(w*.5,d*.41,self.q.h-.085,1.24,.522,.123,m.light)
    def teaching(self):
        r=self.r;w,d=self.w,self.d
        if w>d+.6 and r.name!='5A407':
            f=self.f.shift(w,d/2,math.pi/2)
            w,d=d,w
        else:f=self.f.shift(w/2,d,math.pi)
        o=self.o;o.frame=f;m=self.m;z=self.q.z
        self.lamps(w,d)
        study=r.kind in ('study','tutorial')
        assembly=r.name=='5A407'
        # A projecting wing can put the lecturer's wall on an exterior
        # window grid. Back the board with an opaque lining in those bays.
        wall=LineString([f.xy(-w/2+.4,0),f.xy(w/2-.4,0)])
        if wall.distance(self.q.rc.boundary)<.51:
            margin=min(1.35 if study else .35,w*.12)
            o.block(-w/2+margin,.015,.01,w/2-margin,.132,self.q.h-.006,m.paper)
            o.block(-w/2+margin,.131,.01,w/2-margin,.143,.146,m.border)
        if not study:
            bw=min(10.4 if assembly else 6.49,w-.98)
            if not assembly:
                o.box(0,.211,1.699,bw,.122,1.585,m.rail)
                o.box(0,.284,1.699,bw-.117,.064,1.473,m.green)
                o.box(0,.383,.974,bw,.186,.058,m.rail)
                o.box(0,.485,2.833,bw-.14,.217,.087,m.light)
            if assembly:
                # The lecture hall shares the auditorium seating model,
                # with a full-width projection screen and timber proscenium.
                o.box(0,.394,1.786,bw,.16,2.569,m.timber)
                o.box(0,.477,1.816,5.217,.035,2.468,m.steel)
                o.box(0,.515,1.816,5.109,.062,2.366,m.screen)
                o.box(0,.389,3.18,bw,.348,.098,m.rail)
                o.box(0,.452,3.122,bw-.19,.183,.023,m.light)
                for sgn in (-1,1):
                    for i in range(6):
                        o.box(sgn*(2.827+i*.421),.505,1.763,.168,.11,2.54,m.oak)
                o.block(-6.42,.192,.011,6.42,1.993,.146,m.timber,m.oak)
                self.s.floor(box(-6.42,.192,6.42,1.993),z+.146,f)
            elif r.kind in ('seminar','smart','micro') or r.wing in ['5B','5C']:
                count=2 if r.kind=='smart' or r.wing=='4B' or r.wing=='5A' and r.k<=3 else 1
                for j in range(count):
                    x=(j-(count-1)*.5)*bw/count
                    sw=min(2.38,bw/count-.21)
                    o.box(x,.381,1.756,sw,.11,1.37,m.monitor)
                    o.box(x,.448,1.756,sw-.12,.043,1.25,m.shade)
            elif w>8.2:
                o.box(.151*bw,.406,1.94,.405*bw,.065,1.63,m.screen)
                o.box(.151*bw,.42,2.8,.425*bw,.16,.115,m.steel)
            at=-3.48 if assembly else -min(1.27,w*.137) if w>7.2 else 0
            stage=.146 if assembly else 0
            o.box(at,1.38,.535+stage,1.275,.642,1.025,m.lining)
            o.box(at,1.38,1.062+stage,1.382,.728,.085,m.oak)
            o.box(at,1.714,.65+stage,1.01,.042,.615,m.zone[int(r.wing[0])])
            o.box(at+.29,1.485,1.238+stage,.486,.114,.296,m.monitor)
            self.s.block(box(at-.69,1.02,at+.69,1.746),z,z+1.103+stage,f)
        else:
            o.box(0,.22,1.68,min(3.25,w-.64),.096,1.16,m.lining)
            if r.kind=='tutorial':
                o.box(0,.28,1.68,min(3.12,w-.77),.047,1.05,m.paper)
                o.box(0,.33,1.111,min(3.2,w-.71),.12,.035,m.rail)
                # A compact tea station on the side, outside the door axis.
                if w>4.72:
                    x=w*.5-.57
                    o.box(x,.652,.458,.71,.661,.891,m.timber)
                    o.box(x,.652,.923,.73,.68,.053,m.oak)
                    o.box(x,.568,1.203,.401,.338,.517,m.steel)
                    o.box(x,.752,1.199,.256,.066,.336,m.lining)
                    self.s.block(box(x-.37,.306,x+.37,.997),z,z+1.467,f)
        # The seat count is geometric for ordinary classrooms. For the study
        # annexes fix the exact register total, even when a bay is asymmetric.
        tier=r.kind in ('tier','auditorium') and d>12.6
        pitch=.636 if r.wing=='2C' else .604
        if study:
            total=STUDY.get(r.name,12)
            pairs={8:(4,2),10:(5,2),12:(4,3),14:(7,2),16:(4,4),20:(5,4),28:(4,7),30:(5,6)}
            rows,cols=pairs[total]
            if rows>d-1.05:
                for n in range(3,9):
                    if not total%n and total/n*pitch+1.79<w and n<=d-1.16:rows,cols=n,total//n;break
            groups=[cols] if cols<5 else [cols//2,cols-cols//2]
            first=1.82 if d<8 else 2.12
            stride=min(1.53,(d-first-1.405)/(rows-1))
            gap=1.19
            if cols==2:
                # Leave the clear central aisle on axis with the single door.
                groups=[1,1]
                first=2.36 if d>8 else 1.41
                gap=min(1.56,w-2*pitch-.83)
                stride=min(1.35,(d-first-1.05)/(rows-1))
        else:
            first=3.28 if d>11 else 2.98
            stride=1.005 if tier else 1.104
            gap=1.45 if r.wing=='2C' else 1.19
            rows=max(1,int((d-1.357-first)/stride)+1)
            # The last seating tier must not end in a vertical drop into
            # the door. Reserve the stair going plus a transverse aisle.
            if tier:
                while rows>2:
                    rise_back=min(1.05,.129*((rows-1)//2))
                    going=max(0,math.ceil(rise_back/.169)-1)*.294
                    if first-.667+rows*stride+going+1.171<=d:break
                    rows-=1
            count=4 if assembly else 3 if w>=10.24 else 2 if w>=5.77 else 1
            cols=max(2,int((w-2.51-(count-1)*gap)/pitch))
            if count==4:groups=[4,6,6,4]
            elif count==3:
                side=max(2,cols//4)
                groups=[side,cols-2*side,side]
            elif count==2:groups=[cols//2,cols-cols//2]
            else:groups=[cols]
        assert stride>=.82 and sum(groups)*pitch+gap*(len(groups)-1)<w-(.8 if study and cols==2 else 1.52),(r,rows,groups,stride)
        width=sum(groups)*pitch+(len(groups)-1)*gap
        start=-width/2
        rise=min(.129,1.05/max(1,math.floor((rows-1)/2))) if tier else 0
        code=3 if r.kind=='auditorium' else 2 if study else 1 if r.kind in ('seminar','smart') else 0
        banks=[]
        for group in groups:
            banks.append((start,group));start+=group*pitch+gap
        for j in range(0,rows,2 if tier else rows):
            n=min(rows-j,2 if tier else rows)
            y=first+j*stride
            h=round((j//2)*rise,5)
            y0=y-.667;y1=y0+n*stride
            if h:
                left=width*.5+.196
                o.block(-left,y0,.01,left,y1,h,m.stone,m.tile)
                o.rect(-left,y0+.017,left,y0+.058,h+.004,m.border)
                self.s.floor(box(-left,y0,left,y1),z+h,f)
            for x,cols0 in banks:
                self.s.block(box(x,y-.59,x+cols0*pitch,y+(n-1)*stride+.208),z+h,z+h+.887,f)
        if tier and rows>=3:
            rear=first-.667+rows*stride
            height=round(((rows-1)//2)*rise,5)
            steps=math.ceil(height/.169)
            # Align both the visible stair and its support with each clear
            # passage. The side aisles remain level for the front doors.
            routes=[]
            for (x,cols0),(right,_) in zip(banks,banks[1:]):
                left=x+cols0*pitch
                mid=(left+right)*.5
                for i in range(1,steps):
                    y=rear+(i-1)*.294
                    alt=round(height*(steps-i)/steps,5)
                    o.block(left-.017,y,.009,right+.017,y+.294,alt,m.stone,m.tile)
                    o.rect(left,y+.23,right,y+.271,alt+.004,m.rubber)
                    self.s.floor(box(left-.017,y,right+.017,y+.294),z+alt,f)
                routes.append([*rnd(f.xy(mid,d-.61)),*rnd(f.xy(mid,2.34))])
            self.info['aisles']=routes
            if height>.38:
                for x,cols0 in banks:
                    w0=cols0*pitch
                    o.box(x+w0/2,rear-.058,height+.78,w0,.083,.068,m.timber)
                    for u in (x+.067,x+w0-.067):
                        o.box(u,rear-.058,height+.39,.043,.061,.78,m.steel)
        for x,cols0 in banks:
            cx,cy=f.xy(x+pitch/2,first)
            self.q.job.data['banks'].append([self.num,*rnd((cx,cy,z+GROUND,math.cos(f.angle),math.sin(f.angle),
                                                        cols0,rows,pitch,stride,rise,code),6)])
        self.info['seats']=rows*sum(groups)
        self.info['front']=rnd(f.xy(0,.38))
        self.info['aim']=rnd(f.xy(0,2.271 if not study else .708))
        if r.name in STUDY:assert self.info['seats']==STUDY[r.name]

def fill(q):
    q.inner=q.rc.buffer(-.545,join_style=2)
    for r in q.rooms:Classroom(q,r)
