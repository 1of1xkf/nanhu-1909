"""Build only the additive Three.js scene layer, against unmodified V59 packs."""
from scene import Site
import east,buxian,library_side,promenade,lixing,boxue,haoxue

def build():
    s=Site()
    east.build(s)
    buxian.build(s)
    library_side.build(s)
    promenade.change(s)
    lixing.build(s)
    boxue.build(s)
    haoxue.build(s)
    return s
if __name__=='__main__':build().encode()
