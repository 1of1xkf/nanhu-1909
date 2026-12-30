"""Offline review-page, file-link, screenshot and report checks for the published local folder."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
import sys,hashlib,json,csv
R=Path(__file__).resolve().parents[1]
W=R/'work/hero1909'
sys.path[:0]=[str(R/'work/libs')]
from playwright.sync_api import sync_playwright
from PIL import Image
base=R/'交付/写实主角升级'
d=base/'实测数据'
html=base/'实机复查.html'
def check():
 logs=[]
 data=json.loads((d/'汇总.json').read_bytes())
 listed=set()
 for line in (base/'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():
  digest,name=line.split('  ',1)
  assert name not in listed and (base/name).resolve().is_relative_to(base.resolve()),name
  with (base/name).open('rb') as file:assert hashlib.file_digest(file,'sha256').hexdigest()==digest,name
  listed.add(name)
 assert listed=={f.relative_to(base).as_posix()for f in base.rglob('*')if f.is_file()and f!=base/'SHA256SUMS.txt'}
 print('Verified',len(listed),'files')
 assert len(data['cases'])==7 and data['pairs']>=1000
 rows=list(csv.reader((d/'场景汇总.csv').open(encoding='utf-8-sig')))
 assert len(rows)==29 and all(len(i)==len(rows[0]) for i in rows)
 assert data['version']==hashlib.sha256((R/'assets/nanhu.js').read_bytes()).hexdigest()
 with Image.open(base/'实机截图/photo.png')as i:assert i.size==(1920,1080)
 assert (base/'南湖1909_主角与服装.blend').stat().st_size>5e7
 for src in base.glob('实机截图/*版/*.jpg'):
  with Image.open(src)as im:
   assert im.size==(1440,1100);im.verify()
 with sync_playwright()as pw:
  b=pw.chromium.launch(headless=True,channel='msedge',args=['--disable-gpu','--no-first-run'])
  p=b.new_page(viewport=dict(width=1440,height=918),offline=True)
  p.on('pageerror',lambda e:logs.append(str(e)))
  p.on('requestfailed',lambda req:logs.append(req.url))
  p.on('console',lambda e:logs.append(e.text) if e.type=='error' else None)
  p.goto(html.as_uri(),wait_until='load')
  def photos():
   p.evaluate("async()=>Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>{i.loading='eager';return i.decode()}))")
  photos()
  assert p.locator('#duos button').count()==6 and p.locator('#benchBody tr').count()==7,logs
  assert 'P95' in p.locator('#switchResult').text_content() and 'NaN' not in p.locator('body').text_content()
  p.screenshot(path=str(W/'report-top.png'))
  p.locator('.compare input').fill('61')
  assert p.evaluate("document.querySelector('.compare').style.getPropertyValue('--split')==='61%'")
  for el in p.locator('#duos button').all():
   el.click();photos()
  for el in p.locator('#galleryTabs button').all():
   el.click();photos()
   p.locator('#photos button').first.click()
   photos();assert p.locator('dialog').is_visible()
   p.keyboard.press('ArrowRight');photos();p.keyboard.press('Escape')
   assert p.locator('dialog').is_hidden()
  def links():
   for href in p.locator('a').evaluate_all("a=>a.map(b=>b.getAttribute('href'))"):
    if not href:continue
    if href.startswith('#'):
     assert p.locator(href).count()==1,href
     continue
    url=urlsplit(href)
    assert not url.scheme
    f=(base/unquote(url.path)).resolve();assert f.is_relative_to(base) and f.exists(),f
  for btn in p.locator('#compareTabs button').all():
   btn.click();links()
   assert p.locator('#benchBody tr').count()==7
   assert not p.locator('#benchBody').get_by_text('NaN').count()
  for size in [1440,968,412,375]:
   p.set_viewport_size({'width':size,'height':900})
   p.evaluate("()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,0)}")
   p.locator('#duos button').first.click()
   photos()
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),size
   if size==412:p.screenshot(path=str(W/'report-phone.png'))
   if size in [412,1440]:
    p.locator('[data-bench=both]').click()
    p.locator('#bench').evaluate("e=>e.scrollIntoView()")
    p.screenshot(path=str(W/f'report-perf-{size}.png'))
  b.close()
 assert not logs,logs[:4]
 for f in (base/'实机截图/跑测').glob('*.jpg'):
  with Image.open(f)as im:assert im.size==(1920,1080)
 print('OK',data['version'],'7 routes / 2 avatars / 2 builds, all gallery groups, local references, mouse, keyboard, 4 widths')
if __name__=='__main__':check()
