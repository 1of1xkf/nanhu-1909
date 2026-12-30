"""Stage a model upgrade without touching the live game or original project."""
from __future__ import annotations
import sys,os,json,time,tempfile,hashlib,re,shutil,argparse,subprocess
from pathlib import Path
from import_world import digest,unpack,check,rebuild
import build
R=Path(__file__).resolve().parents[1]
B=R/'建模基线'
W=R/'work'
portable=['cover.jpg','wind.svg','student.js','heroSkin.js','heroHair.js','heroWear.js','interface.css','foley.js']
metadata=['mesh','views','inst','nav','paths','roads']
def data(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,value):p.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def prepare(tag,source=None):
 if not re.fullmatch(r'V[0-9]+[a-zA-Z0-9]*',tag):raise ValueError('版本名示例 V58')
 d=B/tag
 W.mkdir(exist_ok=True);B.mkdir(exist_ok=True)
 if source:
  src=Path(source).resolve()
  if not src.is_file() or src.suffix.lower()!='.zip':raise ValueError('需要可编辑工程 ZIP')
  local=B/src.name
  if not local.exists():
   tmp=local.with_suffix('.zip.copying')
   if tmp.exists():raise FileExistsError(tmp)
   shutil.copyfile(src,tmp)
   if digest(src)!=digest(tmp):raise RuntimeError('复制时上游 ZIP 有变化')
   tmp.rename(local)
  if digest(src)!=digest(local):raise RuntimeError('存档有变动，请另取版本名和压缩包文件名')
  if not d.exists():
   n=unpack(local,d)
   save(B/(tag+'.json'),dict(package=local.name,sha256=digest(local),fileCount=n,archiveBytes=local.stat().st_size))
  if data(B/(tag+'.json'))['sha256']!=digest(local):raise RuntimeError('目标版本号已经用于其他归档')
 record=data(B/(tag+'.json'))
 if digest(B/record['package'])!=record['sha256']:raise RuntimeError('本地基线校验失败')
 if not (d/'web-check.json').is_file() or len(data(d/'web-check.json'))<5:
  check(d)
  rebuild(d)
 steps=data(d/'web-check.json')
 if len(steps)!=5 or any(r['exitCode'] for r in steps):raise RuntimeError('基线网站未通过离线验证')
 parity=data(W/('rebuild-'+tag+'-parity.log'))
 if not parity.get('byteExactOnGrid'):raise RuntimeError('基线网站几何对照未通过')
 return dict(tag=tag,**record,webCheck=steps,parity=parity)
def copy(src,dst):
 dst.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(src,dst)
def tracked():
 return [p for p in (R/'src').glob('*') if not p.name.startswith(('data_world','data_walk'))]+[R/'tools'/n for n in ['footpaths.js','sync.py','build.py']]+[R/'index.html',*(R/'assets'/n for n in portable)]
def inputs():return {p.relative_to(R).as_posix():digest(p) for p in tracked() if p.is_file()}
def snapshot(folder,version):
 save(folder/'campus.current.json',version)
 (folder/'work').mkdir(parents=True)
 sources=inputs()
 for link in sources:copy(R/link,folder/link)
 for p in (R/'tests').glob('*.js'):copy(p,folder/'tests'/p.name)
 for p in (R/'tests/fixtures').glob('*.gz'):copy(p,folder/'tests/fixtures'/p.name)
 env=dict(os.environ,NANHU_SOURCE=str(B/version['tag']),PYTHONDONTWRITEBYTECODE='1',PYTHONUTF8='1')
 subprocess.run([sys.executable,'tools/sync.py'],cwd=folder,env=env,check=True)
 build.run_node(folder,'tools/footpaths.js',log=folder/'work/footpaths.log')
 build.compile(root=folder)
 save(folder/'work/inputs.json',sources)
def checks(folder):
 for name,args in [('roads',[]),('core',[]),('interiors',['--quiet','--skip']),('interiors',['--quiet','--skip','--pov']),('upgrade',[]),('interiors',['--skip','--crossing'])]:
  log=folder/'work'/(name+('-first' if '--pov' in args else '-crossing' if '--crossing' in args else '')+'.log')
  print('Regression',name,*args,'->',log,flush=True)
  build.run_node(folder,'tests/'+name+'.js',args,log)
 from browser import open_game
 with open_game(entry=str(folder/'index.html'),query='qa&manual&start=0',width=1280,height=720) as p:
  result=p.evaluate("""()=>{
   const checks=[]
   for(let i=0;i<spots.length;i++){
    game.enter(i)
    for(let k=0;k<17;k++)s.tick(1/60,keysOff)
    game.render(0,keysOff,false)
    let a=s.focus
    checks.push([i,spots[i].name,Number.isFinite(a.x+a.y+a.z+s.cam.frame.fov),e.r.getContext().getError(),cast.count])
   }
   return checks
  }""")
  if p.errors or any(o[3] or not o[2] for o in result):raise RuntimeError((result,p.errors))
 save(folder/'work/browser-ok.json',result)
def outputs(d):
 paths=list((d/'campus').rglob('*')) + [p for p in (d/'assets').glob('*') if p.name not in portable]
 paths += [d/('work/'+m+'.json') for m in metadata]
 paths += [d/p for p in ['campus.current.json','campus.lock.json','src/data_world.js','src/data_walk.js']]
 return {p.relative_to(d).as_posix():digest(p) for p in paths if p.is_file()}
def install(d):
 record=data(d/'work/approved.json')
 status=outputs(d)
 if status!=record or data(d/'work/inputs.json')!=inputs():raise RuntimeError('源代码或暂存文件有变动，请重新验证')
 backup=Path(tempfile.mkdtemp(prefix='previous-',dir=W))
 changed=[]
 for file,sha in status.items():
  dest=R/file
  if dest.exists():
   if digest(dest)==sha:continue
   copy(dest,backup/file)
  changed.append(file)
 save(backup/'files.json',changed)
 print('Backed up',len(changed),'changes in',backup,flush=True)
 done=[]
 try:
  for file in sorted(changed,key=lambda n: n in ['assets/nanhu.js','campus.current.json']):
   to=R/file
   temp=to.with_name(to.name+'.stage')
   if temp.exists():raise FileExistsError(temp)
   copy(d/file,temp)
   if digest(temp)!=status[file]:raise RuntimeError(file)
   temp.replace(to)
   done.append(file)
 except BaseException:
  for file in reversed(done):
   if (backup/file).is_file():copy(backup/file,R/file)
   elif (R/file).is_file() and digest(R/file)==status[file]:(R/file).unlink()
  raise
 print('Active game',data(R/'campus.current.json')['tag'],flush=True)
def main():
 a=argparse.ArgumentParser(description=__doc__)
 a.add_argument('tag',help='例如 V58')
 a.add_argument('--zip',help='原始可编辑工程 ZIP，只读')
 a.add_argument('--install',action='store_true',help='回归通过后启用新资源并备份旧版')
 a.add_argument('--resume',type=Path,help='继续验证已建立的暂存副本')
 a.add_argument('--stage-only',action='store_true',help='只编译候选版，保留当前版本')
 args=a.parse_args()
 v=prepare(args.tag,args.zip)
 if args.resume:
  d=args.resume.resolve()
  if not d.is_relative_to(W.resolve()) or data(d/'campus.current.json')['sha256']!=v['sha256']:raise ValueError(d)
  if data(d/'work/inputs.json')!=inputs():raise RuntimeError('代码已更改，请重新暂存')
 else:
  d=Path(tempfile.mkdtemp(prefix='stage-'+args.tag+'-',dir=W))
  print('Staging',d,flush=True)
  snapshot(d,v)
 print('Open preview',d/'index.html',flush=True)
 if args.stage_only:return
 checks(d)
 save(d/'work/approved.json',outputs(d))
 if args.install:install(d)
if __name__=='__main__':main()
