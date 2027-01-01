"""力行楼西立面、南向遮阳系统和架空连廊。沿用南地块坐标，单位为米。

西正视、南侧高点和东南视角参考矿大 e 发布竣工图文。楼名来自用户
提供的西南实拍，按石材水平缝校正透视后逐笔挤出。非测绘尺寸。
"""
import math,json
import numpy as np
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
from scene import Frame,HERE,rnd

F=Frame(-595.,-617.,math.radians(-27),4.4206)
B=Frame(-419.6,-576.7,0,4.4206)
# West elevation, local u=0 at the north edge of the return wall, u positive south.
W=F.shift(107.24,36.24,-math.pi/2)
GLASS,LIT,SPANDREL=1126,1125,1124
TOP=32.68
DECK=5.12
LEVELS=[(10.59,12.96),(13.79,17.33),(18.23,21.81),(22.74,26.26),(27.15,30.71)]

class Finish:
    def __init__(self,s):
        m=s.mat
        self.tile=[m(c,'single',scale=3.4,rough=.72)for c in ('#dedad1','#ddd8ce','#e1dcd3','#dbd6cc','#dfdad0')]
        self.stone=self.tile[0]
        self.fin=m('#e2dfd5','single',2.8,.66)
        self.joint=m('#857f75',rough=.9)
        self.crease=m('#a39f97',rough=.86)
        self.soffit=m('#b4aea2','single',3.4,.83)
        self.edge=m('#434c52',rough=.44,metal=.45)
        self.black=m('#203039',rough=.41,metal=.46)
        self.gasket=m('#162022',rough=.61,metal=.25)
        self.metal=m('#88918e',rough=.4,metal=.58)
        self.frame=m('#7d8582',rough=.37,metal=.42)
        self.silver=m('#c3c7bf',rough=.42,metal=.48)
        self.hood=m('#c6c2b6','single',3.8,.53,.08)
        self.handrail=m('#565e5c',rough=.36,metal=.65)
        self.red=m('#97392a','single',3,.55,.18)
        self.redside=m('#863024',rough=.62,metal=.11)
        self.grout=m('#72281f',rough=.69)
        self.sign=m('#103960',rough=.38,metal=.21,glow=.087)
        self.returned=m('#0b2139',rough=.53,metal=.5)
        self.sheen=m('#285477',rough=.31,metal=.54)
        self.strip=m('#43ae83',rough=.4,glow=.095)
        self.lip=m('#d3cec1','cement',3.8)
        self.floor=m('#bdbcb3','pavers',4.2,.75)
        self.trim=m('#8d8b85','single',4.2,.8)
        self.tinted=m('#739194',rough=.26,metal=.32)
        self.sash=m('#718b98',rough=.23,metal=.48)
        self.hedge=m('#60823f','carpet',2.1,.84)
        self.lawn=m('#7d964e','lawn',3.7,.86)
        self.earth=m('#755b47','soil',2.9,.84)
        self.apron=m('#cbc9bc','pavers',4.7,.72)


def recess(s,src,xyz):
    # Cut the old NW podium corner back to the actual recess. Split triangles
    # at the three planes, keeping their winding and original material. This
    # avoids moving any of the shared roof or window vertices on other bays.
    x,y,z=xyz
    tests=((0,112.67,-1),(1,36.213,1),(2,DECK-.08,1))
    keep=np.ones(len(src.tri),bool)
    for axis,bound,direction in tests:
        keep &= ((xyz[axis]*direction>bound*direction)[src.tri]).any(axis=1)
    v=np.stack(xyz,axis=1)
    rim=s.begin('力行楼裙房·西侧露台退台收口',0,F)
    def clip(poly,axis,bound,direction):
        inner=[];outer=[]
        a=poly[-1]
        for b in poly:
            ia=direction*(a[axis]-bound)>=0
            ib=direction*(b[axis]-bound)>=0
            if ia!=ib:
                p=a+(b-a)*((bound-a[axis])/(b[axis]-a[axis]))
                inner.append(p);outer.append(p)
            (inner if ib else outer).append(b)
            a=b
        return inner,outer
    for i in np.flatnonzero(keep):
        ids=src.tri[i]
        poly=list(v[ids])
        for axis,bound,direction in tests:
            poly,part=clip(poly,axis,bound,direction)
            if len(part)>=3:rim.face(part,int(src.site[ids[0]]))
            if len(poly)<3:break
    return keep

def corner(s):
    # V59 navigation stores the podium as one continuous footprint. Insert
    # three edges in place of the old NW corner, using the same origin as
    # the clipped mesh above. The terrace has its own support below the cut.
    rows=s.cfg['navigation']['blocks']
    i=next(i for i,r in enumerate(rows)if r[1:3]==[-.25,10.2]and len(r[0])==16 and
           math.dist(r[0][6],F.xy(108.2,46.3))<.01)
    return dict(block=i,count=16,at=6,original=rows[i][0][6],
        replacement=rnd(F.outline([(112.67,46.3),(112.67,36.213),(108.2,36.213)]),5))

def prepare(s):
    # Remove the superseded modules only. East stair tower, atria, theatre
    # interiors, structural court and original street scene are not rebuilt.
    removed=0
    for m in s.meshes('^力行楼(?:A区·|·高架庭院)'):
        x,y,z=F.local3(m.p)
        if m.name.endswith('七层主楼'):
            assert m.info['id']==610 and set([GLASS,LIT,SPANDREL])<=set(m.site)
            south=(x>112.70)&(x<210.18)&(y<25.20)&(z<31.98)&(z>9.98)
            end=(x<112.96)&(y>24.70)&(y<46.50)&(z>.50)
            drum=(x<119)&(y>45.70)&(z>9)&(z<27.5)
            remove=m.mask(south)|m.mask(end)|m.mask(drum)
        elif m.name.endswith('实训裙房'):
            # Long raised glass ridge and small dark roof pads in the old mesh.
            pads=(x>120)&(x<206)&(y>-5.4)&(y<2.3)&(z>10.395)
            ridge=(x>141)&(x<182)&(y>9)&(y<20)&(z>10.21)
            remove=m.mask(pads)|m.mask(ridge)|recess(s,m,(x,y,z))
            # Open the three larger workshop bays on the upper storey.
            for start in (121.2,152.66,184.16):
                remove|=m.mask((x>start+.34)&(x<start+6.15)&(y<-14.76)&(z>5.21)&(z<8.79))
            remove|=m.mask((x<108.33)&(y>17.66)&(y<23.61)&(z>5.21)&(z<8.79))
        elif m.name.endswith('高架庭院'):
            # Replace the three round red supports, keeping the structural core.
            assert m.info['id']==612 and np.sum(m.site==1129)==108
            remove=m.mask(m.site==1129)
        elif m.name.endswith('屋面遮阳与光伏'):
            # The high western crown is a thin, uninterrupted coping in both
            # photographs. Retain only the two rows at the back of the roof.
            remove=m.mask(y<41.64)
        else:continue
        s.remove(m,remove)
        removed+=int(remove.sum())
    assert removed>12000,removed
    return removed

def panel(d,a,b,y,z,t,m):
    d.face([(a,y,z),(b,y,z),(b,y,t),(a,y,t)],m)

def ashlar(d,m,a,b,y,z,t,step=.58,w=1.52):
    # Thin staggered reveals. Shared substrate also shows between the stones.
    panel(d,a,b,y,z,t,m.joint)
    rows=max(1,round((t-z)/step))
    for j in range(rows):
        lo=z+(t-z)*j/rows;hi=z+(t-z)*(j+1)/rows
        x=a-(w*.5 if j%2 else 0.);k=0
        while x<b-.001:
            l,r=max(a,x),min(b,x+w)
            if r>l+.04:
                p=m.tile[(j*37+17*k+j*k*13)%len(m.tile)]
                panel(d,l+.007,r-.007,y-.012,lo+.0075,hi-.0075,p)
            x+=w;k+=1

def sign(d,m,txt,x,z,size,depth=.115,offset=0):
    data=json.loads((HERE/'lixing-outline.json').read_text(encoding='utf8'))
    def place(u,v,h):return (x+u,-offset-h,z+v)
    for path in data[txt]:
        p=Polygon(np.asarray(path[0])*size,[np.asarray(h)*size for h in path[1:]])
        assert p.is_valid
        # Dark folded metal return, small blue edge and front enamel.
        d.sides(p,.002,depth-.013,m.returned,place)
        d.prism(p,depth-.013,depth,m.sheen,m.sign,place)

def awning(d,m,x,w,y,z,t,drop=.23):
    # Outward hinged window, with the projecting lower edge reflecting the sky.
    a,b=x-w*.5,x+w*.5
    p=(a,y-drop,z);q=(b,y-drop,z);r=(b,y,t);v=(a,y,t)
    d.face([p,q,r,v],m.sash)
    d.face([p,v,r,q],GLASS)
    for a,b in [(p,q),(q,r),(v,p)]:d.beam(a,b,.044,.045,m.edge)

def window(d,m,a,b,y,z,t,n,lit=False,section=.53,opening=()):
    panel(d,a,b,y+.008,z,t,m.gasket)
    w=(b-a)/n
    cz=z+(t-z)*section
    for j in range(n):
        l=a+j*w;r=l+w
        panel(d,l+.025,r-.025,y-.016,z+.025,t-.028,LIT if lit else GLASS)
        if j in opening:awning(d,m,l+w*.5,w-.09,y-.068,cz+.031,t-.037,.255)
    for j in range(n+1):
        d.box(a+j*w,y-.05,(z+t)*.5,.062,.096,t-z,m.black)
    for zz in (z,cz,t):d.box((a+b)*.5,y-.062,zz,b-a+.07,.083,.057,m.edge)

def western_end(s,m):
    d=s.begin('力行楼西立面·楼名石墙',0,W)
    # Flush stone gable continuing all the way down to the workshop entrance.
    d.block(.01,.016,.03,11.42,6.01,32.62,m.stone)
    d.block(11.36,.016,.03,12.13,.784,32.62,m.stone)
    d.block(11.36,.762,.03,12.13,6.01,10.20,m.stone)
    s.block(box(107.25,24.11,112.74,36.27),-.2,32.63,F)
    d.block(-.03,-.049,32.61,12.16,5.99,32.75,m.edge)
    d.box(6.07,.03,32.775,12.22,.208,.044,m.black)
    ashlar(d,m,0,12.14,0,.20,10.28)
    ashlar(d,m,0,9.15,0,10.28,13.12)
    ashlar(d,m,0,12.14,0,13.12,32.60)
    window(d,m,9.16,12.09,-.028,10.29,13.09,3,section=.75)
    d.box(6.02,-.058,.19,12.26,.2,.28,m.trim)
    # The silhouette follows the name on the photographed wall, not a UI font.
    for ch,h,scale in [('力',24.65,1.92),('行',21.58,2.03),('楼',18.50,1.99)]:
        sign(d,m,ch,5.87,h,scale,.104,.019)
    # Recessed glazed stair bay. Deeper service core ends one tier above the wing.
    d=s.begin('力行楼A区·西翼高窗',0,W.shift(0,4.66))
    d.block(-7.60,.14,5.08,-.005,6.04,31.07,m.stone)
    d.block(-7.58,.018,5.07,-4.03,6.18,33.15,m.stone)
    d.block(-7.65,-.025,33.11,-3.91,6.34,33.26,m.edge)
    d.block(-4.08,.111,31.02,.02,5.78,31.14,m.black)
    ashlar(d,m,-7.58,-4.03,0,5.17,33.095)
    for j,(z,t) in enumerate([(5.19,8.47),*LEVELS]):
        window(d,m,-4.03,-.028,.102,z,t,4,lit=j==2,section=.71 if not j else .64)
        d.block(-4.02,-.021,t,-.012,.175,t+.103,m.fin)
    # A区 stands back slightly under shorter coping, with three narrow slit windows.
    d.block(-18.47,.065,5.09,-7.59,3.443,30.24,m.stone)
    d.block(-18.495,-.045,30.23,-7.493,3.47,30.391,m.edge)
    d.block(-18.41,.15,30.39,-7.76,3.30,30.43,m.soffit)
    ashlar(d,m,-18.48,-7.59,.045,5.17,30.225)
    sign(d,m,'A区',-16.97,23.49,1.02,.083,-.029)
    for j in range(6):
        a=5.69+4.121*j
        for i,u in enumerate([-14.65,-13.13,-11.61,-8.31]):
            panel(d,u-.382,u+.382,-.019,a,a+3.057,m.gasket)
            panel(d,u-.311,u+.311,-.033,a+.052,a+3.005,LIT if j==1 and i==3 else GLASS)
            for x in (u-.45,u+.45):d.box(x,-.018,a+1.529,.143,.235,3.134,m.fin)
            d.box(u,-.073,a+2.146,.708,.09,.042,m.edge)
            d.box(u,-.049,a-.039,.931,.167,.093,m.fin)
            if (i,j) in ((0,1),(1,1),(2,1),(1,4)):awning(d,m,u,.61,-.085,a+2.19,a+3.017)
    d.block(-18.47,.20,-.15,-9.78,3.38,DECK+.10,m.stone)
    s.block(box(111.9,36.22,112.74,46.37),-.2,33.2,F)
    s.block(box(111.9,46.28,115.38,54.72),-.2,30.36,F)
    # Dark aluminium door at the landing and a pair of safety decals.
    for a in (-2.995,-2.024,-1.054):
        d.box(a,-.025,6.355,.047,.077,2.363,m.edge)
    d.box(-2.019,-.033,7.53,2.054,.091,.102,m.edge)
    d.box(-2.026,-.074,6.42,1.914,.023,.052,m.strip)
    for a in (-2.127,-1.921):d.box(a,-.116,6.279,.021,.059,.715,m.silver)
    # Vertical reveal on the exposed north return.
    k=s.begin('力行楼A区·北侧回墙与金属窗',1,F.shift(115.34,54.71,math.pi))
    for j in range(5):
        window(k,m,.23,3.18,-.056,10.43+j*4.024,13.34+j*4.024,3,j==2,opening=(1,)if j==3 else ())
        for x in (.23,1.21,2.20,3.18):k.box(x,-.164,11.9+j*4.024,.124,.375,2.99,m.fin)


def southern_screen(s,m):
    # Counted from the broadside photo: 14 structural bays. The shaded
    # window groups change position on each floor and the bottom two floors
    # merge into one double-height ribbon on the eastern end.
    d=s.begin('力行楼南面·四层遮阳与连续高窗',0,F)
    v=s.begin('力行楼南面·窗扇与压条',2,F)
    west=108.04;east=209.66
    span=(east-west)/14
    d.block(107.26,24.13,30.68,210.13,24.94,32.62,m.stone)
    d.block(107.26,24.08,32.61,210.11,24.75,32.755,m.edge)
    d.block(107.875,24.05,10.32,209.94,24.91,10.60,m.trim)
    # Weathering and joints along the top three courses.
    for z in (31.31,31.94):
        panel(d,107.30,210.1,24.112,z,z+.019,m.crease)
    for i in range(62):
        x=108.23+i*1.653
        panel(v,x,x+.014,24.109,31.312,31.935,m.crease)
        panel(v,x-.66,x-.647,24.109,31.96,32.594,m.crease)
    for j,(z,t) in enumerate(LEVELS):
        l=west+(1.28 if not j else 0)
        r=east if j>1 else west+9*span
        if j:
            d.block(west-.12,24.112,z-.82,r+.169,24.906,z,m.stone)
            panel(d,west-.113,r+.179,24.096,z-.446,z-.429,m.crease)
            for i in range(round((r-west)/1.67)):
                x=west+1.652*i+.21
                panel(v,x,x+.014,24.089,z-.421,z-.024,m.crease)
                panel(v,x+.78,x+.794,24.089,z-.819,z-.459,m.crease)
        d.block(west-.009,24.105,z-.084,r+.061,24.79,z+.018,m.fin)
        d.block(west-.014,24.11,t-.021,r+.05,24.89,t+.056,m.fin)
        # One plane per leaf, returns for the projecting sun blades.
        for bay in range(14):
            x=west+bay*span;y=x+span
            glass=bay in [{0,5},{0,5},{0,2,8,12},{0,2,5,10},{0,8,12}][j]
            dark=(j<=1) and bay>=9
            u=x+.12;w=(span-.24)/6
            if not dark:
                d.block(x-.096,24.095,z-.012,x+.145,24.841,t+.036,m.fin)
                d.block(y-.145,24.096,z-.012,y+.097,24.828,t+.036,m.fin)
            for k in range(6):
                a=u+w*k;b=a+w
                wide=glass and k<5
                bg=LIT if (bay+j*7+k//3*5)%9==0 and not dark and not wide else GLASS
                panel(d,a-.026,b+.021,24.692,z,t,bg)
                if wide or dark:
                    d.box(a,24.627,(t+z)*.5,.099,.164,t-z,m.black)
                    if dark and not k:d.box(a-.126,24.624,(t+z)*.5,.219,.166,t-z,m.edge)
                elif k:
                    d.block(a-.104,24.133,z-.028,a+.104,24.729,t+.039,m.fin)
                    for level in (.39,.67):
                        h=z+(t-z)*level
                        panel(v,a-.099,a+.099,24.129,h,h+.018,m.crease)
                if wide and (j,bay,k) in [(3,0,1),(3,0,2),(3,0,3),(2,2,3),(4,8,2),(1,5,2),(2,12,2),(3,10,1)]:
                    awning(v,m,a+w*.5,w-.14,24.53,z+(t-z)*.34,z+(t-z)*.696,.312)
                elif not dark and not wide and (bay*7+k*5+j*2)%37==8:
                    awning(v,m,a+w*.5,w-.23,24.56,z+(t-z)*.34,z+(t-z)*.696,.279)
            for h in (.34,.70):
                d.box((x+y)/2,24.64,z+(t-z)*h,span,.14,.059,m.black)
        if j<2:
            d.block(r,24.435,t-.014,east+.13,24.894,t+.826 if not j else t+.131,m.black)
        else:d.box(east+.119,24.47,(t+z)*.5,.325,.731,t-z,m.stone)
    # Slim safety rail at the edge of the parapet, with the plant set further back.
    v.box(158.66,24.527,32.987,102.54,.039,.041,m.edge)
    for i in range(46):
        v.box(107.49+i*2.271,24.54,32.87,.026,.031,.23,m.edge)

def workshop(s,m):
    # The second floor has deep, blue-green punched windows to the left of
    # each band of vertical slots. Their top edges line up with the slots.
    def bay(d,x,width):
        d.block(x-.16,-.172,5.284,x+width+.158,.04,8.77,m.stone)
        window(d,m,x,x+width,-.197,5.349,8.7,5,section=.77)
        d.box(x+width/2,-.257,6.093,width,.128,.061,m.black)
        d.box(x+width/2,-.21,5.315,width+.39,.236,.109,m.fin)
        for a in (x-.12,x+width+.12):
            d.box(a,-.157,7.017,.176,.367,3.47,m.fin)
    d=s.begin('力行楼实训裙房·南侧大开窗',0,F.shift(0,-15))
    for x in (121.2,152.66,184.16):bay(d,x+.468,5.558)
    d=s.begin('力行楼实训裙房·西侧大开窗',0,F.shift(108.2,23.65,-math.pi/2))
    bay(d,.238,5.63)

def roof(s,m):
    d=s.begin('力行楼屋面·采光井与通风帽',1,F)
    # Two low, smoke-blue rectangular skylights on the workshop roof.
    for x in (134.14,196.95):
        d.box(x,7.26,10.587,8.67,6.33,.489,m.soffit)
        d.box(x,7.26,10.862,8.72,6.424,.155,m.edge)
        for i in range(6):
            for j in (-1,1):
                a=x+(i-2.5)*1.422
                d.beam((a,7.26+j*3.08,10.94),(a,7.26,11.19),1.373,.066,GLASS)
                d.beam((a+.697,7.26+j*3.08,10.97),(a+.697,7.26,11.21),.055,.092,m.frame)
        d.box(x,7.26,11.225,8.701,.106,.081,m.metal)
    # The real workshop has pairs of spun metal exhaust caps. Repeat a single
    # low-poly profile with two shallow stacked cones, sharing material ids.
    for j,x in enumerate((117.7,123.5,139.,153.68,168.73,190.53,204.48)):
        for y in ((15.62,20.4)if j==0 else (.31,16.39)):
            z=10.183 if j==0 or y>10 else 10.425
            d.box(x,y,z+.138,1.35,1.35,.282,m.soffit)
            d.box(x,y,z+.301,1.41,1.41,.066,m.hood)
            prof=[(.529,.334),(.529,.559),(.608,.596),(.618,.736),(.411,.794),(.409,1.096),(.642,1.102),(.506,1.34),(.128,1.392)]
            d.sweep((x,y,z,prof),[m.hood,m.silver,m.hood,m.edge,m.hood,m.edge,m.hood,m.silver],10,caps=True)
    for x in (129.5,157.4,184.5,198.2):
        d.box(x,20.91,10.832,2.08,1.48,1.32,m.hood)
        d.box(x,20.14,10.915,1.68,.1,.79,m.edge)
        for i in range(5):d.box(x,20.063,10.633+i*.143,1.71,.136,.042,m.frame)
        d.box(x,20.91,11.511,2.19,1.544,.102,m.silver)
    # Recessed door and grilles on the small lift overrun, not an empty box.
    for x in (125.88,197.6):
        d.box(x-1.54,33.765,33.12,1.273,.145,1.813,m.black)
        d.box(x-1.54,33.673,33.08,1.14,.061,1.74,m.metal)
        d.box(x+1.686,33.735,33.14,2.35,.169,1.012,m.edge)
        for j in range(6):d.box(x+1.686,33.61,32.76+j*.152,2.337,.111,.041,m.metal)
        d.box(x-.04,33.293,33.994,6.37,1.47,.121,m.silver)


def guard(d,m,a,b,z,w=.95):
    # The laminated guard reads as a slim cap, spaced standoffs and bottom rail.
    x,y=a;u,v=b
    n=max(1,round(math.hypot(u-x,v-y)/1.42))
    for i in range(n+1):
        t=i/n
        px=x+(u-x)*t;py=y+(v-y)*t
        d.box(px,py,z+.117,.126,.126,.201,m.edge)
        d.box(px,py,z+.5,.043,.043,.99,m.metal)
    for h,r,p in ((.126,.073,m.tinted),(.887,.023,m.silver),(w,.047,m.handrail)):
        d.beam((*a,z+h),(*b,z+h),r,r,p)
    d.s.wall(a,b,.084,z,z+1.02,F)

def cylinder(s,d,m):
    # Photographed low semicircular stair head over the terrace. The doorway
    # and lintel are a real recess in the arc facing the stair landing.
    x,y,r=105.18,52.01,2.318
    z=DECK
    def point(i,h,rad=r):
        a=i*math.tau/48-math.pi*.5
        return (x+math.cos(a)*rad,y+math.sin(a)*rad,z+h)
    for i in range(-24,24):
        low=2.53 if -3<=i<3 else .004
        d.face([point(i,low),point(i+1,low),point(i+1,3.92),point(i,3.92)],m.red)
        if not i%3:
            d.beam(point(i,low,r+.006),point(i,3.92,r+.006),.018,.014,m.redside)
        for level in (.757,1.54,2.32,3.1):
            if level>low:d.face([point(i,level,r+.006),point(i+1,level,r+.006),
                                point(i+1,level+.017,r+.006),point(i,level+.017,r+.006)],m.redside)
    d.sweep((x,y,z,[(r+.018,3.908),(r+.018,4.012),(r-.068,4.012),(r-.068,3.932)]),
            [m.redside,m.edge,m.grout],48)
    d.post(x,y,z+3.85,z+3.926,r-.047,m.redside,48)
    y1=y-r*.92388
    for i in (-1,1):
        a=x+i*.864
        d.box(a,y1+.118,z+1.259,.068,.292,2.542,m.redside)
        d.box(x+i*.415,y1+.204,z+1.216,.811,.097,2.408,m.edge)
        d.box(x+i*.413,y1+.141,z+1.236,.697,.051,2.179,m.frame)
        d.box(x+i*.109,y1+.033,z+1.194,.028,.066,.582,m.silver)
    d.box(x,y1+.109,z+2.504,1.781,.369,.169,m.black)
    s.block(Point(x,y).buffer(r,quad_segs=10),z,z+4.02,F)

def stair(s,d,m):
    # Two shallow flights with a full-depth landing. A continuous support
    # plane on each flight prevents camera bobbing at every tread.
    x0,x1=99.93,102.31
    y0=38.40
    for j in range(2):
        a=y0+j*5.74;b=a+4.48
        z=.112+j*(DECK-.112)/2;top=.112+(j+1)*(DECK-.112)/2
        for i in range(16):
            y=a+i*.28;h=z+(top-z)*(i+1)/16
            d.block(x0,y,-.018,x1,y+.28,h-.059,m.soffit)
            d.block(x0,y-.021,h-.061,x1,y+.28,h,m.lip)
            d.box((x0+x1)/2,y+.035,h+.002,x1-x0-.13,.027,.008,m.trim)
        s.nav['ramps'].append(rnd([*F.xy((x0+x1)/2,a),z,*F.xy((x0+x1)/2,b),top,x1-x0+.004],5))
        for x in (x0+.021,x1-.02):
            for h,w,k in ((.11,.204,m.stone),(.287,.208,m.fin),(.878,.05,m.handrail)):
                d.beam((x,a,z+h),(x,b,top+h),w,.069 if h>.7 else .19,k)
            for i in range(5):
                u=i/4
                d.post(x,a+u*(b-a),z+u*(top-z)+.284,z+u*(top-z)+.897,.024,m.metal,6)
            s.wall((x,a),(x,b),.135,0,DECK+.822,F)
        if j==0:
            d.block(x0,b,-.033,x1,b+1.26,top,m.stone,m.lip)
            s.floor(box(x0,b,x1,b+1.26),top,F)
            for x in (x0+.021,x1-.02):
                d.box(x,b+.63,top+.134,.208,1.284,.379,m.fin)
                d.box(x,b+.63,top+.878,.054,1.311,.061,m.handrail)
                s.wall((x,b),(x,b+1.26),.135,0,top+.89,F)
    d.block(99.65,35.99,.068,102.53,y0,.112,m.apron)
    s.floor(box(99.65,35.99,102.53,y0),.112,F)

def terrace(s,m):
    d=s.begin('力行楼西入口·双跑阶梯与朱红弧墙',1,F)
    # The short extension faces the tree-lined walk. Do not cross the drive.
    plan=unary_union([box(102.31,36.235,112.19,55.48),box(99.89,48.62,102.48,55.48)])
    d.prism(plan,-.13,DECK-.184,m.stone)
    d.prism(plan,DECK-.187,DECK,m.fin,m.floor)
    s.block(plan,-.105,DECK-.287,F)
    s.floor(plan,DECK,F)
    for a,b in [((102.354,36.32),(107.2,36.32)),((102.354,36.32),(102.354,48.602)),
                ((99.946,48.645),(99.946,55.41)),((99.946,55.41),(111.90,55.41)),
                ((111.86,54.59),(111.86,55.41))]:guard(d,m,a,b,DECK)
    cylinder(s,d,m)
    stair(s,d,m)
    # Two fanlights above a glass entrance with green safety marks.
    t=s.begin('力行楼台地·阶梯侧墙',2,F.shift(102.31,39.22,-math.pi/2))
    ashlar(t,m,-9.38,2.96,-.014,.18,DECK-.193,.518)
    g=s.begin('力行楼西侧·雨棚与台地入口',1,F.shift(104.78,36.235))
    ashlar(g,m,-2.465,2.454,-.014,.18,DECK-.193,.518)
    window(g,m,-2.19,2.16,-.081,.157,3.964,6,section=.67)
    for x in (-.731,.725,-1.83,1.8):g.box(x,-.186,1.449,.058,.096,2.59,m.silver)
    g.box(0,-.196,1.43,4.28,.029,.054,m.strip)
    for x in (-.116,.116):g.box(x,-.246,1.346,.034,.041,.73,m.silver)
    # Cantilevered canopy above the start of the stairs.
    g.box(.02,-1.346,4.17,5.23,2.74,.121,m.tinted)
    for i in range(6):g.box(-2.54+i*1.023,-1.368,4.112,.047,2.744,.133,m.edge)
    g.box(.02,-2.695,4.112,5.222,.064,.124,m.metal)
    g.box(.02,-.12,4.117,5.22,.129,.204,m.black)
    # Tie rods and a slim luminaire concealed beneath the awning.
    for x in (-1.493,1.49):
        g.box(x,-.062,4.939,.109,.131,.151,m.edge)
        g.beam((x,-.113,4.934),(x,-2.405,4.214),.037,.037,m.silver)
    g.box(0,-.655,4.069,2.496,.137,.083,m.silver)
    g.box(0,-.665,4.018,2.412,.101,.034,m.fin)
    s.lights.append(dict(name='力行楼·西门檐下灯',pos=rnd(F.at(104.78,35.57,3.93),3),
        rgb='#FFEAD1',radius=6.25,watts=27.,day=0.,group='road',normal=[0,0,-1],cone=136.))
    # Move only the originals which intersect the new stair or drum.
    for proto,want,xy in [('林冠',[698],[(110.3,69.76)]),('梧桐',[734,735],[(99.28,55.27),(101.29,22.32)])]:
        tab=s.inst[proto];u,v=F.local(*tab.T[:2])
        ids=np.where((u>98.85)&(u<106.85)&(v>36.36)&(v<55.39))[0].tolist()
        assert ids==want,(proto,ids)
        s.discard(proto,ids)
        for i,pos in zip(ids,xy):
            a=tab[i]
            x,y=F.xy(*pos)
            s.add(proto,x,y,s.height(x,y)+.02,float(a[3]),(a[4:7]*.86).tolist(),float(a[7]))


def link(s,m):
    # A bay of slender concrete ribs connects the west staircase to the long
    # existing north-south bridge. Keep the road itself free of new columns.
    d=s.begin('力行楼西廊·架空肋梁与首层柱廊',1,F)
    d.block(115.23,49.42,9.504,132.28,54.671,14.563,m.stone,m.soffit)
    d.block(115.246,49.324,9.39,132.23,54.74,9.62,m.soffit)
    d.block(115.27,49.334,14.56,132.207,54.75,14.71,m.edge)
    d.rect(115.326,49.47,132.187,54.61,14.73,m.hood)
    for j in range(2):
        q=s.begin('力行楼西廊·'+('内侧'if not j else '外侧'),1,F.shift(132.20 if j else 115.33,54.67 if j else 49.42,math.pi*j))
        window(q,m,.26,16.59,-.077,10.32,13.86,14,j==0,section=.28)
        for i in range(15):
            q.box(.26+i*(16.33/14),-.184,12.09,.507,.496,3.667,m.fin)
    for x in (118.18,125.86):
        for y in (50.4,53.87):
            d.post(x,y,.015,9.456,.411,m.stone,12)
            d.post(x,y,-.11,.324,.474,m.trim,12)
            d.post(x,y,9.13,9.435,.484,m.soffit,12)
            s.block(Point(x,y).buffer(.414,quad_segs=3),0,9.48,F)
    # Thin joint lines on the two setback masses of the stage house. The
    # existing B区 emblem is mounted 50 mm clear of the stone finish.
    end=s.begin('力行楼B区·礼堂外墙横向石材分格',1,B.shift(-14.46,0,-math.pi/2))
    ashlar(end,m,-39.78,-14.54,-.006,11.78,22.906,.62,1.71)
    ashlar(end,m,-14.55,15.373,-.006,11.78,18.397,.62,1.71)
    # Hall roof plant does not extend into the auditorium or its entrance.
    plant=s.begin('明德礼堂·西侧屋面通风与B区收边',1,B)
    for i,y in enumerate((-9.,-1.5,5.69,12.96,18.91)):
        x=-16.37
        plant.box(x,y,11.604,2.907,1.632,.557,m.soffit)
        plant.box(x,y,12.059,2.66,1.392,.622,m.hood)
        plant.box(x-1.346,y,12.06,.071,1.12,.456,m.frame)
        for j in range(4):plant.box(x-1.405,y,11.901+j*.106,.105,1.104,.027,m.silver)
        for side in (-1,1):
            plant.beam((x+.716,y+side*.39,12.33),(x+1.07,y+side*.39,12.64),.442,.466,m.hood)
            plant.box(x+1.506,y+side*.39,12.67,1.,.443,.49,m.hood)
    # Deepen blade shadows over the western windows and preserve the door portal.
    k=s.begin('力行楼B区·西面遮阳板',1,B.shift(-24.292,5.8135,-math.pi*.5))
    for i in range(18):
        a=((i+.5)/18-.5)*31.747
        for side in (-1,1):k.box(a+side*.518,-.188,6.93,.149,.383,3.917,m.fin)
    for i in range(8):
        u=-14.71+i*1.794
        k.box(u,-.19,2.348,.121,.407,3.937,m.black)
    # Link the shadowed foyer return to the existing red supports, standing
    # clear of the service desk and the walking camera.
    x0=131.68
    # A shaded brick-red screen behind the four narrow fins.
    d.block(132.74,75.86,-.055,135.74,86.3,9.496,m.redside)
    for j in range(11):
        d.box(132.724,81.08,.763+.787*j,.035,10.428,.019,m.grout)
    for j in range(8):
        d.box(132.724,76.28+1.349*j,4.747,.035,.019,9.41,m.grout)
    s.block(box(132.74,75.86,135.74,86.30),-.1,9.48,F)
    for i in range(4):
        y=76.56+i*2.99
        d.block(x0,y-.24,.035,x0+1.36,y+.24,9.379,m.red)
        d.block(x0-.017,y-.18,.101,x0+.01,y+.18,9.241,m.redside)
        s.block(box(x0,y-.24,x0+1.36,y+.24),-.1,9.38,F)

def courtyard(s,m):
    d=s.begin('力行楼前庭·铺装与绿岛',1,F)
    # Keep a broad, clear west-to-east channel and the original electrical car route.
    for x in (102.4,111.42,120.42,129.42):
        d.rect(x,56.436,x+.112,61.18,.118,m.trim)
        d.rect(x,66.935,x+.112,75.26,.119,m.trim)
    for y in (56.412,60.746,67.22,75.27):
        d.rect(102.31,y,131.18,y+.121,.117,m.trim)
    # low beds, grouped in pairs and set away from the doors
    for i,(x,y,rx,ry) in enumerate([(98.1,85.52,3.22,1.031),(111.72,69.85,3.36,1.134),(125.24,69.88,2.19,1.082),(118.7,57.89,2.82,.887)]):
        p=box(x-rx+.61,y-ry+.61,x+rx-.61,y+ry-.61).buffer(.61,quad_segs=3)
        d.prism(p,.021,.243,m.soffit,m.lip)
        d.prism(p.buffer(-.142),.239,.259,m.earth,m.lawn)
        s.floor(p,.243,F)
        for j in range(5):
            a=x+(j-2)*rx*.348;v=y+(-1)**j*.212
            s.add('红叶丛'if i in (0,2) else '林下草',*F.at(a,v,.246),i*1.71+j*2.19,.735 if i in (0,2)else 1.03)
        if i==0:
            s.add('香樟',*F.at(x,y,.255),.86,.74)
            s.block(Point(x,y).buffer(.18,quad_segs=3),.23,4.81,F)
    # Close the short service spur at the edge of the west forecourt. The
    # paving continues under the canopy, instead of taking asphalt into a wall.
    apron=Polygon([(97.487,27.986),(107.259,27.986),(107.259,36.02),(97.192,36.02)])
    d.prism(apron,.021,.105,m.lip,m.apron)
    s.floor(apron,.105,F)
    for x in (98.69,102.29,105.95):
        d.rect(x,28.107,x+.09,35.984,.111,m.trim)
    for y in (28.107,29.34,34.58):
        d.rect(98.659,y,107.237,y+.092,.111,m.trim)
    # Drainage grating and inset stone band at the road edge.
    d.rect(98.37,28.071,98.53,35.916,.114,m.edge)
    for i in range(38):
        y=28.11+i*.207
        d.rect(98.358,y,98.54,y+.036,.12,m.metal)
    # Foliage at the plinth is kept below the door's sight line.
    pl=box(106.04,27.85,106.967,31.85).buffer(.133,quad_segs=2)
    d.prism(pl,.019,.345,m.soffit,m.lip)
    d.prism(pl.buffer(-.116),.342,.357,m.earth,m.lawn)
    s.floor(pl,.348,F)
    for j in range(8):
        s.add('林下草' if j%3!=1 else '红叶丛',*F.at(106.49+.138*(-1)**j,28.07+j*.513,.343),1.136*j,.94 if j%3!=1 else .65)
    # Ground level apron at the steps, with joints extending out to the footpath.
    d.rect(98.637,36.01,107.22,38.43,.103,m.apron)
    d.rect(98.596,38.43,99.92,48.63,.104,m.apron)
    for x in (99.34,102.62,106.82):d.rect(x,36.003,x+.08,38.32,.11,m.trim)
    for j in range(2):
        d.rect(98.74+j*.776,38.42,98.79+j*.776,48.61,.113,m.trim)
    s.floor(box(98.56,36.01,99.91,48.66),.104,F)
    s.floor(box(99.91,36.01,107.22,38.422),.112,F)

def build(s):
    begin=len(s.draws)
    removed=prepare(s)
    m=Finish(s)
    western_end(s,m)
    southern_screen(s,m)
    workshop(s,m)
    roof(s,m)
    terrace(s,m)
    link(s,m)
    courtyard(s,m)
    # Include the window bays in the same room, parallax and planar
    # reflection pass as the V59 workshop, without any new render targets.
    for d in s.draws[begin:]:
        if d.detail==0:d.module='buildings'
    s.metrics['lixing']=dict(removed=removed,added=sum(len(d.index)//3 for d in s.draws[begin:]),
        inscription=[rnd(W.at(5.87,-.123,z))for z in (24.65,21.58,18.5)],
        corner=corner(s),wing=rnd(W.at(-16.97,4.606,23.49)),terrace=DECK,treads=32)
