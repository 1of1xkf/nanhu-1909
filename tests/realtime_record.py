"""Live key presses, browser rAF, MediaRecorder and WebAudio. Useful for inspecting motion at real speed."""
import base64, time, os, statistics
from pathlib import Path
ev("""async()=>{
 await game.sound.enable()
 const out=game.cap=document.createElement('canvas')
 out.width=e.canvas.width;out.height=e.canvas.height
 const ctx=out.getContext('2d',{alpha:false})
 const dump=out.captureStream(60)
 const dst=game.sound.ctx.createMediaStreamDestination()
 game.sound.limiter.connect(dst)
 dump.addTrack(dst.stream.getAudioTracks()[0])
 const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus'].find(type=>MediaRecorder.isTypeSupported(type))
 const take=window.take=new MediaRecorder(dump,{mimeType:mime,videoBitsPerSecond:18500000,audioBitsPerSecond:192000})
 window.packets=[]
 take.ondataavailable=e=>{if(e.data?.size)packets.push(e.data)}
 let last=-1
 const draw=game.render.bind(game)
 game.recording=true
 game.render=(...args)=>{
  draw(...args)
  const now=performance.now()
  if(now-last>=13.33){
   last=now
   ctx.drawImage(e.canvas,0,0)
   ctx.drawImage(hud.canvas,0,0,out.width,out.height)
  }
 }
 game.frameStats.length=0
 take.start(500)
 window.started=performance.now()
}""")
def status():
 print(ev("""()=>[Math.round((performance.now()-started)*.001*10)/10,s.mode,s.location,Math.round(s.focus.x),Math.round(s.focus.y),s.player.stats.stairs,s.vehicle?.speed,game.frames]"""),flush=True)
wait(550)
status()
d=p.keyboard.down;u=p.keyboard.up
d('w');wait(3200);key('b');d('d');wait(420);u('d');wait(910);d('a');wait(425);u('a');wait(1450)
u('w');d('Space');wait(1500);u('Space');status()
key('e');wait(1250);d('w');d('Shift');wait(1720);key('Space');wait(1450);u('w');u('Shift')
wait(250);status()
ev('game.enter(5)');d('w');wait(1560);d('Shift');wait(3840);u('Shift');u('w');wait(330);status()
ev('game.enter(3)');wait(560);key('e');wait(10860);status()
size=ev("""async()=>{
 const ended=new Promise(r=>take.onstop=r)
 take.stop();await ended
 let result=window.savedBlob=new Blob(packets)
 return result.size
}""")
target=R/'work'/os.getenv('TAKE','keyboard.webm')
with target.open('wb') as f:
 for pos in range(0,size,524288):
  f.write(base64.b64decode(ev("""async ofs=>{
   let bytes=new Uint8Array(await savedBlob.slice(ofs,ofs+524288).arrayBuffer()),text=''
   for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
   return btoa(text)
  }""",pos)))
print(target,size,p.errors)

