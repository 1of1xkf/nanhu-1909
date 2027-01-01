"""Optional reference measurement for the 3D letters. No source photograph is packaged.
Run with the supplied 5172 x 3448 west elevation as the only argument. The bake
uses the measured local contour coordinates in lixing-outline.json directly.
"""
from pathlib import Path
import sys,json
import cv2
from PIL import Image
import numpy as np
from shapely.geometry import Polygon
from shapely import make_valid
from scene import pieces,rings,rnd

def outline(photo,mid,slant):
    x,y=np.rint(np.array(mid)*5172/3888).astype(int)
    r,g,b=photo[y-65:y+65,x-65:x+65].astype(np.float32).transpose(2,0,1)
    # Isolate the blue face of the lettering from its dark metal return and shadow.
    # A signed field gives sub-pixel outlines without reusing any image data.
    field=np.minimum.reduce([b-r-36,(g-r-15)*1.8,82-r,b-56])
    field=cv2.GaussianBlur(np.clip(field,-20,20), (3,3),.7)
    c,h=cv2.findContours((cv2.resize(field,(520,520),interpolation=cv2.INTER_CUBIC)>0).astype('uint8'),
                         cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    def path(i):
        p=c[i][:,0,:]/4-260/4
        p[:,1]=-p[:,1]-slant*p[:,0]
        p[:,0]*=1.185
        return p
    polygons=[]
    for i,(_,_,h0,parent) in enumerate(h[0]):
        if parent!=-1 or cv2.contourArea(c[i])<30*16:continue
        cutouts=[]
        while h0!=-1:
            if cv2.contourArea(c[h0])>6*16:cutouts.append(path(h0))
            h0=h[0,h0,0]
        for p in pieces(make_valid(Polygon(path(i),cutouts))):
            # Remove isolated edge noise, retaining the brush tips and counters.
            for g in pieces(p.buffer(.52,quad_segs=3).buffer(-1.36,quad_segs=3).buffer(.47,quad_segs=3).simplify(.39)):
                if g.area>15:polygons.append(rings(g))
    pts=np.concatenate([p for item in polygons for p in item])
    centre=(pts.min(0)+pts.max(0))/2
    height=np.ptp(pts[:,1])
    return [[rnd((p-centre)/height,4) for p in item]for item in polygons]
if __name__=='__main__':
    with Image.open(sys.argv[1]) as im:
        assert im.size==(5172,3448)
        pixels=np.asarray(im)
        outlines={word:outline(pixels,(x,y),slope) for word,x,y,slope in [
            ('力',2267,1010,.16),('行',2267,1140,.137),('楼',2270,1276,.112),('A区',1872,1158,.14)]}
    result=Path(__file__).with_name('lixing-outline.json')
    for word,item in outlines.items():
        print(word,[[len(r) for r in obj]for obj in item])
        assert all(Polygon(obj[0],obj[1:]).is_valid for obj in item)
    result.write_text(json.dumps(outlines,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
