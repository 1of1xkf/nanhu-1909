"""Save labelled WebGL contact sheets from an isolated build of the game."""
import base64
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work/hero1909/motion'
sys.path[:0] = [str(ROOT / 'tools'), str(ROOT / 'work/libs')]
import build
from browser import open_game


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    src = (ROOT / 'index.html').read_text(encoding='utf8')
    (WORK / 'sheets.html').write_text(
        src.replace('<head>', '<head><base href="../../../">')
        .replace('src="assets/nanhu.js"', 'src="work/hero1909/motion/sheets.js"'),
        encoding='utf8',
    )
    build.compile('src/main.js', str(WORK / 'sheets.js'))
    with open_game(entry=str(WORK / 'sheets.html'), query='qa&manual&start=5&q=1',
                   width=650, height=802) as page:
        page.add_script_tag(content=Path(__file__).with_suffix('.js').read_text(encoding='utf8'))
        for name in sys.argv[1:] or ['01', '02', '03', '04', '05']:
            item = page.evaluate('id=>motionSheet(id)', name)
            assert not page.errors and not any(r['gl'] for r in item['records']), page.errors
            out = WORK / ('motion_' + name)
            out.with_suffix('.jpg').write_bytes(base64.b64decode(item.pop('jpg')))
            out.with_suffix('.json').write_text(json.dumps(item, ensure_ascii=False, indent=2),
                                                encoding='utf8')
            print(out.name, item['title'], len(item['records']), flush=True)


if __name__ == '__main__':
    main()

