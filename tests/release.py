"""Single pass on the extracted release in a fresh 1080p offline browser."""
from pathlib import Path
import json,os,time,math
from PIL import Image
folder=R/'work/release'
folder.mkdir(parents=True,exist_ok=True)
record=[]
def log(action,expected='true'):
 row=ev("""q=>({
 mode:s.mode,active:!game.paused&&!game.busy,spot:s.location,vehicle:s.vehicle?.type,first:s.cam.first,cam:s.cam.flying,
 position:[s.focus.x,s.focus.y,s.focus.z],speed:s.focus.speed||0,near:s.nearest?.text,transition:s.transition?.mode,
 frames:game.rendered,angle:s.cam.yaw,hour:s.hour,sound:!!game.sound.ready,hidden:!hud.visible,gl:e.r.getContext().getError(),ready:!!game.ready,good:!!eval(q)
 })""",expected)
 row['action']=action
 print(action,row['mode'],row['spot'],round(row['speed'],1),row.get('transition'),row['good'],flush=True)
 record.append(row)
 (folder/'keys.json').write_text(json.dumps({'records':record,'errors':p.errors},ensure_ascii=False,indent=1),encoding='utf8')
def until(expr,sec=9):
 try:p.wait_for_function(expr,timeout=sec*1000)
 except Exception as ex:
  print('Timed wait',expr,str(ex)[:160],flush=True)
active='!game.paused && !game.busy'
shot('release/menu',410)
log('首页',"game.paused && game.menu.title && !!e.roads && !game.touch")
p.locator('#choices button').first.click()
until(active+' && s.location===0 && s.nearest?.kind==="vehicle"')
wait(480)
log('走进南湖','s.nearest?.target.type==="ebike" && !game.paused')
key('e')
until('s.mode==="ride"&&!s.transition')
log('靠近电动车上车','s.vehicle?.type==="ebike" && !s.transition')
p.keyboard.down('w')
wait(1560)
p.keyboard.down('a')
wait(242)
p.keyboard.up('a')
key('b')
log('加速转向及按铃','s.mode==="ride" && s.vehicle?.speed>1 && game.sound.ready')
key('v')
wait(821)
p.keyboard.up('w')
log('第一人称','s.cam.first')
p.keyboard.down('Space')
until('s.vehicle && Math.abs(s.vehicle.speed)<.08')
p.keyboard.up('Space')
log('刹车','Math.abs(s.vehicle?.speed)<.66')
key('e');until('s.mode==="walk" && !s.transition')
log('下车','s.mode==="walk" && !s.transition')
key('n')
until('game.paused && game.menu.section==="travel"')
assert p.locator('#content .row').count()==26
p.locator('#content .row').nth(22).click()
until(active+' && s.location===22')
wait(900)
log('校史馆','s.location===22 && s.mode==="walk"')
p.keyboard.down('w');wait(1189);p.keyboard.up('w')
shot('release/history',230)
log('馆内步行','s.location===22 && s.time>1 && !game.paused')
key('g');wait(260)
p.keyboard.down('e');wait(285);p.keyboard.up('e')
key('h');wait(150)
log('自由摄影及隐藏界面','s.cam.flying && !hud.visible')
with p.expect_download(timeout=12000) as block:key('p')
photo=folder/'photo.png'
block.value.save_as(str(photo))
with Image.open(photo) as pic:
 print('PNG',pic.size,pic.getextrema(),flush=True)
 assert pic.width>=1800 and pic.getextrema()[0][1]>90
key('h');key('g');key(']')
wait(330)
log('返回人物及前进十分钟','!s.cam.flying && hud.visible && s.hour>10.5')
key('m')
until('game.paused')
p.locator('#choices button').filter(has_text='人物与载具').first.click()
p.locator('#content button').filter(has_text='女生').first.click()
p.locator('#content button').filter(has_text='夹克').first.click()
p.locator('#content button[aria-label="配色 6"]').click()
shot('release/wardrobe',450)
log('切换女角色和穿搭','s.costume.female && s.costume.role==="coat" && s.costume.outfit===5')
p.locator('#content .row').filter(has_text='继续游戏').click()
until(active)
# Restore the default outfit before timing. All other control changes use the actual UI.
ev("()=>{Object.assign(s.options,{female:false,style:0,outfit:0});s.style()}")
log('恢复游戏','!game.paused && s.options.timeRate===6 && !s.cam.flying')
os.environ.update(LABEL='release',LEVELS='102',SCENES='grove,helmet,river,swans,rush,lecture,visor,cabin',SECONDS_EACH='7',SHOTS_SAMPLES='1',PROFILE_RELEASE='true')
exec((R/'tests/frame_time.py').read_text(encoding='utf8'))
log('运行结束','!game.paused && !window.failed')
assert not p.errors and all(row['gl']==0 and row['good'] for row in record),[r for r in record if not r['good'] or r['gl']]
