"""Generate a small file:// plan viewer from the shipped game pack.
Run from the root with python tools/landmarks/boxue/guide.py.
"""
from pathlib import Path
import sys,json
from collections import defaultdict
from shapely.geometry import box
from shapely.ops import unary_union

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
sys.path.insert(0,str(HERE.parent))
from scene import read_chunk
from boxue.layout import STUDY

def outline(rects):
    poly=unary_union([box(*rect) for rect in rects])
    groups=poly.geoms if poly.geom_type=='MultiPolygon' else [poly]
    def path(seq):
        return 'M'+'L'.join(f'{round(x,3)},{round(-y,3)}' for x,y in seq.coords)+'Z'
    return ''.join(path(p.exterior)+''.join(map(path,p.interiors)) for p in groups)

def export():
    head,_=read_chunk(ROOT/'src/landmarkData.js')
    plan=head['metrics']['boxue']
    records=json.loads((HERE/'rooms_public.json').read_text('utf8'))
    links=list(records)
    evidence=defaultdict(list)
    for i,ids in enumerate(records.values()):
        for code in ids:evidence[code].append(i)
    assert set(evidence)<={r['id'] for r in plan['rooms']}
    # Unlike the numbered rooms, service room IDs recur on every level.
    # The published floor diagram only covers the two matching WC bays.
    diagram=next(i for i,u in enumerate(links) if '/7AAC1C81801053ACCD19CB99DA9_' in u)
    rooms=[]
    for r in plan['rooms']:
        code=r['id']
        row={k:r[k] for k in ('id','wing','rect','level','kind','doors')}
        row['tags']=list(evidence[code])
        if r['kind']=='wc' and r['wing']=='5A' and r['level'] in (2,3):
            row['tags'].append(diagram)
        if code in STUDY:
            assert STUDY[code]==r['seats'],code
            row['register']=STUDY[code]
        row['plan']=diagram in row['tags']
        rooms.append(row)
    outlines={}
    for b in '12345':
        for k in range(1,7):
            rects=[rc for a,level,*rc in plan['zones'] if a[0]==b and level==k]
            if rects:
                outlines[b+str(k)]=dict(d=outline(rects),bounds=[
                    min(p[0] for p in rects),-max(p[3] for p in rects),
                    max(p[2] for p in rects),-min(p[1] for p in rects)])
    wings={}
    for code in sorted({a+str(k) for a,k,*_ in plan['zones']}):
        rects=[rc for a,k,*rc in plan['zones'] if a+str(k)==code]
        # A stair or a room must not disappear when switching to a single wing.
        area=unary_union([box(*r) for r in rects]).buffer(.05)
        for r in rooms:
            if r['wing']+str(r['level'])==code:
                assert area.covers(box(*r['rect'])),(code,r['id'])
        for a,low,high,x,y,face,w,run in plan['stairs']:
            if a==code[:2] and low<=int(code[2])<=high:
                step=(run+1.57)*(1 if face=='N' else -1)
                assert area.covers(box(x-w/2,y,x+w/2,y+step)),(code,x,y)
        wings[code]=dict(d=outline(rects),bounds=[
            min(p[0] for p in rects),-max(p[3] for p in rects),
            max(p[2] for p in rects),-min(p[1] for p in rects)])
    info=dict(rooms=rooms,floors=outlines,wings=wings,sources=links,
              **{k:plan[k] for k in ('entries','links','stairs')})
    body=(HERE/'guide-template.html').read_text('utf8')
    assert body.count('/*PLAN*/')==1
    body=body.replace('/*PLAN*/',json.dumps(info,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))
    dest=ROOT/'交付'/'博学楼'/'楼层导览.html'
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_text(body,encoding='utf8',newline='\n')
    print(dest,len(rooms),'rooms',len(links),'sources')
if __name__=='__main__':export()
