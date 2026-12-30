"""Read-only, low-overhead sampler for independent frame runs (optional)."""
from __future__ import annotations
import time,ctypes as c,threading
U,U64,P=c.c_uint,c.c_ulonglong,c.byref
class Memory(c.Structure):
 _fields_=[('length',U),('percent',U),('total',U64),('avail',U64),('page',U64),('availPage',U64),('space',U64),('availSpace',U64),('ext',U64)]
class Util(c.Structure):_fields_=[('core',U),('ctrl',U)]
class Video(c.Structure):_fields_=[('total',U64),('free',U64),('used',U64)]
class Meter:
 def __init__(self):
  self.mb=2**20
  self.gpu=None;self.dev=c.c_void_p();self.records=[];self.start=time.perf_counter()
  try:
   lib=c.WinDLL('nvml.dll')
   if not lib.nvmlInit_v2() and not lib.nvmlDeviceGetHandleByIndex_v2(0,P(self.dev)):self.gpu=lib
  except (OSError,AttributeError):pass
  self.halt=threading.Event()
  self.worker=threading.Thread(target=self._run,daemon=True)
  self.worker.start()
 def _run(self):
  while not self.halt.is_set():
   self.sample()
   self.halt.wait(.49)
 def sample(self):
  mem=Memory();mem.length=c.sizeof(mem)
  now={'t':round(time.perf_counter()-self.start,2)}
  if hasattr(c,'windll') and c.windll.kernel32.GlobalMemoryStatusEx(P(mem)):
   now.update(freeMB=int(mem.avail/self.mb),sysLoad=mem.percent)
  if self.gpu:
   f=self.gpu;u=Util();v=Video();z=U()
   if not f.nvmlDeviceGetUtilizationRates(self.dev,P(u)):now.update(gpu=u.core,controller=u.ctrl)
   if not f.nvmlDeviceGetMemoryInfo(self.dev,P(v)):now.update(vramMB=int(v.used/self.mb),vrFreeMB=int(v.free/self.mb))
   if not f.nvmlDeviceGetPowerUsage(self.dev,P(z)):now.update(gpuWatts=round(z.value*.001,1))
   if not f.nvmlDeviceGetTemperature(self.dev,0,P(z)):now.update(gpuC=z.value)
  self.records.append(now)
 def close(self):
  self.halt.set()
  self.worker.join(1)
  if self.gpu:self.gpu.nvmlShutdown()
if __name__=='__main__':
 m=Meter();time.sleep(.7);m.close();print(m.records)

