from pathlib import Path
import numpy as np, wave,sys
def read(path):
 with wave.open(str(path)) as f:
  n=f.getnframes();hz=f.getframerate();ch=f.getnchannels()
  assert f.getsampwidth()==2
  samples=np.frombuffer(f.readframes(n),'<i2').reshape(-1,ch).astype('float64')/32768
 return samples,hz
def db(x): return np.rint(20*np.log10(np.maximum(x,1e-6))).astype(int)
def energy(x):return np.mean(x*x)**.5
if __name__=='__main__':
 for path in sorted(Path('work/sound').glob('*.wav')):
  x,hz=read(path)
  def meter(t,fn=energy):return np.array([db(fn(x[j:j+t])) for j in range(0,len(x),t)])
  print(path.name,'size',path.stat().st_size,'hz',hz,'dur',len(x)/hz,'channels',x.shape[1],'peak / RMS',db(np.max(np.abs(x))),db(energy(x)),meter(hz//2).tolist())
  print('pair',path.with_suffix('.dat').stat().st_size)
  if len(sys.argv)>1:
   from scipy.signal import find_peaks
   amps=meter(hz//100)
   k,_=find_peaks(amps, distance=24, height=(max(amps)-25),prominence=9)
   print([(float(j*.01),int(amps[j]))for j in k][:32])

