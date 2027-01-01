"""Local, additive, V59-compatible Bo Xue campus interiors."""
from .layout import plans
from .structure import Project
from .rooms import templates,fill
def build(s):
    project=Project(s)
    templates(project)
    for p in plans():
        for b in ('12345' if p.k<=5 else '5'):
            floor=project.floor(p,b)
            fill(floor)
            project.data['levels'].append([b,p.k,round(floor.rc.area,1)])
    project.stairs()
    project.bridges()
    project.data['cutTriangles']=project.holes.apply(s)
    s.metrics['boxue']=project.data
    return project
