"""Nanhu deer garden | sculpt and bake the sika body in metres.

Developer-only step; no asset downloads. Rebuild with Python 3.13, NumPy,
SciPy, scikit-image, OpenCV and fast-simplification. Run from the game root.
The runtime meshes and hair tile are embedded in the JS bundle so an existing
file:// installation can be patched in place. The head has an independent rig.
"""
import base64, json, sys, time
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(root/'work/yard/libs'),str(root/'work/libs')]
import numpy as np
import fast_simplification as fs
from skimage.measure import marching_cubes
from scipy.interpolate import PchipInterpolator as Pchip
from scipy.ndimage import gaussian_filter, map_coordinates
import cv2
start=time.monotonic()

def ease(x):
    u=np.clip(x,0,1)
    return u*u*(3-2*u)
def blend(a,b,h):
    # Polynomial blend of signed distances with compact support.
    t=np.maximum(h-np.abs(a-b),0)
    return np.minimum(a,b)-(.25/h)*t*t

class Mould:
    def __init__(self,grazing):
        self.step=.0042
        self.origin=np.array([-.72,-.30,-.04],np.float32)
        extent=np.array([.97 if grazing else .782,.304,1.22 if grazing else 1.555])
        self.size=np.ceil((extent-self.origin)/self.step).astype(int)
        self.d=np.full(self.size,2.,np.float32)
        self.axis=[(self.origin[k]+np.arange(n,dtype=np.float32)*self.step) for k,n in enumerate(self.size)]
    def grid(self,box):
        cuts=tuple(slice(v.searchsorted(a[0]),v.searchsorted(a[1],'right')) for v,a in zip(self.axis,box))
        return self.d[cuts],np.ix_(*(v[r] for v,r in zip(self.axis,cuts)))
    def torso(self):
        # x, dorsal outline, ventral outline, half width, height of widest girth.
        row=np.array([
          [-.627,.902,.897,.003,.899],[-.615,.960,.833,.055,.904],
          [-.583,1.017,.756,.103,.905],[-.508,1.078,.708,.149,.901],
          [-.434,1.101,.692,.17,.886],[-.353,1.106,.677,.177,.868],
          [-.263,1.101,.654,.17,.854],[-.173,1.093,.623,.177,.834],
          [-.057,1.083,.593,.196,.809],[.047,1.078,.575,.207,.814],
          [.152,1.085,.563,.203,.809],[.255,1.102,.555,.178,.811],
          [.333,1.107,.559,.163,.836],[.414,1.083,.582,.151,.849],
          [.467,1.045,.644,.12,.855],[.517,.993,.734,.083,.875],
          [.544,.931,.818,.038,.879],[.554,.877,.873,.003,.875]
        ],np.float32)
        dst,(x,y,z)=self.grid([(-.72,.69),(-.3,.3),(.38,1.28)])
        t=np.clip(x,row[0,0],row[-1,0])
        top,belly,w,c=np.moveaxis(Pchip(row[:,0],row[:,1:])(t).astype('f'),-1,0)
        u=(z-c)/np.where(z>c,top-c,c-belly)
        # A narrow ridge over the thoracic vertebrae, broader lower ribs,
        # a faint iliac hollow. Smoothly die away at either pole.
        side=w*(1-.155*ease((u-.22)*1.34)+.024*np.exp(-((u+.43)*3)**2))
        side*=1-.025*np.exp(-((x+.23)*11)**2-((u-.13)*2.1)**2)
        side*=1+.04*ease((-u-.52)*2.5)*np.exp(-((x-.31)*7)**2)
        dx=x-t
        f=(np.sqrt(u*u+(y/side)**2+1.e-10)-1)*np.minimum(.196,w)
        f=np.where(dx!=0,np.sqrt(np.maximum(f,0)**2+dx**2),f)
        dst[:]=f
    def section(self,rows,b=.032,tilt=0.,ridge=0.):
        # Cross sections in a tilted orthonormal frame. Columns are
        # (X,Y,Z) centre, radius along local X, radius along local Y.
        cp=np.array(rows,np.float32)
        co=np.float32(np.cos(tilt));si=np.float32(np.sin(tilt))
        pad=2*b+.012
        box=[(float((q-w).min())-pad,float((q+w).max())+pad) for q,w in
             zip(cp.T[:3],[cp[:,3]*abs(co),cp[:,4],cp[:,3]*abs(si)])]
        dst,(x,y,z)=self.grid(box)
        axial=co*z+si*x
        sideways=co*x-si*z
        lines=np.stack([co*cp[:,2]+si*cp[:,0],co*cp[:,0]-si*cp[:,2],cp[:,1],cp[:,3],cp[:,4]]).T
        lines=lines[np.argsort(lines[:,0])]
        r=np.clip(axial,lines[0,0],lines[-1,0])
        cx,cy,wx,wy=np.moveaxis(Pchip(lines[:,0],lines[:,1:])(r).astype('f'),-1,0)
        xn,yn=(sideways-cx)/wx,(y-cy)/wy
        d=(np.sqrt(xn*xn+yn*yn+1.e-7)-1)*np.minimum(wx,wy)
        if ridge:
            d-=ridge*ease(-xn)*np.exp(-yn*yn*13)*np.minimum(wx,wy)
        da=axial-r
        d=np.where(da!=0,np.sqrt(da*da+np.maximum(d,0)**2),d)
        dst[:]=blend(dst,d,b)
    def legs(self):
        for s in [-1,1]:
            # The hock points back, the stifle and scapula forward.
            def strip(data,soft):
                self.section([(x,y*s,z,u,v) for x,y,z,u,v in data],soft)
            strip([
              (-.443,.105,1.034,.035,.024),(-.451,.114,1.001,.084,.053),
              (-.444,.120,.953,.143,.077),(-.441,.12,.865,.163,.091),
              (-.427,.116,.767,.165,.094),(-.403,.113,.696,.148,.084),
              (-.367,.110,.631,.116,.071),(-.369,.112,.585,.085,.057),
              (-.399,.119,.540,.074,.050),(-.442,.125,.482,.058,.040),
              (-.490,.137,.418,.041,.029),(-.495,.139,.386,.042,.034),
              (-.491,.139,.362,.035,.033),(-.487,.14,.320,.024,.026),
              (-.485,.14,.269,.021,.0215),(-.481,.14,.203,.019,.020),
              (-.478,.14,.154,.021,.020),(-.482,.14,.119,.026,.024),
              (-.48,.14,.098,.028,.024),(-.468,.14,.078,.023,.021),
              (-.456,.14,.060,.025,.023),(-.452,.14,.045,.024,.021),
              (-.446,.14,.031,.009,.011)
            ],.047)
            # Biceps femoris, point of hip and Achilles tendon.
            strip([(-.514,.137,.968,.008,.01),(-.506,.166,.884,.076,.043),
                (-.486,.155,.76,.070,.043),(-.467,.146,.68,.031,.026),
                (-.458,.129,.639,.01,.009)],.028)
            strip([(-.432,.126,.676,.015,.02),(-.469,.131,.551,.019,.014),
                (-.506,.132,.454,.012,.011),(-.526,.138,.415,.018,.018),
                (-.524,.138,.386,.016,.018),(-.488,.14,.337,.012,.01)],.012)
            strip([
              (.255,.095,1.022,.019,.012),(.272,.117,.985,.053,.032),
              (.304,.13,.92,.094,.057),(.343,.135,.834,.11,.071),
              (.362,.127,.756,.109,.075),(.345,.12,.690,.098,.066),
              (.325,.118,.631,.084,.056),(.306,.117,.585,.064,.052),
              (.319,.119,.531,.052,.044),(.342,.118,.454,.036,.031),
              (.352,.119,.392,.029,.028),(.354,.119,.350,.036,.032),
              (.352,.119,.321,.030,.029),(.353,.119,.27,.021,.021),
              (.351,.119,.208,.019,.020),(.347,.119,.158,.020,.021),
              (.344,.119,.119,.025,.024),(.343,.119,.096,.026,.026),
              (.354,.119,.076,.024,.023),(.364,.119,.057,.026,.023),
              (.368,.119,.046,.025,.023),(.37,.119,.031,.013,.013)
            ],.036)
            strip([(.262,.149,.98,.01,.01),(.307,.164,.891,.044,.034),
                (.361,.161,.791,.075,.048),(.346,.153,.737,.056,.047),
                (.31,.137,.667,.037,.039),(.30,.121,.594,.022,.021)],.034)
            strip([(.296,.12,.619,.028,.027),(.309,.126,.56,.043,.033),
                (.332,.132,.488,.033,.029),(.344,.126,.421,.022,.018),
                (.35,.117,.351,.012,.011)],.011)
    def neck(self,low):
        if low:
            # Grazing: the poll, shoulders and breastbone form a single curve.
            self.section([(.802,0,.235,.008,.012),(.800,0,.262,.034,.039),
              (.777,0,.295,.061,.058),(.739,0,.370,.076,.069),
              (.697,0,.485,.095,.078),(.648,0,.622,.113,.099),
              (.555,0,.778,.138,.131),(.455,0,.878,.162,.153),
              (.353,0,.912,.131,.142),(.267,0,.919,.035,.069)],.096,-.652,.062)
        else:
            self.section([(.345,0,.685,.022,.058),(.360,0,.774,.129,.141),
              (.37,0,.886,.172,.16),(.395,0,1.011,.176,.146),
              (.432,0,1.104,.144,.117),(.479,0,1.205,.114,.091),
              (.529,0,1.300,.094,.076),(.569,0,1.375,.078,.068),
              (.594,0,1.410,.057,.054),(.607,0,1.429,.016,.018)],.073,.43,.089)
            # Thin ridges down both sides of the neck, under the dewlap.
            for t in [-1,1]:
                self.section([(.552,.051*t,1.32,.011,.009),(.527,.069*t,1.246,.044,.012),
                  (.471,.091*t,1.080,.043,.015),(.416,.114*t,1.017,.017,.011)],.026,.44)
    def surface(self):
        d=gaussian_filter(self.d,1.06,mode='nearest',output=self.d)
        top=slice(round((.627-self.origin[2])/self.step),None)
        d[:,:,top]=gaussian_filter(d[:,:,top],2.86,mode='nearest')
        points,faces,_,_=marching_cubes(d,level=0,method='lewiner',allow_degenerate=False)
        return points*self.step+self.origin,faces
    def occlusion(self,p):
        # Re-evaluate the original high-resolution sculpt at each LOD; retain
        # shading continuity along the femur, pasterns and elbow.
        q=((p-self.origin)/self.step).astype('f')
        grad=np.zeros_like(p)
        f=lambda t:map_coordinates(self.d,t.T,order=1,mode='constant',cval=.25)
        for j,u in enumerate(np.eye(3,dtype=np.float32)*1.53):
            grad[:,j]=f(q+u)-f(q-u)
        n=grad/np.maximum(np.linalg.norm(grad,axis=1,keepdims=True),1.e-8)
        u=np.cross(n,np.roll(np.eye(3)[np.argmin(abs(n),axis=1)],0,axis=1))
        u/=np.linalg.norm(u,axis=1,keepdims=True)
        v=np.cross(n,u)
        blocker=0
        for i in range(19):
            z=.19+.78*(i+.5)/19
            ang=2.39996*i
            d=n*z+np.sqrt(1-z*z)*(u*np.cos(ang)+v*np.sin(ang))
            ao=0
            for length,weight in [(.032,.265),(.078,.302),(.169,.273),(.321,.16)]:
                a=f(q+d*(length/self.step))
                ao+=weight*np.clip(1.-a/(z*length),0.,1.)
            blocker+=ao/19
        return n,np.clip(1-1.14*blocker,.44,1.)
    def lod(self,p,f,count):
        v,i=fs.simplify(p.astype('d'),f.astype(np.int32),target_count=count,agg=5.5)
        v=v.astype('f')
        n,ao=self.occlusion(v)
        assert len(v)<65536 and i.min()>=0 and i.max()<len(v) and np.isfinite(n).all()
        # Centre and index space are kept lossless for all practical cameras.
        a=np.zeros(len(v),dtype=[('pos','<i2',3),('norm','i1',3),('ao','u1')])
        a['pos']=np.round(v*20000).astype('i2')
        a['norm']=np.round(n*127).astype('i1')
        a['ao']=np.round(ao*255).astype('u1')
        buf=a.tobytes()+i.astype('<u2').tobytes()
        print('%d verts, %d tris, %d bytes, ao %.3f' % (len(v),len(i),len(buf),ao.min()),flush=True)
        return [len(v),base64.b64encode(buf).decode('ascii')]

def build_body(low):
    a=Mould(low)
    a.torso()
    a.legs()
    a.neck(low)
    p,f=a.surface()
    print('grazing',low,'sculpt',len(f),'bounds',p.min(axis=0),p.max(axis=0),flush=True)
    out=[a.lod(p,f,n) for n in [35800,8220,1840]]
    return out

def pack():
    data=[build_body(v) for v in (False,True)]
    path=root/'src/yardShapes.js'
    path.write_text('// Generated by tools/yard_body.py. Local sika meshes, excluding heads and hooves.\nexport const shapes='+json.dumps(data,separators=(',',':'))+'\n',encoding='ascii')
    print(path.name,path.stat().st_size,'bytes,',round(time.monotonic()-start,1),'s')
if __name__=='__main__':pack()
