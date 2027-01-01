"""Measure the supplied, nearly orthographic west photo into metre-space outlines.
Optional only. No photographs or system fonts are used when baking the map.
Usage from tools/landmarks: python -m haoxue.reference path/to/front.jpg
"""
import json
import sys
from pathlib import Path
import cv2
import numpy as np
import shapely
from PIL import Image
from scene import Polygon, pieces, rings, rnd

def lettering(photo):
    # West end is 32 m across. Its panel joints rise by ~5 px over the
    # lettering span in the original exposure. Keep relative glyph bearings.
    with Image.open(photo) as im:
        if im.size != (12288,8192):
            raise ValueError("Use the full-resolution head-on view")
        field=114.-np.asarray(im.crop((1798,3950,2245,4134)))[:,:,1].astype('f')
    field=cv2.GaussianBlur(np.clip(field,-50,50),(3,3),.56)
    mask=(cv2.resize(field,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)>0).astype('uint8')
    contours,tree=cv2.findContours(mask,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    def local(i):
        a=contours[i][:,0,:]/4.
        u=a[:,0]-223.5
        return np.stack((u,93-a[:,1]-.01255*u),axis=1)
    result={'好學樓':[],'HAOXUE BUILDING':[]}
    for i,(_,_,hole,parent) in enumerate(tree[0]):
        if parent!=-1 or cv2.contourArea(contours[i])<10*16:continue
        cut=[]
        while hole!=-1:
            if cv2.contourArea(contours[hole])>2*16:cut.append(local(hole))
            hole=tree[0,hole,0]
        for p in pieces(shapely.make_valid(Polygon(local(i),cut))):
            if p.area<8:continue
            word='好學樓' if p.centroid.y>-35 else 'HAOXUE BUILDING'
            # A small opening takes the shadow off the strokes without
            # losing the fine counters in the English letters.
            clean=p.buffer(-.39,quad_segs=2).buffer(.26,quad_segs=2).simplify(.39)
            for item in pieces(clean):
                if item.area>8:
                    obj=[rnd(r/85.7,5) for r in rings(item)]
                    assert Polygon(obj[0],obj[1:]).is_valid
                    result[word].append(obj)
    for word,paths in result.items():
        paths.sort(key=lambda p:min(v[0] for v in p[0]))
        print(word,len(paths),sum(len(r) for p in paths for r in p))
    assert len(result['HAOXUE BUILDING'])==14
    return result

if __name__=='__main__':
    target=Path(__file__).with_name('outline.json')
    target.write_bytes((json.dumps(lettering(sys.argv[1]),ensure_ascii=False,separators=(',',':'))+'\n').encode())
