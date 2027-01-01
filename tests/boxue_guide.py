"""Check the offline schematic and a click-through to the production game."""
from pathlib import Path
import sys,os
R=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(R/'work/libs'))
from playwright.sync_api import sync_playwright
def run():
 out=R/'work/boxue'
 out.mkdir(parents=True,exist_ok=True)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('GAME_BROWSER',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'),headless=True,args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows'])
  c=browser.new_context(viewport={'width':1392,'height':912},offline=True)
  p=c.new_page()
  p.set_default_timeout(7000)
  errors=[]
  p.on('pageerror',lambda err:errors.append(str(err)))
  p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  p.goto((R/'交付/博学楼/楼层导览.html').as_uri())
  assert not errors,errors
  def shot(name):
   p.screenshot(path=str(out/(name+'.jpg')),quality=92,full_page=True)
  def pick(key,txt):
   p.locator('#'+key).get_by_text(txt,exact=True).click()
  shot('index5')
  assert p.locator('#choose').input_value()=='5A203'
  n=0
  for b,name in enumerate('一二三四五',1):
   pick('blocks','博'+name)
   for level in range(1,7 if b==5 else 6):
    pick('levels',str(level)+' 层' if level<6 else '设备层')
    assert p.locator('#title').inner_text()=='博'+name+' · '+str(level)+' 层'
    if (b,level) in ((1,1),(4,4),(5,6),(2,3)):shot('index'+str(b)+str(level))
    count=p.evaluate("""()=>{let n=0;
     for(const g of document.querySelectorAll('.rm')){
      g.dispatchEvent(new MouseEvent('click',{bubbles:true}))
      let dest=new URL(document.querySelector('#launch').href)
      if(dest.searchParams.get('boxue')!==g.dataset.id || dest.searchParams.get('floor')!==String(level))throw Error('wrong target '+g.dataset.id)
      if(!document.querySelector('#ref').hidden && !document.querySelector('#ref').href.includes('.cumt.edu.cn/'))throw Error('source '+g.dataset.id)
      if(g.getAttribute('aria-pressed')!=='true'||document.querySelector('#choose').value!==g.dataset.id)throw Error('selection')
      n++
     }
     return n
    }""")
    n+=count
  print('Destinations',n,flush=True)
  assert n==448 and not errors,(n,errors)
  pick('levels','4 层')
  pick('wings','A 区')
  assert p.locator('.rm').count()>=7 and not p.locator('[data-id="5B407"]').count()
  shot('indexA')
  p.set_viewport_size(dict(width=390,height=844))
  p.locator('[data-id="5A407"]').click()
  shot('indexMobile')
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
  p.set_viewport_size(dict(width=1392,height=912))
  assert not p.evaluate('localStorage.getItem("nanhu.game.1")')
  p.locator('#launch').click()
  p.wait_for_function('window.ready||window.failed',timeout=125000)
  assert p.evaluate('window.ready && !window.failed'),errors
  assert not p.evaluate('localStorage.getItem("nanhu.game.1")')
  shot('frontDoor')
  p.locator('#choices button').filter(has_text='前往博五 A407').first.click()
  p.wait_for_timeout(1200)
  p.keyboard.down('w');p.wait_for_timeout(1540);p.keyboard.up('w')
  p.wait_for_timeout(520)
  shot('liveGuide')
  p.keyboard.press('m');p.wait_for_timeout(600)
  saved=p.evaluate("JSON.parse(localStorage.getItem('nanhu.game.1')).saved")
  print(saved)
  assert -62.98<saved['x']<-54.1 and -161<saved['y']<-159.2 and 17.6<saved['z']<18.66 and not errors,(saved,errors)
  browser.close()
if __name__=='__main__':run()
