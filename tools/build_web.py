"""Build the public chunked web version, without deployment or a GitHub login.
Run python tools/build.py first, then python tools/build_web.py.
"""
from pathlib import Path
import argparse, sys, json, os, re, shutil, hashlib, base64, struct, tempfile, subprocess
R=Path(__file__).resolve().parents[1]
L=R/'tools/web'
sys.path.insert(0,str(R/'tools'))
import build, package_game
def j(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
def text(f):return Path(f).read_text(encoding='utf8')
def put(f,s):
 f.parent.mkdir(exist_ok=True,parents=True)
 f.write_text(s,encoding='utf8',newline='\n')
def sha(b):return hashlib.sha256(b).hexdigest()
def webObject(obj):
 arr=bytearray()
 def collect(v):
  if isinstance(v,dict):return {k:collect(w) for k,w in v.items()}
  if isinstance(v,list):return [collect(x) for x in v]
  if isinstance(v,str) and len(v)>=400:
   b=base64.b64decode(v,validate=True)
   start=len(arr)
   arr.extend(b)
   return {'$bytes':[start,len(arr)]}
  return v
 obj2=collect(obj)
 def unpack(v):
  if isinstance(v,dict) and '$bytes'in v:
   a,b=v['$bytes']
   return base64.b64encode(arr[a:b]).decode()
  if isinstance(v,dict):return {k:unpack(w) for k,w in v.items()}
  if isinstance(v,list):return [unpack(w) for w in v]
  return v
 assert unpack(obj2)==obj
 h=j(obj2).encode()
 return struct.pack('<I',len(h))+h+arr

def readjs(name):return json.loads(text(R/'assets'/(name+'.js')).split('=',1)[1].strip().rstrip(';'))
def replace(s,old,new):
 if s.count(old)!=1:raise Exception([old,s.count(old)])
 return s.replace(old,new)
def cut(s,first,end,replacement):
 a=s.index(first);b=s.index(end,a);return s[:a]+replacement+s[b:]
def buildgame(stage,out):
 assets=out/'assets';assets.mkdir(exist_ok=True,parents=True)
 allowed=set(package_game.collect(False))
 offline_hash=sha((R/'assets/nanhu.js').read_bytes())
 for sub in ['src','campus']:shutil.copytree(R/sub,stage/sub)
 # Verify the exact source used for the local production game before patching I/O.
 build.compile(out='baseline.js',root=stage)
 baseline=sha((stage/'baseline.js').read_bytes())
 print('Rebuilt original',baseline,flush=True)
 if baseline!=offline_hash:raise RuntimeError('Run python tools/build.py to update the local game first')
 for x in ['wind.svg','cover.jpg','arrive.jpg','favicon.png','THREE-LICENSE.txt','资料与署名.txt','地理数据.zip','outer-data.zip']:
  assert 'assets/'+x in allowed
  shutil.copyfile(R/'assets'/x,assets/x)
 guide='交付/博学楼/楼层导览.html'
 webguide='boxue/plan/guide.html'
 assert guide in allowed
 # The two levels below the web root match the offline relative links.
 put(out/webguide,text(R/guide).replace('打开本地游戏','打开游戏'))
 for x in ['素材与署名.md','操作说明.md']:
  put(out/x,text(R/x).replace(guide,webguide).replace('请把导览保留在原目录。',''))
 world=readjs('manifest')
 packs={}
 def split(name,b):
  rec=[]
  length=2*1024*1024
  for i in range(0,len(b),length):
   part=b[i:i+length];dig=sha(part)
   key=f'{name}-{i//length:02}-{dig[:12]}.bin'
   (assets/key).write_bytes(part)
   rec.append([key,len(part),dig])
  assert b==b''.join((assets/key).read_bytes() for key,n,h in rec)
  packs[name]=rec
 for f in world:
  assert 'assets/'+f['id']+'.js'in allowed
  b=base64.b64decode(readjs(f['id']),validate=True)
  split(f['id'],b);f['bytes']=len(b)
 for id in ['student','heroHair','heroSkin','heroWear','water','foley']:
  assert 'assets/'+id+'.js'in allowed
  split(id,webObject(readjs(id)))
 net=text(L/'net.template.js').replace('__PACKS__',j(packs)).replace('__WORLD__',j(world))
 put(stage/'src/net.js',net)
 p=stage/'campus/data.js'
 s=cut(text(p),'function readScript(id){','export function fromBase64','')
 s="import {getPart,prepare,ahead} from '../src/net.js'\n"+s
 s=replace(s,'export function fromBase64(src){','export function fromBase64(src){\n  if(src instanceof Uint8Array)return src')
 s=replace(s,'  for(const rec of files){','  const lite=small||!globalThis.WebGL2RenderingContext\n  prepare(lite)\n  for(const [i,rec] of files.entries()){\n    ahead(files,i,lite)')
 s=replace(s,'await readScript(rec.id)','await getPart(rec.id)')
 put(p,s)
 for name,sym in [('people','student'),('heroHair','heroHair'),('heroSkin','heroSkin'),('heroWear','heroWear'),('audio',None)]:
  p=stage/'src'/(name+'.js')
  s="import {pack} from './net.js'\n"+text(p)
  if name=='people':s=cut(s,'function studentPack(){','export async function loadPeople()',"""function studentPack(){return pack('student')}\n""")
  elif name=='audio':s=cut(s,'const script=(path,key)=>','export async function landscape()',"""const script=(path)=>pack(path.includes('water')?'water':'foley')\n""")
  else:
   a=s.index('await new Promise((resolve,reject)=>{');b=s.index('\n })',a)+4
   s=s[:a]+f"await pack('{sym}')"+s[b:]
  put(p,s)
 p=stage/'src/main.js';s="import {loaded} from './net.js'\n"+text(p)
 s=replace(s,"const qa=parameters.has('qa')","const qa=false")
 s=replace(s,"'请确认 index.html 和 assets 文件夹保存在同一目录。'","'请检查网络连接，使用新版浏览器重新载入。已缓存的资源会继续使用。'")
 s=replace(s,"const n=Math.floor(v*100)+'%'","const n=Math.max(parseInt($('loadingNum').textContent)||0,Math.floor(v*100))+'%'")
 s=replace(s,"  progress(.88,'整理校园道路与人流');","  loaded();progress(.88,'整理校园道路与人流');")
 put(p,s)
 p=stage/'src/menu.js';s=text(p)
 # A real file bypasses the cache-only home pages shipped before V59.2.
 # Select a named spot through the normal menu and leave the save alone
 # until the player chooses to travel. The offline game stays unchanged.
 s=replace(s,"  const zone=elem('','fitting')","""  this.haoxue=/\\/haoxue(?:\\.html)?$/.test(location.pathname)?spots.findIndex(p=>p.name==='好学楼'):-1
  const zone=elem('','fitting')""")
 s=replace(s,"   }else add('走进南湖',", """   }else if(this.haoxue>=0){
    add('前往好学楼',()=>x.begin(this.haoxue))
   }else add('走进南湖',""")
 s=replace(s,'<a href="assets/资料与署名.txt"','<a href="credits.html" target="_blank" rel="noopener">游戏署名 ↗</a>　<a href="assets/资料与署名.txt"')
 put(p,s)
 build.compile(out='web.js',root=stage)
 bundle=(stage/'web.js').read_bytes()
 jsname='nanhu-'+sha(bundle)[:12]+'.js'
 (assets/jsname).write_bytes(bundle)
 css=text(R/'assets/interface.css')+"""
#netStatus{display:block;margin-top:1.15em;font-size:max(12px,.88em);color:#fff5e4e8;font-variant-numeric:tabular-nums;letter-spacing:.04em;white-space:nowrap}
@media(max-height:500px){#netStatus{margin-top:.55em}}
"""
 put(assets/'interface.css',css)
 html=text(R/'index.html')
 html=replace(html,'<title>南湖 1909 · NANHU 1909</title>','''<title>南湖 1909 · 中国矿业大学南湖校园开放世界</title>
 <meta name="description" content="骑车穿过林荫道，沿着镜湖看晚霞，坐一班夜间校园小巴。无需登录，在浏览器中自由探索南湖校园。">
 <link rel="apple-touch-icon" href="assets/favicon.png">''')
 html=replace(html,'南湖校区游戏画面','南湖校园游戏画面')
 html=replace(html,'<span>南湖校区</span>','<span>南湖校园</span><span style="font:500 .88em Georgia,serif;letter-spacing:.06em">V59.2</span>')
 html=replace(html,'<meta charset="utf-8">','<meta charset="utf-8">\n <meta name="nanhu-web" content="'+jsname+'">')
 html=replace(html,'<div id="bar"><div></div></div>','''<div id="bar"><div></div></div>
     <span id="netStatus">首次加载建议使用 Wi-Fi</span>''')
 html=cut(html,' <script src="assets/manifest.js">','</body>',""" <script>
 if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
 }
 function loadFailed(){
  document.getElementById('why').textContent='游戏程序加载中断，请检查网络后重新载入。'
  document.getElementById('problem').showModal()
 }
 </script>
 <script src="assets/"""+jsname+"""" onerror="loadFailed()"></script>
 """)
 put(out/'index.html',html)
 put(out/'haoxue.html',html)
 shell=['./','assets/wind.svg','assets/cover.jpg','assets/interface.css','assets/favicon.png','assets/'+jsname]
 rev=sha((L/'sw.template.js').read_bytes()+b''.join((out/(x if x!='./' else 'index.html')).read_bytes() for x in shell))
 sw=text(L/'sw.template.js').replace('__SHELL__',j(shell)).replace('__REV__',rev[:16])
 put(out/'sw.js',sw)
 put(out/'操作说明.md',cut(text(out/'操作说明.md'),'解压整个文件夹。','第一次建议选','建议使用新版桌面 Edge 或 Chrome，并开启硬件加速和 WebGL 2。首次访问请保持网络畅通。也可在手机上横屏使用触屏操作。已加载资源会尽可能保留在当前浏览器中。\n\n'))
 licences=text(out/'素材与署名.md').replace('用户提供的','').replace('附带的社区底模及说明保留在源码包的 models/human 中。','').replace('原始 PNG 和各自的完整提示词随源码保存在 models/hero。','').replace('游戏与实机录制分开打包。','')
 put(out/'素材与署名.md',licences)
 import html as htmlutils
 def fmt(line):
  line=htmlutils.escape(line)
  line=re.sub(r'\[(.*?)\]\(([^)]+)\)',r'<a href="\2">\1</a>',line)
  if line.startswith('## '):return '<h2>'+line[3:]+'</h2>'
  if line.startswith('# '):return '<h1>'+line[2:]+'</h1>'
  return '<p>'+line.removeprefix('- ')+'</p>' if line else ''
 put(out/'credits.html','''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>南湖 1909 · 素材与署名</title><style>body{margin:0 auto;padding:4em 6vw;max-width:46em;background:#102423;color:#eee8da;font:17px/1.95 system-ui,sans-serif}h1,h2{font-family:serif;font-weight:500;line-height:1.5}h2{margin-top:1.8em}a{color:#ebcf99;text-underline-offset:.2em}p{overflow-wrap:anywhere}</style><a href="./">返回游戏</a>'''+''.join(map(fmt,licences.splitlines()))+'</html>')
 info=dict(local=baseline,web=sha(bundle),shell=shell,revision=rev,assets={id:sum(p[1] for p in v) for id,v in packs.items()},files={p.relative_to(out).as_posix():[p.stat().st_size,sha(p.read_bytes())] for p in sorted(out.rglob('*')) if p.is_file()})
 info['total']=sum(x[0]for x in info['files'].values())
 info['webBytes']=sum(info['assets'].values())
 info['liteBytes']=sum(n for k,n in info['assets'].items() if k!='radiance' and not k.startswith('finish_'))
 return info


def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--out',type=Path,default=R/'dist',help='New destination directory')
 out=parser.parse_args().out.resolve()
 if out.exists():raise SystemExit(f'{out} already exists. Use --out to select a new directory.')
 if (any(out.is_relative_to(R/k) for k in ['src','tools','assets','models','campus'])):
  raise SystemExit('Choose a destination outside the source and asset directories.')
 (R/'work').mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory(dir=R/'work',prefix='web-') as tmp:
  stage=Path(tmp)
  data=buildgame(stage,stage/'public')
  put(stage/'public/.nojekyll','')
  shutil.copytree(stage/'public',out)
 for rel,(_,digest) in data['files'].items():
  if sha((out/rel).read_bytes())!=digest: raise ValueError(rel)
 print('Web build',out,len(data['files']),'files',data['total'],'bytes')
 print('Web bundle SHA-256',data['web'])
if __name__=='__main__':main()
