"""Optional extraction of die outlines from the CUMT undergraduate handbook.
Only the vector outlines of the university symbol are required. The game does not
need to contact any website or embed a page or a photograph. Supply a local PDF
as the first argument. Regenerate outline data only when changing edition.
"""
from pathlib import Path
import math,sys,json
import pymupdf
import numpy as np
from shapely.geometry import Polygon,GeometryCollection
from shapely.ops import unary_union
from shapely import make_valid
from scene import HERE,rings,pieces,rnd
SOURCE='https://xgc.cumt.edu.cn/__local/3/3B/CB/F3833CC99C9D0095E53E957862E_D3C472C9_43ED3D.pdf#page=4'
def loop(item):
    lines=[];p=[]
    for cmd,a,*parts in item['items']:
        if cmd=='re':
            lines.append([(a.x0,a.y0),(a.x1,a.y0),(a.x1,a.y1),(a.x0,a.y1)])
            continue
        v=np.array(a)
        if p and np.linalg.norm(v-p[-1])>.0008:lines.append(p);p=[]
        if not p:p.append(v)
        if cmd=='c':
            b,c,d=map(np.array,parts)
            n=min(25,max(4,math.ceil((np.linalg.norm(v-b)+np.linalg.norm(c-d)+np.linalg.norm(b-c))*1.7)))
            for u in np.arange(1,n+1)/n:
                p.append((1-u)**3*v+3*u*(1-u)**2*b+3*u*u*(1-u)*c+u**3*d)
        elif cmd=='l':p.append(np.array(parts[0]))
        else:raise ValueError(cmd)
    if p:lines.append(p)
    shape=GeometryCollection()
    for a in lines:
        if len(a)<3:continue
        points=(np.asarray(a)-[261.508,249.908])*[1.,-1.]
        q=unary_union(list(pieces(make_valid(Polygon(points)))))
        shape=shape.symmetric_difference(q)
    return shape

def shapes(raw):
    clean=[]
    for r in pieces(raw):
        if r.area>.024:clean.append(r)
    return unary_union(clean)
def encode(g,tol=.032):
    q=shapes(g).simplify(tol)
    return [[rnd(p,4) for p in rings(a)] for a in pieces(q)]
def extract(pdf,out):
    d=pymupdf.open(pdf)[3].get_drawings()
    if len(d)!=2630 or abs(d[1299]['rect'].width-184.282)>.02:raise ValueError('Check edition and page layout')
    p={i:loop(d[i]) for i in range(466,1314) if d[i]['fill'][0]>.16}
    words=[[],[],[],[],[],[]]
    for i in [*range(466,1239),1300,1312]:
        g=p.get(i)
        if g is None or g.is_empty:continue
        x,y=g.centroid.coords[0]
        if y>0 and 61<math.hypot(x,y)<92:words[min(5,max(0,int((math.degrees(math.atan2(x,y))+85)/28.333)))].append(g)
    result={'source':SOURCE,'radius':92.142,
        'name':[encode(unary_union(q),.018) for q in words],
        'english':encode(unary_union([p[i] for i in [*range(1239,1274),1313]]),.021),
        'continents':encode(unary_union([p[i] for i in range(1274,1298)]),.016),
        'mark':encode(unary_union([p[i] for i in range(1302,1308)]).buffer(.014).buffer(-.014),.014),
        'year':encode(unary_union([p[i] for i in range(1308,1312)]),.016)}
    assert len(result['english'])==36 and len(result['year'])==4 and all(result['name'])
    out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('Name details',[len(g) for g in result['name']],len(result['english']),len(result['mark']),len(result['continents']))
if __name__=='__main__':extract(sys.argv[1],HERE/'seal-outline.json')
