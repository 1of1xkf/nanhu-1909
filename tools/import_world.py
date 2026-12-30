"""Create a versioned, standalone, hash-checked campus source. No write to the modeler's workspace."""
from pathlib import Path
import sys,os,hashlib,json,shutil,zipfile,subprocess,time
R=Path(__file__).resolve().parents[1]
def digest(f):
 with f.open('rb') as src:return hashlib.file_digest(src,'sha256').hexdigest()
def check(folder):
 items={}
 for row in (folder/'SHA256SUMS.txt').read_text(encoding='utf-8-sig').splitlines():
  sha,k=row.split('  ',1)
  file=(folder/k).resolve()
  if not file.is_relative_to(folder) or digest(file)!=sha:raise RuntimeError('Hash mismatch '+k)
  items[k]=sha
 return len(items)
def unpack(pack,folder):
 folder.mkdir(exist_ok=False,parents=True)
 with zipfile.ZipFile(pack,'r') as z:
  for info in z.infolist():
   dst=(folder/info.filename).resolve()
   if not dst.is_relative_to(folder) or (info.external_attr>>16)&0o170000==0o120000:raise ValueError(info.filename)
   z.extract(info,folder)
 n=check(folder);print('Verified files via SHA256SUMS:',n)
 return n
def rebuild(folder,steps=None):
 env=dict(os.environ,PYTHONUTF8='1',PYTHONPATH=str(R/'work/libs'),PYTHONDONTWRITEBYTECODE='1',NANHU_WEB='成果/网页漫游',TEMP=str(R/'work'),TMP=str(R/'work'))
 if not os.getenv('ESBUILD') and (R/'work/esbuild.exe').exists():env['ESBUILD']=str(R/'work/esbuild.exe')
 results=[]
 for step in steps or ['web/export.py','web/assemble.py','web/visit.py','web/parity.py','art/test_focus.py entry']:
  t=time.perf_counter()
  print('Starting',step,flush=True)
  log=R/'work'/('rebuild-'+folder.name+'-'+Path(step).stem+'.log')
  with log.open('wb') as o:
   p=subprocess.run([sys.executable,'-u',*step.split()],cwd=folder,env=env,stdout=o,stderr=o)
  print(log.read_text(encoding='utf-8',errors='replace')[-900:],flush=True)
  if p.returncode:raise RuntimeError(step+' failed. See '+str(log))
  results.append(dict(step=step,seconds=round(time.perf_counter()-t,2),exitCode=0))
  (folder/'web-check.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
 src=Path(sys.argv[1]).resolve()
 tag=sys.argv[2] if len(sys.argv)>2 else 'V57'
 assert tag.isalnum() and src.is_file()
 dest=R/'建模基线'/tag
 dest.parent.mkdir(exist_ok=True)
 pack=dest.parent/src.name
 if not pack.exists():shutil.copyfile(src,pack)
 assert digest(src)==digest(pack)
 n=unpack(pack,dest) if not dest.exists() else check(dest)
 (dest.parent/(tag+'.json')).write_text(json.dumps(dict(package=pack.name,sha256=digest(pack),fileCount=n,archiveBytes=pack.stat().st_size),ensure_ascii=False,indent=2),encoding='utf8')
 rebuild(dest)
