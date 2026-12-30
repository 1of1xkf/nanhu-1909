"""Run existing campus simulations with isolated outputs, including both indoor passes."""
from pathlib import Path
import subprocess, tempfile, shutil, sys, time, json
R=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(R/'tools'))
import build
S=R/'work/hero1909/regression'
S.mkdir(exist_ok=True,parents=True)
root=Path(tempfile.mkdtemp(dir=S,prefix='round-'))
(root/'work').mkdir()
for file in ['inst','nav','views','paths','roads']:
    shutil.copy2(R/f'work/{file}.json',root/'work')
shutil.copy2(R/'campus.current.json',root)
shutil.copytree(R/'tests/fixtures',root/'tests/fixtures')
cases='core camera seats roads kerb rack access field commuters bearings drive court social traffic route_full'.split()
cases+=['interiors --quiet','interiors --quiet --pov','interiors --quiet --crossing --skip','upgrade']
rows=[]
for case in sys.argv[1:] or cases:
    cmd,*args=case.split()
    test=R/'tests'/f'{cmd}.js'
    assert test.is_file() and test.resolve().parent==(R/'tests').resolve()
    prog=root/f'{cmd}.mjs'
    if not prog.exists():build.compile(str(test),str(prog),cli=True)
    log=root/(case.replace(' --','-')+'.log')
    start=time.monotonic()
    with log.open('wb') as stream:
        ret=subprocess.run(['node',str(prog),*args],cwd=root,stdout=stream,stderr=subprocess.STDOUT)
    logs=log.read_text('utf-8',errors='replace').strip().splitlines()
    row={'case':case,'seconds':round(time.monotonic()-start,2),'exit':ret.returncode,'log':log.name,'last':logs[-1][:560] if logs else ''}
    rows.append(row)
    (root/'results.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False),encoding='utf-8')
    print(root.name,cmd,' '.join(args),row['exit'],row['seconds'],row['last'][:100],flush=True)
print(root,flush=True)
raise SystemExit(int(any(row['exit'] for row in rows)))
