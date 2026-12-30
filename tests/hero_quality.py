"""Real menu quality changes in one isolated browser. Use the actual portable entry."""
from pathlib import Path
import sys,json
R=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(R/'tools'),str(R/'work/libs')]
from browser import open_game
def run(entry='index.html',tag='quality'):
 out=R/'work/hero1909/qa'/tag
 out.mkdir(parents=True,exist_ok=True)
 stats=[]
 with open_game(entry,query='qa&q=1',width=1460,height=882)as p:
  def menu(label):p.locator('#choices button').filter(has_text=label).first.click()
  def pick(label):p.locator('#content button').filter(has_text=label).first.click()
  p.wait_for_timeout(500)
  menu('走进南湖')
  for q,grade,sun,weather in [(0,'流畅','清晨','阴天'),(2,'精细','正午','晴朗'),(1,'均衡','夜晚','小雨')]:
   p.wait_for_timeout(1290)
   p.keyboard.press('m');p.wait_for_timeout(557);menu('游戏设置')
   for s in (grade,sun,weather):
    pick(s);p.wait_for_timeout(225)
   p.locator('#content .row').filter(has_text='继续游戏').click()
   p.wait_for_timeout(1258)
   p.keyboard.down('w');p.wait_for_timeout(320);p.keyboard.up('w')
   data=p.evaluate("""()=>({grade:e.q,world:s.weather,clock:s.hour,live:!game.paused,gl:e.r.getContext().getError(),
    density:game.options.density,pixels:[e.canvas.width,e.canvas.height],
    meshes:cast.sys.liveList.filter(b=>b.count&&b.key.startsWith('hero')).map(b=>b.key)})""")
   assert data['live'] and data['grade']==q and data['meshes'] and data['density']==1 and not data['gl'] and not p.errors,(data,p.errors)
   assert data['world']==['cloud','rain','sun'][q]
   stats.append(data)
   p.shot('hero1909/qa/'+tag+'/quality-'+str(q))
   print(data,flush=True)
 (out/'quality.json').write_text(json.dumps(stats,indent=1),encoding='utf8')
if __name__=='__main__':run(*sys.argv[1:])
