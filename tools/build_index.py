"""Build a local schema-2 index from sorted, tab-separated projection rows."""
import argparse
import collections
import csv
import gzip
import hashlib
import io
import itertools
import json
import math
from pathlib import Path

from catalogue import FIELDS, decode, signatures

HEADER = '\t'.join(FIELDS)


def validate(rows):
    if not rows or len({(r['h11'], r['slot'], r['h21'], r['empty_signature']) for r in rows}) != 1:
        raise ValueError('Inconsistent polytope')
    qs = [r['q'] for r in rows]
    if sorted(set(qs)) != qs or qs[0] < 0:
        raise ValueError('Labels must be distinct and sorted')
    for r in rows:
        if not 1 <= r['F'] <= 16 or any(r[k] not in [0,1] for k in ('flat','smooth_base','empty_signature')):
            raise ValueError('Invalid flag or fiber polygon')
        if bool(r['flat']) != (r['gauge_algebra'] is not None):
            raise ValueError('Gauge algebra coverage disagrees with flatness')
        if r['MW_rank'] not in range(7) or r['torsion'] not in [[],[2],[3],[2,2]]:
            raise ValueError('Invalid MW entry')
        u, v = r['projection_matrix']
        if len(u)!=4 or len(v)!=4 or math.gcd(*(u[i]*v[j]-u[j]*v[i] for i,j in itertools.combinations(range(4),2)))!=1:
            raise ValueError('Invalid projection matrix')
        rays = r['base_rays']
        if len(rays)!=r['n_rays'] or len(rays)<3 or any(math.gcd(x,y)!=1 for x,y in rays):
            raise ValueError('Invalid primitive rays')
        adjacent = list(zip(rays,rays[1:]+rays[:1]))
        det = [x*b-y*a for (x,y),(a,b) in adjacent]
        if min(det)<1 or sum(y<=0<b for (x,y),(a,b) in adjacent)!=1 or (max(det)==1)!=bool(r['smooth_base']):
            raise ValueError('Invalid fan or base flag')
        winds=set()
        for x,y in rays:
            if [-x,-y] in rays:
                w=tuple(y*a-x*b for a,b in zip(u,v))
                winds.add(max(w,tuple(-i for i in w)))
        if sorted(winds)!=sorted(map(tuple,r['k3_directions'])):
            raise ValueError('K3 covector mismatch')
        sets = r['signatures_with_q']
        if not sets or len({tuple(s) for s in sets}) != len(sets):
            raise ValueError('Missing or duplicate signatures')
        for s in sets:
            if s != sorted(set(s)) or r['q'] not in s or not set(s)<=set(qs):
                raise ValueError('Invalid label in signature')
    for s in signatures(rows):
        if any(list(s) not in r['signatures_with_q'] for r in rows if r['q'] in s):
            raise ValueError('Incomplete signature incidence')


def build(source, root, target=45000):
    root=Path(root)
    (root/'parts').mkdir(parents=True,exist_ok=True)
    counts=collections.Counter()
    totals=dict(polytopes=0,projections=0,flat=0,empty=0,singleton=0,multiple=0)
    parts=[]
    pending=[]
    indices=collections.Counter()
    def save():
        if not pending:
            return
        h=pending[0]['h11']
        name=f"parts/h{h:03}-{indices[h]:04}.tsv.gz"
        indices[h]+=1
        buf=io.StringIO()
        out=csv.writer(buf,delimiter='\t',lineterminator='\n')
        out.writerow(FIELDS)
        for r in pending:
            out.writerow([json.dumps(r[f],separators=(',',':')) if isinstance(r[f],list)
                          else '.' if r[f] is None else r[f] for f in FIELDS])
        data=gzip.compress(buf.getvalue().encode('ascii'),compresslevel=5,mtime=0)
        (root/name).write_bytes(data)
        parts.append(dict(path=name,h=h,first=pending[0]['slot'],last=pending[-1]['slot'],
                          rows=len(pending),bytes=len(data),sha256=hashlib.sha256(data).hexdigest()))
        pending.clear()
    with Path(source).open(encoding='ascii') as src:
        lines=csv.reader(src,delimiter='\t')
        if next(lines)!=FIELDS:
            raise ValueError('Expected schema 2 header')
        prev=(0,0)
        for key,items in itertools.groupby(map(decode,lines),key=lambda r:(r['h11'],r['slot'])):
            if key<=prev:
                raise ValueError('Sort rows by h11, slot and q')
            if key[0]!=prev[0] or len(pending)>=target:
                save()
            prev=key
            rows=list(items)
            validate(rows)
            pending.extend(rows)
            totals['polytopes']+=1
            for s in signatures(rows):
                totals['empty' if not s else 'singleton' if len(s)==1 else 'multiple']+=1
            for r in rows:
                totals['projections']+=1
                totals['flat']+=r['flat']
                lens=list(map(len,r['signatures_with_q']))
                counts[r['h11'],r['F'],r['flat'],r['smooth_base'],int(max(lens)>1),
                       int(bool(r['k3_directions'])),int(1 in lens)]+=1
    save()
    obj=dict(schema=2,version='Local selection',tables=[],shards=parts,totals=totals,
             counts=[[*k,n] for k,n in sorted(counts.items())])
    (root/'manifest.json').write_text(json.dumps(obj),encoding='ascii')
    return obj


if __name__ == '__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source',type=Path)
    ap.add_argument('directory',type=Path)
    a=ap.parse_args()
    print(build(a.source,a.directory)['totals'])
