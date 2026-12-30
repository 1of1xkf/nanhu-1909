"""Cut real-time-length takes using deterministic input and browser WebCodecs.
Run from the project or a clean unpacked source folder with the dev dependencies.
No images from the reference or from a generative renderer enter the capture.
"""
from browser import R,open_game
from pathlib import Path
import subprocess,json,time,sys,os,base64,argparse,numpy as np
import imageio_ffmpeg
ff=imageio_ffmpeg.get_ffmpeg_exe()
def run(cmd):
 subprocess.run([ff,'-hide_banner','-loglevel','error','-nostdin','-y',*map(str,cmd)],check=True)
def main():
 cli=argparse.ArgumentParser()
 cli.add_argument('takes',nargs='+')
 cli.add_argument('--size',type=int,default=1080)
 cli.add_argument('--hz',type=int,default=60)
 cli.add_argument('--quality',type=int,default=2)
 cli.add_argument('--output',default='work/reel')
 cli.add_argument('--length',type=float,default=0)
 cli.add_argument('--opts',default='{}')
 cli.add_argument('--skip',action='store_true')
 cli.add_argument('--interval',type=float,default=0,help='Save a series of frame samples instead of a movie')
 cli.add_argument('--reload',action='store_true')
 a=cli.parse_args()
 w,h=round(a.size*8/9)*2,a.size
 dest=Path(a.output)
 dest.mkdir(parents=True,exist_ok=True)
 q='qa&manual&start=0&q='+str(a.quality)
 with open_game('index.html',q,w,h) as p:
  for index,k in enumerate(a.takes):
   t=time.perf_counter()
   target=dest/(k+'.mp4')
   if a.skip and target.is_file():continue
   if a.reload and index:p.loadGame()
   p.add_script_tag(path=str(R/'tools/director.js'))
   options=json.loads(a.opts)
   if a.length:options['end']=a.length
   info=p.evaluate("a=>shoot.start(...a)",[k,a.hz,w,h,not a.interval,options])
   print('start',info,flush=True)
   n=info[2];j=0;pack=round(a.interval*a.hz) if a.interval else min(60,a.hz)
   track=dest/(k+'.h264');snd=dest/(k+'.f32')
   if a.interval:
    while j<n:
     count=min(n-j,pack) if j>0 else 1
     image=p.evaluate('n=>shoot.draw(n,true)',count)
     j+=count
     (dest/('%s-%05d.jpg'%(k,j-1))).write_bytes(base64.b64decode(image))
   else:
    with track.open('wb') as stream:
     while j<n:
      count=min(n-j,pack)
      done,packet=p.evaluate('n=>shoot.draw(n)',count)
      j+=count
      if done!=j:raise RuntimeError(('missing frames',j,done))
      stream.write(base64.b64decode(packet))
      if j==n or j%(pack*6)==0:print(k,j,'/',n,round(time.perf_counter()-t,1),'s',flush=True)
   out=p.evaluate('()=>shoot.end()')
   samples=base64.b64decode(out.pop('audio'))
   for frame,encoded in out.pop('images',{}).items():
    (dest/'stills').mkdir(parents=True,exist_ok=True)
    (dest/'stills'/('%s-%05d.jpg'%(k,int(frame)))).write_bytes(base64.b64decode(encoded))
   if out.get('gl'):raise RuntimeError('GL error '+str(out.get('gl')))
   out['errors']=p.errors
   out['condition']=info
   (dest/(k+'.json')).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
   if p.errors:raise RuntimeError(p.errors[0])
   if a.interval:continue
   audio=np.frombuffer(samples,dtype='<f4')
   assert np.isfinite(audio).all() and np.abs(audio).max()>.0001
   snd.write_bytes(samples)
   duration=n/a.hz
   run(['-r',a.hz,'-f','h264','-i',track,'-f','f32le','-ar','48000','-ac',2,'-i',snd,'-af',f'afade=t=in:d=0.038,afade=t=out:st={duration-.12}:d=.11'.replace('d=.11','d=0.11'),'-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart',target])
   print(k,'done',round(time.perf_counter()-t,2),'s',round(target.stat().st_size/1e6,2),'MB','peak dB',round(20*np.log10(np.abs(audio).max()),1),'rms dB',round(10*np.log10(np.mean(audio**2)),1),flush=True)
   print('events',out['events'][:7],flush=True)
if __name__=='__main__':main()
