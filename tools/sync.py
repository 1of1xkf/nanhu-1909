"""Refresh the independent game from an exported NANHU world. The upstream tree is read-only."""
import json, pathlib, gzip,base64,struct,hashlib,shutil,sys,os,re
from pathlib import Path
R=Path(__file__).resolve().parents[1]
tag=json.loads((R/'campus.current.json').read_text(encoding='utf8'))['tag'] if (R/'campus.current.json').is_file() else 'V57'
BASE=Path(os.getenv('NANHU_SOURCE',str(R/'建模基线'/tag))).resolve()
A=R/'assets'
W=R/'campus'
T=R/'work'
S=BASE/'成果/网页漫游'
AS=S/'assets'
def raw(name):
 b=(AS/(name+'.js')).read_bytes().split(b'"')[1]
 p=gzip.decompress(base64.b64decode(b))
 h=struct.unpack_from('<I',p)[0]+4
 return json.loads(p[4:h]),p[h:]
def gen(name,o):
 (R/'src'/('data_'+name+'.js')).write_text('export default '+json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
def sync():
 if not S.is_dir() or (R.resolve()==BASE.resolve()):raise ValueError(str(S))
 for d in (A,W,W/'vendor',T,R/'src'):d.mkdir(exist_ok=True)
 files=json.loads((AS/'manifest.js').read_text().split('=',1)[1].strip().strip(';'))
 site,blob=raw('site')
 assert site['navigation']['version']==1
 geo=json.loads((BASE/'geo/campus.geojson').read_bytes())['features']
 upstream={}
 def take(src,dst):
  if not src.is_file():raise FileNotFoundError(src)
  key=src.relative_to(BASE).as_posix()
  upstream[key]=hashlib.sha256(src.read_bytes()).hexdigest()
  if not dst.exists() or upstream[key]!=hashlib.sha256(dst.read_bytes()).hexdigest():shutil.copyfile(src,dst)
 for f in files:
  assert re.fullmatch('[a-zA-Z0-9_]+',f['id'])
  name=f['id']+'.js'
  assert (AS/name).stat().st_size==f['bytes'],name
  take(AS/name,A/name)
 for name in ['water.js','manifest.js','THREE-LICENSE.txt','favicon.png','arrive.jpg']:
  if (AS/name).is_file():take(AS/name,A/name)
 for name in ['资料与署名.txt','地理数据.zip','outer-data.zip']:take(S/name,A/name)
 web=(BASE/'web').resolve()
 todo=list(web.glob('*.glsl'))+list((web/'vendor').glob('*.*'))+[(web/(n+'.js')) for n in 'engine data solar'.split()]
 done=set()
 while todo:
  f=todo.pop().resolve()
  if f in done:continue
  if not f.is_relative_to(web):raise ValueError('External path in renderer '+str(f))
  done.add(f)
  if f.suffix=='.js' and f.parent!=web/'vendor':
   for m in re.finditer(r"""(?:from|import)\s*['"](\.[^'"]+\.(?:js|glsl))['"]""",f.read_text(encoding='utf8')):
    todo.append(f.parent/m[1])
  take(f,W/f.relative_to(web))
 take(BASE/'navigation/nav.js',W/'nav.js')
 (R/'campus.lock.json').write_text(json.dumps(upstream,ensure_ascii=False,indent=2),encoding='utf8')
 # Meta files for local test and route authoring only.
 (T/'views.json').write_text(json.dumps(site['views'],ensure_ascii=False,indent=1),encoding='utf8')
 (T/'nav.json').write_text(json.dumps(site['navigation'],ensure_ascii=False,separators=(',',':')),encoding='utf8')
 inst={k:[list(row) for row in struct.iter_unpack('8f',blob[o:o+32*n])] for k,(o,n) in site['inst'].items()}
 (T/'inst.json').write_text(json.dumps(inst,ensure_ascii=False),encoding='utf8')
 table=[]
 for f in files:
  if f['id'].startswith('build_'):
   for g in raw(f['id'])[0]:table.append([g['module'],g['name'],g['detail'],g['kind'],g['t']//3,g['lo'],g['hi']])
 (T/'mesh.json').write_text(json.dumps(table,ensure_ascii=False),encoding='utf8')
 net={'roads':[],'map':[]}
 for f in geo:
  p=f['properties'];k=p['kind'];m=f['geometry'];q=m['coordinates']
  if k=='road' and m['type']=='LineString':
   net['roads'].append([p['id'],p.get('name',''),float(p.get('width',3)),p.get('highway',''),q,int(p.get('bridge')=='yes')])
  if k in ('track','pitch','water','river','plaza','building','boundary','parking'):
   polys=[q] if m['type']=='Polygon' else q if m['type']=='MultiPolygon' else []
   for poly in polys:net['map'].append([k,p.get('name',''),poly,p['id']])
 (T/'paths.json').write_bytes((BASE/'navigation/routes.json').read_bytes())
 gen('world',net)
 (T/'roads.json').write_text(json.dumps(net,ensure_ascii=False),encoding='utf8')
 print('World',len(site['views']),'locations',len(table),'meshes',sum(r[4] for r in table),'triangles,',len(net['roads']),'roads',len(site['palette']),'materials')
 print('Imported',len(upstream),'files, verified source manifest.')
if __name__=='__main__':sync()
