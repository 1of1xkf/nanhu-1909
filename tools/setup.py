"""Prepare the build tool locally. No system installs. Nothing is needed to play."""
from pathlib import Path
import hashlib,io,tarfile,os,platform,sys,subprocess,shutil,urllib.request
from build import R
VERSION='0.25.10'
SHA='ff79bb8beb1ecde2a6c2f54a969e3be0015223b06b75593631947b16df94a09e'
BUNDLE='f9913d238894a47a6f56df0079d262aa946f78bbbb8a9d289fb14ee5363d622b'
URL=f'https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-{VERSION}.tgz'
def prepare():
 local=R/'work'
 local.mkdir(exist_ok=True)
 explicit=os.environ.get('ESBUILD')
 win=os.name=='nt' and platform.machine().upper() in ('X86_64','AMD64')
 if explicit or not win:
  prog=explicit or shutil.which('esbuild')
  if not prog:raise SystemExit('Set ESBUILD to a local esbuild binary, version '+VERSION+'.')
 else:
  path=local/'esbuild.exe'
  if not path.exists():
   print('Fetching the pinned Windows x64 compiler from npm...',flush=True)
   pkg=urllib.request.urlopen(URL,timeout=80).read()
   if hashlib.sha256(pkg).hexdigest()!=BUNDLE:raise ValueError('Package checksum mismatch')
   with tarfile.open(fileobj=io.BytesIO(pkg),mode='r:gz') as payload:
    exe=payload.extractfile('package/esbuild.exe').read()
   if hashlib.sha256(exe).hexdigest()!=SHA:raise ValueError('Compiler checksum mismatch')
   with path.open('xb') as f:f.write(exe)
  if hashlib.sha256(path.read_bytes()).hexdigest()!=SHA:raise SystemExit('Unexpected compiler at '+str(path))
  prog=path
 actual=subprocess.check_output([prog,'--version'],text=True).strip()
 if actual!=VERSION:print('Local compiler override:',actual,'(production used '+VERSION+')')
 print('esbuild',actual,prog)
 print('Build: python tools/build.py')
if __name__=='__main__':prepare()
