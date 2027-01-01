"""Cut voids through V59 closed shells without rebuilding the outdoor model.

Faces can run the length of an entire wing. Cutting by a centroid test would
remove the facade above a door or leave the glass in a doorway. A convex
polygon is split against each plane, keeping the outside pieces, including
both original materials and the original draw order of transparent groups.
"""
import numpy as np
from shapely.geometry import box
from .layout import GROUND

def strips(shape):
    """Exact partition of an axis-aligned polygon, including its courtyards."""
    if shape.is_empty:return
    if shape.geom_type!='Polygon':
        if hasattr(shape,'geoms'):
            for g in shape.geoms:yield from strips(g)
        return
    xs=sorted({x for ring in [shape.exterior,*shape.interiors] for x,y in ring.coords})
    y0,y1=shape.bounds[1::2]
    for a,b in zip(xs,xs[1:]):
        if b-a<.0005:continue
        s=shape.intersection(box(a,y0-1,b,y1+1))
        for r in getattr(s,'geoms',[s]):
            if r.area>.0001:yield r.bounds

def minus(poly,bounds):
    # Test for no intersection first to avoid cutting distant faces into slivers.
    for d in range(3):
        lo,hi=bounds[d],bounds[d+3]
        if min(p[d] for p in poly)>hi or max(p[d] for p in poly)<lo:
            yield poly;return
    for i in (2,5,0,3,1,4):
        axis=i%3
        sign=1 if i<3 else -1
        w=bounds[i]
        a=poly[-1];u=(a[axis]-w)*sign
        inside=[];outside=[]
        for b in poly:
            v=(b[axis]-w)*sign
            if (u<0)!=(v<0):
                t=u/(u-v)
                p=tuple(x+t*(y-x) for x,y in zip(a,b))
                inside.append(p);outside.append(p)
            (inside if v>=0 else outside).append(b)
            a,u=b,v
        if len(outside)>=3:yield outside
        if len(inside)<3:return
        poly=inside

class Openings:
    def __init__(self,s):
        self.cuts=[]
        # Extract the actual V59 glazing bays instead of drilling a regular
        # window grid through masonry piers and unfenestrated end walls.
        self.panes=[set(),set()]
        for m in s.meshes('^博学楼·|^博一 A 区·'):
            if not 246<=m.info['id']<=282:continue
            tri=m.p[m.tri[np.isin(m.site[m.tri[:,0]],[683,684,685,686,689,690,699,709,714,715])]]
            if len(tri)==0:continue
            low=tri.min(axis=1);high=tri.max(axis=1)
            dims=high-low
            for a in [0,1]:
                mask=(dims[:,a]<.006)&(dims[:,1-a]>.48)&(dims[:,2]>1.38)
                for p,r in zip(low[mask],high[mask]):
                    self.panes[a].add((p[a],p[1-a],r[1-a],p[2],r[2]))
    def windows(self,f,length,z):
        axis=0 if abs(np.cos(f.angle))<.01 else 1
        pos=f.xy(0,0);n=1-axis
        direction=f.xy(1,0)[n]-pos[n]
        clear=[]
        for x,a,b,lo,hi in self.panes[axis]:
            if abs(x-pos[axis])>.44 or hi<z+2.66 or lo>z+1.22:continue
            l,r=sorted(((a-pos[n])*direction,(b-pos[n])*direction))
            l=max(.194,l);r=min(length-.194,r)
            if r-l>.51:clear.append((l,r))
        ends=[]
        for a,b in sorted(clear):
            if ends and a<ends[-1][1]+.034:ends[-1]=(ends[-1][0],max(ends[-1][1],b))
            else:ends.append((a,b))
        for a,b in ends:
            # Floor-to-ceiling glass can run the full length of a gallery.
            # Break up only the broad banks, on a teaching-bay rhythm.
            count=max(1,round((b-a)/6.5))
            for i in range(count):
                left=a+(b-a)*i/count
                right=a+(b-a)*(i+1)/count
                yield left+(.16 if i else .065),right-(.16 if i<count-1 else .065)
    def add(self,rect,z0,z1,window=False,only=None):
        x,y,u,v=rect
        self.cuts.append(((x,y,GROUND+z0,u,v,GROUND+z1),window,only))
    def hollow(self,shape,z0,z1):
        for x,y,u,v in strips(shape):
            self.add((x-.0002,y-.0002,u+.0002,v+.0002),z0,z1)
    def apply(self,s):
        total=0
        for m in s.meshes('^博学楼·|^博一 A 区·'):
            i=m.info['id']
            if not (246<=i<=282 or i in (305,306,307,310)):continue
            tri=m.p[m.tri]
            low=tri.min(axis=1);high=tri.max(axis=1)
            a=low.min(axis=0);b=high.max(axis=0)
            mats=m.site[m.tri[:,0]]
            # Keep exterior mullions, reveals, beams and trellises intact.
            # Windows only need holes in the opaque backing and fake glazing.
            clear=np.isin(mats,[682,683,684,685,686,689,690,693,694,695,699,701,704,706])
            extent=high-low
            # Wide graphite backing rectangles share material 688 with thin
            # mullions. Only the broad blind panels need to be opened.
            clear |= ((extent[:,2]>1.33)&(extent[:,:2].max(axis=1)>.47)
                      & np.isin(mats,[687,688,692,696,697,698,707]))
            hits={}
            for bb,window,only in self.cuts:
                if only and i not in only:continue
                if any(a[j]>bb[j+3] or b[j]<bb[j] for j in range(3)):continue
                x,y,z,u,v,h=bb
                mask=(low[:,0]<=u)&(high[:,0]>=x)&(low[:,1]<=v)&(high[:,1]>=y)&(low[:,2]<=h)&(high[:,2]>=z)
                if window:mask &= clear
                for j in np.flatnonzero(mask):hits.setdefault(j,[]).append(bb)
            # The A-wing connector uses four tall, opaque mock sky faces.
            # Reclip the same faces into the transparent pass, preserving the
            # metal window frames and any cuts at the bridge thresholds.
            panes=set()
            if i==268:
                panes=set(np.flatnonzero((mats==685)&(low[:,0]<-158)&(high[:,0]>-112)
                    &(low[:,1]>-165)&(high[:,1]<-159)&(extent[:,2]>11)))
                assert len(panes)==4,'check the V59 Bo 4 to Bo 5 curtain wall'
                glass=s.begin('博四至博五 A区连廊通透玻璃',1,kind=1)
                for j in sorted(panes):hits.setdefault(j,[])
            if not hits:continue
            redraw=s.begin('公教开口·'+m.name,m.info['detail'],kind=m.info['kind'])
            mask=np.zeros(len(tri),bool)
            for j,cuts in hits.items():
                original=tri[j].tolist()
                pieces=[original]
                for bb in cuts:
                    pieces=[p for f in pieces for p in minus(f,bb)]
                    if not pieces:break
                if j in panes:
                    for f in pieces:glass.face(f,699)
                else:
                    if len(pieces)==1 and pieces[0] is original:continue
                    for f in pieces:redraw.face(f,int(mats[j]))
                mask[j]=True
            total+=int(mask.sum())
            s.remove(m,mask)
        return total
