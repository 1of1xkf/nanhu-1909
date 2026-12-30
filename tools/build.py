"""Bundle once for file:// or any static server. No runtime installation."""
import subprocess,os,shutil,sys,pathlib,json,tempfile
from pathlib import Path
R=Path(__file__).resolve().parents[1]
def esbuild():
 local=R/'work'/('esbuild.exe' if os.name=='nt' else 'esbuild')
 exe=os.environ.get('ESBUILD') or (str(local) if local.is_file() else shutil.which('esbuild'))
 if not exe:raise RuntimeError('请先运行 python tools/setup.py 或设置 ESBUILD')
 return str(Path(exe).resolve())
def compile(entry='src/main.js',out='assets/nanhu.js',root=R,cli=False):
 flags=['--platform=node','--format=esm'] if cli else ['--target=es2021','--format=iife','--minify','--legal-comments=inline']
 cmd=[esbuild(),entry,'--bundle','--charset=utf8','--loader:.glsl=text',*flags,'--outfile='+out]
 if not cli and Path(entry).name=='main.js' and (root/'src/yardWorker.js').is_file():
  # A small inline worker. The multi-MB packed surfaces are posted once by
  # the main bundle and never appear a second time in the generated code.
  (root/'work').mkdir(exist_ok=True)
  with tempfile.TemporaryDirectory(dir=root/'work',prefix='yard-build-') as d:
   worker=subprocess.check_output([esbuild(),'src/yardWorker.js','--bundle','--charset=utf8',*flags],cwd=root)
   injection=Path(d)/'worker.js'
   injection.write_text('export const NHYardWorker='+json.dumps(worker.decode('utf8'),ensure_ascii=False),encoding='utf8')
   subprocess.run(cmd+['--inject:'+str(injection)],cwd=root,check=True)
 else:
  subprocess.run(cmd,cwd=root,check=True)
def run_node(root,entry,args=(),log=None):
 out='work/'+Path(entry).stem+'.mjs'
 compile(entry,out,root,True)
 command=['node',out,*args]
 if not log:return subprocess.run(command,cwd=root,check=True)
 with Path(log).open('wb') as f:
  return subprocess.run(command,cwd=root,stdout=f,stderr=subprocess.STDOUT,check=True)
if __name__=='__main__':compile(*sys.argv[1:])
