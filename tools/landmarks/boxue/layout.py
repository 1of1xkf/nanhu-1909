"""Bo Xue precinct, in the V59 metre frame. See SOURCES.md for evidence and estimates.
Each section is a union of rectangles, not a generic grid copied onto a map.
Room entry side is the side facing the corridor. North means increasing world Y.
"""
from dataclasses import dataclass, field
from shapely.geometry import box
from shapely.ops import unary_union

GROUND=5.10
STOREY=4.02
def level(k):return round(.46+(k-1)*STOREY,4)
def zfloor(k):return level(k)+.076
def ident(wing,k,n):return f'{wing}{k}{n:02}' if type(n) is int else wing+str(n)
def nick(a):return '博'+'〇一二三四五'[int(a[0])]+a[1:]

# Official study-room register, Appendix 2. Seat counts are distinct from
# exam attendance. Neither is used as a survey of the dimensions.
STUDY={
 '1A300':12,'1B204':12,'1B504':12,'1C300':20,'1C500':12,
 '2A200':12,'2A400':14,'2B300-1':16,'2B300-2':12,'2B300-3':10,
 '3B304':12,'3B404':12,'4A404':10,'4A405':8,'4A504':8,'4A505':8,
 '4C312':8,'4C313':8,'4C411':10,'4C412':10,'4C511':10,'4C512':10,
 '5A304':28,'5A504':28,'5B203':30,'5B303':30,'5B403':30,'5B503':30,'5C403':30,'5C503':30,
}
# A more recent list uses 14 of these rooms for office hours. Keep their
# registered size as a guide but give them a distinct name, board and tea bar.
TUTORIAL={'1A300','1B204','1C300','2A200','2B300-1','2B300-2','2B300-3',
          '3B300','4A404','4A405','4C312','4C313','5A304','5B203','5C403'}
# Building, zone, level count, centre of first flight's threshold, heading
# (local y points up the first flight). Columns 6,7 are the overall width and
# going of each flight. The two flights share an intermediate landing.
STAIRS=[
 ('1A',1,5,-328.39,23.519,'N',4.47,3.924),
 ('1B',1,5,-327.25,-35.15,'S',4.55,3.90),
 ('1C',1,5,-265.76,-37.44,'N',4.38,3.95),
 ('2A',1,5,-223.29,20.96,'N',4.46,3.87),
 ('2B',1,5,-153.02,6.94,'S',4.45,3.94),
 ('2C',1,4,-169.42,-51.55,'N',4.45,3.66),
 ('3A',1,5,-329.00,-133.74,'N',4.04,3.87),
 ('3B',1,5,-261.12,-139.06,'S',4.42,3.93),
 ('4A',1,5,-240.60,-159.98,'S',4.45,3.88),
 ('4B',1,5,-169.50,-185.53,'S',4.52,3.85),
 ('4C',1,5,-171.94,-228.31,'N',4.55,3.93),
 ('4C',1,5,-230.84,-253.28,'S',4.43,3.92),
 ('5A',1,5,-96.52,-162.16,'S',4.48,3.82),
 ('5B',1,5,-96.52,-208.18,'S',4.48,3.82),
 ('5C',1,5,-96.52,-251.95,'S',4.48,3.82),
]
# Local recessed rooftop volumes in V59 are much smaller than the teaching
# wings. A final short stair reaches each as a service loft, not a row of
# fictitious sixth-floor lecture rooms.
LOFTS=[('5A',-96.76,-159.55),('5B',-96.81,-206.25),('5C',-96.83,-249.00)]
for a,x,y in LOFTS:STAIRS.append((a,5,6,x,y,'N',3.95,3.48))

# Actual entrance paths pass through porticos and the existing glass vestibules.
# Endpoints are also used by the walking regression. Only the curved west door
# and the east door of Bo 1 A already opened in V59.
ENTRIES=[
 ('1A',-346.68,20.956,-330.79,20.956),
 ('1A',-239.46,20.956,-247.1,20.956),
 ('1B',-344.35,-31.51,-326.3,-31.51),
 ('2A',-143.65,11.21,-152.7,11.21),
 ('2C',-131.41,-53.003,-142.06,-53.003),
 ('3A',-339.28,-137.78,-326.21,-137.78),
 ('4A',-154.45,-182.225,-165.62,-182.225),
 ('4C',-154.45,-232.757,-166.26,-232.757),
 ('5A',-107.29,-182.234,-91.29,-182.234),
 ('5B',-107.29,-228.75,-91.29,-228.75)
]

# Existing suspended walkways: axis, two ends, centre, clear width, levels.
# A/B, B/C enclosed connectors inside each building are in the footprint.
LINKS=[
 ('1A','1B','y',-8.82,19.18,-328.46,4.36,(3,4,5)),
 ('1A','2A','x',-245.34,-227.37,26.135,6.65,(3,4)),
 ('1C','3A','y',-111.51,-62.42,-326.51,4.10,(4,)),
 ('2B','2C','y',-46.02,-15.91,-153.0,2.81,(3,)),
 ('3B','4A','x',-257.76,-244.47,-158.213,3.58,(2,)),
 ('4A','5A','x',-161.12,-109.50,-162.156,3.82,(3,4,5)),
 ('4C','5C','x',-161.93,-110.43,-247.75,6.73,(3,4,5))
]

@dataclass
class Room:
    name:str
    wing:str
    k:int
    rect:tuple
    side:str
    kind:str
    legacy:bool=False
    windows:bool=True

@dataclass
class Plan:
    k:int
    footprints:dict=field(default_factory=dict)
    rooms:list=field(default_factory=list)
    lights:list=field(default_factory=list)
    signs:list=field(default_factory=list)
    def area(self,a,*parts):
        self.footprints.setdefault(a,[]).extend(parts)
    def room(self,a,n,rc,side,kind='class',legacy=False,windows=True):
        name=ident(a,self.k,n)
        if name in STUDY:kind='study'
        if name in TUTORIAL:kind='tutorial'
        if name in ('5A301','5A303','5A305'):kind='smart'
        if name in ('1B304','3A200','4A205','4C105','5A408-2'):kind='office'
        self.rooms.append(Room(name,a,self.k,rc,side,kind,legacy,windows))
    def row(self,a,cuts,y0,y1,side,nums,kind='class',*,windows=True):
        assert len(cuts)==len(nums)+1
        for left,right,n in zip(cuts,cuts[1:],nums):
            if n is None:continue
            num,style=n if isinstance(n,tuple) else (n,kind)
            self.room(a,num,(left,y0,right,y1),side,style,windows=windows)
    def hall(self,x,y,u,v):
        self.lights.append((x,y,u,v))
    def marker(self,a,x,y,face,caption,back=None):
        self.signs.append((a,x,y,face,caption,back))
    def shape(self,b):
        return unary_union([box(*rc) for a,v in self.footprints.items() if a[0]==b for rc in v])

def bo1(p):
    k=p.k
    # West rotunda, A101, A201--203, 1F gallery and the first pair of stair
    # flights have real desks, materials and routes already. Extend at their
    # edges, leaving their original steps, aisles and seats alone.
    p.area('1A',(-332.43,19.01,-245.09,34.925))
    if k<=2:
        p.room('1A',1,(-322.615,22.805,-298.816,34.925),'S','tier',True)
        if k==2:
            for n,x,u in [(2,-298.816,-278.46),(3,-278.46,-258.105)]:
                p.room('1A',n,(x,22.805,u,34.925),'S','tier',True)
        else:
            p.row('1A',[-298.70,-278.46,-258.105],22.805,34.71,'S',[2,3],'tier')
        p.room('1A','值班室' if k==1 else '教师休息室',(-258.01,22.805,-251.32,30.35),'S','office',windows=False)
        p.room('1A','洗手间',(-251.32,22.805,-245.35,30.35),'S','wc',windows=False)
    else:
        p.row('1A',[-322.60,-305.67,-289.24,-272.80,-256.75],22.805,34.71,'S',[1,2,3,4],'tier')
        p.room('1A',0 if k==3 else '教师休息室',(-331.93,30.63,-322.98,34.59),'S','office',windows=False)
        p.room('1A','洗手间',(-255.73,29.01,-245.48,34.59),'S','wc')
        p.hall(-330.7,20.99,-247,20.99)
    p.area('1B',(-332.34,-23.94,-268.7,-8.706),(-268.79,-23.94,-258.62,-11.42),
           (-332.31,-48.8,-321.437,-23.88),(-268.756,-31.06,-262.759,-23.86))
    p.area('1C',(-268.756,-48.82,-262.759,-31.06))
    if k==1:p.area('1B',(-333.71,-47.5,-332.17,-15.52))
    if k<=3:
        p.area('1C',(-262.83,-48.85,-251.07,-40.63))
        p.room('1C','研习室',(-262.41,-48.58,-251.41,-40.99),'W','seminar')
    # The back of the glazed foyer opens onto the western north/south gallery.
    p.area('1C',(-332.3,-62.65,-244.558,-48.77))
    if k<=2:
        p.area('1C',(-324.1,-67.48,-301.51,-62.48),(-280.55,-67.2,-249.2,-62.52))
    p.row('1B',[-321.32,-303.44,-285.79,-268.93],-20.2,-8.99,'S',[1,2,3],'tier')
    p.room('1B',4,(-268.93,-20.2,-258.99,-11.78),'S','seminar')
    p.room('1B','洗手间',(-331.97,-47.83,-325.49,-41.57),'E','wc',windows=False)
    p.row('1C',[-323.99,-301.65,-280.62,-264.94,-249.39],-62.32,-52.42,'N',[1,2,3,4],'tier')
    if k<=2:
        for r in p.rooms:
            if r.wing=='1C' and r.name[-2:] in ('01','03','04'):
                lo,y,hi,v=r.rect
                if r.name.endswith('03'):lo=-280.39
                r.rect=(lo,-67.10 if r.name.endswith('01') else -66.92,hi,v)
    if k!=4:p.room('1C',0 if k in (3,5) else '备课室',(-331.97,-62.27,-324.01,-52.42),'N','office')
    p.hall(-329.35,-22.02,-260.32,-22.02)
    p.hall(-329.86,-50.59,-246.42,-50.59)
    p.hall(-323.32,-48.71,-323.32,-23.65)
    p.marker('1B',-323.36,-30.1,'S','B区 ↑   C区 ↓')
    if k>=3:p.marker('1A',-327.74,19.32,'N','B区连廊','博一 A区')
    if k in (3,4):p.marker('1A',-245.57,26.135,'W','博二 A区','博一 A区')

def bo2(p):
    k=p.k
    p.area('2A',(-227.62,16.85,-151.02,32.52),(-202.694,-3.04,-196.86,16.94),
           (-157.31,8.40,-148.743 if k<3 else -150.779,20.164))
    p.area('2B',(-223.574,-16.155,-151.24,-2.953),
           (-157.31,-3.13,-148.743 if k<3 else -150.779,8.40))
    # The shorter galleries face the inner court. Preserve both connecting
    # passages, and keep the east stair outside the main east entrance axis.
    if k<=2:
        p.row('2A',[-218.2,-198.22,-178.26,-157.53],20.55,32.21,'S',[1,2,3],'tier')
    else:
        p.row('2A',[-218.2,-202.97,-187.79,-172.53,-157.53],20.55,32.21,'S',[1,2,3,4],'tier')
    p.room('2A',0 if k in (2,4) else '备课室',(-227.22,28.24,-218.41,32.19),'S','office',windows=False)
    p.room('2A','洗手间',(-157.46,23.32,-151.36,32.15),'S','wc',windows=False)
    bcuts=[-223.21,-201.26,-179.32,-157.7] if k==1 else [-223.21,-206.89,-190.61,-174.29,-157.7]
    p.row('2B',bcuts,-15.84,-6.57,'N',[1,2,3,None] if k==3 else list(range(1,len(bcuts))),'tier')
    if k==3:
        # Three small self-study rooms share a subdivided bay, not three "300"s.
        p.row('2B',[-174.29,-168.06,-162.74,-157.70],-15.84,-6.57,'N',
              ['300-1','300-2','300-3'],'study')
    p.hall(-225.45,18.68,-152.64,18.68)
    p.hall(-222.21,-4.76,-153.63,-4.76)
    p.hall(-198.21,-2.21,-198.21,16.51)
    p.hall(-155.92,-2.19,-155.92,16.71)
    p.marker('2A',-152.69,14.83,'S','A区 ↑   B区 ↓')
    if k>4:return
    east=-139.205 if k==1 else -137.16
    p.area('2C',(-173.752,-59.55,east,-45.712),(-151.51,-80.74,east,-59.51))
    if k==1:p.area('2C',(-139.38,-56.15,-137.05,-49.85))
    if k<=3:
        p.area('2C',(-173.67,-84.976,-151.47,-59.49))
        p.room('2C',1,(-173.33,-84.59,-155.05,-57.63),'N','auditorium')
        p.room('2C',2,(-155.05,-80.39,east-.33,-57.63),'N','auditorium')
    else:
        p.room('2C','多功能室',(-151.16,-80.39,east-.38,-57.63),'N','seminar')
    p.room('2C','洗手间',(-164.87,-51.67,-157.4,-46.04),'S','wc')
    p.hall(-172.36,-54.32,-140.14,-54.32)
    if k==3:p.marker('2C',-153.02,-46.20,'S','博二 B区','博二 C区')

def bo3(p):
    k=p.k
    # V59's third building is shifted 12.35 m east. Its southeastern
    # fifth-floor roof is open under a trellis, so the fifth floor steps back.
    p.area('3A',(-331.30,-126.02,-256.685,-111.268),
           (-331.49,-151.18,-323.756,-125.94),(-266.985,-137.78,-257.28,-125.92))
    p.area('3B',(-266.985,-151.24,-257.28,-137.78))
    if k==1:p.area('3A',(-332.29,-155.43,-331.18,-120.12))
    p.area('3B',(-331.685,-165.379,-279.051 if k==5 else -257.462,-151.01))
    if k==5:p.area('3B',(-279.22,-155.72,-257.462,-150.98))
    p.row('3A',[-323.62,-304.83,-286.05,-267.13],-122.42,-111.59,'S',[1,2,3],'tier')
    p.room('3A',0 if k==2 else '备课室',(-266.92,-122.42,-257.16,-111.59),'S','office')
    p.room('3A','洗手间',(-330.98,-121.43,-324.03,-116.17),'S','wc',windows=False)
    p.row('3B',[-323.62,-305.52,-287.42,-267.13] if k<5 else [-323.62,-301.49,-279.46],
          -165.03,-154.61,'N',[1,2,3] if k<5 else [1,2],'tier')
    if k==3:
        p.row('3B',[-266.95,-262.53,-257.86],-164.99,-154.61,'N',[0,4])
    if k==4:p.room('3B',4,(-266.95,-164.99,-257.86,-154.61),'N','study')
    p.room('3B','洗手间',(-331.31,-165.01,-324.01,-155),'N','wc')
    p.hall(-329.11,-124.17,-258.63,-124.17)
    p.hall(-329.56,-152.82,-258.96,-152.82)
    p.hall(-325.24,-150.61,-325.24,-126.08)
    p.hall(-265.24,-150.59,-265.24,-126.61)
    p.marker('3A',-325.52,-135.92,'S','A区 ↑   B区 ↓')
    if k==2:p.marker('3B',-258.01,-158.21,'W','博四 A区','博三 B区')
    if k==4:p.marker('3A',-326.51,-111.84,'S','博一 C区','博三 A区')

def bo4(p):
    k=p.k
    p.area('4A',(-244.841,-172.754,-160.783,-155.308),
           (-172.657,-184.34,-160.906,-172.60))
    p.area('4B',(-172.657,-195.14,-160.906,-184.34))
    p.area('4B',(-218.572,-215.422,-161.124,-195.02),
           (-175.555,-222.005,-161.427,-215.36))
    p.area('4C',(-175.555,-240.53,-161.427,-222.005))
    if k<=3:
        p.area('4B',(-234.04,-210.74,-218.45,-194.935))
        p.room('4B','研讨室',(-233.66,-210.38,-218.79,-195.35),'E','seminar')
    p.area('4C',(-234.609,-262.939,-177.89 if k<=2 else -161.617,-240.375))
    if k<=2:p.area('4C',(-178.14,-255.658,-161.617,-240.375))
    if k<=3:
        p.area('4C',(-253.261,-251.187,-234.46,-240.155))
        p.room('4C','研习室',(-252.89,-250.72,-237.03,-240.63),'E','class')
    p.row('4A',[-231.53,-212.22,-192.93,-173.62],-172.41,-159.90,'N',[1,2,3],'tier')
    p.room('4A','洗手间',(-244.38,-172.37,-231.76,-166.62),'N','wc',windows=False)
    p.row('4A',[-173.55,-168.75,-163.95],-172.31,-164.47,'N',
          [4 if k>=3 else '休息室',5 if k in (2,4,5) else '教师间'],'office',windows=False)
    # Leave a route from the double-height lobby past the ends of both wings.
    # Central corridor, three paired classrooms on either side of the hallway.
    xx=[-218.3,-202.82,-187.34,-171.86]
    p.row('4B',xx,-203.36,-195.39,'S',[1,3,5],'seminar')
    p.row('4B',xx,-215.05,-207.07,'N',[2,4,6],'seminar')
    if k==1:p.room('4B','咖啡吧',(-167.21,-214.73,-161.54,-195.8),'W','cafe',windows=False)
    else:p.room('4B','洗手间',(-167.35,-203.27,-161.54,-195.64),'W','wc',windows=False)
    p.room('4C','洗手间',(-175.15,-239.98,-169.76,-234.84),'E','wc',windows=False)
    # The fourth building has shorter paired bays in C. The small study rooms
    # fit in the western return. The open two-storey portico stays uncovered.
    if k<=2:
        p.row('4C',[-226.83,-215.25,-203.67,-192.09,-180.51,-168.93],-247.09,-240.74,
              'S',[1,3,5,7,9])
        p.row('4C',[-226.83,-214.68,-202.53,-190.38,-178.22],-262.57,-250.80,
              'N',[2,4,6,8])
    elif k==3:
        p.row('4C',[-226.83,-216.77,-206.71,-196.65,-186.59,-176.53,-166.49],
              -247.62,-240.74,'S',[1,3,5,7,9,11])
        p.row('4C',[-226.83,-213.88,-200.93,-187.98,-175.03,-162.08],
              -262.57,-251.39,'N',[2,4,6,8,10])
    else:
        xx=[-226.83,-215.03,-203.23,-191.43,-179.63,-167.83]
        p.row('4C',xx,-247.62,-240.74,'S',[1,3,5,7,9])
        p.row('4C',[-226.83,-213.88,-200.93,-187.98,-175.03,-162.08],
              -262.57,-251.39,'N',[2,4,6,8,10])
    if k>=3:
        p.row('4C',[-234.18,-230.56,-226.94],-246.84,-240.68,'S',[12,13] if k==3 else [11,12],'study')
    p.hall(-243.28,-157.65,-162.33,-157.65)
    p.hall(-164.30,-194.08,-164.30,-173.58)
    p.hall(-217.61,-205.23,-169.30,-205.23)
    p.hall(-166.82,-239.47,-166.82,-216.16)
    p.hall(-232.51,-249.23,-163.08,-249.23)
    p.marker('4A',-166.32,-180.39,'S','A区 ↑   B区 ↓')
    p.marker('4C',-166.20,-236.12,'N','C区')
    if k>=3:
        p.marker('4A',-161.25,-162.16,'W','博五 A区','博四 A区')
        p.marker('4C',-162.11,-247.75,'W','博五 C区','博四 C区')
    if k==2:p.marker('4A',-244.34,-158.19,'E','博三 B区','博四 A区')

FIVE=[
 ('5A',-109.874,-170.434,-28.12,-149.612,-160.18),
 ('5B',-110.277,-217.968,-28.57,-194.072,-206.08),
 ('5C',-110.738,-259.934,-29.065,-239.534,-249.8)]
def bo5(p):
    k=p.k
    for a,x,y,u,v,mid in FIVE:
        if k==6:
            p.area(a,(x+9.88,y+8.884,x+19.96,v-2.51))
            p.marker(a,x+17.48,y+10.19,'S','设备层')
            continue
        end=u-17.46
        p.area(a,(x,y,end,v))
        # A zone follows the public 2F/3F competition plan: display 01/02
        # before the lounge and stair, then 03/04 and 05/06. The final room
        # on the south side is 208 downstairs but 307 one level up.
        top='seminar' if a=='5A' and k<=4 else 'class'
        first='smart' if a=='5A' and k==4 else top
        # The western bridge axes are offset relative to the classroom
        # galleries. Broaden the first lobby on the side of the bridge.
        north=-246.11 if k>=3 and a=='5C' else mid+1.85
        south=-163.87 if k>=3 and a=='5A' else mid-1.85
        p.row(a,[x+.33,-99.39],north,v-.34,'S',[(1,first)])
        p.row(a,[x+.33,-99.39],y+.34,south,'N',[2],top)
        if a=='5A' and k==4:
            # Bo Xue Lecture Hall is A407. The low wing ends at 3F. Use
            # both sides of the upper east bay for its wider, stepped floor.
            xx=[-86.64,-74.86,-62.98]
            p.row(a,xx,mid+1.85,v-.34,'S',[3,5],'smart')
            p.row(a,xx,y+.34,mid-1.85,'N',[(4,'office'),(6,'micro')])
            p.room(a,7,(-62.98,y+.34,end-.33,v-.34),'W','auditorium')
            # A service bay opens towards the wider cross-gallery.
            p.room(a,'408-2',(-100.97,-178.21,-94.91,-170.90),'E','office',windows=False)
            p.room(a,'洗手间',(-100.97,-191.81,-94.91,-184.59),'E','wc',windows=False)
            p.marker(a,-66.36,mid,'W','博学大讲堂')
        else:
            xx=[-86.64,-73.09,-59.52,end-.33]
            p.row(a,xx,mid+1.85,v-.34,'S',[(3,first),(5,first),('洗手间','wc')])
            p.row(a,xx,y+.34,mid-1.85,'N',[4,6,8 if k<3 else 7],top)
        if a=='5A' and k in (2,3):
            p.marker(a,-92.83,-154.83,'S','学生休息区')
        if k<=3:
            sy=y+(5.762 if a=='5A' else 2.68)
            p.area(a,(end-.10,sy,u,v-1.686))
            # The low east hall is separate from the small seminar rooms.
            # On level 3 the main corridor's last room is already 307.
            p.room(a,7 if k<=2 else '报告厅',(end+.89,sy+.35,u-.48,v-2.05),'W','tier')
        p.hall(x+1.37,mid,end-1.15,mid)
        p.marker(a,-90.66,mid+1.51,'S',nick(a)+'区   '+str(k)+'F')
    if k==6:return
    for a,y,v in [('5A',-194.18,-170.28),('5B',-239.69,-217.83)]:
        p.area(a,(-101.31,y,-86.821,v))
        p.hall(-90.09,y+1.49,-90.09,v-1.54)
        p.marker(a,-90.48,(y+v)*.5+1.62,'S','A区 ↑   B区 ↓' if a=='5A' else 'B区 ↑   C区 ↓')
    if k>=3:
        p.marker('5A',-109.43,-162.16,'E','博四 A区','博五 A区')
        p.marker('5C',-110.32,-247.75,'E','博四 C区','博五 C区')

def plans():
    out=[]
    for k in range(1,7):
        p=Plan(k)
        if k<=5:
            bo1(p);bo2(p);bo3(p);bo4(p)
        bo5(p)
        out.append(p)
    names=[r.name for p in out for r in p.rooms if r.kind not in ('office','wc','cafe')]
    assert all(n in names for n in STUDY) and TUTORIAL.issubset(names)
    return out
