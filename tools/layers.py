"""Iterate over v1.0.0 TSV projection groups with v1.1.0 section and pair data.
Python 3.10+, standard library only. The first argument is an extracted
v1.0.0 core directory or the original toric-cy-fibrations-v1.0.0.zip.
Usage: python layers.py archive supplement-v1.1.0.zip P13_K4658
"""
import argparse
import csv
import gzip
import hashlib
import io
import itertools
import json
import re
import struct
from contextlib import ExitStack
from pathlib import Path
from zipfile import ZipFile


def checked(data, sha):
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError('Digest mismatch')
    return data


def projections(body, extra):
    f = csv.DictReader(io.StringIO(gzip.decompress(body).decode()), delimiter='\t')
    for i, row in enumerate(f):
        for key in row:
            val = row[key]
            if key == 'gauge_algebra':
                row[key] = None if val == '.' else val
            else:
                row[key] = json.loads(val) if val.startswith('[') else int(val)
        flag = extra[8+i]
        row['multisection_index'] = flag & 7
        row['section'] = (flag & 7) == 1
        row['obstruction'] = ('none','dual_edge','singular_base','both')[flag >> 3]
        if bool(row['flat']) != (flag < 8):
            raise ValueError('Inconsistent flatness')
        yield row


def records(core, supplement, h=None, slot=None):
    with ExitStack() as stack:
        store = Path(core)
        read = (lambda name: (store/name).read_bytes()) if store.is_dir() else stack.enter_context(ZipFile(core)).read
        added = stack.enter_context(ZipFile(supplement))
        layers = {r[0]: r[1:] for r in json.loads(added.read('data/layers.json'))}
        for s in json.loads(read('manifest.json'))['shards']:
            if h is not None and h != s['h'] or slot is not None and not s['first'] <= slot <= s['last']:
                continue
            name = Path(s['path']).name.split('.')[0]+'.bin'
            sha, size, total = layers[name]
            t = gzip.decompress(checked(added.read('data/layers/'+name), sha))
            if len(t) != total or struct.unpack_from('<4sI', t) != (b'KSL1',s['rows']):
                raise ValueError('Header mismatch')
            body = checked(read(s['path']), s['sha256'])
            offset, seen = 8+s['rows'], 0
            for k, g in itertools.groupby(projections(body, t), lambda r:r['slot']):
                rows = list(g)
                seen += len(rows)
                pairs = []
                for a,b in itertools.combinations(rows,2):
                    flag, = struct.unpack_from('<H', t, offset)
                    offset += 2
                    if slot is not None and slot != k:
                        continue
                    code, width = flag & 7, flag >> 3
                    if (code == 0) != any(b['q'] in sig for sig in a['signatures_with_q']):
                        raise ValueError('Reduced-signature mismatch')
                    pairs.append(dict(q_i=a['q'], q_j=b['q'], common_CY=code<4, full_FRST=code<2,
                                      reduced_FRST=code==0, polar_width=width or None))
                if slot is None or k == slot:
                    yield dict(id=f"P{s['h']}_K{k}", signature_scope='reduced_FRST',
                               projections=rows, pairs=pairs)
            if offset != total or seen != s['rows']:
                raise ValueError('Row count mismatch')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('core')
    p.add_argument('supplement')
    p.add_argument('polytope')
    args = p.parse_args()
    m = re.fullmatch(r'P(\d+)_K(\d+)', args.polytope)
    if not m:
        p.error('Use a polytope ID such as P13_K4658')
    r = next(records(args.core, args.supplement, int(m[1]), int(m[2])), None)
    if r is None:
        p.error('No realizable projection at this ID')
    print(json.dumps(r, indent=2))

