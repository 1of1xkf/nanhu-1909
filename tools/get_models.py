"""Verify source files or fetch the three optional authoring files.

python tools/get_models.py --check-source
python tools/get_models.py --download
python tools/get_models.py --verify --dir editable
"""
from pathlib import Path
import argparse, hashlib, json, os, shutil, tempfile, urllib.request

ROOT=Path(__file__).resolve().parents[1]
BASE='https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/'
NAMES={'Nanhu-Campus-V59-Source.zip','Nanhu-Campus-V59.blend','Nanhu-Characters.blend'}

def sha(p):
    with p.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def check_source():
    rows=(ROOT/'SHA256SUMS.txt').read_text(encoding='utf-8-sig').splitlines()
    changes=[]
    for line in rows:
        expected, name=line.split('  ',1)
        path=(ROOT/name).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file() or sha(path)!=expected:
            changes.append(name)
    if changes:
        raise SystemExit('Changed or missing files:\n'+'\n'.join(changes))
    print('Verified',len(rows),'source files')

def verify(p,record):
    return p.is_file() and p.stat().st_size==record['bytes'] and sha(p)==record['sha256']

def models(folder,download):
    table=json.loads((ROOT/'MODELS.json').read_bytes())
    if set(table)!=NAMES:
        raise SystemExit('Unexpected model manifest')
    for name,record in table.items():
        dest=folder/name
        if dest.exists() or dest.is_symlink():
            if dest.is_symlink() or not verify(dest,record):
                raise SystemExit(f'Existing file differs, left untouched: {dest}')
            print('Verified',dest)
            continue
        if not download:
            raise SystemExit(f'Missing file: {dest}')
        folder.mkdir(parents=True,exist_ok=True)
        if shutil.disk_usage(folder).free < record['bytes']:
            raise SystemExit('Insufficient free space')
        request=urllib.request.Request(BASE+name,headers={'User-Agent':'Nanhu-1909-models'})
        print('Downloading',name,round(record['bytes']/1e6,1),'MB',flush=True)
        with tempfile.TemporaryDirectory(dir=folder,prefix='.nanhu-') as tmp:
            part=Path(tmp)/name
            total=0
            with urllib.request.urlopen(request,timeout=120) as response,part.open('xb') as dst:
                if not response.geturl().startswith('https://'):
                    raise SystemExit('An HTTPS connection is required')
                while block:=response.read(1024*1024):
                    total+=len(block)
                    if total>record['bytes']:
                        raise SystemExit('Incorrect response length')
                    dst.write(block)
            if not verify(part,record):
                raise SystemExit(f'Integrity check failed: {name}')
            if dest.exists() or dest.is_symlink():
                raise SystemExit(f'File appeared, left untouched: {dest}')
            part.rename(dest)
        print('Verified',dest,flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    op=p.add_mutually_exclusive_group(required=True)
    op.add_argument('--check-source',action='store_true',help='Check an unmodified source checkout')
    op.add_argument('--verify',action='store_true',help='Check previously downloaded models offline')
    op.add_argument('--download',action='store_true',help='Download and check only missing authoring files')
    p.add_argument('--dir',type=Path,default=ROOT/'editable')
    args=p.parse_args()
    if args.check_source:
        check_source()
    else:
        models(args.dir.resolve(),args.download)
