"""Build the small embedded audio bank. No network is needed when playing."""
import base64,json,subprocess,sys,os
from pathlib import Path
import imageio_ffmpeg as ff
from levels import read,np,energy,db
from scipy.signal import butter,sosfilt
base=Path(__file__).resolve().parents[1]
os.chdir(base)
folder=Path('work/sound')
bank={}
ex=ff.get_ffmpeg_exe()
def audio(name,a,b,level,mono=True,fade=None,cut=45):
 path=next(folder.glob(f'music-{name}s-*.wav'))
 x,h=read(path)
 q=x[round(a*h):round(b*h)]
 q=sosfilt(butter(2,cut,fs=h,btype='highpass',output='sos'),q,axis=0)
 if mono:q=q.mean(axis=1,keepdims=True)
 if fade:
  size=round(fade*h)
  f=np.linspace(0,np.pi/2,size)[:,None]
  c=q[-size:]*np.cos(f)+q[:size]*np.sin(f)
  q=np.concatenate([q[size:-size],c])
 else:
  q[:100]*=np.linspace(0,1,100)[:,None]
  q[-1000:]*=np.linspace(1,0,1000)[:,None]
 gain=min(.84/abs(q).max(),10**(level/20)/energy(q))
 q=q*gain
 # Soft transient protection and a gapless LAME delay tag for looping clips.
 q=np.tanh(q*1.12)
 return q
def put(k,q):
 dst=Path('work/sound/'+k+'.mp3')
 chans=q.shape[1]
 pcm=(q*32767).astype('<i2').tobytes()
 subprocess.run([ex,'-loglevel','error','-y','-f','s16le','-ar','48000','-ac',str(chans),'-i','pipe:0','-codec:a','libmp3lame','-b:a','96k'if chans==1 else '160k',str(dst)],input=pcm,check=True)
 raw=dst.read_bytes()
 print(k,len(q)/48000,'peak',db(abs(q).max()),'rms',db(energy(q)),'bytes',len(raw))
 bank[k]=base64.b64encode(raw).decode()
for i,a in enumerate([.428,1.446,2.93,3.96,4.96,5.96,6.99,8.21,9.41]):
 put('step'+str(i),audio(10.5,a-.073,a+.362,-22,cut=68))
put('school',audio(27,1.93,26.89,-20,True,.855,148))
put('bus',audio(16,.45,15.71,-18,True,.695,27))
put('tyre',audio(13,.91,9.245,-22,True,.566,49))
put('rain',audio(19,.56,17.53,-23,False,1.26,72))
put('open',audio(7.5,.414,2.895,-22))
put('close',audio(7.5,4.096,5.672,-24))
Path('assets/foley.js').write_text('window.NanhuFoley='+json.dumps(bank,separators=(',',':'))+';\n',encoding='ascii')
for k,text in zip(['day','water','room','night'],json.loads(Path('assets/water.js').read_text().split('=',1)[1].strip(';\r\n '))[1:]):
 p=folder/(k+'.mp3');p.write_bytes(base64.b64decode(text))
 x=np.frombuffer(subprocess.check_output([ex,'-loglevel','error','-i',str(p),'-f','s16le','pipe:1']),'<i2').astype('float64')/32768
 print(k,'inherited',db(energy(x)),db(abs(x).max()))

