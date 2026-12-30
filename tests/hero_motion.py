"""Rebuild animation checks into the motion workspace, never assets/nanhu.js.
Run from anywhere: python tests/hero_motion.py
Pass --original DIR to compare against a different unmodified project root.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work' / 'hero1909' / 'motion'
sys.path.insert(0, str(ROOT / 'tools'))
import build


def bundle(source: Path, name: str) -> Path:
    target = WORK / (name + '.mjs')
    build.compile(str(source), str(target), cli=True)
    return target


def run(path: Path, *args: str) -> dict:
    return json.loads(subprocess.check_output(['node', str(path), *args], cwd=ROOT))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--original', type=Path, default=WORK.parent / 'original')
    args = parser.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    before = args.original.resolve() / 'src'
    legacy = []
    old_probe = None
    if (before / 'rig.js').is_file():
        legacy = ['--baseline', str(bundle(before / 'rig.js', 'original_rig'))]
        test = (ROOT / 'tests/hero_motion.js').read_text(encoding='utf-8')
        source = WORK / 'original_motion.js'
        source.write_text(test.replace("from '../src/", "from '" + before.as_posix() + '/'), encoding='utf-8')
        old_probe = bundle(source, 'original_motion')
    else:
        print('Original source absent. NPC identity comparison and before metrics skipped.')
    npc = run(bundle(ROOT / 'tests/hero_motion_npc.js', 'npc'), *legacy)
    print('NPC', npc, flush=True)
    probe = bundle(ROOT / 'tests/hero_motion.js', 'metrics')
    simulation = bundle(ROOT / 'tests/hero_motion_world.js', 'world')
    result = {'npc': npc, 'before': {}, 'after': {}}
    for label, options in [('male', []), ('female', ['--female'])]:
        if old_probe:
            result['before'][label] = run(old_probe, '--report', *options)
        current = run(probe, *options)
        for row in current['gait']:
            print(label, row['kind'], 'slip p95', row['slip'][2], 'elbow p95', row['elbow'][2])
        current['campus'] = run(simulation, *options)['summary']
        for scene in current['campus']:
            print(label, scene['kind'], 'frames', scene['frames'], 'peak m/frame', max(scene['max'].values()))
        result['after'][label] = current
    output = WORK / 'motion_report.json'
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print('Saved', output)


if __name__ == '__main__':
    main()

