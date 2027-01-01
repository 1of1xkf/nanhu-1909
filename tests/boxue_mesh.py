"""Check the rendered triangle soup, independently of the navigation masks.
Run tests/boxue.js --mesh first. The optional embreex wheel is test-only.
"""
from pathlib import Path
import sys,json,collections
import numpy as np
R=Path(__file__).resolve().parents[1];W=R/'work/boxue'
sys.path[:0]=[str(R/'tools/landmarks'),str(W/'libs'),str(R/'work/libs')]
from scene import Site,Source,read_chunk
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
site=Site()
delta,buf=read_chunk(R/'src/landmarkData.js')
edits={r['i']:r for r in delta['edits']}
tri=[];mats=[];source=[];names=[];categories=[]
def add(m,core=False):
    g=m.info
    if g['proto'] or g['module'] in ['boxue-prop','boxue-far']:return
    if any(a>b for a,b in zip(g['lo'],[-20,42,34])) or any(a<b for a,b in zip(g['hi'],[-352,-270,4])):return
    faces=m.tri
    if core and g['id'] in edits:
        keep=np.ones(len(faces),bool)
        for a,b in edits[g['id']]['remove']:keep[a:b]=False
        faces=faces[keep]
    material=m.site[faces[:,0]]
    t=m.p[faces];lo=t.min(axis=1);hi=t.max(axis=1)
    keep=np.all((lo<[-20,42,34])&(hi>[-352,-270,4]),axis=1)
    if not np.any(keep):return
    tri.append(t[keep].astype('f'));mats.append(material[keep])
    source.append(np.full(int(keep.sum()),len(names)))
    names.append(str(g.get('id',''))+g['name']);categories.append(g['kind'])
for m in site.meshes(bounds=(-352,-270,-20,42)):add(m,True)
for g in delta['groups']:add(Source(g,buf))
tri=np.concatenate(tri);mats=np.concatenate(mats);source=np.concatenate(source)
emb=rtcore_scene.EmbreeScene()
soup=TriangleMesh(emb,tri)
def rays(origins,directions):
    return emb.run(origins.astype('f'),directions.astype('f'),output=1)
def trace():
    paths=json.loads((W/'paths.json').read_bytes())
    names2=[];starts=[];ends=[];indices=[]
    for i,(typ,name,*samples) in enumerate(paths):
        names2.append([typ,name])
        trail=np.array(samples)
        k=np.linalg.norm(np.diff(trail,axis=0)[:,:2],axis=1)>.002
        starts.append(trail[:-1][k]);ends.append(trail[1:][k]);indices.append(np.full(k.sum(),i))
    a=np.concatenate(starts);b=np.concatenate(ends);indices=np.concatenate(indices)
    dr=b-a
    lengths=np.linalg.norm(dr,axis=1)
    directions=dr/lengths[:,None]
    normal=np.stack([-dr[:,1],dr[:,0],np.zeros(len(dr))],axis=1)
    normal/=np.linalg.norm(normal,axis=1)[:,None]
    allhits=[];below=[]
    for offset in [0,-.205,.205]:
        start=a+normal*offset
        up=np.zeros_like(dr);up[:,2]=1
        for where,height in [('out',.37),('out',.81),('out',1.255),('out',1.683),('out',1.905),('head',.25),('support',.041)]:
            o=start+up*height
            if where=='out':v=directions;maximum=lengths+.00001
            elif where=='head':v=up;maximum=1.68
            else:v=-up;maximum=height+.123
            hit=rays(o,v)
            if where=='support':
                # A point rounded to 1 mm can land on the lower side of a
                # stair nosing. One actual riser is still legitimate support.
                steps=np.array([.183 if typ in ('up','aisle') else .109 for typ,n in names2])
                maximum=height+steps[indices]
            ids=np.where(hit['tfar']<maximum if where!='support' else hit['tfar']>maximum)[0]
            if where=='support' and len(ids):
                # The visual grid snaps to 1/4096 m and the nav sample to
                # 1 mm. At an exact nosing the downward ray can start inside
                # the taller step. Both adjacent treads must exist within one
                # riser of the foot. Test from above BOTH sides of that edge.
                delta=directions[ids].copy()
                delta[:,2]=0
                delta*=.0011/np.linalg.norm(delta,axis=1)[:,None]
                height_ok=np.ones(len(ids),bool)
                for direction in (-1,1):
                    origin=o[ids]+up[ids]*.195+delta*direction
                    new=rays(origin,v[ids])
                    dz=new['tfar']-.195-height
                    height_ok&=(dz>=-steps[indices[ids]])&(dz<=steps[indices[ids]])
                ids=ids[~height_ok]
            for i in ids:
                j=hit['primID'][i];sig=int(source[j]);xyz=o[i]+v[i]*hit['tfar'][i]
                entry=names2[indices[i]]+[where,offset,height,xyz.round(3).tolist(),names[sig],int(mats[j]),int(j),int(categories[sig])]
                if where=='support':below.append(entry+[o[i].round(3).tolist()])
                else:allhits.append(entry)
    print('Triangles',len(tri),'segments',len(a),'routes',len(paths),'collisions',len(allhits),'support',len(below))
    print('Primary',collections.Counter((r[0],r[6],r[7]) for r in allhits).most_common(12))
    print('Missing',collections.Counter((r[0],r[1]) for r in below).most_common(10))
    (W/'mesh.json').write_text(json.dumps(dict(hits=allhits,below=below),ensure_ascii=False),'utf8')
    if allhits or below:sys.exit(1)
if __name__=='__main__':trace()
