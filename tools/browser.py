"""Project-local, isolated Edge harness, supporting screenshots, keyboard/mouse and deterministic replay."""
from pathlib import Path
import os,sys,time,json,contextlib
R=Path(__file__).resolve().parents[1]
os.chdir(R)
sys.path.append(str(R/'work/libs'))
from playwright.sync_api import sync_playwright
@contextlib.contextmanager
def open_game(entry='index.html',query='qa',width=1280,height=720,mobile=False,headless=True,extra=None):
 with sync_playwright() as pw:
  args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-gpu-process-crash-limit','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']+(extra or [])
  b=pw.chromium.launch(executable_path=os.getenv('GAME_BROWSER',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'),headless=headless,args=args)
  c=b.new_context(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,device_scale_factor=1,offline=True,accept_downloads=True)
  page=c.new_page()
  page.errors=[]
  def report(err):
   page.errors.append(str(err));print('ERROR',str(err)[:1600],flush=True)
  def log(msg):
   if msg.type=='error':report(msg.text)
   elif msg.type=='warning':print('warning',msg.text[:260],flush=True)
  page.on("console",log);page.on("pageerror",lambda err:report(err.stack or err))
  def load(fname=entry,q=query):
   t=time.perf_counter()
   page.goto((R/fname).as_uri()+'?'+q,timeout=80000,wait_until='load')
   page.wait_for_function('window.ready||window.failed',timeout=120000)
   if page.evaluate('!!window.failed'):raise RuntimeError(page.evaluate('window.failed'))
   print(f'First scene after {time.perf_counter()-t:.2f}s',page.evaluate("""()=>{let x=document.querySelector('#world')||document.querySelector('canvas'),g=x.getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return [x.width,x.height,e&&g.getParameter(e.UNMASKED_RENDERER_WEBGL)]}"""),flush=True)
  page.loadGame=load
  def shot(name,wait=50):
   if wait>0:page.wait_for_timeout(wait)
   path=R/'work'/(name if name.endswith(('.png','.jpg','.jpeg')) else name+'.jpg')
   path.parent.mkdir(parents=True,exist_ok=True)
   page.screenshot(path=str(path),timeout=25000,**({'quality':95} if path.suffix=='.jpg' else {}))
  page.shot=shot
  try:load();yield page
  finally:
   c.close();b.close()
if __name__=='__main__':
 from argparse import ArgumentParser
 a=ArgumentParser()
 a.add_argument('--entry',default='index.html');a.add_argument('-q',default='qa')
 a.add_argument('-w',type=int,default=1280);a.add_argument('-H',type=int,default=720)
 a.add_argument('--mobile',action='store_true');a.add_argument('script',nargs='?')
 a=a.parse_args()
 with open_game(a.entry,a.q,a.w,a.H,a.mobile) as p:
  ev=p.evaluate;shot=p.shot;wait=p.wait_for_timeout;key=p.keyboard.press
  if a.script:exec(Path(a.script).read_text(encoding='utf-8-sig'))
  else:
   import traceback
   print('PLAY',flush=True)
   for line in sys.stdin:
    if line.strip()=='quit':break
    try:exec(line)
    except Exception:traceback.print_exc()
    print('DONE',flush=True)
