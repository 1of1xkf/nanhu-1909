"""Site-specific walker guides. Preserve the original game route data on disk."""
import json,math
import numpy as np
from scene import ROOT, GATE, LIB, LineString
from buxian import soft

def change(s):
    walks=json.loads((ROOT/'src/data_walk.js').read_text(encoding='utf8').split('export default ',1)[1].rstrip(';\r\n '))
    changes={}
    # Keep the original approaches and destinations. Blend the last metres
    # into the two pedestrian channels and the path behind the stone pier.
    def smooth(a,b,t):
        f=np.clip((t-a)/(b-a),0.,1.)
        return f*f*(3.-2.*f)
    def encode(points):
        return np.diff(np.rint(points*1000.).astype(np.int64),axis=0,prepend=[[0,0,0]]).flatten().tolist()
    for j,(kind,loop,density,raw) in enumerate(walks):
        xyz=np.array(raw).reshape(-1,3).cumsum(0)*.001
        x,y,z=GATE.local3(xyz);xx=x.copy();u=abs(x)
        if not np.any((u<20)&(u>5)&(y>-23)&(y<4)):continue
        side=np.sign(x)
        # Leave the initial and final metre of short through-routes continuous.
        if j in (43,44,197,201):
            assert kind=='class' and np.any((abs(x)>12.6)&(abs(x)<13.5))
            t=smooth(-36.,-21.,y)*(1.-smooth(3.42,15.9,y))
            dest=18.23 if j<197 else 19.243
            xx=x+(side*dest-x)*t
        elif j in (723,737):
            t=smooth(-30.9,-23.08,y)*(1.-smooth(-3.86,1.6,y))
            xx=x+(side*19.244-x)*t
        elif j in (728,743):
            t=smooth(-18.,-9.1,y)*(1.-smooth(-3.84,2.21,y))
            xx=x+(side*18.232-x)*t
        elif j in (198,202,718,730,725,740):
            # The rail starts only 1.1 m after the curved approach curb.
            # Pass through the short opening before moving to the inner path.
            t=smooth(-34.3,-25.76,y)*(1.-smooth(-4.32,2.27,y))
            inner=j in (198,202,718,730)
            start=7.018 if inner else 7.174
            dest=start+((6.36 if inner else 6.56)-start)*smooth(-25.77,-20.04,y)
            xx=x+(side*dest-x)*t
        else:continue
        x2,y2=GATE.xy(xx,y)
        xyz[:,0]=x2;xyz[:,1]=y2
        # The old pedestrian apron is slightly above the road behind the gate.
        moved=abs(xx-x)>.001
        xyz[moved,2]=GATE.z+np.where((abs(xx[moved])<7.87)&(y[moved]<-11.1),.173,.098)
        changes[j]=[len(raw),*raw[:2],encode(xyz)]
    assert len(changes)==14
    # The continuous lower forecourt now supports foot traffic between the
    # stone stairs, service windows, lecture hall and the base of the tower.
    anchors=[*LIB.outline([(-33.74,-6.63),(-33.64,-31.84),(-33.23,-38.21),(-31.45,-40.80),
               (-20.57,-40.915),(1.72,-40.57),(9.81,-40.64),(13.13,-44.19),
               (16.61,-48.54),(21.21,-51.74),(26.63,-55.48)]),
               (-159.29,141.19),(-159.13,137.81),(-159.26,123.83),(-159.01,114.16),
               (-158.83,109.15),(-156.43,107.77),(-148.04,107.842),(-139.72,107.65),(-134.56,107.55)]
    line=LineString(soft(anchors,3))
    points=[]
    for t in np.linspace(0.,line.length,math.ceil(line.length/.44)+1):
        pt=line.interpolate(t)
        z=4.45+(.058 if pt.y<139.7 else .081)
        points.append((pt.x,pt.y,z))
    s.walk={'substitute':changes,'extra':[['library',0,1.31,encode(np.array(points))]]}
