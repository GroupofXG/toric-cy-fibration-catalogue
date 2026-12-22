"""Read a verified local catalogue. Python 3.10 or later, no dependencies."""
import argparse
import csv
import gzip
import hashlib
import itertools
import json
from pathlib import Path
import sys

FIELDS = 'h slot j q f sec flat rays winds masks rank torsion degree algebra t v hy'.split()

def groups(path, h=None):
    path = Path(path).resolve()
    manifest = json.loads(path.read_text(encoding='utf8'))
    if manifest['schema'] != 1:
        raise ValueError('Unsupported catalogue schema')
    for part in manifest['shards']:
        if h is not None and part['h'] != h:
            continue
        p = (path.parent / part['path']).resolve()
        if not p.is_relative_to(path.parent):
            raise ValueError('Expected a local, relative shard path')
        b = p.read_bytes()
        if len(b)!=part['bytes'] or hashlib.sha256(b).hexdigest()!=part['sha256']:
            raise ValueError(f'Checksum or size mismatch in {p.name}')
        lines = gzip.decompress(b).decode('ascii').splitlines()
        if len(lines)!=part['rows']:
            raise ValueError('Incomplete shard')
        rows = (dict(zip(FIELDS, line.split('\t'), strict=True)) for line in lines)
        for _, block in itertools.groupby(rows, lambda x:x['slot']):
            yield list(block)

def values(s):
    return set() if s=='.' else set(s.split(','))

def pairs(group):
    for a,b in itertools.combinations(group, 2):
        masks=values(a['masks']) & values(b['masks'])
        if masks:
            yield a,b,sorted(masks),sorted(values(a['winds']) & values(b['winds']))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('manifest')
    for name in ['h11','slot','fiber','rank','flat','section']:
        p.add_argument('--'+name,type=int)
    p.add_argument('--pairs',action='store_true')
    p.add_argument('--shared',action='store_true',help='Pairs sharing a K3 direction')
    args=p.parse_args()
    def match(r):
        return all(v is None or str(v)==r[k] for k,v in
                   [('f',args.fiber),('flat',args.flat),('rank',args.rank),('sec',args.section)])
    out=csv.writer(sys.stdout,lineterminator='\n')
    pair=args.pairs or args.shared
    out.writerow(['h','slot','q1','q2','masks','shared_winds'] if pair else FIELDS)
    for group in groups(args.manifest,args.h11):
        if args.slot is not None and int(group[0]['slot'])!=args.slot:
            continue
        if pair:
            for a,b,m,w in pairs(group):
                if not match(a):a,b=b,a
                if match(a) and (w or not args.shared):
                    out.writerow([a['h'],a['slot'],a['q'],b['q'],','.join(m),','.join(w)])
        else:
            out.writerows(r.values() for r in group if match(r))

if __name__=='__main__':
    main()
