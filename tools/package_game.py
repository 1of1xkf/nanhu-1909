"""Build a portable distribution from the validated game folder.
Use allow-listed files only. Never include a developer's scratch folder or the original model workspace.
"""
from pathlib import Path
import hashlib,json,zipfile,argparse,os,tempfile
R=Path(__file__).resolve().parents[1]
out=R/'交付/写实主角升级'
stageRoot=R/'work/hero1909/pack'
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def collect(source):
 current=json.loads((R/'campus.current.json').read_bytes())
 tag=current['tag']
 assets=json.loads((R/'assets/manifest.js').read_text(encoding='utf8').split('=',1)[1].strip().strip(';'))
 selected=['index.html','一键启动.cmd','操作说明.md','素材与署名.md','交付/博学楼/楼层导览.html']
 portable=['cover.jpg','wind.svg','student.js','heroSkin.js','heroHair.js','heroWear.js','interface.css','foley.js','nanhu.js','manifest.js','water.js','THREE-LICENSE.txt','favicon.png','arrive.jpg','资料与署名.txt','地理数据.zip','outer-data.zip']
 selected+=['assets/'+k for k in portable]+['assets/'+p['id']+'.js' for p in assets]
 if source:
  selected+=['campus.current.json','campus.lock.json','开发说明.md','写实主角开发说明.md','baseline.html','work/esbuild.exe']
  selected+=['work/'+k+'.json' for k in ['mesh','views','inst','nav','paths','roads']]
  selected += [p.relative_to(R).as_posix() for p in (R/'work/sound').glob('music-*.wav')]
  for k in ['tools','tests','src','campus','models/human','models/hero']:
   for p in (R/k).rglob('*'):
    if p.is_file() and not any(a.startswith('.') or a=='__pycache__' for a in p.relative_to(R).parts):
     if p.suffix.lower() not in ('.log','.tmp','.pyc','.dat'):selected.append(p.relative_to(R).as_posix())
 items=sorted(set(selected))
 for a in items:
  p=R/a
  if not p.is_file() or not p.resolve().is_relative_to(R):raise ValueError(a)
 return items
def create(source=False,extract=False,landmarks=False):
 destination=(R/'交付/校园实景优化') if landmarks else out
 staging=(R/'work/landmarks-1909/pack') if landmarks else stageRoot
 destination.mkdir(exist_ok=True,parents=True)
 staging.mkdir(exist_ok=True,parents=True)
 kind='游戏源码' if source else '免安装版'
 title='南湖1909_实景精修版' if landmarks else '南湖1909_写实主角版'
 folder=title+'_'+kind if source else title
 items=collect(source)
 final=destination/(title+'_'+kind+'.zip')
 tmp=final.with_suffix('.tmp')
 verified={name:digest(R/name) for name in items}
 manifest='\n'.join(h+'  '+a for a,h in verified.items())+'\n'
 with zipfile.ZipFile(tmp,'w',allowZip64=True,compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
  for a in items:
   large=a.endswith(('.zip','.png','.jpg','.gz','.webp'))
   z.write(R/a,folder+'/'+a,compress_type=zipfile.ZIP_STORED if large else zipfile.ZIP_DEFLATED)
  z.writestr(folder+'/SHA256SUMS.txt',manifest.encode('utf8'))
 # Reading the entire stream invokes the ZIP CRC check and also compares to
 # the files on disk at the instant the package was made.
 stage=Path(tempfile.mkdtemp(dir=staging,prefix=kind+'-'+verified['assets/nanhu.js'][:10]+'-')) if extract else None
 with zipfile.ZipFile(tmp,'r') as z:
  assert len(z.namelist())==len(items)+1
  assert z.read(folder+'/SHA256SUMS.txt')==manifest.encode('utf8')
  for a,sha in verified.items():
   name=folder+'/'+a
   with z.open(name) as f:
    if hashlib.file_digest(f,'sha256').hexdigest()!=sha:raise RuntimeError(name)
   if extract:
    dest=(stage/name).resolve()
    if not dest.is_relative_to(stage.resolve()) or dest.exists():raise FileExistsError(dest)
    z.extract(name,stage)
  if extract:
   (stage/folder/'SHA256SUMS.txt').write_text(manifest,encoding='utf8',newline='\n')
 os.replace(tmp,final)
 result=dict(filename=final.name,sha256=digest(final),fileCount=len(items)+1,archiveBytes=final.stat().st_size,crc=True,sourcesMatch=True,build=verified['assets/nanhu.js'],expandedBytes=sum((R/f).stat().st_size for f in items)+len(manifest.encode('utf8')))
 if extract:result['staged']=(stage/folder).relative_to(R).as_posix()
 (staging/('archive-source.json' if source else 'archive-game.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
 print(result,flush=True)
if __name__=='__main__':
 a=argparse.ArgumentParser(description=__doc__)
 a.add_argument('--source',action='store_true')
 a.add_argument('--landmarks',action='store_true',help='Write the site update in 交付/校园实景优化 and leave earlier releases untouched.')
 a.add_argument('--extract',action='store_true',help='Extract into a new staging folder under work to verify a clean launch.')
 arg=a.parse_args()
 create(arg.source,arg.extract,arg.landmarks)
