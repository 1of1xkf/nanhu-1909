"""Check the local frame player, with network disabled."""
import sys
from pathlib import Path
R=Path(__file__).resolve().parents[1];sys.path[:0]=[str(R/'work/libs')]
from playwright.sync_api import sync_playwright
url=(R/'交付/写实主角升级/实机动作对照.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='msedge',args=['--disable-gpu','--no-first-run'])
 p=b.new_page(viewport={'width':1244,'height':840},offline=True)
 errors=[]
 p.on('requestfailed',lambda r:errors.append(r.url))
 p.on('pageerror',lambda r:errors.append(str(r)))
 p.goto(url)
 for i in range(10):
  if i:p.locator('nav button').nth(i).click()
  p.wait_for_function('ready&&set==='+str(i),timeout=10000)
  p.evaluate('run(false); now=20;show()')
  p.keyboard.press("ArrowRight");assert p.evaluate('shown===21&&!running')
  p.keyboard.press("ArrowLeft");assert p.evaluate('shown===20&&!running')
  assert p.evaluate('images.length===sets[set][2]&&images.every(a=>a.every(q=>q.naturalWidth===624&&q.naturalHeight===750))')
  p.evaluate('slider.value=44;slider.oninput()')
  assert p.evaluate('shown===44')
  if i==0:
   p.screenshot(path=str(R/'work/hero1909/compare.png'),full_page=True)
   p.click('[data-mode=after]');assert p.locator('.old').is_hidden()
   p.click('[data-mode=before]');assert p.locator('.now').is_hidden()
   p.click('[data-mode=both]');assert p.locator('.now').is_visible() and p.locator('.old').is_visible()
   p.click('[data-rate=".25"]');p.wait_for_timeout(360)
   assert p.evaluate('running&&rate===.25&&shown>44')
  print(i,p.evaluate("sets[set][0]"),'ok',flush=True)
 p.set_viewport_size({'width':393,'height':850})
 p.click('[data-mode=after]')
 p.screenshot(path=str(R/'work/hero1909/compare-phone.png'),full_page=True)
 print('errors',errors[:2],flush=True)
 assert not errors
 b.close()
