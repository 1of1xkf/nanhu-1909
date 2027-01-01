"""Offline game test via tools/browser.py -q 'qa&manual&start=0&q=1'.
Exercises UI selection, a physical walk from outside onto 2F, seat and save.
"""
from pathlib import Path
import json,math
out=R/'work/boxue/replay'
out.mkdir(exist_ok=True,parents=True)
wait(430)
def capture(name):
 wait(165)
 ev("()=>{hud.firstKeys=null;game.render(.002,keysOff,false)}")
 shot('boxue/replay/'+name,95)
def pick(label):
 row=p.locator('#content strong').get_by_text(label,exact=True).first
 row.scroll_into_view_if_needed(timeout=5000)
 if game_mobile:row.tap(timeout=5000)
 else:row.click(timeout=5000)
def menu():
 if not game_mobile:key('n')
 else:
  p.locator('#touchbar [data-key=KeyM]').tap(timeout=5000)
  p.locator('#choices').get_by_text('选择出发点',exact=True).first.tap(timeout=5000)
 p.wait_for_function("game.paused && game.menu.section==='travel'",timeout=5000)
 pick('博学楼导览')
game_mobile=ev('()=>game.touch')
print('touch',game_mobile)
p.evaluate("""()=>{
 window.stepGame=(n,opts={})=>{for(let i=0;i<n;i++)s.tick(1/60,{...keysOff,...opts})}
 window.observe=()=>{
   const p=s.player
   game.render(.002,keysOff,false)
   return {x:p.x,y:p.y,z:p.z,mode:s.mode,area:hud.name,seat:s.seat?.room?.id,nearest:s.nearest?.text,
    eye:s.cam.frame.pos,quality:game.options.quality,gl:e.r.getContext().getError()}
 }
 window.moveAlong=pts=>{
   const p=s.player
   let frames=0,previous=p.z,rise=0,step=0
   for(const [x,y] of pts){
    let j=0,dist=()=>Math.hypot(p.x-x,p.y-y)
    while(dist()>.112&&j<1420){
     s.cam.yaw=Math.atan2(x-p.x,y-p.y)
     s.tick(1/60,{...keysOff,y:1,walk:true})
     frames++;j++
     if(frames%47===0)game.render(.002,keysOff,false)
     rise+=Math.max(p.z-previous,0);step=Math.max(Math.abs(p.z-previous),step);previous=p.z
    }
    if(dist()>.14)return {ok:false,pair:[x,y],frames,rise,step,...observe()}
   }
   stepGame(18)
   return {ok:true,frames,rise,step,...observe()}
 }
}""")
report={}
def note(name,value):
 print(name,str(value)[:310],flush=True)
 report[name]=value
 (out/'play.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
def path(name,pts):
 value=ev("pts=>moveAlong(pts)",pts)
 note(name,value)
 capture(name)
 assert value['ok'] and value['gl']==0 and value['step']<.27,value
 return value
def at(wing,floor,room):
 menu();pick(wing);pick(str(floor)+' 层');pick(room)
 p.wait_for_function("!game.paused",timeout=5000)
 note(wing+room,ev("()=>{hud.firstKeys=null;stepGame(21);return observe()}"))
 capture(wing+room)
menu()
pick('博五')
capture('guide')
pick('A区西入口')
p.wait_for_function("!game.paused")
path('ground',[[-94.25,-182.234],[-90.32,-181.12],[-90.32,-160.19],[-95.39,-160.26],[-95.39,-161.3]])
a=path('stairs',[[-95.4,-166.83],[-97.64,-166.83],[-97.64,-160.11]])
assert abs(a['z']-9.656)<.06
path('corridor',[[-88.98,-160.17]])
a=path('inside',[[-85.01,-160.17],[-85.01,-157.25],[-83.91,-157.25]])
assert 'A203' in a['area']
note('restore',ev("""()=>{
  let x=s.save();game.enter(7,x);hud.firstKeys=null;stepGame(22);s.cam.yaw=1.2;s.cam.pitch=-.12;stepGame(21)
  return observe()
}"""))
capture('lesson')
def sit(tag):
 if game_mobile:p.locator('#use').tap(timeout=5000)
 else:key('e')
 a=ev('()=>{stepGame(81);return observe()}')
 note(tag,a);capture(tag)
 return a
a=sit('seated')
assert a['mode']=='seat' and a.get('seat')=='5A203'
assert sit('exit')['mode']=='walk'
for loc in [('博一',1,'A102'),('博二',3,'C302'),('博三',5,'B502'),('博四',4,'C411'),('博五',2,'A208')]:
 at(*loc)
 a=ev("()=>{stepGame(73,{y:1});stepGame(22);return observe()}")
 note('room '+loc[0]+loc[2],a)
 capture('room-'+loc[0]+loc[2])
 assert loc[-1] in a['area'] and a['gl']==0,a
at('博五',4,'A407')
a=path('hall-entry',[[-62.4,-160.18],[-62.4,-160.03],[-60.38,-160.03]])
assert a['rise']>.5 and 'A407' in a['area'],a
a=path('hall-front',[[-48.32,-160.03]])
assert abs(a['z']-17.696)<.025
a=path('hall-exit',[[-62.4,-160.03],[-64.1,-160.18]])
assert a['rise']>.5 and 'A407' not in a['area'],a
note('errors',p.errors)
assert not p.errors
