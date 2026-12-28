"""Verify the pinned search branch. Publish frequent indexes on Pages."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys

public = Path(sys.argv[1])
plan = json.loads((public / 'query.json').read_bytes())
pin = plan['sha']
if not re.fullmatch('[a-f0-9]{40}', pin):
    raise ValueError('Invalid filter revision')
target = public / 'query'
target.mkdir(exist_ok=True)
seen = set()
length = dict(phy=3652, phys=347, records=1, positives=1)
for kind, files in plan['files'].items():
    frame = 0
    for i, n, name, size, digest in files:
        if (i != frame or n < 1 or name in seen or
                not re.fullmatch(r'[a-z]+-\d+\.bin', name)):
            raise ValueError(name)
        data = subprocess.check_output(['git', 'show', pin + ':' + name])
        if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
            raise ValueError('Corrupt filter file ' + name)
        if kind in plan['local']:
            (target / name).write_bytes(data)
        seen.add(name)
        frame += n
    if frame != length.get(kind, 2676):
        raise ValueError('Incorrect number of frames for ' + kind)
total = sum(p.stat().st_size for p in public.rglob('*') if p.is_file())
if total >= 985000000:
    raise ValueError('Pages size limit')
print('Verified', len(seen), 'files at', pin, 'site bytes', total)
