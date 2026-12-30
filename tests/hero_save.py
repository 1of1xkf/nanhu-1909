"""Create a real prior-version save, resume it in the release and verify persistence.
Uses offline, disposable Edge storage. No QA URL switch or direct simulation call.
"""
from pathlib import Path
import sys, json, math, time, argparse
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'tools'),str(ROOT/'work/libs')]
from browser import open_game
def run(label,old,live):
    out=ROOT/'work/hero1909/qa'/label
    out.mkdir(parents=True,exist_ok=True)
    data={}
    def dump():
        (out/'save.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    with open_game(entry=old,query='',width=1600,height=900) as p:
        key=p.keyboard.press;wait=p.wait_for_timeout
        def choice(name):
            p.locator('#choices button').filter(has_text=name).first.click(timeout=12000)
        def stored():
            return p.evaluate("JSON.parse(localStorage.getItem('nanhu.game.1'))")
        def pause():
            wait(740)
            key('m')
            p.locator('#choices button').filter(has_text='人物与载具').first.wait_for(timeout=10000)
            wait(200)
        assert not stored()
        choice('走进南湖')
        wait(1560)
        p.keyboard.down('w');wait(967);p.keyboard.up('w');wait(630)
        pause()
        choice('人物与载具')
        for name in ['女生','夹克']:
            p.locator('#content button').filter(has_text=name).first.click()
        p.locator('#content button[aria-label="配色 6"]').click()
        for j,k in [(1,2),(4,1),(5,1),(6,1)]:
            p.locator('#content > .row').nth(j).locator('button').nth(k).click()
        wait(326)
        p.locator('#content .row').filter(has_text='继续游戏').click()
        wait(727);key('v');wait(840);pause()
        a=data['before']=stored()
        assert a['saved'] and a['options']['female'] and a['options']['outfit']==5 and a['options']['femaleFace']==2,a
        dump()
        p.loadGame(live,'')
        observed=stored()
        data['sameStorage']=observed==a
        if observed is None:
            # Some browsers isolate each individual file URL. Re-create
            # the same upgrade-in-place at the new path in this test only.
            p.evaluate("s=>localStorage.setItem('nanhu.game.1',JSON.stringify(s))",a)
            p.loadGame(live,'')
        choice('继续漫游')
        wait(1700)
        p.shot('hero1909/qa/'+label+'/continued',100)
        pause()
        b=data['after']=stored()
        data['optionsPreserved']=a['options']==b['options']
        x,y=a['saved'],b['saved']
        data['offsetMetres']=math.dist([x[k] for k in 'xyz'],[y[k] for k in 'xyz'])
        data['clockErrorHours']=abs(x['hour']-y['hour'])
        data['errors']=p.errors
        dump()
        assert not p.errors and data['optionsPreserved'] and data['offsetMetres']<.75 and data['clockErrorHours']<.12,data
        assert x['location']==y['location'] and x['first']==y['first'],data
        print('Old save -> current release',data['sameStorage'],data['optionsPreserved'],data['offsetMetres'],flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('label',nargs='?',default='migration')
    parser.add_argument('--old',default='work/hero1909/original/index.html')
    parser.add_argument('--live',default='index.html')
    args=parser.parse_args()
    run(args.label,args.old,args.live)
