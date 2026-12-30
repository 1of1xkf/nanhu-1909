"""Tailor the hero garments in millimetres (+Y forward, Z up).

python tools/hero_wear.py
Requires the optional authoring dependencies in requirements-dev.txt plus
embreex==4.4.0.post1. No DCC, network or helper is required by the game.

The shirt, hood, backpack, seams, hardware and sports kit are cut analytically.
MakeHuman's CC0 trouser cut provides the joined crotch topology. The last follows
the CC0 shoe sole measurements and the IK project contact points.
"""
from pathlib import Path
import os,sys,json,base64,gzip,io,time,argparse
import numpy as np
from numpy import pi,sin,cos,sqrt,abs,exp,clip
from scipy.interpolate import PchipInterpolator as Pchip, CubicSpline, LinearNDInterpolator
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
R=Path(__file__).resolve().parents[1]
CACHE=R/'work/hero1909/wear'
sys.path.extend([str(R/'work/libs'),str(CACHE/'libs')])
import humans
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

# Full RGB hardware tags. Garment tags pack scalar, occlusion, occlusion-with-pack.
METAL=14; BLACK=15; LABEL=20; JEANS=6; WATCH=28
TEE=50; SWEAT=51; HOOD=52; RIB=53; CORD=54
PACK=55; STRAP=56; ZIPP=57; TRIM=58; THREAD=59
SHOE=60; SOLE=61; TREAD=62; POCKET=63; BADGE=64
CAP=65; ZIPCORD=66; SIDE=67; LINER=68; CARGO=69
FABRICS=(TEE,SWEAT,HOOD,RIB,PACK,STRAP,TRIM,POCKET,SIDE,LINER,CARGO)
TAU=2*pi
unit=humans.unit
sm=humans.scurve
def arr(a):return np.asarray(a,float)
def v(*a):return np.stack(np.broadcast_arrays(*a),-1)
def sat(x):return clip(x,0,1)
def mx(x,y,t):return x+(y-x)*t
def bell(t,w):return exp(-(t/w)**2)
def power(x,p):return np.sign(x)*abs(x)**p
def fold(d,w=12):
    # Raised ridge, a short return and a compressed, attenuated trough.
    return bell(d,w)-.74*bell(d+w*1.09,w*.62)-.16*bell(d-w*1.37,w*.82)
def cat(vals,u):
    a=arr(vals)
    return tuple(np.moveaxis(Pchip(a[:,0],a[:,1:])(clip(u,a[0,0],a[-1,0])),-1,0))
def uvgrid(nx,ny,x0=0,x1=1,y0=0,y1=1):
    return np.meshgrid(np.linspace(x0,x1,nx+1),np.linspace(y0,y1,ny+1))
def deriv(p,axis,wrap=False):
    a=np.gradient(p,axis=axis)
    if wrap:
        i=[slice(None)]*p.ndim
        for j in [0,-1]:
            i[axis]=j
            a[tuple(i)]=.5*(p.take(1,axis=axis)-p.take(-2,axis=axis))
    return a
def joints(w,n):
    if isinstance(w,np.ndarray):return w.reshape(n,18)
    if isinstance(w,int):w={w:1.}
    a=np.zeros((n,18))
    for j,u in w.items():a[:,j]=arr(u).ravel()
    return a
def shade(value):
    if isinstance(value,int) and value>1:
        return arr([value>>16&255,value>>8&255,value&255])/255
    return value
def rows(a,n,m):
    a=arr(a)
    if a.size in (1,m):return np.broadcast_to(a,(n,m)).copy()
    if a.size==n:return np.repeat(a.reshape(n,1),m,axis=1)
    return a.reshape(n,m).copy()

class Mesh:
    def __init__(self,low):
        self.parts=[];self.offset=0;self.low=low
    def L(self,near,game):return game if self.low else near
    def add(self,points,faces,normals,uv,tint,k,w):
        p=points.reshape(-1,3)
        count=len(p)
        n=unit(normals.reshape(-1,3))
        assert np.isfinite(p).all() and np.isfinite(n).all()
        self.parts.append([p,n,rows(uv,count,2),rows(shade(tint),count,3),np.broadcast_to(k,count).copy(),joints(w,count),np.asarray(faces,np.int32).reshape(-1,3)+self.offset])
        self.offset+=count
    def grid(self,p,uv,k,w,c=1.,flip=False,wrap=False,n=None):
        if n is None:
            n=unit(np.cross(deriv(p,1,wrap),deriv(p,0)))
            if flip:n=-n
        ny,nx=p.shape[:2]
        # Alternate the split to reduce pinching across fold crests.
        j,i=np.indices((ny-1,nx-1))
        a=(j*nx+i).ravel();b=a+1;d=a+nx;e=d+1
        f=np.where(((i+j).ravel()%2==0)[:,None],v(a,b,e,a,e,d),v(a,b,d,b,e,d))
        f=f.reshape(-1,3)
        self.add(p,f[:,::-1] if flip else f,n,uv,c,k,w)
    def finish(self):
        self.p,self.n,self.uv,self.c,self.k,self.w,self.f=[np.concatenate(x) for x in zip(*self.parts)]
        self.w=clip(self.w,0,1)
        self.w/=np.maximum(self.w.sum(1,keepdims=True),.00001)
        assert self.w.sum(1).min()>.999
        self.parts=[]
        return self
    def export(self):
        # Millimetre-local 1/32 mm positions, full precision metre-based cloth UVs.
        n=len(self.p)
        assert n<65535 and self.f.max()<n and self.f.min()>=0
        assert np.max(abs(self.uv))<3.99
        assert np.isfinite(self.uv).all() and np.isfinite(self.c).all()
        assert self.p[:,2].max()<2000
        dtype=np.dtype([('p','<i2',3),('n','i1',3),('k','u1'),('uv','<i2',2),('c','u1',3),('bi','u1',4),('bw','u1',4),('pad','u1')])
        buf=np.zeros(n,dtype)
        # Offset the vertical origin to 0.9 m, so 16 bits cover all body sizes.
        buf['p']=((self.p-[0,0,900])*32).round()
        buf['n']=(clip(self.n,-1,1)*127).round()
        buf['k']=self.k
        buf['uv']=(self.uv*8192).round()
        buf['c']=(clip(self.c,0,1.275)*200).round()
        bi=np.argsort(-self.w,axis=1)[:,:4]
        bw=np.take_along_axis(self.w,bi,axis=1)
        bw/=np.maximum(bw.sum(1,keepdims=True),.00001)
        buf['bi']=bi
        buf['bw']=(bw*255).round()
        # Cull zero-area triangles left by quantisation at crown and heel poles.
        p=buf['p'].astype('i8')[self.f]
        face=self.f[np.any(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])!=0,axis=1)]
        return buf.tobytes()+face.astype('<u2').tobytes(),n,len(face)*3

def surfaceAO(target,geometry,samples=40):
    """Cosine hemisphere, limited to cloth creases and near contacts. A second
    pass includes the pack to shade only the area under each shoulder strap."""
    scene=rtcore_scene.EmbreeScene()
    owners=[TriangleMesh(scene,obj.p.copy().astype('f'),obj.f.copy().astype('i')) for obj in geometry]
    n=target.n;origins=(target.p+n*.38).astype('f')
    a=unit(np.cross(np.where((abs(n[:,2])<.9)[:,None],[0.,0.,1.],[0.,1.,0.]),n))
    b=np.cross(n,a)
    t=np.arange(samples)+.5
    phi=t*2.39996323
    u=sqrt(t/samples)
    rays=v(u*cos(phi),u*sin(phi),sqrt(1.-u*u)).astype('f')
    result=np.zeros(len(n))
    basis=np.stack([a,b,n],1).astype('f')
    for start in range(0,len(n),3072):
        sl=slice(start,start+3072)
        dr=(rays@basis[sl]).reshape(-1,3)
        d=scene.run(np.repeat(origins[sl],samples,axis=0),dr,query='DISTANCE').reshape(-1,samples)
        strength=.68*np.exp(-d/42)+.32*np.exp(-d/9)
        result[sl]=1-strength.mean(1)
    # Deliberately cap the effect: sweeps touch in the rest pose and open when moving.
    return np.maximum(.24,result)

def path(points,count):
    a=arr(points)
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(a,axis=0),axis=1))]
    return CubicSpline(t,a)(np.linspace(0,t[-1],count+1))
def pipe(m,points,r,c,k,w,N=None,guide=(0,1,0),dist=None,flat=1.,outUV=False):
    p=arr(points);n=len(p)
    N=N or m.L(7,5)
    z=unit(np.gradient(p,axis=0))
    x=unit(np.cross(guide,z))
    y=np.cross(z,x)
    if dist is None:dist=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    u=np.linspace(0,TAU,N+1)[None,:,None]
    X=cos(u)*x[:,None];Y=sin(u)*y[:,None]
    radii=arr(r).reshape(-1,1,1)
    pts=p[:,None]+radii*(X+Y*flat)
    uv=v(u[:,:,0]*np.mean(radii)*.001,dist[:,None]*.001)
    if outUV:uv=v(cos(u[:,:,0])*.5+.5,dist[:,None]*.001)
    pw=joints(w,n)
    m.grid(pts,uv,k,np.repeat(pw,N+1,axis=0),c,n=unit(X+Y/flat),wrap=True)
def button(m,center,r,depth,front,color,k,w,N=None):
    N=N or m.L(20,12)
    guide=[0.,0.,1.] if abs(front[2])<.95 else [1.,0.,0.]
    z=unit(arr(front));x=unit(np.cross(guide,z));y=np.cross(z,x)
    t=np.linspace(0,TAU,N+1)[None,:,None]
    r0=np.array([.86,1.,1.,.897,.01])[:,None,None]*r
    h=np.array([-.1,.03,.7,.93,1.])[:,None,None]*depth
    p=arr(center)+(cos(t)*x+sin(t)*y)*r0+h*z
    if k==BADGE:p+=(1.-(r0/r)**2)*2.63*z
    uv=v(.5+.5*cos(t[:,:,0])*r0[:,:,0]/r,.5+.5*sin(t[:,:,0])*r0[:,:,0]/r)
    m.grid(p,uv,k,w,color,wrap=True)
def ring(m,center,r,wire,front,color,k,w,N=None):
    N=N or m.L(21,12)
    guide=[0.,0.,1.] if abs(front[2])<.95 else [1.,0.,0.]
    z=unit(arr(front));x=unit(np.cross(guide,z));y=np.cross(z,x)
    t=np.linspace(0,TAU,N+1)[:,None]
    p=arr(center)+(cos(t)*x+sin(t)*y)*r
    pipe(m,p,wire,color,k,w,m.L(7,5),z)
def strapPath(m,points,width,color,k,w,front=(0,-1,0),raiseBy=1.):
    # A gently domed tape, with its U coordinate normalised across the seam.
    pts=arr(points);N=len(pts)
    t=unit(np.gradient(pts,axis=0))
    b=unit(np.cross(t,front))
    n=unit(np.cross(b,t))
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]*.001
    u=np.linspace(-1,1,m.L(5,3))[None,:,None]
    p=pts[:,None]+b[:,None]*u*width*.5+n[:,None]*(1-u*u)*raiseBy
    pw=np.repeat(joints(w,N),u.shape[1],axis=0)
    m.grid(p,v(u[:,:,0]*.5+.5,d[:,None]),k,pw,color)

def spine(z):
    lower=sm(1103,948,z);upper=sm(1104,1254,z)
    return {0:lower,1:1-lower-upper,2:upper}
def angles(N):return np.linspace(-pi,pi,N+1)[None,:]
def rounded(u,p):
    f=(abs(sin(u))**p+abs(cos(u))**p)**(-1/p)
    return sin(u)*f,cos(u)*f

def shirtBody(u,h,female=False,tee=False):
    # Slouch at the side seams, belly slack and lower return into a knitted band.
    rows=[
        [922,167,117,13],[925,172,124,13],[936,173,127,13],[957,174,130,13],
        [963,176,128,13],[968,182,134,13],[980,186,138,13],[1006,181,132,13],
        [1044,173,127,12],[1098,169,121,11],[1174,168,119,12],
        [1245,174,124,11],[1310,184,128,9],[1365,198,125,7],
        [1410,208,112,6],[1445,216,97,5],[1471,211,79,4],[1488,191,61,3],
        [1499,155,48,1],[1510,97,38,1],[1515,46,19,1]]
    rx,ry,yc=cat(rows,h)
    if female:
        rx*=1.-.067*sm(900,1120,h)*sm(1540,1340,h)+.104*sm(1137,948,h)
        ry*=1.-.085*sm(918,1132,h)*sm(1340,1160,h)
        yc+=7.3*bell(h-1331,83.)-4.6*sm(1130,959,h)
    if tee:
        rx+=12.*sm(1015.,944.,h)-6*sm(1470,1320,h)
        ry+=10.*sm(1021.,941.,h)-7*sm(1470,1320,h)
    D=sm(955,987,h)*sm(1502,1440,h)
    x,y=rounded(u,2.16)
    px=rx*x;py=ry*y+yc
    side=abs(x)**2
    flank=sm(.21,.99,side)
    # Compression ripples at the hem with long drag lines towards the armpits.
    zz=h+3.1*sin(2*u+.22)+3.7*sin(u+1.31)+1.5*cos(5*u+1.2)
    zz+=5.6*sin(4*u+1.2)*bell(h-1003.,72.)
    a=zz+6.*sin(6*u+.5)-11.*sin(2*u+.34)
    printLoss=.67 if tee else 1.
    d=(
        7.5*fold(a-985+12*sin(u*3-.6),12.)*bell(sin(u+.4),.68)
       +5.6*fold(zz-1007+9*sin(u*6)-17*sin(3*u),14.)*flank
       +3.9*fold(zz-1050+18*cos(3*u+.29)-8*sin(6*u),15.)*sm(1167,999,h)
       +4.5*fold(px-.13*(h-1021)-82,19.)*bell(h-1121,173.)
       -3.1*fold(px+.16*(h-1015)+113,17.)*bell(h-1121,137.)
       +3.1*fold(px+.26*(h-1243)-138,14.)*bell(h-1267,132.)
       +2.7*fold(px+.48*(h-1469)+72,13.)*bell(h-1395,117.)
       +4.2*fold(abs(px)+.36*(h-1438)-141,16.)*bell(h-1407,88.)
       +3.6*fold(py+35+sin(zz*.009)*28,18.)*flank
       +1.6*sin(9*u+zz*.017)*sin(4*u-zz*.028)
       +1.1*cos(15*u+.009*zz)+.68*sin(21*u-zz*.016)
       +4.9*fold(zz-1427.-.41*px,12.)*bell(px+90.,78.)
       +4.1*fold(zz-1398.+.32*px,13.)*bell(px-88.,65.)
       +3.8*fold(zz-1279.+.33*abs(px),15.)*flank
    )*D*printLoss
    d-=5.8*bell(abs(px)-121,21.)*sm(1178,1394,h)
    seam=bell(abs(y)-.043,.031)
    d-=1.8*seam
    # Rounded clavicle, shaped over the upper chest. The finish turns
    # in below the raised rib, hiding the cut edge of the neck cage.
    rx,rf,rb,hs,hf,hb=cat([
      [1410,208,118,107,1410,1410,1410],
      [1445,216,104,100,1445,1444,1446],
      [1465,211,100,96,1465,1460,1465],
      [1475,200,97,96,1479,1467,1478],
      [1484,177,92,94,1490,1475,1490],
      [1491,145,87,94,1503,1481,1504],
      [1496,118,81,92,1515,1487,1515],
      [1499,103,77,91,1521,1490,1521],
      [1502,100,78,92,1523,1492,1524],
      [1506,77,61,87,1528,1498,1530],
      [1509,70,56,84,1529,1500,1532],
      [1511,64,49,78,1529,1501,1532],
      [1513,58,44,71,1527,1498,1529],
      [1515,38,32,44,1517,1487,1519]],h)
    front=sm(-.32,.96,cos(u));rear=sm(.04,-.97,cos(u))
    neck=sm(1410,1471,h)
    collar=sm(1475,1504,h)
    off=mx(2.,-.5*(rb-rf),collar)
    ry=mx(mx(rb,rf,front),.5*(rb+rf),collar)
    xq=mx(px+x*d,rx*sin(u)+x*d*.36,neck)
    yq=mx(py+y*d,off+ry*cos(u)+y*d*.36,neck)
    h0=hs+(hf-hs)*front+(hb-hs)*rear
    zq=mx(zz,h0+.87*sin(3.*u-.38)+.61*cos(7.*u+1.46),neck)
    return v(xq,yq,zq),1.+.007*d-.068*seam-.089*bell(h-1499.,2.3)

def sleeve(m,side,female,tee=False,flag=SWEAT):
    # Raglan sleeves. The elbow fan is biased towards the outside of the bend.
    u=angles(m.L(34,22))
    h=np.r_[888,891,897,915,929,933,936,940,945,950,np.linspace(959,1447,m.L(48,30)),1461,1475,1486,1495,1499,1501][:,None]
    if tee:h=np.r_[1243,1245,1247,1256,1260,np.linspace(1264,1447,m.L(16,11)),1461,1475,1486,1495,1499,1501][:,None]
    rows=[
      [888,30,35],[891,34.2,39],[930,35,40.3],[935,34,39.7],
      [942,44,49],[952,50,54],[976,51,60],[1017,52,60],
      [1090,55,62],[1148,56,67],[1198,55,64],
      [1266,58,69],[1320,62,73],[1370,61,77],[1418,64,79],[1447,61,73],
      [1462,59,62],[1478,51,51],[1490,39,36],[1498,15,15],[1501,.016,.016]]
    rx,ry=cat(rows,h)
    if tee:
        # A lightly flared turn-up. Leave enough overlap with the upper
        # arm to cover the shirt as the rider reaches out to the handle.
        rx+=6.3*sm(1474,1300,h)+1.8*bell(h-1245,3.)
        ry+=6.1*sm(1474,1300,h)
    if flag==TRIM:
        rx+=2.85*sm(964.,938.,h)
        ry+=.86*sm(967.,944.,h)
    if female:rx*=.976;ry*=.963
    x,y=rounded(u,2.03)
    z=h+sm(891,969,h)*sm(1488,1436,h)*(2.2*sin(2*u-.2)+2*cos(u*3+side))
    z+=sm(1410,1499,h)*((-5.9*x-3.1*y)*sm(1501,1482,h)-7.4-5.3*sm(1487,1501,h))
    # Diagonal compression at elbow, taper, crushed cloth near the rib.
    a=z+side*5.+9.*sin(2*u+side*.41)+5.8*cos(3*u+.8)
    d=(
      6.5*fold(a-951+6*cos(5*u+side),8.)
     +6.1*fold(z-986+16*x-8*sin(3*u+1.3)+side*4,12.)*bell(y-.37,.81)
     +3.4*fold(z-1019+10*x+17*y-6*sin(u*3+.29),13.)*bell(y+.72,.74)
     +4.9*fold(a-1086+31*x+8*y,14.)*sm(-.8,.1,y)
     +5.4*fold(z-1128-18*x+6*cos(4*u-.24)-11*y,13.)*sm(-.72,.38,y)
     +6.2*fold(z-1169+16*x-7*sin(3*u+1.)+9*y,14.)*sm(-.9,.4,y)
     +4.9*fold(z-1219+27*x+side*7.+9*y,13.)*sm(-.8,.3,y)
     -4.6*fold(z-1147-24*x-6*cos(2*u+side),19.)*sm(-.26,-.98,y)
     +5.1*fold(z-1332+22*y+5*sin(2*u+1.39)-18*x,17.)*sm(.93,-.5,x)
     +5.1*fold(z-1244+27*y+39*x+side*7,15.)*sm(.98,.17,x)
     +4.6*fold(z-1271+18*y-32*x+side*5,14.)*sm(.88,-.23,y)
     -4.4*fold(z-1354-26*x-18*y+8*sin(4*u+.7),19.)*sm(.81,-.37,y)
     +4.7*fold(66.*x-.16*(z-1244.)+31.+2.*sin(z*.042),15.)*sm(.41,-.58,y)*bell(z-1312.,108.)
     +3.1*fold(63.*y-.23*(z-1268.)+29.+side*9,17.)*sm(-.31,.66,x)*bell(z-1355.,98.)
     +3.6*fold(65.*y+.16*(z-1259.)-38.+side*6,17.)*sm(.0,.79,x)*bell(z-1287.,164.)
     +3.4*fold(z-1443-22.*x+29.*y+side*6.,12.)*bell(x-.26,.59)
     +3.2*fold(z-1392+22*x+22*y,17.)*sm(1.,-.2,x)
     +3.1*fold(z-1088+34.*y+1.2*sin(side*u*3.),16.)*sm(-.53,.79,x)
     +3.8*fold(z-1033+33.*y+11.*sin(side*u*3.),13.)*sm(-.58,.87,x)
     +2.2*sin(u*5+side+z*.009)*sin(3*u-z*.018)
     +1.3*cos(3*u-z*.014+side*.46)+1.1*sin(u*6+z*.024+side*.33)
     )*sm(934,945,z)*sm(1499,1462,z)
    shoulder=sm(1421,1500,h)
    o=185+2.6*sin(z*.013+side)*sm(910,1053,h)-39.*shoulder*shoulder
    oy=4.+2.6*cos(z*.021+side)+3.*bell(z-1154.,64.)
    # The upper sleeve is set into a slightly puckered dropped shoulder seam.
    armhole=(z-1393.-1.94*(o+rx*x-184.)+.13*oy)*.458
    d+=2.15*fold(armhole+8.,8.)*sm(1249.,1338.,z)
    # Pressure folds have a rounded crest even at the silhouette, where
    # interpolating the shading normal alone would leave a sharp spike.
    smoothD=gaussian_filter(d[:,:-1],(.442,.608),mode=('nearest','wrap'))
    d=np.hstack([smoothD,smoothD[:,:1]])
    px=o+(rx+d)*x
    py=oy+(ry+d)*y
    if tee:
        z+=sm(1314.,1244.,z)*(6.*y-5.7*x-(0. if female else 11.2))
    q=v(side*px,py,z)
    # Outside elbow keeps its form. Shoulder cap shares the garment's back.
    elbow=sm(1084,1206,z-4.*y)
    neck=sm(1405,1501,z)*sm(234,145,px)
    i=7 if side<0 else 13
    w={i:elbow*(1.-neck),i+1:(1.-elbow)*(1.-neck),2:neck}
    uv=v(u*.061,(z-888)*.001)
    c=1.-.07*neck+.007*d-.08*bell(z-935,2.6)
    if not tee:
        turn=q[0].copy();turn[:,0]=side*185.+(turn[:,0]-side*185.)*.48;turn[:,1]*=.51;turn[:,2]+=6.
        m.grid(np.stack([turn,q[0]]),np.stack([uv[0]-[0.,.009],uv[0]]),RIB,i+1,.539,flip=side==1,wrap=True)
        for sl,tag in [(slice(0,7),TRIM if flag==TRIM else RIB),(slice(6,None),flag)]:
            m.grid(q[sl],uv[sl],tag,{j:b[sl] for j,b in w.items()},c[sl],flip=side==1,wrap=True)
        if flag==TRIM:
            button(m,[side*218.6,15.,913.],4.71,1.6,[side*.94,.4,.02],0xe1d9c8,ZIPCORD,i+1,m.L(12,8))
    else:
        m.grid(q,uv,TEE,w,c,flip=side==1,wrap=True)
        inner=q[0].copy()
        inner[:,0]=185*side+.851*(inner[:,0]-185*side)
        inner[:,1]*=.859
        inner[:,2]+=10.6
        m.grid(np.stack([inner,q[0]]),np.stack([uv[0]-[0.,.012],uv[0]]),TEE,i,.537,flip=side==1,wrap=True)

def hoodShape(u,t):
    # Radial section of a folded double layer from the back yoke to the inside edge.
    # The front halves cross and fall lower than the nape. Local pleats break the silhouette.
    side=sin(u);front=cos(u)
    width,back,forward,sz,bz,fz=cat([
      [0,76,85,96,1461,1391,1406],[1,103,112,120,1481,1370,1412],
      [2,113,138,128,1494,1378,1419],[3,116,147,129,1501,1393,1426],
      [4,117,136,125,1508,1413,1430],[5,117,145,133,1518,1426,1435],
      [6,115,153,137,1529,1452,1444],[7,112,143,133,1535,1478,1448],
      [8,109,137,130,1542,1497,1452],[9,106,136,125,1548,1513,1454],
      [10,99,128,116,1550,1521,1453],[11,91,119,105,1548,1527,1453],
      [12,81,102,96,1540,1533,1453],[13,71,88,86,1528,1536,1455],
      [14,60,66,73,1518,1530,1457],[15,50,49,60,1508,1521,1447],
      [16,36,39,45,1496,1495,1436]],t)
    f=sm(-.18,1,front);b=sm(.09,-.98,front)
    rf=sm(0.,1.,front)
    z=sz*(1.-f-b)+bz*b+fz*f
    # Extra dip along the centre front; crossing at the left drawstring.
    cross=bell(side+.062,.272)*f
    z-=17.*cross
    z+=19.*f*sm(.06,.59,abs(side))
    z+=6.8*side*f-8.2*sm(.41,1.,abs(side))
    z-=9.6*bell(side,.42)*b
    z+=b*((8.2*sin(4.*u+t*.37)+2.8*cos(7*u+t*.418))*sm(15.,9.,t)+3.*cos(6.*u))
    z+=4.6*sin(3.*u+.9*t*.19)+2.3*sin(5*u+1.02+t*.21)
    z+=5.2*side*f+4.*b*side
    d=2.7*sin(t*.96+sin(3.*u+.85)*1.22)+1.8*sin(t*.47+6*u)
    d+=b*(10.5*sin(t*1.074+.97*cos(2*u)) + 6.2*sin(t*.84+u*4.0))
    d+=b*(6.8*fold(t-7.4-1.53*cos(3.*u+.52),1.23)-5.1*fold(t-10.1+1.9*sin(4.*u+.36),1.45))
    d+=7.3*fold(t-7.9-2.5*side,.91)*f
    d+=4.1*fold(t-8.5+6.4*side,1.2)*f*sm(.3,.52,front)
    d+=1.4*cos(9*u+t*.18)-2.8*bell(side,.084)*b
    d+=3.2*bell(t-8.25,1.17)*sin(u*4.)*sm(.22,1.,front)
    x=side*(width+d+11.3*b)+1.9*cos(3*u+t*.13)
    y=front*(forward*rf+back*(1-rf)+d)
    y+=4.4*cross-1.6*sin(side*5.2)
    # Fold the padded shoulder edge under the hood. The visible turns of
    # the rim sit proud of the knit so the tip never ends in the strap.
    rim=sm(4.,7.,t)*sm(13.,10.,t)
    roll=sm(71.,105.,abs(x))*sm(98.,10.,abs(y))*rim
    z+=10.4*roll+4.4*rim*sm(.18,.69,front)*sm(.34,.91,abs(side))
    x+=3.9*roll*side
    y+=7.6*rim*sm(.03,.37,front)*sm(.12,.71,abs(side))
    return v(x,y,z),1.+d*.011-.19*bell(t-4,1.21)-.057*bell(t-8,1.6)-.15*sm(11,16,t)
def hood(m):
    u=angles(m.L(76,50))
    t=np.linspace(0.,16.,m.L(26,16)+1)[:,None]
    p,c=hoodShape(u,t)
    m.grid(p,v(u*.116,t*.0105),HOOD,2,c,flip=True,wrap=True)
    # Back centre seam, around the rim and along the cross-over.
    W=m.L(81,51)
    data=hoodShape(np.linspace(-pi,pi,W)[None,:],arr([[9.4]]))[0][0]
    data[:,2]+=.8
    pipe(m,data,1.65,.913,HOOD,2,m.L(7,4),guide=[0.,0.,1.])
    data=hoodShape(np.array([[pi]]),np.linspace(1.,12.,16)[:,None])[0][:,0]
    data[:,1]-=.69
    pipe(m,data,1.55,.829,HOOD,2,m.L(6,4),guide=[1.,0.,0.])
    # Two brushed eyelets, knotted waxed cord and a short metal ferrule.
    for s in [-1,1]:
        a=hoodShape(arr([[s*.348]]),arr([[6.2]]))[0][0,0]
        a[1]+=4.8
        normal=unit(arr([.19*s,1,.21]))
        button(m,a+normal*.5,6.2,1.52,normal,0x433c32,METAL,2)
        ring(m,a+normal*1.69,4.69,1.16,normal,0xae976b,METAL,2)
        x,y,z=a;lo=1277+9*s
        q=path([[x,y,z],[x+s*1.68,y+6.3,z-.6],[x+s*2.4,y+9.3,z-10.],[x+s*5.2,148.,1384.],[x+s*8.4,150.5,1359.],[x+s*9.1,149.7,1326.],[x+s*7.7,146.5,lo]],m.L(21,12))
        pipe(m,q,3.34,0xe1daca,CORD,2,m.L(10,6))
        e=q[-1]
        pipe(m,arr([e,e+[0,0,-2],e+[.5*s,-.5,-16],e+[.5*s,-.5,-17]]),[3.54,3.77,3.57,2.01],0x9c8a67,METAL,2,m.L(9,6))
def sportWatch(m,female):
    # Carry over the original left sports watch. The soft strap wraps the
    # ribbed cuff, with a raised chamfered bezel and anti-reflective glass.
    u=angles(m.L(26,15))
    z=arr([898.,900.,902.,917.,919.,921.])[:,None]
    band=arr([.0,2.5,3.2,3.2,2.5,.0])[:,None]
    rx=(35.4 if not female else 34.7)+band
    ry=(42.2 if not female else 40.7)+band
    p=v(-185.+rx*sin(u),5.9+ry*cos(u),z)
    m.grid(p,v(.039*u,z*.001),BLACK,8,0x31343a,flip=True,wrap=True)
    a=arr([-218.,5.2,909.])
    n=unit(arr([-1.,.131,.079]))
    button(m,a,20.6,9.35,n,0x6f7270,METAL,8,m.L(24,14))
    button(m,a+n*8.8,18.8,1.56,n,0x182122,WATCH,8,m.L(26,14))
    if not m.low:
        ring(m,a+n*9.17,19.21,.98,n,0x7d7f7c,METAL,8,24)
        button(m,a+n*6.5+[0.,19.,1.7],2.72,2.8,[.13,.99,.0],0x999890,METAL,8,10)

def shirt(m,female):
    h=np.r_[922,925,936,956,962,966,971,978,np.linspace(985,1453,m.L(37,25)),1465,1475,1484,1491,1496,1499,1502,1506,1509,1511,1513,1515][:,None]
    u=angles(m.L(60,38))
    p,c=shirtBody(u,h,female)
    # A lower V inside the crossover. Leave the exposed throat visible,
    # with a separate folded underlayer returning below the drawcord.
    width=abs(p[:,:,0]);depth=p[:,:,1]
    openNeck=sm(1435.,1499.,h)*sm(76.,1.,width)*sm(-8.,22.,depth)
    p[:,:,2]-=31.*openNeck
    p[:,:,1]+=11.8*openNeck+8.6*sm(1429.,1499.,h)*sm(110.,48.,width)*sm(3.,49.,depth)
    c*=1.-.223*sm(1449.,1498.,h)*sm(139.,45.,width)
    uv=v(.171*u,h*.001)
    for sl,tag in [(slice(0,5),RIB),(slice(4,-6),SWEAT),(slice(-7,None),RIB)]:
        m.grid(p[sl],uv[sl],tag,spine(p[sl,:,2]),c[sl],flip=True,wrap=True)
    # A pouch cut separately, with two diagonally slanted hand openings.
    t,b=uvgrid(m.L(24,14),m.L(15,10),-1.,1.)
    da=.793-.286*sm(.179,1.,b)
    hh=990+161*b+2.9*cos(t*2.1+1.4)
    q,c=shirtBody(t*da,hh,female)
    lift=5.6*bell(t,.82)*sin(pi*b)+2.6*bell(abs(t)-.74,.23)*sm(.21,.43,b)
    q[:,:,1]+=3.6+lift
    m.grid(q,v(.5+.5*t,b),POCKET,spine(q[:,:,2]),c*.978,flip=True)
    for side in [-1,1]:
        sleeve(m,side,female)
        pathq=q[3:,0 if side<0 else -1]
        pipe(m,pathq+[0,1,0],2.1,.896,SWEAT,spine(pathq[:,2]),m.L(6,4))
    hood(m)
    sportWatch(m,female)

PACK_RING=[
 [997,.05,.05,195],[999,84,47,193],[1004,115,71,194],[1012,135,81,194],
 [1026,143,86,195],[1062,146,90,194],[1145,147,87,194],[1225,146,86,192],
 [1304,140,85,191],[1338,132,82,190],[1364,121,77,187],[1384,108,72,185],
 [1400,83,64,184],[1410,61,51,183],[1417,37,33,182],[1419,.05,.05,183]]
POUCH_RING=[
 [1041,.05,.05,287],[1043,91,21,289],[1047,109,27,289],[1056,117,31,290],
 [1078,120,32,291],[1149,121,31,290],[1192,120,29,289],
 [1212,115,27,286],[1223,108,23,281],[1228,91,17,279],[1231,.05,.05,275]]
def shell(u,z,pouch=False):
    rx,ry,d=cat(POUCH_RING if pouch else PACK_RING,z)
    x,y=rounded(u,4.14 if pouch else 3.54)
    px=x*rx;py=y*ry-d
    if pouch:
        zq=z+2.7*sin(2*u+.03)+1.3*cos(u*3+.34)+1.4*sin(u*7+.13)*bell(z-1072.,72)
        sl=sm(1042,1062,z)*sm(1227,1203,z)
        end=bell(abs(px)-101.,22.)
        crease=sl*(
            3.6*fold(z-1069.+.43*(abs(px)-91.)-6.*sin(2*u+.19),8.)*end
           -2.8*fold(abs(px)-104.+.34*(z-1062.),10.)*bell(z-1064.,58.)
           +2.4*fold(z-1205.-.28*px,10.)*end
           +2.1*fold(abs(px)-109.-.19*(z-1174.),11.)*bell(z-1194.,51.)
           +1.9*sin(5.*u-z*.017)+1.5*sin(4*u+z*.021)+.8*sin(u*9+z*.029))
        press=2.3*bell(z-1183-2*sin(3*u+.21),5.6)*sm(-.35,-.88,y)
        crease-=press
    else:
        zq=z+2.2*sin(2*u+.1)+2.1*cos(4*u+.6)*sm(1408,1334,z)
        zq-=4.2*bell(px+23.,20.)*sm(1352,1407,z)
        sl=sm(997,1031,z)*sm(1420,1396,z)
        edge=bell(abs(x)-.83,.18)
        crease=sl*(
            4.4*fold(z-1028.+.25*px-8.*cos(2.*u+.3),15.)*edge
           -4.7*fold(z-1068.-.59*(abs(px)-111.),13.)*edge
           +4.2*fold(z-1282.+.625*(abs(px)-126.)+5.*sin(u*5),17.)*edge
           -3.6*fold(z-1346.-.802*(abs(px)-119.),15.)*edge
           +2.5*fold(px+31.+.19*(z-1390.),14.)*sm(1300,1411,z)
           +1.9*cos(u*7.-z*.026)+2.2*sin(4*u+z*.024)+1.4*sin(u*13.+z*.019))
    p=v(px+x*crease,py+y*crease,zq)
    return p,1.+.008*crease+.013*cos(5.*u+.008*z)

def outside(x,z,pouch=False):
    rx,ry,d=cat(POUCH_RING if pouch else PACK_RING,z)
    p=4.14 if pouch else 3.54
    xx=clip(x/rx,-.9999,.9999)
    u=np.arctan2(xx,-(1.-abs(xx)**p)**(1./p))
    return shell(u,z,pouch)[0]

def zipperPull(m,point,angle,normal,w=17):
    # A two-piece die-cast slider. The centre of the pull has a real open slot.
    a=arr(point);n=unit(arr(normal));u=unit(np.cross([0,0,1.],n));down=unit(np.cross(u,n))
    x=cos(angle)*u+sin(angle)*down;y=-sin(angle)*u+cos(angle)*down
    def pt(i,j,h):return a+i*x+j*y+h*n
    button(m,pt(0,0,.5),5.1,3.,n,0x383b39,METAL,w,m.L(14,9))
    pipe(m,[pt(0,-4,2),pt(0,-2,6),pt(0,5,6),pt(0,7,2)],1.69,0xbbb9b5,METAL,w,guide=x)
    q=arr([pt(i,j,h) for i,j,h in [(0,1,5),(-3,1,5),(-3.9,4,5.5),(-4.1,23,7),(-3.1,27,7),(3.1,27,7),(4.1,23,7),(3.9,4,5.5),(3,1,5),(0,1,5)]])
    pipe(m,q,1.32,0xd3d1c8,METAL,w,m.L(6,4),guide=n)
    m.grid(arr([[pt(-3.9,8,6.),pt(3.9,8,6.)],[pt(-4.,20,6.7),pt(4.,20,6.7)]]),[0,0],METAL,w,0xd4d0c7)

def padded(m,torso,s):
    # Drape the strap on the actual shoulder mesh, then attach it to the chest.
    # Shoulder cast includes collar but excludes the swinging pack.
    scene=rtcore_scene.EmbreeScene()
    keep=np.isin(torso.k[torso.f[:,0]],(TEE,SWEAT,RIB,TRIM,POCKET,LINER,CARGO))
    geom=TriangleMesh(scene,torso.p.astype('f'),torso.f[keep].astype('i'))
    theta=np.linspace(-.15,2.824,m.L(47,33)+1)[:,None]
    center=123.5-45.*sm(1.42,2.69,theta)+15.*sm(.53,-.21,theta)+4.*sin(theta*3+.64)
    width=28.7+1.66*sin(theta)-8.*sm(.17,-.18,theta)-10.*sm(2.17,2.84,theta)
    if np.any(torso.k==HOOD):
        # Steer the strap around the padded collar, with more clearance
        # at the medial seam and normal contact on the front panel.
        hinge=sm(.53,1.12,theta)*sm(2.29,1.78,theta)
        center+=9.2*hinge
        width-=2.1*hinge
    c=np.linspace(-1.,1.,m.L(9,6)+1)[None,:]
    x=(center+width*c)*s
    direction=v(0.+0*x,cos(theta),sin(theta))
    centerP=v(x,0,1252.)
    orig=centerP+direction*372
    d=scene.run(orig.reshape(-1,3).astype('f'),-direction.reshape(-1,3).astype('f'),query='DISTANCE').reshape(x.shape)
    # Fill over a concavity if the edge lies outside a narrow shirt.
    a=372.-d
    for j in range(len(a)):
        mask=a[j]>.1
        if mask.any():a[j]=np.interp(c[0],c[0,mask],a[j,mask])
        else:a[j]=124.
    r=gaussian_filter(a,(.97,1.31),mode='nearest')
    r=np.maximum(r,a-2.3)
    r=mx(r,164.,sm(2.33,2.82,theta))
    rim=1.76*bell(abs(c)-.91,.12)-1.67*bell(abs(c)-.735,.088)
    thick=7.6+4.1*(1.-c*c)+rim-1.3*sm(.71,1.,abs(c))
    thick=thick+1.9*sm(.48,.92,cos(theta))
    q=centerP+direction*(r+thick)[:,:,None]
    q[:,:,2]+=6.3*sm(.09,-.15,theta)*sm(.73,1.,abs(c))
    underside=centerP+direction*(r-1.1)[:,:,None]
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,len(c[0])//2],axis=0),axis=1))]*.001
    uv=v(c*.5+.5,l[:,None])
    # x crosses the strap and theta climbs to the back, so UxV points inward on the right.
    m.grid(q,uv,STRAP,2,np.broadcast_to(1.-.065*abs(c)**4,x.shape),flip=s==1)
    for j in (0,-1):
        both=np.stack([q[:,j],underside[:,j]],1)
        m.grid(both,v([.025,.07],l[:,None]),STRAP,2,.793,flip=(j==0)==(s==1))
    m.grid(underside[:,[0,-1]],v([0.,1.],l[:,None]),STRAP,2,.58,flip=s!=1)
    m.grid(np.stack([q[0],underside[0]]),v(c*.5+.5,[[0.],[.009]]),STRAP,2,.773,flip=s>0)
    # Webbing, adjustment buckle and folded tail.
    a=q[0].mean(0)
    X,Y,Z=a
    tail=path([[X,Y-6,Z+9],[X+s*5,Y-6,Z-30],[s*169,73,1144],[s*176,18,1109],[s*170,-66,1083],[s*144,-152,1052]],m.L(15,10))
    # Tension the narrow section around the ribs.
    face=unit(v(s*sm(113,19,tail[:,1]),sm(5,105,tail[:,1])-.4*sm(-45,-124,tail[:,1]),.1))
    strapPath(m,tail,24.,.64,STRAP,spine(tail[:,2]),face)
    A=arr([X,Y-2,Z-17])
    outline=arr([[i,j,k] for i,j,k in [(-15,0,12),(-19,0,8),(-19,0,-8),(-15,0,-12),(15,0,-12),(19,0,-8),(19,0,8),(15,0,12),(-15,0,12)]])
    pipe(m,A+outline,2.6,0x353539,BLACK,2,m.L(7,4))
    pipe(m,A+[[-18,1,-1],[18,1,-1]],2.9,0x414245,BLACK,2,m.L(7,4))
    strapPath(m,A+[[0,0,5],[s*2,5,-5],[s*5,1,-24],[s*6,-5,-43]],22.,.836,STRAP,2,front=(0.,1.,0.))
    # Black binding where the padded strap tucks into the top of the bag.
    B=q[-1].mean(0)
    strapPath(m,[B+[0.,2,5.],B+[0,-9,-9],B+[0,-19,-32]],39.,0x272629,BLACK,2,front=(0.,-1.,0.))

def backpack(m,body=None):
    for pouch in (False,True):
        u=angles(m.L(49,30) if pouch else m.L(58,37))
        rows=POUCH_RING if pouch else PACK_RING
        r=np.array(rows)
        marks=np.linspace(0,len(r)-1,m.L(22,14) if pouch else m.L(33,21))
        z=Pchip(np.arange(len(r)),r[:,0])(marks)[:,None]
        q,c=shell(u,z,pouch)
        m.grid(q,v(u*(.097 if pouch else .141),z*.001),PACK,17,c,flip=True,wrap=True)
    # Two flanking bottle sleeves, soft binding and puckered elasticated lips.
    for s in [-1,1]:
        u,z=uvgrid(m.L(13,9),m.L(14,8),.932,2.198,1032,1218)
        p,c=shell(s*u,z)
        z1=z+3.*cos(u*10.)*sm(1184,1218,z)+12.*sin(u*2+1.9)
        bulge=1.5+sin((u-.932)/(2.198-.932)*pi)**.49*sm(1032,1062,z)*(12.+3.7*sin(6*u+z*.038)+2.*cos(15*u+z*.03))
        p[:,:,0]+=s*bulge
        p[:,:,2]=z1
        m.grid(p,v(u*.128,z*.001),SIDE,17,c*.934,flip=s>0)
        pipe(m,p[-1],2.57,.832,PACK,17,m.L(7,4),[1.,0.,0.])
        if body is not None:padded(m,body,s)
    # The original side-pocket flask. Insert the body below the elastic
    # edge and expose only the brushed shoulder and screw cap.
    u=angles(m.L(20,12))
    for rows,tag,dye in [
        ([[1184.,18.],[1219.,21.],[1245.,21.],[1249.,20.],[1252.,17.],[1253.,14.],[1256.,14.]],METAL,0xa4aca7),
        ([[1253.,14.],[1254.,17.5],[1265.,17.5],[1268.,16.],[1269.,.02]],BLACK,0x393e43)]:
        z,r=arr(rows).T
        z=z[:,None];r=r[:,None]
        p=v(138.+r*sin(u),-194.+r*cos(u),z)
        m.grid(p,v(u*.021,z*.001),tag,17,dye,flip=True,wrap=True)
    # Two zipper tracks follow the true curved shell, and flex with it.
    for s in (-1,1):
        z=np.linspace(1114,1417,m.L(37,25))
        u=2.119-.104*sm(1297,1408,z)
        q=shell(s*u,z)[0]
        q=np.vstack([q,arr([s*16,-207,1416]),arr([0.,-205.,1418])])
        front=unit(v(s*sm(1410,1358,q[:,2])*.81,-.693,sm(1321,1415,q[:,2])))
        strapPath(m,q+front*.7,9.7,0x393b38,ZIPP,17,front,1.2)
        # A folded, stitched welt on each side of the main zip.
        b=unit(np.cross(np.gradient(q,axis=0),front))
        for j in (-1.,1.):
            edge=q+b*(j*4.96)+front*.6
            pipe(m,edge,1.79,.91,PACK,17,m.L(6,4),guide=front)
        if s==1:
            idx=len(q)//2
            zipperPull(m,q[idx]+front[idx]*1.6,-.073,front[idx])
    # Pouch zipper and rolled protective lip.
    x=np.linspace(-113,114,m.L(32,19))
    q=outside(x,1183.-3.7*bell(x+24,73),True)
    guide=unit(v(.356*(x/115)**3,-1.,0))
    strapPath(m,q+guide*3.15,11.3,0x25252b,ZIPP,17,guide)
    pipe(m,q+guide*2.70+[0,0,6.9],2.1,.876,PACK,17,m.L(7,4))
    pipe(m,q+guide*2.70+[0,0,-6.9],1.68,.921,PACK,17,m.L(6,4))
    a=3 if not m.low else 2
    zipperPull(m,q[a]+guide[a]*4.6,-.109,guide[a])
    # The seam under the top zip and the body piping are independent of the pocket.
    for s in [-1.,1.]:
        t=path([[0.,1383.,0.],[42.,1387.,0.],[82.,1374.,0.],[111.,1346.,0.],[127.,1305.,0.],[134.,1241.,0.],[133.,1135.,0.],[126.,1050.,0.],[110.,1026.,0.],[54.,1018.,0.],[0.,1018.,0.]],m.L(55,32))
        q=outside(s*t[:,0],t[:,1])
        n=unit(v(.29*(s*t[:,0]/117.)**3,-1.,.23*sm(1332.,1394.,t[:,1])))
        pipe(m,q+n*2.3,1.58,.921,PACK,17,m.L(6,4),guide=n)

    # Woven label with slightly lifted edge and shadow backing.
    x,z=uvgrid(m.L(16,9),m.L(7,4),-54.,54.,1273.,1318.)
    z+=.025*x-1.1*bell(x+28,19.)
    p=outside(x,z)
    p[:,:,1]-=3.4+1.1*bell(x-11,23)
    uv=v((x+54.)/108.,(1318.-z+.025*x)/45.)
    m.grid(p,uv,LABEL,17,0xfffdfb)
    for edge in [p[0],p[-1],p[:,0],p[:,-1]]:
        pipe(m,edge,1.27,0x998771,THREAD,17,m.L(6,4),guide=(0.,-1.,0.))
    for x,z,r,col in [(73.,1111.,15.2,0x418f88),(46.,1135.,10.5,0xcb7975)]:
        a=outside(x,z,True)
        normal=unit(arr([.16,-1,-.058]))
        button(m,a-normal*.38,r+1.2,3.17,normal,0x95887b,METAL,17)
        button(m,a+normal*2.25,r,2.26,normal,col,BADGE,17)
        ring(m,a+normal*3.47,r,.73,normal,0xd0cbbd,METAL,17)
    # Carry handle laid against the bottom edge of the hood.
    handle=path([[-58,-178,1397],[-54,-180,1417],[-43,-183,1433],[-21,-184,1437],[1,-188,1438],[42,-184,1433],[54,-182,1417],[58,-178,1397]],m.L(24,14))
    pipe(m,handle,7.1,0x323033,BLACK,17,m.L(8,5),flat=.52)
    for s in [-1,1]:
        # Doubled webbing folded around both handle ends, sewn into the crown.
        pts=arr([[s*50,-182,1421],[s*53,-185,1417],[s*56,-192,1413],[s*60,-198,1410],[s*64,-201,1405],[s*68,-199,1398]])
        guide=unit(arr([[0,-1,.1],[0,-1,.45],[0,-.71,.85],[0,-.59,1],[0,-.6,1],[0,-.84,.64]]))
        strapPath(m,pts,19.,.637,STRAP,17,guide,.61)
        for dx in (-6.5,6.5):
            pipe(m,pts+guide*.58+[dx,0,0],.5,0x70685a,THREAD,17,m.L(5,3),guide=guide)

def denimWeights(p):
    x,y,z=np.moveaxis(p,-1,0)
    # Stop the cuff at the ankle. Jean fabric remains loose as the trainer rolls forward.
    bend=sm(451.,588.,z-.10*y)
    waist=sm(785.,979.,z-26.*bell(y-119.,96.))
    hip=sm(771.,890.,z)*sm(37.,2.,abs(x))
    waist=mx(waist,np.ones_like(waist),.91*hip)
    thigh=(1.-waist)*bend
    s=sm(-12.,12.,x)
    return {0:waist,4:thigh*(1.-s),5:(1.-bend)*(1.-s),10:thigh*s,11:(1.-bend)*s}

def surfaceNormals(p,f):
    normal=np.zeros_like(p)
    a,b,c=np.moveaxis(p[f],1,0)
    cell=np.cross(b-a,c-a)
    for col in f.T:np.add.at(normal,col,cell)
    return unit(normal)

def pantsShape(a):
    import trimesh
    name='female_casualsuit01' if a.fem else 'male_casualsuit06'
    p,w,uv,f=a.accessory(name)
    start=1311 if a.fem else 2822
    ix=f[:,:,0]
    ix=ix[np.all(ix>=start,axis=1)]-start
    p=p[start:]*1000.
    p,f=trimesh.remesh.subdivide_loop(p,ix,iterations=2)
    x,y,z=p.T
    side=np.sign(x)
    cl=99*side
    # Relax the rise and thigh, loosen and stack the hem above the heel.
    h=sm(944,704,z);low=sm(584,207,z)
    sh=sm(95.,155.,z)
    centreY=19.*sm(529.,704.,z)-16.*bell(z-358.,121.)
    dx=x-cl;dy=y-centreY
    theta=np.arctan2(dx*side,dy)
    bend=1.0
    a1=sin(theta);b1=cos(theta)
    xi=abs(x)-99.
    jitter=4.5*sin(theta*2.7+side)+5.*cos(theta*3.4-side)+5.*side
    back=sm(13.,-62.,y)
    d=(6.5*fold(z-144.+12.*a1-10.*sin(theta*2.5)+side*6.,11.)
      +5.8*fold(z-189.-17.*a1+6.*sin(theta*2.5)+side*8.,13.)*sm(1.,-.42,b1)
      -4.2*fold(z-202.+26.*a1+5.*b1+side*12.,14.)*sm(-1.,.7,b1)
      +3.4*fold(z-277.+29.*a1-8.*b1+side*12.,19.)*sm(-.85,.3,b1)
      +3.5*fold(z-367.-27.*a1+14.*b1+side*11.,20.)*sm(.89,-.2,b1)
      +4.9*fold(z-435.+.58*xi-.2*dy+side*12.,16.)*sm(-.94,.46,a1)
      +4.2*fold(z-459.+.32*xi+jitter,14.)*sm(-.8,.54,b1)
      +6.2*fold(z-489.-.21*xi-.21*dy+side*2.3,12.)*sm(-.9,.51,b1)
      -5.8*fold(z-489.-.21*xi+side*6.+.04*dy,13.)*back
      +6.8*fold(z-511.+.09*xi+jitter,13.)*back
      +6.4*fold(z-542.+.34*xi-2.*sin(theta*5.)+side,14.)*back
      -4.4*fold(z-578.-.29*xi+9.*sin(theta*2)+side*7.,18.)*back
      +3.6*fold(z-585.+.35*xi-8.*sin(theta*2),18.)*sm(-.75,.52,b1)
      +3.4*fold(z-702.-.29*xi+side*9.,15.)*sm(.76,-.58,a1)
      +4.4*fold(z-762.+.21*xi+6.*sin(theta*2),16.)*sm(-.51,.71,b1)
      +3.2*fold(z-809.-.16*xi-.16*dy+side*4.,15.)*sm(-.3,.8,b1)
      +2.0*cos(3.*theta-.019*z-side*.47)+1.8*sin(6*theta+z*.011+side*.8)+1.3*sin(9*theta-z*.019)
    )*sm(891.,765.,z)
    widening=2.8*sm(772.,550.,z)+.6*sm(524.,227.,z)
    d*=sm(85.,126.,z)*1.08
    shift=d+widening-2.8*sm(202.,116.,z)+2.4*fold(z-127.+7.*a1,10.)
    small=sm(1.,24.,abs(x))
    x+=a1*shift*side*small
    y+=b1*shift
    # Bring the waistband inside the hoodie even when sitting.
    y-=sm(807,953,z)*sm(8,112,y)*23.
    x*=1.-sm(894,991,z)*.043
    if a.fem:
        # A relaxed straight leg: widen the tapered ankle so it catches
        # the trainer rather than disappearing inside the sock.
        x*=1.-.125*sm(831.,970.,z)
        y+=sm(819.,982.,z)*(8.-.059*y)
        hem=sm(390.,116.,z)
        x+=(x-99.*side)*.257*hem-5.*side*hem
        y+=(.217*y+7.2)*hem
        z-=7.*hem
    z+=sm(309.,171.,z)*(-1.+6.1*sin(theta+side*.06)-3.*cos(theta*3.)+2.*sin(theta*5)*sm(100.,134.,z))
    z+=sm(384,777,z)*sm(964.,801.,z)*9.
    return p,f

def jeans(m,raw):
    import fast_simplification as fs
    p,f=fs.simplify(raw[0].copy(),raw[1].astype(np.int32),target_count=m.L(10040,4620),agg=5)
    n=surfaceNormals(p,f)
    x,y,z=p.T;side=np.sign(x)
    # Fading, abrasion and creases are baked at rest to prevent texture swimming.
    knee=bell(z-526.,73.)*sm(-4.,74.,y)
    wear=bell(z-682.,168.)*sm(32.,108.,y)+bell(z-842.,111.)*sm(-24.,-99.,y)
    denim=1.+.121*knee+.085*wear+.035*sin(y*.021+z*.029)+.029*sin(.046*x+.041*y)
    # Unroll the seam on the inner leg. Duplicate only vertices across the cut.
    # This avoids texture stretching over the side of the thigh and the cuff.
    turn=sm(704.,902.,z)
    angle=np.arctan2(y-(14.*turn-14.*bell(z-330.,161.)),abs(x)-98.*(1.-turn))
    cross=np.ptp(angle[f],axis=1)>pi
    vert=f+len(p)*(cross[:,None]&(angle[f]<0.))
    ids,newf=np.unique(vert.ravel(),return_inverse=True)
    o=ids%len(p)
    u=(angle[o]+TAU*(ids>=len(p)))*(.081+.055*turn[o])
    m.add(p[o],newf.reshape(-1,3),n[o],v(u,z[o]*.001),v(.817,1.057,1.136)*denim[o,None],JEANS,denimWeights(p[o]))
    # Turn the jean hems under the cuff, including the visible return in a stride.
    edges=np.sort(np.vstack((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),axis=1)
    E,C=np.unique(edges,axis=0,return_counts=True)
    lower=E[(C==1)&(p[E,2].max(1)<151.)]
    for s in [-1,1]:
        ids=np.unique(lower[s*p[lower[:,0],0]>0].ravel())
        aa=p[ids]
        u=np.arctan2(aa[:,0]-99.*s,aa[:,1])
        aa=aa[np.argsort(u)];aa=np.vstack([aa,aa[:1]])
        width=aa-[99.*s,0.,0.]
        width[:,2]=0.
        inset=aa-.129*width+[0.,0.,6.7]
        loop=np.stack([inset,aa])
        m.grid(loop,v(np.linspace(0,.4,len(aa)),[[.002],[0.]]),JEANS,denimWeights(loop),[.602,.739,.833],flip=True,wrap=True)
        pipe(m,aa,1.63,[.785,.948,1.101],JEANS,denimWeights(aa),m.L(5,3),guide=[0.,0.,1.])
    # Pieced rear pockets. The seam follows the seat rather than a flat card.
    scene=rtcore_scene.EmbreeScene()
    geo=TriangleMesh(scene,p.astype('f'),f.astype('i'))
    for s in [-1,1]:
        u,t=uvgrid(m.L(13,8),m.L(13,8))
        x=s*(37.+103.*u+4.*t+2.*sin(t*4.)-3.*sm(.93,1.,t)*sm(.78,1.,u))
        z=mx(778.+abs(u-.5)*54.,919.+8.*u,t)+1.3*sin(u*6.6)
        origin=v(x,-225.,z)
        ray=np.zeros_like(origin);ray[:,:,1]=1.
        hit=scene.run(origin.reshape(-1,3).astype('f'),ray.reshape(-1,3).astype('f'),query='DISTANCE').reshape(x.shape)
        assert np.max(hit)<300
        q=origin+ray*hit[:,:,None]
        inset=4.15+3.3*bell(t-.5,.39)*bell(u-.5,.46)
        q[:,:,1]-=inset+.71*sin(t*23.+u*7.)+.84*sin(u*19.+t*8.)
        m.grid(q,v(u,t),11,denimWeights(q),[.809,1.051,1.143],flip=s<0)
        for edge in [q[:,0],q[:,-1],q[0],q[-1]]:
            pipe(m,edge,1.53,[.743,.874,.997],JEANS,denimWeights(edge),m.L(5,3),guide=[0.,1.,0.])

def last(y):
    # The last is tabulated at the sole-contact points used by the foot IK solver.
    return cat([
      [-75.,103.,.01,17.,79.],[-72.,103.,19.,14.,98.],[-62.,103.,34.,11.,110.],
      [-48.,102.,42.,9.,111.],[-23.,102.,47.,8.,109.],[1.,102.,49.,7.,112.],
      [24.,103.,50.,6.,118.],[45.,104.,51.,5.,117.],[68.,105.,54.,3.,107.],
      [87.,105.,57.,2.,89.],[108.,103.,59.,1.,77.],[129.,102.,58.,1.6,68.],
      [149.,99.,56.,2.4,59.],[169.,95.,52.,5.,55.],[188.,94.,44.,9.,51.],
      [204.,95.,31.,12.,48.],[213.,95.,18.,16.,44.],[217.,95.,.01,19.,39.]],y)
def trainer(m,s,active=False):
    k=6 if s<0 else 12
    y=np.r_[-75.,-73.,-68.,np.linspace(-60.,201.,m.L(24,15)),207.,212.,215.,217.][:,None]
    center,w,b,t=last(y)
    rim=20.+sm(121.,207.,y)*1.5
    # A dark, shallow interrupted tread under a two-piece vulcanised sole.
    x=np.array([-.981,-.97,-.86,-.62,.62,.86,.97,.981])[None,:]
    dz=np.array([6.7,3.4,1.,.25,.25,1.,3.4,6.7])[None,:]
    p=v((center+w*x)*s,y,b+dz)
    m.grid(p,v(x,y*.001),TREAD,k,0x4a4946,flip=s>0)
    # Outer wall and wrap over the toe.
    for side in [-1.,1.]:
        width=arr([.981,1.,1.,.992,1.,.995,.967])[None,:]
        height=arr([6.7,7.7,11.,12.6,14.,18.2,20.])[None,:]
        p=v((center+w*width*side)*s,y,b+height)
        m.grid(p,v(y*.001,height*.001),SOLE,k,0xf5f1db,flip=s*side<0)
    yt=y
    center,w,b,t=last(yt)
    u=np.linspace(-pi/2.,pi/2.,m.L(18,12)+1)[None,:]
    tape=bell(abs(sin(u))-.73,.081)*sm(-23.,31.,yt)*sm(161.,126.,yt)
    p=v(s*(center+sin(u)*(w*(.969-.10*sm(156.,56.,yt)*cos(u))+1.1*tape)),yt,b+20.+(t-b-20.)*power(cos(u),.93))
    pat=mx(arr([.30,.307,.321]),arr([.935,.918,.86]),sm(-24.,26.,yt)[:,:,None])
    tint=pat*(1-.096*tape)[:,:,None]
    m.grid(p,v(u*.059,yt*.001),SHOE,k,tint,flip=s<0)
    # Stabilising heel counter and turned-in ends.
    for j in [0,-1]:
        line=p[j]
        z0=last(yt[j,0])[2]
        low=line.copy();low[:,2]=z0+5.
        m.grid(np.stack([low,line]),[0.,0.],SHOE,k,0x464947 if j==0 else 0xeae7d8)
    # Seven crossing pairs with recessed eyelets. Lower LOD bakes the washer into the lace.
    for j in range(6):
        y0=30+j*15.
        for d in [-1.,1.]:
            if m.low and d<0:continue
            f=np.linspace(0,1,m.L(7,4))
            t0=mx(y0,y0+11.,f)
            cx,width,b,hi=last(t0)
            x=d*mx(22.,-22.,f)
            z=b+20.+(hi-b-20.)*np.maximum(0.,1.-(x/(width*.878))**2)**.46
            q=v(s*(cx+x),t0,z+1.72+1.6*sin(f*pi)+d*.7)
            pipe(m,q,2.28,0xe7e1ca,THREAD,k,m.L(5,3),guide=[0.,0.,1.],flat=.65)
            if not m.low:
                button(m,q[0]-[0.,0.,2.4],3.56,1.3,[0,0,1],0x514d47,METAL,k,8)
    # Keep the visible ankle continuous behind the laces when the cuff rises.
    u=angles(m.L(18,12))
    z=arr([65.,87.,107.,127.,153.])[:,None]
    p=v(99.*s+35.*sin(u),-4+39.*cos(u),z)
    leg=sm(84.,133.,p[:,:,2])
    m.grid(p,v(u*.044,z*.001),THREAD,{k:1.-leg,k-1:leg},0xd8d4c6,flip=True,wrap=True)
    # A small folded tab is caught between the upper and rubber heel counter.
    front=unit(arr([s*.013,-1.,.053]))
    tab=arr([[s*103,-71,32],[s*103,-77,38],[s*103,-77.4,57],[s*103,-78,75],
             [s*103,-75,86],[s*103,-69,89],[s*103,-67,83]])
    strapPath(m,tab,13.4,0x6c6c66,SHOE,k,front)
    # Follow the shape of the last for side overlays and the stitched toe cap.
    def upperPoint(t,y):
        center,w,b,hi=last(y)
        tape=bell(abs(sin(t))-.73,.081)*sm(-23.,31.,y)*sm(161.,126.,y)
        return v(s*(center+sin(t)*(w*(.969-.10*sm(156.,56.,y)*cos(t))+1.1*tape)),
                 y,b+20.+(hi-b-20.)*power(cos(t),.93))
    for side in (-1.,1.):
        t,f=uvgrid(m.L(13,9),m.L(7,4),-.9,1.)
        yy=mx(-55.,102.,f)+10.*t
        ang=side*(1.157+.151*t+.081*cos(f*4.32))
        q=upperPoint(ang,yy)
        q[:,:,0]+=1.98*side*s
        q[:,:,2]+=.84
        tint=mx(arr([.52,.511,.482]),arr([.866,.847,.779]),sm(.31,.77,f)[:,:,None])
        m.grid(q,v(ang*.059,yy*.001),SHOE,k,tint,flip=s*side<0)
        if not m.low:
            for edge in (q[:,0],q[:,-1]):
                pipe(m,edge,.61,0xb5ada0,THREAD,k,4,guide=[side*s,0.,0.])
    ang=np.linspace(-1.521,1.521,m.L(21,13))
    yy=156.-19.*abs(sin(ang))
    line=upperPoint(ang,yy)+v(s*.96*sin(ang),.0,1.2*cos(ang))
    pipe(m,line,.88,0xb9b7a4,THREAD,k,m.L(5,3))

def neckStand(m,female,field):
    # Two-piece interfaced collar. The fold is higher at the nape,
    # curved over the clavicle, with a low spread at the front.
    plaid=field==TRIM
    u=np.linspace(.063 if plaid else .041,TAU-(.063 if plaid else .041),m.L(54,34)+1)[None,:]
    h=np.linspace(0.,1.,m.L(10,7)+1)[:,None]
    a=sin(u);b=cos(u)
    front=sm(-.14,1.,b)
    high=sm(.0,.59,h)
    width=mx(116.,78.4,high)+sm(.61,1.,h)*(24. if plaid else 14.)
    depth=mx(98.,87.,high)+sm(.63,1.,h)*(20. if plaid else 12.)
    # The top returns down over itself rather than meeting in a hard edge.
    fold=sm(.63,1.,h)
    z=mx(1503.,1545.,high)-mx(33.,38.,high)*front-fold*mx(21.,32.,front)
    dx=mx(4.,16.,high)*sm(.62,1.,b)*np.sign(a)
    dy=-7.+5.*front
    if not plaid:
        z+=5.+front*(16.-15.*fold)+2.8*sin(u*2.)
        dx*=.21
    else:
        z-=39.*fold*sm(.45,1.,b)
        dx+=31.*fold*sm(.35,1.,b)*np.sign(a)
    x=a*width+dx
    y=b*depth+dy
    y+=fold*sm(.39,1.,b)*14.
    q=v(x,y,z)
    uv=v(u*.096,h*.100-.013*cos(u))
    m.grid(q,uv,field,2,1.-.113*bell(h-.47,.117)+0*u,flip=True)
    # Small standing seam and rounded collar ends.
    for edge in (q[-1],q[:,0],q[:,-1]):
        pipe(m,edge,1.54,.861,field,2,m.L(6,4),guide=[0.,0.,1.] if len(edge)>14 else [0.,1.,0.])

def overshirt(m,female,field):
    plaid=field==TRIM
    # Curved central placket follows the same front panel as the shirt.
    t=np.linspace(-1.,1.,m.L(6,4)+1)[None,:]
    h=np.r_[924.,933.,952.,963.,971.,983.,np.linspace(993.,1455.,m.L(37,26)),1468.,1479.,1489.,1496.,1499.][:,None]
    u=t*(.088 if plaid else .075)
    q,c=shirtBody(u,h,female)
    q[:,:,1]+=3.5+1.34*bell(t,.752)
    m.grid(q,v(t*.014,h*.001),field,spine(q[:,:,2]),c*.961,flip=True)
    for i in (0,-1):
        line=q[:,i]
        pipe(m,line,1.17,.881,field,spine(line[:,2]),m.L(5,3))
    if plaid:
        # Narrow open point below the collar, six mineral buttons.
        for h0 in [967.,1042.,1117.,1192.,1267.,1342.,1417.,1462.]:
            center=shirtBody(arr([[.0]]),arr([[h0]]),female)[0][0,0]
            center[1]+=5.1
            w=spine(center[2])
            button(m,center,5.54,2.13,[.0,1.,.08],0xd6d3c6,ZIPCORD,w,m.L(13,9))
        # Single chest patch with matching check, pleat and two side bar tacks.
        t,b=uvgrid(m.L(11,8),m.L(11,7))
        a=.157+.526*t
        h=mx(1242.+12.*abs(t-.5),1351.,b)
        p,c=shirtBody(a,h,female)
        p[:,:,1]+=4.1+2.1*bell(b-.36,.39)+1.36*bell(b-.915,.019)
        p[:,:,0]+=1.6
        m.grid(p,v(.171*a,.001*h),TRIM,2,c*.956,flip=True)
        for edge in [p[0],p[:,0],p[:,-1],p[-1],p[-2]]:
            pipe(m,edge,1.03,.86,TRIM,2,m.L(5,3))
    else:
        # Two-piece zipper. The slider is clear of the throat even on a turn.
        line=q[:,q.shape[1]//2]+[0.,1.15,0.]
        tail=arr([[.17,83.,1499.],[.6,87.,1506.],[.41,84.,1513.]])
        line=np.vstack([line,tail])
        w=spine(line[:,2])
        strapPath(m,line,11.,0x2f3031,ZIPP,w,front=(0.,1.,0.))
        for d in (-2.4,2.4):
            pipe(m,line+[d,1.1,0.],.84,0x949083,METAL,w,m.L(5,3))
        zipperPull(m,line[-3]+[0.,1.8,-3.],.163,arr([.0,1.,.053]),2)
        # Bias-cut zip pockets, tonal topstitch and a tiny split ring.
        for s in [-1,1]:
            t=np.linspace(0.,1.,m.L(21,12))
            p,_=shirtBody((s*(.41+t*.41))[None,:],(1003.+t*122.)[None,:],female)
            p=p[0];n=unit(v(s*(.275+.31*t),1.,0.))
            p+=n*4.15
            w=spine(p[:,2])
            strapPath(m,p,14.2,0x363b42,ZIPP,w,front=n)
            b=unit(np.cross(np.gradient(p,axis=0),n))
            for d in [-6.5,6.5]:
                pipe(m,p+d*b,1.76,1.06,CARGO,w,m.L(6,4),guide=n)
            ring(m,p[1]+n[1]*3.,3.26,.81,n[1],0x827f77,METAL,spine(p[1,2]),m.L(11,7))
    neckStand(m,female,field)

def upper(m,female,role):
    if role=='student':
        shirt(m,female)
        return
    tee=role=='summer'
    plaid=role=='teacher'
    coat=role=='coat'
    flag=TEE if tee else TRIM if plaid else CARGO if coat else SWEAT
    h=np.r_[922,925,936,956,962,966,971,978,np.linspace(985,1453,m.L(37,25)),
            1465,1475,1484,1491,1496,1499,1502,1506,1509,1511,1513,1515][:,None]
    u=angles(m.L(60,38))
    p,c=shirtBody(u,h,female,tee)
    if tee:
        p[:,:,2]+=sm(1072.,921.,h)*(4.2*sin(3.*u+.7)+4.3*sin(u+.3))
    uv=v(.171*u,h*.001)
    hem=RIB if not (tee or plaid) else flag
    collar=LINER if plaid or coat else RIB
    for sl,tag in [(slice(0,5),hem),(slice(4,-6),flag),(slice(-7,None),collar)]:
        m.grid(p[sl],uv[sl],tag,spine(p[sl,:,2]),c[sl],flip=True,wrap=True)
    # A turned edge is visible when the camera looks up under the hem.
    inset=p[0].copy()
    inset[:,:2]*=.958
    inset[:,2]+=7.
    m.grid(np.stack([inset,p[0]]),np.stack([uv[0]+[.0,.007],uv[0]]),hem,0,.683,flip=True,wrap=True)
    for side in [-1,1]:
        sleeve(m,side,female,tee,flag)
    if plaid or coat:overshirt(m,female,flag)
    if role=='pullover':
        # Tonal V-gusset and a pair of flatlock stitches.
        for s in [-1,1]:
            h=np.linspace(1431.,1498.,m.L(11,8))[None,:]
            a=s*np.linspace(.0,.27,m.L(11,8))[None,:]
            q,c=shirtBody(a,h,female)
            line=q[0]+[0.,1.8,0.]
            pipe(m,line,1.35,.77,SWEAT,2,m.L(6,4))

def courtShorts(m,raw,female):
    import fast_simplification as fs
    from trimesh.intersections import slice_faces_plane
    # Use the continuous seat topology of the trousers, but cut fresh turn-ups
    # at knee height. The outer opening flares slightly over a flexed thigh.
    p=raw[0].copy()
    x,y,z=p.T
    t=sm(872.,658.,z)
    side=np.sign(x)
    x+=t*((x-99*side)*(.226 if female else .153)+side*3.)*sm(.0,35.,abs(x))
    y+=t*(y-14.)*(.194 if female else .143)
    p,f,_=slice_faces_plane(p,raw[1],arr([0,0,1]),arr([0,0,629.]))
    # Plane clipping produces independent edge vertices. Weld before
    # simplification so each leg has one clean contour, also at LOD 1.
    _,use,inv=np.unique(p.round(4),axis=0,return_index=True,return_inverse=True)
    p,f=p[use],inv.ravel()[f]
    p,f=fs.simplify(p,f.astype(np.int32),target_count=m.L(4559,2117),agg=5.5)
    x,y,z=p.T
    side=np.sign(x)
    angle=np.arctan2(y-14.,abs(x)-99.)
    hem=sm(771.,629.,z)
    wave=1.6*sin(angle*5+z*.011+side)+2.3*cos(angle*3.+side*.581+z*.024)
    pleat=2.9*fold(73.*cos(angle)+17.-.39*(z-688.),15.)*sm(-.14,.81,sin(angle))
    fan=5.1*fold(z-703.+.26*y+13.*cos(angle),15.)*sm(.76,-.5,cos(angle))
    slack=(wave+pleat+fan)*sm(861.,739.,z)
    x+=side*cos(angle)*slack*sm(.0,39.,abs(x));y+=sin(angle)*slack
    z+=hem*(3.5*sin(angle+side)+6.9*cos(2.*angle)+5.3)
    n=surfaceNormals(p,f)
    cross=np.ptp(angle[f],axis=1)>pi
    vert=f+len(p)*(cross[:,None]&(angle[f]<0.))
    ids,newf=np.unique(vert.ravel(),return_inverse=True)
    o=ids%len(p)
    u=(angle[o]+TAU*(ids>=len(p)))*.092
    m.add(p[o],newf.reshape(-1,3),n[o],v(u,z[o]*.001),[.921,.952,1.028],JEANS,denimWeights(p[o]))
    edges=np.sort(np.vstack((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),axis=1)
    E,C=np.unique(edges,axis=0,return_counts=True)
    lower=E[(C==1)&(p[E,2].max(1)<691.)]
    for s in [-1,1]:
        ids=np.unique(lower[s*p[lower[:,0],0]>0].ravel())
        ring=p[ids]
        u=np.arctan2(ring[:,0]-99.*s,ring[:,1]-13.)
        ring=ring[np.argsort(u)];ring=np.vstack([ring,ring[:1]])
        inside=ring.copy()
        inside[:,0]=99*s+(inside[:,0]-99.*s)*.796
        inside[:,1]=13.+(inside[:,1]-13.)*.818
        inside[:,2]+=16.2
        loop=np.stack([inside,ring])
        m.grid(loop,v(np.linspace(0,.54,len(ring)),[[.015],[0.]]),JEANS,denimWeights(loop),[.654,.718,.836],flip=True,wrap=True)
        pipe(m,ring,1.94,[.899,.943,1.06],JEANS,denimWeights(ring),m.L(5,3),guide=[.0,.0,1.])

def sportCap(m):
    # Six-panel sweat-wicking cap. Hair and head share this profile, including
    # a 52 mm arch behind the adjustable band for a ponytail.
    u=angles(m.L(72,42))
    rows=[[1678,84,113,120],[1689,86,115,121],[1716,85,114,116],
          [1739,80,106,103],[1762,68,87,81],[1778,47,63,58],
          [1787,25,35,31],[1790,1,1,1]]
    z=np.r_[1678,1680,1684,1688,np.linspace(1694,1779,m.L(15,9)),1784,1787,1789,1790][:,None]
    arch=sm(-.2,-.79,cos(u))*sqrt(np.maximum(0.,1.-(84.*sin(u)/26.)**2))
    dz=35.*arch*sm(1798,1678,z)
    h=z+dz
    rx,rf,rb=cat(rows,h)
    pull=.84*cos(6.*u)*sm(1685,1704,h)*sm(1790,1776,h)
    crimp=.43*sin(13.*u+h*.038)*sm(1790,1729,h)
    q=v((rx-pull+crimp)*sin(u),(.5*(rf+rb)-pull+crimp)*cos(u)+.5*(rf-rb),h)
    dye=arr([.945,.924,.881])
    # UV metres on the six gores. Brim, binding and badge use distinct UV strips.
    m.grid(q,v(u*.100,(z-1678)*.001),CAP,3,dye,flip=True,wrap=True)
    top=arr([0.,0.,1790.])
    button(m,top,6.65,3.83,[0,0,1],0xe1ded3,CAP,3)
    # A folded edge all around the sweatband.
    inset=q[0].copy()
    inset[:,:2]*=.94
    inset[:,2]+=2.
    m.grid(np.stack([inset,q[0]]),v(u*.1,[[1.51],[1.514]]),CAP,3,0x444f5a,flip=True,wrap=True)
    pipe(m,q[0],1.64,0xcabfae,CAP,3,m.L(6,4),guide=(0.,0.,1.))
    # Three-dimensional bent visor with a stitched top and shadow-coloured underside.
    t,b=uvgrid(m.L(33,20),m.L(9,6),-1.,1.)
    x=mx(71.,83.,sin(b*pi*.62))*t
    root=113.*sqrt(1.-(71.*t/85.)**2)-4.2
    end=181.-31.*t*t-36.*t**8
    y=mx(root,end,b)
    h=1687.-4.2*t*t+b*(4.1-12.8*t*t)+2.9*sin(b*pi)
    q=v(x,y,h);lower=q-[0.,0.,3.4]
    m.grid(q,v(.089*t,1.+.072*b),CAP,3,dye)
    m.grid(lower,v(.089*t,1.+.072*b),CAP,3,0x455762,flip=True)
    for edge in [(0,slice(None)),(-1,slice(None)),(slice(None),0),(slice(None),-1)]:
        p=np.stack([lower[edge],q[edge]])
        m.grid(p,[0.,1.51],CAP,3,0xd1c8b8)
    # Embroidered mountain and running track. Real raised cord, in the head joint.
    def crest(path0,r,col):
        x,z=arr(path0).T
        rx,rf,rb=cat(rows,z)
        y=rf*sqrt(1.-(x/rx)**2)+.36
        pipe(m,v(x,y,z),r,col,CAP,3,m.L(7,4))
    crest([[-20,1707],[-8,1721],[-1,1713],[4,1708]],1.73,0x354f57)
    crest([[-4,1716],[5,1727],[20,1707]],1.73,0x354f57)
    crest([[-20,1704],[-11,1702],[2,1703],[13,1705],[19,1704]],1.36,0x657c7a)
    button(m,[15.,112.8,1724.],3.47,1.9,[.19,.98,.06],0xbe7652,CAP,3,10)

def weave():
    # One periodic physical cloth tile. RG stores tangent normal, B reflected
    # colour variation and A the roughness field. All channels are linear data.
    N=1024
    y,x=np.indices((N,N),dtype=np.float32)
    rng=np.random.default_rng(1909)
    def noise(sx,sy):
        h=gaussian_filter(rng.standard_normal((N,N),dtype=np.float32),(sy,sx),mode='wrap')
        return h/max(.0001,h.std())
    warp=(x+.36*noise(17,22)+.2*noise(5,16))*(TAU*116/N)
    weft=(y+.41*noise(21,17)+.24*noise(19,6))*(TAU*116/N)
    vx,vy=cos(warp),cos(weft)
    cross=sin(.5*warp+.72)*sin(.5*weft+.68)
    fibres=noise(.5,2.5)*sm(-.42,.52,cross)+noise(3.2,.62)*sm(.53,-.41,cross)
    yarn=mx(vx,vy,sm(-.271,.378,cross))+.18*vx*vy+.23*fibres+.13*noise(.36,.93)
    fluff=.37*noise(1.1,.51)+.5*noise(1.4,1.4)+.37*noise(4,4)+.24*noise(9,11)
    ageing=.41*noise(27.,32.)+.35*noise(12.,30.)+.37*noise(41.,52.)+.19*noise(6.,13.)
    h=yarn*.223+fluff*.111+ageing*.177
    nx=(np.roll(h,1,1)-np.roll(h,-1,1))*.5
    ny=(np.roll(h,1,0)-np.roll(h,-1,0))*.5
    color=.50+.126*yarn+.077*fluff+.023*ageing+.031*fibres
    roughness=.64+.052*fluff+.058*ageing-.038*yarn
    pix=(clip(v(.5+1.42*nx,.5+1.42*ny,color,roughness),0,1)*255).round().astype(np.uint8)
    buf=io.BytesIO()
    Image.fromarray(pix).save(buf,format='WEBP',quality=91,method=4)
    return buf.getvalue()
def package(target,material,meshes,sets):
    binary=bytearray();index={}
    for key,m in meshes.items():
        buf,n,c=m.export()
        index[key]=[len(binary),n,c]
        binary.extend(buf)
        if len(binary)%4:binary.extend(b'\0\0')
    encoded=base64.b64encode(gzip.compress(binary,compresslevel=6,mtime=0)).decode()
    pkg={'map':base64.b64encode(material).decode(),'data':encoded,'index':index,'sets':sets}
    tmp=target.with_suffix('.new')
    tmp.write_text('globalThis.NanhuWear='+json.dumps(pkg,separators=(',',':'))+';\n',encoding='utf8')
    os.replace(tmp,target)
    print(target,len(material),len(binary),target.stat().st_size,flush=True)
def bakePiece(m,base,samples,packed=None):
    if np.any(m.k==CORD):
        # Cord shadows move with the aglets at runtime. Exclude the
        # dangling lengths from the static bake to avoid a second shadow.
        from types import SimpleNamespace
        cords=(m.k==CORD)|((m.k==METAL)&(m.p[:,1]>110.)&(m.p[:,2]<1321.))
        shell=SimpleNamespace(p=m.p,f=m.f[~cords[m.f[:,0]]])
        base=[shell if part is m else part for part in base]
    ao=surfaceAO(m,base,samples)
    withPack=surfaceAO(m,base+packed,samples) if packed else ao
    mask=np.isin(m.k,FABRICS)
    # The sleeve brushes the front panel at rest. A baked-black armpit
    # must not follow the forearm once the animation opens up the space.
    blend=sm(121.,169.,abs(m.p[:,0]))*sm(1066.,1422.,m.p[:,2])
    blend*=np.isin(m.k,[TEE,SWEAT,RIB,TRIM,CARGO])
    ao=mx(ao,sqrt(ao),blend*.749)
    withPack=mx(withPack,sqrt(withPack),blend*.687)
    # Smooth Monte-Carlo variance along the cloth chart only. Hard edges
    # and stitch borders use independent vertex rings.
    field=v(ao,withPack)
    avg=np.zeros_like(field);weight=np.zeros(len(field))
    for a,b in [(0,1),(1,2),(2,0)]:
        i=m.f[:,a];j=m.f[:,b]
        strength=np.exp(-np.sum((m.p[i]-m.p[j])**2,1)/563.)
        np.add.at(avg,i,field[j]*strength[:,None]);np.add.at(weight,i,strength)
        np.add.at(avg,j,field[i]*strength[:,None]);np.add.at(weight,j,strength)
    avg=(avg+field)/(weight[:,None]+1.)
    ao,withPack=mx(field,avg,.326).T
    m.c[mask,1]=ao[mask]
    m.c[mask,2]=withPack[mask]
    m.c[~mask]*=(.39+.61*ao[~mask,None])**.58

def main(args):
    CACHE.mkdir(parents=True,exist_ok=True)
    t=time.perf_counter();meshes={};sets={}
    # The shoe, bag shell and cap are cut only once per LOD. The shirts
    # and shoulder straps differ between the two body forms.
    for gender in ['male','female']:
        a=humans.Person(gender)
        raw=pantsShape(a)
        for lod in [0,1]:
            sex=gender[0]+str(lod)
            shoeId='shoe'+str(lod);bagId='bag'+str(lod);capId='cap'+str(lod)
            if shoeId not in meshes:
                shoe=Mesh(lod)
                for s in [-1,1]:trainer(shoe,s)
                meshes[shoeId]=shoe.finish()
                cap=Mesh(lod);sportCap(cap);meshes[capId]=cap.finish()
                pack=Mesh(lod);backpack(pack);meshes[bagId]=pack.finish()
            pack=meshes[bagId];shoe=meshes[shoeId]
            denim=Mesh(lod);jeans(denim,raw);meshes[sex+'denim']=denim.finish()
            shorts=Mesh(lod);courtShorts(shorts,raw,a.fem);meshes[sex+'shorts']=shorts.finish()
            for role in ['student','summer','pullover','teacher','coat']:
                name=sex+role
                top=Mesh(lod);upper(top,a.fem,role);meshes[name]=top.finish()
                straps=Mesh(lod)
                for s in [-1,1]:padded(straps,top,s)
                meshes[name+'straps']=straps.finish()
                bakePiece(top,[top,denim],args.samples,[straps,pack])
                bakePiece(straps,[straps,pack,top],args.samples)
                if role=='student':
                    bakePiece(denim,[top,shoe,denim],args.samples)
                    if not a.fem:
                        bakePiece(shoe,[shoe],args.samples)
                        bakePiece(cap,[cap],args.samples)
                        bakePiece(pack,[pack,straps,top],args.samples)
                if role=='summer':bakePiece(shorts,[shorts,top],args.samples)
                roles=('summer','kit','runner') if role=='summer' else (role,)
                for r in roles:
                    leg=sex+('shorts' if r in ('kit','runner') else 'denim')
                    sets[sex+r+'body']=[name,leg,shoeId]+([capId] if r=='runner' else [])
                    sets[sex+r+'bag']=[bagId,name+'straps']
                print(name,len(top.f),len(straps.f),round(time.perf_counter()-t,2),flush=True)
    for key,pieces in sets.items():
        assert sum(len(meshes[item].p) for item in pieces)<65535
    tile=CACHE/'wearTile.webp'
    if not args.cache_tile or not tile.exists():tile.write_bytes(weave())
    package((R/args.output).resolve(),tile.read_bytes(),meshes,sets)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',default='assets/heroWear.js')
    parser.add_argument('--samples',type=int,default=64)
    parser.add_argument('--cache-tile',action='store_true')
    main(parser.parse_args())
