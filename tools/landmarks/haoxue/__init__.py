"""In-place Haoxue elevation update, based on the as-built street views."""
from scene import np
from .skin import F,Finish
from . import wings,bridge,plant,entry

def prepare(s):
    removed=0
    groups=list(s.meshes(r'^(基础实验楼·|前沿科学中心·(?!正门)|实验楼连廊[12]·)'))
    assert [g.info['id'] for g in groups]==[856,857,858,859,860,861,862,891,892]
    for g in groups:
        s.remove(g,np.ones(len(g.tri),dtype=bool))
        removed+=len(g.tri)
    nav=s.cfg['navigation']
    # Old vestibule columns, planters, and the west link's slab and posts.
    # Reuse the established steps and both side kerbs. Never reindex a save.
    release=[*range(2467,2473),*range(2519,2525)]
    check=[[i,*nav['blocks'][i][0][0],*nav['blocks'][i][1:3]] for i in release]
    assert check[0][1:3]==[427.0337,120.0337] and check[6][1:3]==[427.85,89.5791]
    s.discard('细叶黄杨',range(728,734))
    # The former forecourt sapling is inside the new colonnade.
    assert abs(F.local(*s.inst['枫香'][249,:2])[0]-259.688)<.01
    assert nav['walls'][11591][:2]==[405.41459,97.14928]
    s.discard('枫香',[249])
    s.metrics['haoxue']=dict(check=check,wallCheck=[[11591,*nav['walls'][11591]]],
        removed=removed,heights=[33.2,28.8],frontBays=35,sign='好學樓 · HAOXUE BUILDING')

def build(s):
    prepare(s)
    m=Finish(s)
    wings.high_wing(s,m)
    wings.low_wing(s,m)
    bridge.build(s,m)
    plant.build(s,m)
    entry.build(s,m)
