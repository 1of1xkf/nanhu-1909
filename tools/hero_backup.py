"""Seal a read-only pre-upgrade snapshot. Run only with the saved baseline in work/hero1909/original."""
from pathlib import Path
import hashlib,json,os,zipfile
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'work/hero1909/original'
NAME='南湖1909_主角升级前原版'
RELEASE=ROOT/'交付/写实主角升级'
EXPECTED='ce9310d1e3f29f430276501f2d5fbcaec8296056afaeaaf8ca7afc30e9cb3670'
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def seal():
 if not BASE.is_dir() or sha(BASE/'assets/nanhu.js')!=EXPECTED:raise ValueError('Missing original build')
 RELEASE.mkdir(parents=True,exist_ok=True)
 tmp=RELEASE/(NAME+'.tmp');dest=tmp.with_suffix('.zip')
 if dest.exists():raise FileExistsError(dest)
 paths={p.relative_to(BASE).as_posix():p for p in BASE.rglob('*') if p.is_file()}
 assert not any(not p.resolve().is_relative_to(BASE.resolve()) for p in paths.values())
 files=len(paths);size=sum(p.stat().st_size for p in paths.values())
 assert 'index.html' in paths and 'src/main.js' in paths and 'assets/heroSkin.js' not in paths
 # Supplement the frozen tree with the build utility and unmodified V59
 # terrain and route metadata. No web game file is overwritten.
 extra=['work/esbuild.exe']+['work/'+n+'.json' for n in ['mesh','views','inst','nav','paths','roads']]
 extra += [p.relative_to(ROOT).as_posix() for p in (ROOT/'work/sound').glob('music-*.wav')]
 for n in extra:paths.setdefault(n,ROOT/n)
 manifest={k:sha(p) for k,p in sorted(paths.items())}
 src=''.join(f'{v}  {k}\n' for k,v in manifest.items()).encode('utf8')
 with zipfile.ZipFile(tmp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
  for name in manifest:z.write(paths[name],NAME+'/'+name)
  z.writestr(NAME+'/SHA256SUMS.txt',src)
 with zipfile.ZipFile(tmp,'r') as z:
  assert len(z.namelist())==len(manifest)+1 and z.read(NAME+'/SHA256SUMS.txt')==src
  for name,h in manifest.items():
   with z.open(NAME+'/'+name)as f:assert hashlib.file_digest(f,'sha256').hexdigest()==h
 os.replace(tmp,dest)
 info=dict(filename=dest.name,fileCount=len(manifest)+1,originalCount=files,originalBytes=size,sha256=sha(dest),build=EXPECTED,archiveBytes=dest.stat().st_size,crc=True,sourcesMatch=True)
 p=ROOT/'work/hero1909/pack/archive-backup.json'
 p.parent.mkdir(exist_ok=True,parents=True)
 p.write_text(json.dumps(info,ensure_ascii=False,indent=1),encoding='utf8')
 print(info)
if __name__=='__main__':seal()
