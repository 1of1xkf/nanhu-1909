"""Two offset L-plans around the existing planted court. Dimensions in metres."""
from scene import Polygon
from .skin import (F,WEST,EAST,NORTH,HIGH,LOW,NPLAN,SPLAN,SBASE,Elevation,
                   sheet,panels,gable,reveals,grid,clay,transom,casements,fin)

def base(a,plan,roof,lower=None):
    m=a.m
    d=a.at(0,0).shell
    d.prism(Polygon(lower or plan),-.18,.23,m.ash,m.zinc,bottom=True)
    outline=Polygon(plan)
    d.cap(outline,11.119,m.soffit,rev=True)
    d.cap(outline,roof,m.weather)
    b=outline.buffer(-.21,join_style=2)
    d.sides(b,roof,roof+1.384,m.side)
    d.cap(outline.buffer(.029,join_style=2).difference(b),roof+1.4,m.light)
    d.sides(outline.buffer(.029,join_style=2),roof+1.29,roof+1.4,m.enamel)

def lobby(a,x0,x1,top=10.03,pitch=1.28,seed=1,open_ends=()):
    # Adjacent glazed walls share their corner, the other ends get returns.
    m,d=a.m,a.shell
    n=max(1,round((x1-x0)/pitch))
    grid(a,x0,x1,.21,4.8,n,.031,seed,foyer=open_ends)
    grid(a,x0,x1,4.8,5.724,n,.031,seed+3,False)
    grid(a,x0,x1,5.724,top,n,.031,seed+7,foyer=open_ends)
    sheet(d,x0,x1,.016,4.81,5.71,m.spandrel)
    transom(a.trim,m.silver,x0,x1,-.066,top-.079,.118)
    d.block(x0,-.117,.06,x1,.071,.254,m.ash)
    d.block(x0,-.081,top,x1,.18,11.127,m.enamel,m.light)

def return_skin(a,width,levels,seed,door=None):
    """Courtyard and service elevations share the built module; broader
    schoolroom window groupings and insulated end returns are inferred."""
    m,d=a.m,a.shell
    end=levels[-1]+1.4
    if width<18:
        panels(a,0,width,.222,end)
        for j in range(4):
            x=width*.5+(j-1.5)*1.52
            for z,t in zip((.23,5.89,*levels[:-1]),(5.89,*levels)):
                sheet(d,x-.48,x+.48,-.03,z+.83,t-.59,m.glass[(j+int(z))%6])
                transom(a.trim,m.silver,x-.48,x+.48,-.047,(z+t)*.5)
                a.trim.box(x+.52,-.083,(z+t)*.5,.094,.174,t-z,m.light)
        return
    w=1.08
    for l,r in ((0,w),(width-w,width)):panels(a,l,r,.213,end)
    panels(a,w,width-w,levels[-1]-.072,end)
    for j,(z,t) in enumerate(zip(levels,levels[1:])):
        reveals(a,w,width-w,z,t,round((width-2*w)/1.73),seed+4*j,'clerestory' if t==31.8 else 'court')
    if door is not None:
        for l,r in ((w,door-12.72),(door+12.72,width-w)):
            lobby(a,l,r,10.45,1.63,seed)
        # The south public entrance and its working stair belong to V59.
        sheet(d,door-12.72,door+12.72,.027,.2,11.13,m.side)
    else:
        for z,t in [(.22,5.89),(5.89,11.18)]:
            d.block(w,-.06,z,width-w,.14,z+.795,m.enamel)
            d.block(w,-.043,t-.637,width-w,.16,t,m.side)
            n=max(1,round((width-2*w)/7.9))
            for i in range(n):
                l=w+(width-2*w)*i/n;r=w+(width-2*w)*(i+1)/n
                grid(a,l,r,z+.773,t-.614,5,.095,seed+i+int(z))
                d.block(l-.02,-.146,z,l+.37,.214,t,m.enamel)
        d.box(width/2,-.036,11.15,width,.198,.239,m.white)

def high_wing(s,m):
    a=Elevation(s,m,'好学楼·北翼实验楼',True)
    base(a,NPLAN,31.8)
    gable(a)
    # Corner glazing runs under the solid end wall.
    lobby(a,0,32,9.846,1.22,4,(0,))
    # Long street front, seen from the small service road next to the lab.
    a.at(375,364,NORTH)
    d=a.shell
    for x0,x1,n in ((0,37.35,23),(39.48,109,43)):
        for j,(z,t) in enumerate(zip(HIGH,HIGH[1:])):
            reveals(a,x0,x1,z,t,n if j<3 else round((x1-x0)/1.24),11+5*j,
                    'clerestory' if j==3 else 'cassette')
    panels(a,0,109,31.713,33.2)
    panels(a,37.35,39.48,.207,31.713)
    d.block(37.23,-.16,.2,37.424,.17,31.79,m.silver)
    for h in HIGH[:4]:d.box(38.415,-.087,h,2.155,.21,.104,m.side)
    for z,t in ((.22,5.895),(5.895,11.18)):
        reveals(a,.06,37.35,z,t,23,19+int(z),'court')
    lobby(a,39.48,109,9.846,1.203,3,(1,))
    # Brick-red slotted screen and the glazed service entrance.
    clay(a,43.1,82.75,y=-.483,z=.35,t=6.758)
    for x in (39.97,42.03):
        d.post(x,-.446,.07,9.867,.421,m.side,20)
        s.block(Polygon([(x-.39,-.831),(x+.39,-.831),(x+.39,-.05),(x-.39,-.05)]),0,9.867,a.f)
    d.block(39.51,-.934,9.781,82.8,.19,9.996,m.side)
    # Each upper return meets the end wall at a closed corner.
    d.block(108.791,-.081,9.85,109.017,.983,31.7,m.enamel)
    return_skin(a.at(375,300,EAST),64,HIGH,13)
    return_skin(a.at(337,300),38,HIGH,17)
    return_skin(a.at(337,332,WEST),32,HIGH,23)
    return_skin(a.at(266,332),71,HIGH,26)

def low_wing(s,m):
    a=Elevation(s,m,'前沿科学中心·庭院南翼',True)
    base(a,SPLAN,27.4,SBASE)
    a.at(257,310,WEST)
    d=a.shell
    panels(a,0,58,27.326,28.8)
    for j,(z,t) in enumerate(zip(LOW,LOW[1:])):
        reveals(a,.31,57.72,z,t,36,8+j*2)
    for x in (0.,57.665):
        d.block(x,-.065,11.12,x+.335,.867,27.4,m.enamel)
    # Set the two glazed floors well back beneath the white upper storeys.
    d.block(-.027,-.076,10.93,58.035,.929,11.277,m.enamel,m.light)
    d.block(.02,.444,10.826,57.98,5.54,11.13,m.soffit)
    for j in range(7):
        v=(308.,299.6,290.5,281.55,272.7,263.84,255.)[j]
        x=310.-v
        d.post(x,1.027,-.055,11.127,.484,m.white,24)
        d.post(x,1.027,.042,.36,.5,m.stone,24)
        for h in (2.41,4.89,7.37,9.85):
            a.close.sweep((x,1.027,0,[(.489,h),(.489,h+.021)]),m.shadow,24)
        a.trim.box(x,3.048,10.815,.151,1.91,.042,m.lightbar)
    a.at(262.52,310,WEST)
    lobby(a,0,58,10.789,1.27,1,(0,))
    clay(a,19.16,54.736,y=-.471,z=.444,t=6.704)
    # Return above arcade and the two adjoining walls, terminating at the
    # established entrance on the south side. Do not extend over its stair.
    a.at(257,310,NORTH)
    panels(a,-30,0,11.126,28.8)
    lobby(a,-30,-5.52,10.923,open_ends=(1,))
    return_skin(a.at(287,280,EAST),30,LOW,39)
    return_skin(a.at(374,280,NORTH),87,LOW,43)
    return_skin(a.at(374,264,EAST),16,LOW,47)
    return_skin(a.at(359,264),15,LOW,51)
    return_skin(a.at(359,252,EAST),12,LOW,56)
    a.at(257,252)
    panels(a,0,5.52,11.127,28.8)
    return_skin(a.at(262.52,252),96.48,LOW,60,door=45.48)
