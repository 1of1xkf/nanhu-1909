"""Offline, isolated browser keyboard and touch smoke tests. No user profile is opened."""
from pathlib import Path
import sys, os, json, argparse, re
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game

def check(args,mode):
    mobile=mode=='phone'
    label='hero1909/qa/'+args.tag+'/'+mode
    path=R/'work'/label
    path.mkdir(exist_ok=False,parents=True)
    source=(R/'tests'/(mode+'.py')).read_text(encoding='utf-8-sig')
    # Keep all original interaction assertions. The new paired six-route GPU
    # benchmark runs separately under hero_perf.py with a fixed framebuffer.
    source=source.replace("R/'work/release'", "R/'work'/"+repr(label))
    source=re.sub(r"exec\(\(R/'tests/frame_time\.py'.*","",source)
    with open_game(args.entry,query='qa' if mobile else 'qa&q=1',width=390 if mobile else 1920,height=844 if mobile else 1080,mobile=mobile) as p:
        def shot(name,wait=50):p.shot(label+'/'+name.split('/')[-1],wait)
        g=dict(p=p,R=R,ev=p.evaluate,wait=p.wait_for_timeout,key=p.keyboard.press,shot=shot)
        exec(compile(source,str(R/'tests'/(mode+'.py')),'exec'),g)
        assert not p.errors
    print('pass',label,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--entry',default='index.html')
    parser.add_argument('--only',choices=['release','phone'])
    args=parser.parse_args()
    assert re.fullmatch('[A-Za-z0-9_-]+',args.tag)
    for mode in ([args.only] if args.only else ['release','phone']):check(args,mode)
