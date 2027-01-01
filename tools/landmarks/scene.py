"""Read-only V59 geometry adapter and local site finishing tools. Units are metres, ENU."""
from __future__ import annotations
import gzip,base64,struct,json,itertools,math,collections
from pathlib import Path
import numpy as np
import shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from mapbox_earcut import triangulate_float64
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
TAU=2*math.pi

def read_chunk(file):
    b=gzip.decompress(base64.b64decode(file.read_bytes().split(b'"')[1]))
    p=4+struct.unpack_from('<I',b)[0]
    return json.loads(b[4:p]),memoryview(b)[p:]

class Base:
    def __init__(self,root=ROOT):
        self.root=root
        self.cfg,data=read_chunk(root/'assets/site.js')
        self.inst={k:np.frombuffer(data,'<f4',8*n,o).reshape(-1,8) for k,(o,n) in self.cfg['inst'].items()}
        self.terrain=t=self.cfg['navigation']['terrain']
        self.original=np.array(t['z']).reshape(t['rows'],t['cols'])*t['unit']
        self.grid=self.original.copy()
        self.groups=[];self.protos={}
        packs=json.loads((root/'assets/manifest.js').read_text(encoding='utf8').split('=',1)[1].strip().strip(';'))
        for rec in packs:
            if rec['id'].startswith('build_'):
                meta,data=read_chunk(root/('assets/'+rec['id']+'.js'))
                for g in meta:
                    g['id']=len(self.groups)
                    self.groups.append((g,data))
                    if g['proto']:self.protos[g['name']]=g
    def meshes(self,pattern=None,bounds=None):
        import re
        for g,b in self.groups:
            if g['proto'] or (pattern and not re.search(pattern,g['name'])):continue
            if bounds:
                x0,y0,x1,y1=bounds
                if g['lo'][0]>x1 or g['hi'][0]<x0 or g['lo'][1]>y1 or g['hi'][1]<y0:continue
            yield Source(g,b)
    def height(self,x,y,grid=None):
        t=self.terrain
        a=(x-t['origin'][0])/t['step'];b=(y-t['origin'][1])/t['step']
        i=np.floor(a).astype(int);j=np.floor(b).astype(int)
        a-=i;b-=j
        q=self.grid if grid is None else grid
        z,e,h,d=q[j,i],q[j,i+1],q[j+1,i],q[j+1,i+1]
        return z+np.where(a>=b,(e-z)*a+(d-e)*b,(h-z)*b+(d-h)*a)
    def delta(self,x,y):return self.height(x,y,self.grid-self.original)

class Source:
    def __init__(self,g,b):
        self.info=g
        self.name=g['name']
        pos=g['offset']
        def read(n,w=4):
            nonlocal pos
            d=np.frombuffer(b,'u1',n*w,pos).reshape(w,n).T.copy().view('<i4' if w==4 else '<u2').ravel()
            pos+=n*w
            return d.cumsum(dtype=d.dtype)
        n=g['n']
        self.p=np.array([read(n)/4096,read(n)/4096,read(n)/8192]).T.copy()
        self.site=read(n,2)
        self.tri=read(g['t'],2 if n<65536 else 4).reshape(-1,3)
    def mask(self,cond):
        return cond[self.tri].all(axis=1)
    def bbox(self,bounds):
        x,y=self.p.T[:2];l,b,r,t=bounds
        return (x>=l)&(x<=r)&(y>=b)&(y<=t)

def pieces(poly):
    if poly.is_empty:return
    if poly.geom_type=='Polygon':
        if poly.area>1e-10:yield poly
    elif hasattr(poly,'geoms'):
        for g in poly.geoms: yield from pieces(g)

def rings(poly):
    q=orient(poly,1.)
    return [np.array(p.coords)[:-1] for p in [q.exterior,*q.interiors]]
def triangles(poly):
    paths=rings(poly)
    pts=np.vstack(paths)
    ijk=triangulate_float64(pts,np.cumsum(list(map(len,paths)),dtype=np.uint32)).reshape(-1,3)
    return pts[ijk]
def rnd(array,prec=4):return np.asarray(array).round(prec).tolist()

class Frame:
    def __init__(self,x=0,y=0,angle=0,z=0):
        self.x,self.y,self.z=x,y,z
        self.c=math.cos(angle);self.s=math.sin(angle);self.angle=angle
    def xy(self,x,y):return (self.x+x*self.c-y*self.s,self.y+x*self.s+y*self.c)
    def at(self,x,y,z):return (*self.xy(x,y),z+self.z)
    def shift(self,x,y,angle=0,z=0):return Frame(*self.xy(x,y),self.angle+angle,self.z+z)
    def local(self,x,y):
        u=x-self.x;v=y-self.y
        return u*self.c+v*self.s,v*self.c-u*self.s
    def local3(self,xyz):return (*self.local(*xyz.T[:2]),xyz.T[2]-self.z)
    def outline(self,ring):return [self.xy(u,v) for u,v in ring]

WORLD=Frame()
GATE=Frame(338.51,-162.665,math.radians(52.5),-2.9506)
LIB=Frame(-144.675,207.023,math.atan2(-.6,.8),4.45)
def colrgb(c):
    if isinstance(c,str):c=bytes.fromhex(c.removeprefix('#'))
    return [((u/255+.055)/1.055)**2.4 if u>10 else u/3294.6 for u in c]

class Draw:
    def __init__(self,scene,name,detail,frame,kind=0,clipped=False):
        self.s=scene;self.frame=frame;self.name=name;self.detail=detail;self.kind=kind
        self.clipped=clipped
        self.vertices={};self.index=[]
    def point(self,p,m):
        x,y,z=self.frame.at(*p)
        return self.vertices.setdefault((round(x*4096),round(y*4096),round(z*8192),m),len(self.vertices))
    def face(self,ps,m):
        a,b,c,*rest=(self.point(p,m) for p in ps)
        if a!=b and b!=c and a!=c:self.index.extend((a,b,c))
        for d in rest:
            if a!=c and c!=d and a!=d:self.index.extend((a,c,d))
            c=d
    def cap(self,shape,z,m,fn=None,rev=False):
        fn=fn or (lambda x,y,w:(x,y,w))
        for item in pieces(shape):
            for tri in triangles(item):
                self.face([fn(x,y,z(x,y) if callable(z) else z) for x,y in (tri[::-1] if rev else tri)],m)
    def sides(self,shape,z0,z1,m,fn=None):
        fn=fn or (lambda x,y,w:(x,y,w))
        def pt(a,z): return fn(*a,z(*a) if callable(z) else z)
        for item in pieces(shape):
            for line in rings(item):
                a=line[-1]
                for b in line:
                    self.face([pt(a,z0),pt(b,z0),pt(b,z1),pt(a,z1)],m)
                    a=b
    def prism(self,shape,z0,z1,m,top=None,fn=None,bottom=False):
        self.sides(shape,z0,z1,m,fn)
        self.cap(shape,z1,m if top is None else top,fn)
        if bottom:self.cap(shape,z0,m,fn,True)
    def rect(self,x0,y0,x1,y1,z,m):
        self.face([(u,v,z(u,v) if callable(z) else z) for u,v in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))],m)
    def block(self,x0,y0,z0,x1,y1,z1,m,top=None):
        a,b,c,d=(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0)
        e,f,g,h=(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)
        for v in [(a,d,c,b),(a,b,f,e),(b,c,g,f),(c,d,h,g),(d,a,e,h)]:self.face(v,m)
        self.face((e,f,g,h),m if top is None else top)
    def box(self,x,y,z,w,d,h,m,top=None):
        self.block(x-w/2,y-d/2,z-h/2,x+w/2,y+d/2,z+h/2,m,top)
    def sweep(self,line,m,n=10,axis='z',caps=False):
        # Revolve a profile of (radius, axial coordinate) points around a local vertical/seal normal.
        x,y,z,profile=line
        ar=[(math.cos(i*TAU/n),math.sin(i*TAU/n)) for i in range(n)]
        def contour(r,d):return [(x+r*a,y+r*b,z+d) if axis=='z' else (x+r*a,y-d,z+r*b) for a,b in ar]
        l=contour(*profile[0])
        if caps:self.face(l[::-1],m if isinstance(m,int) else m[0])
        for j,(r,d) in enumerate(profile[1:]):
            q=contour(r,d)
            for i in range(n):self.face([l[i-1],l[i],q[i],q[i-1]],m if isinstance(m,int) else m[j])
            l=q
        if caps:self.face(l,m if isinstance(m,int) else m[-1])
    def post(self,x,y,z0,z1,r,m,n=10,r2=None):
        self.sweep((x,y,0,[(r,z0),(r if r2 is None else r2,z1)]),m,n,caps=True)
    def beam(self,a,b,w,h,m):
        a=np.asarray(a);b=np.asarray(b)
        d=b-a
        if np.linalg.norm(d)<1e-6:return
        t=np.array([-d[1],d[0],0.])
        if np.linalg.norm(t)<1.e-5:t=np.array([1.,0.,0.])
        t*=w*.5/np.linalg.norm(t)
        v=np.cross(d,t);v*=h*.5/np.linalg.norm(v)
        p=[-t-v,t-v,t+v,-t+v]
        self.face([a+k for k in reversed(p)],m);self.face([b+k for k in p],m)
        for i in range(4):self.face([a+p[i-1],a+p[i],b+p[i],b+p[i-1]],m)
    def output(self,buf):
        vals=np.array(list(self.vertices),dtype=np.int32)
        lo=vals.min(axis=0)[:3]/[4096,4096,8192];hi=vals.max(axis=0)[:3]/[4096,4096,8192]
        d=dict(offset=len(buf),n=len(vals),t=len(self.index),kind=self.kind,detail=self.detail,module=getattr(self,'module','nanhu'),name=self.name,
            category='object',flow=False,proto=False,smooth=getattr(self,'smooth',False),lo=lo.tolist(),hi=hi.tolist(),clipped=self.clipped)
        if hasattr(self,'proxy'):
            d.update(proto=True,proxyOf=self.proxy,category='grass')
        def column(col,t):
            diff=np.diff(np.array(col,dtype=np.int64),prepend=0).astype(t)
            buf.extend(diff.view('u1').reshape(len(diff),-1).T.copy().tobytes())
        for j in range(4):column(vals[:,j],'<i4' if j<3 else '<u2')
        column(self.index,'<u2' if len(vals)<65536 else '<i4')
        return d

def ranges(index):
    ia=np.where(index)[0]
    if not len(ia):return []
    return [[int(a[0]),int(a[-1])+1] for a in np.split(ia,np.where(np.diff(ia)>1)[0]+1)]
class Site(Base):
    def __init__(self,root=ROOT):
        super().__init__(root)
        self.first=len(self.cfg['palette'])+len(self.cfg['contacts']['slots'])
        self.mats={};self.edits={};self.draws=[];self.instances={}
        self.nav=dict(floors=[],blocks=[],ramps=[],walls=[])
        self.gains=json.loads((HERE/'gains.json').read_text())
        self.instances=collections.defaultdict(lambda:dict(add=[],remove=[]))
        self.metrics={};self.lights=[];self.walk={}
    def begin(self,name,detail=0,f=WORLD,kind=0,clipped=False):
        d=Draw(self,name,detail,f,kind,clipped);self.draws.append(d);return d
    def mat(self,c,texture=None,scale=1.45,rough=.76,metal=0,glow=0,tag=0,kind=0):
        key=(c,texture,scale,rough,metal,glow,tag,kind)
        if key in self.mats:return self.mats[key][0]
        i=self.first+len(self.mats)
        assert i<4096
        tex={'lawn':'grass','soil':'grit','walk':'concrete','cement':'concrete','granite':'stone','single':'stone','porcelain':'tile','pavers':'square','planks':'wood','road':'asphalt','carpet':'hedge'}.get(texture)
        gain={'grass':(2.62,3.53,8.29),'concrete':(3.27,3.442,3.824),'asphalt':(15.8,15.76,15.39),'hedge':(1.64,)*3,'wood':(1.64,)*3}.get(tex,(1.398,)*3 if tex else (1.,)*3)
        pal=[*rnd(np.array(colrgb(c))*gain,6),rough,metal,1,glow,self.cfg['mapnames'].index(tex) if tex else 0,round(1/scale,6),kind,tag,0]
        fin=[1,1,1,0,0] if not texture else [*rnd(np.array(self.gains[texture])/gain,6),self.cfg['pbr'].index(texture)+1,round(1/scale,6)]
        self.mats[key]=(i,pal,fin)
        return i
    def edit(self,src):
        g=src.info
        return self.edits.setdefault(g['id'],dict(i=g['id'],name=g['name'],n=g['n'],t=g['t'],remove=[],change=[],move=[],tint=[]))
    def remove(self,src,mask):
        if mask.any():self.edit(src)['remove']+=ranges(mask)
    def tint(self,src,old,new):
        self.edit(src)['tint'].append([old,new])
    def material(self,src,mask,new):
        if mask.any():self.edit(src)['change'].append([new,ranges(mask)])
    def move(self,src,mask,xyz):
        if mask.any():self.edit(src)['move'].extend([[int(i),*rnd(row,5)] for i,row in zip(np.where(mask)[0],xyz)])
    def add(self,name,x,y,z,a,s=1.,extra=0.):
        if isinstance(s,(int,float)):s=[s]*3
        assert name in self.protos,name
        self.instances[name]['add'].append(rnd([x,y,z,a,*s,extra],5))
    def discard(self,name,indices):
        if len(indices):self.instances[name]['remove']+=list(map(int,indices))
    def wall(self,a,b,w,z0,z1,f=WORLD):
        self.nav['walls'].append(rnd([*f.xy(*a),*f.xy(*b),w,z0,z1]))
    def block(self,p,z0,z1,f=WORLD):
        for item in pieces(p):
            outer,*holes=[rnd(f.outline(ring)) for ring in rings(item)]
            self.nav['blocks'].append([outer,z0,z1,holes])
    def floor(self,p,z,f=WORLD,plane=None):
        for item in pieces(p):
            outer,*holes=[rnd(f.outline(ring),5) for ring in rings(item)]
            self.nav['floors'].append([outer,round(z,6),holes]+([] if plane is None else list(plane)))
    def encode(self,target=None):
        buf=bytearray()
        groups=[g.output(buf) for g in self.draws if g.index]
        delta=np.rint((self.grid-self.original)/self.terrain['unit']).astype(int).ravel()
        changes=[[int(i),int(delta[i])] for i in np.where(delta)[0]]
        inst={k:{**v,'count':len(self.inst[k])} for k,v in self.instances.items()}
        hdr=dict(first=self.first,groups=groups,edits=list(self.edits.values()),mats=list(self.mats.values()),nav=self.nav,dem=changes,inst=inst,metrics=self.metrics,lights=self.lights,walk=self.walk)
        head=json.dumps(hdr,ensure_ascii=False,separators=(',',':')).encode()
        raw=struct.pack('<I',len(head))+head+buf
        packed=base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0)).decode('ascii')
        target=target or self.root/'src/landmarkData.js'
        target.write_text('// Generated by tools/landmarks/bake.py. Local geometry, instance and navigation deltas only.\nexport const bytes='+str(len(raw))+'\nexport const packed="'+packed+'"\n',encoding='utf8')
        print('Landmark groups:',len(groups),sum(g['t']//3 for g in groups),'triangles;',len(packed),'bytes;',len(changes),'terrain nodes')
        for g in groups:print(g['name'],g['n'],g['t']//3)
