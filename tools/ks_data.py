"""Read the v1.1.0 addendum by ID. Python 3.10+, no third-party packages.
python ks_data.py P13_K4658_q5
python ks_data.py P7_K5 --only candidates
python ks_data.py P13_K4658 --directory .   # manifest + the two relevant ZIPs
python ks_data.py P36_K209429 --only certificates
"""
import argparse
import gzip
import hashlib
import json
import lzma
from pathlib import Path
import re
import struct
import sys
import time
from urllib.request import Request, urlopen

URL = 'https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.1.0/'
REASONS = [None, 'none', 'dual_edge', 'singular_base', 'both']


def fetch(name, directory=None, offset=0, size=None, sha=None):
    if not re.fullmatch(r'[-a-zA-Z0-9_.]+', name):
        raise ValueError('Invalid asset name')
    if directory is not None:
        with (Path(directory)/name).open('rb') as f:
            f.seek(offset)
            b = f.read(size if size is not None else -1)
    else:
        headers = {'User-Agent': 'CY-fibrations/1.1', 'Accept-Encoding': 'identity'}
        if size is not None:
            headers['Range'] = f'bytes={offset}-{offset+size-1}'
        for trial in range(4):
            try:
                with urlopen(Request(URL+name, headers=headers), timeout=100) as res:
                    if size is not None and (res.status != 206 or
                        not res.headers.get('Content-Range','').startswith(headers['Range'].replace('=', ' ')+'/')):
                        raise ValueError('Byte ranges unavailable. Download this ZIP and the manifest, then use --directory.')
                    b = res.read()
                break
            except OSError:
                if trial == 3:
                    raise
                time.sleep(2**trial)
    if size is not None and len(b) != size or sha and hashlib.sha256(b).hexdigest() != sha:
        raise ValueError('Integrity check failed for '+name)
    return b


def u16(b, pos):
    return struct.unpack_from('<H', b, pos)[0]


def prefix(b, pos, n, fmt='H'):
    width = struct.calcsize('<'+fmt)
    return sum(x for x, in struct.iter_unpack('<'+fmt, memoryview(b)[pos:pos+n*width]))


def decode(payload, i, count, kind):
    b = lzma.decompress(payload)
    tag, n = struct.unpack_from('<4sI', b)
    if n != count or not 0 <= i < n:
        raise ValueError('Block size or slot mismatch')
    if tag == b'KSC1' and kind == 'candidates':
        m = u16(b, 8+2*n+2*i)
        start = 8+4*n+prefix(b, 8+2*n, i)
        rows = []
        for q, x in enumerate(b[start:start+m]):
            status = x >> 4
            rows.append(dict(q=q, F=1+(x & 15), realizable=status > 0,
                             flat=status == 1 if status else None, obstruction=REASONS[status]))
        return dict(h21=u16(b, 8+2*i), candidate_count=m, candidates=rows)
    if tag != b'KSG1' or kind != 'geometry':
        raise ValueError('Unrecognized block')
    nv = b[8+6*n+i]
    start = 8+12*n
    coords = start+4*sum(b[8+6*n:8+7*n])
    p = start+4*sum(b[8+6*n:8+6*n+i])
    overflow = coords+2*b.count(b'\x80', start, p)
    values = list(struct.unpack_from(f'<{4*nv}b', b, p))
    for j, x in enumerate(values):
        if x == -128:
            values[j] = struct.unpack_from('<h', b, overflow)[0]
            overflow += 2
    return dict(h21=u16(b, 8+4*n+2*i), source_row=prefix(b, 8, i+1, 'I'),
                n_facets=b[8+7*n+i], n_points=u16(b, 8+8*n+2*i),
                n_dual_points=u16(b, 8+10*n+2*i),
                vertices=[values[k:k+4] for k in range(0, len(values), 4)])


def lookup(key, only='both', directory=None, manifest=None):
    m = re.fullmatch(r'P([1-9]\d*)_K([1-9]\d*)(?:_q(\d+))?', key, re.I)
    if not m:
        raise ValueError('Expected Ph_Kk or Ph_Kk_qi')
    h, k = int(m[1]), int(m[2])
    if manifest is None:
        manifest = json.loads(fetch('ks-manifest.json', directory))
    result = dict(id=f'P{h}_K{k}', h11=h)
    for kind in (('geometry','candidates') if only == 'both' else (only,)):
        for asset in manifest['volumes']:
            if asset['kind'] != kind:
                continue
            for row in asset['blocks']:
                if row[0] != h:
                    continue
                if kind == 'certificates':
                    if row[1] == k:
                        return json.loads(gzip.decompress(fetch(asset['file'], directory, *row[-3:])))
                elif row[1] <= k < row[1]+row[2]:
                    data = decode(fetch(asset['file'], directory, *row[-3:]), k-row[1], row[2], kind)
                    if data['h21'] != result.get('h21', data['h21']):
                        raise ValueError('Inconsistent Hodge numbers')
                    result.update(data)
                    break
            else:
                continue
            break
        else:
            raise ValueError('No entry in '+kind+' for '+key)
    if m[3] is not None and 'candidates' in result:
        q = int(m[3])
        if q >= len(result['candidates']):
            raise ValueError('Unknown candidate q'+str(q))
        result['candidate'] = result.pop('candidates')[q]
    return result


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('id')
    p.add_argument('--only', choices=['both','geometry','candidates','certificates'], default='both')
    p.add_argument('--directory', type=Path, help='read ZIPs and ks-manifest.json from disk instead of GitHub')
    a = p.parse_args()
    if hasattr(sys, 'set_int_max_str_digits'):
        sys.set_int_max_str_digits(0)  # exact proof data may include long integer bit masks
    try:
        print(json.dumps(lookup(a.id, a.only, a.directory), indent=2))
    except (ValueError, OSError, KeyError, lzma.LZMAError) as e:
        p.exit(1, str(e)+'\n')
