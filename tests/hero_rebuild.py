"""Check a fresh source-package extraction. Never overwrite the live source tree.
Usage from development root: python tests/hero_rebuild.py [--rebake]
"""
from pathlib import Path
import hashlib,json,os,subprocess,sys,argparse,time
R=Path(__file__).resolve().parents[1]
W=R/'work/hero1909/pack'
def sha(file):
 with file.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(rebake):
 archive=json.loads((W/'archive-source.json').read_bytes())
 p=(R/archive['staged']).resolve()
 assert p.is_relative_to(W.resolve()) and p!=R and (p/'assets/nanhu.js').is_file()
 info={'entry':archive['staged'],'archive':archive['sha256'],'rows':[]}
 for line in (p/'SHA256SUMS.txt').read_text('utf-8').splitlines():
  digest,name=line.split('  ',1);a=(p/name).resolve()
  assert a.is_relative_to(p) and a.is_file() and sha(a)==digest,name
 info['fullManifest']=True
 tasks=[('build','nanhu',[])]
 if rebake:tasks.extend([('hero_hair','heroHair',[]),('hero_wear','heroWear',['--samples','64']),('hero_skin','heroSkin',[])])
 for tool,bundle,extra in tasks:
  target=p/('assets/'+bundle+'.js')
  ref=sha(target)
  begin=time.monotonic()
  # Node and Python dependencies are normal external tools. All project
  # assets and scripts are resolved inside the extracted source directory.
  env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','PYTHONUTF8':'1'}
  env.pop('ESBUILD',None)
  with (W/('recheck-'+tool+'.log')).open('wb')as out:
   proc=subprocess.run([sys.executable,'tools/'+tool+'.py',*extra],cwd=p,env=env,stdout=out,stderr=subprocess.STDOUT)
  actual=sha(target)
  row={'file':target.name,'exit':proc.returncode,'expected':ref,'sha256':actual,'identical':ref==actual,'seconds':round(time.monotonic()-begin,2)}
  info['rows'].append(row)
  (W/'rebuild.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
  print(row,flush=True)
  if proc.returncode or not row['identical']:raise ValueError('See recheck-'+tool+'.log and rebuild.json')
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--rebake',action='store_true')
 run(a.parse_args().rebake)
