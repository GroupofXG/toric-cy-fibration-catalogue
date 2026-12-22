"""Build immutable, searchable shards OUTSIDE the source checkout.

Input files hNNN.tsv or hNNN.tsv.zst. Use Python 3.10+. Compressed input
requires the optional zstandard package. This program performs no upload.
"""
import argparse
from collections import Counter
import gzip
import hashlib
import io
import itertools
import json
from pathlib import Path
import re

HEADER = ('h11 slot h21 q F section flat n_rays k3_directions co_phase_masks '
          'MW_rank torsion multisection_degree gauge_algebra T V H').replace(' ','\t')

def rows(f):
    with f.open('rb') as src:
        if f.suffix=='.zst':
            import zstandard
            stream=io.BufferedReader(zstandard.ZstdDecompressor().stream_reader(src))
        else:
            stream=src
        if next(stream).decode('ascii').rstrip('\r\n')!=HEADER:
            raise ValueError(f'Invalid header in {f.name}')
        for line in stream:
            yield line.rstrip(b'\r\n').decode('ascii').split('\t')

def export(f,out,limit):
    h=int(f.name[1:4])
    shards=[]
    counts=Counter()
    prev=0
    payload=bytearray()
    n=0
    def save():
        path=f'h{h:03d}-{len(shards):04d}.tsv.gz'
        data=gzip.compress(bytes(payload),compresslevel=3,mtime=0)
        (out/path).write_bytes(data)
        shards.append(dict(h=h,first=first,last=prev,rows=n,path=path,
                           bytes=len(data),sha256=hashlib.sha256(data).hexdigest()))
    for s,items in itertools.groupby(rows(f),lambda r:int(r[1])):
        if s<=prev:raise ValueError('Invalid slot order')
        if n>=limit:
            save()
            payload.clear()
            n=0
        if not n:first=s
        prev=s
        group=list(items)
        qs=[int(r[3]) for r in group]
        if qs!=sorted(set(qs)) or qs[0]<0 or qs[-1]>65535:
            raise ValueError('Bad projection indices')
        members=sum(1<<q for q in qs)
        signatures=Counter()
        for r,q in zip(group,qs):
            if len(r)!=17 or int(r[0])!=h or not 1<=int(r[4])<=16 or r[5] not in ('0','1') or r[6] not in ('0','1'):
                raise ValueError(f'Invalid projection {h}, {s}, {q}')
            if r[9]!='.':
                masks=r[9].split(',')
                if len(set(masks))!=len(masks):raise ValueError('Repeated mask')
                for m in masks:
                    mask=int(m,16)
                    if mask.bit_count()<2 or mask&~members or not mask>>q&1:
                        raise ValueError('Invalid signature')
                    signatures[mask]+=1
            payload.extend(('\t'.join(r)+'\n').encode('ascii'))
            counts[int(r[4]),int(r[5]),int(r[6]),int(r[9]!='.'),int(r[8]!='.')]+=1
            n+=1
        if any(k.bit_count()!=v for k,v in signatures.items()):
            raise ValueError('Asymmetric signature')
    if n:save()
    return shards,[[h,*k,v] for k,v in sorted(counts.items())]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('destination',type=Path)
    p.add_argument('--version',required=True)
    p.add_argument('--chunk',type=int,default=120000)
    args=p.parse_args()
    if args.destination.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
        p.error('Keep unpublished data outside the source checkout')
    files=sorted(f for f in args.source.iterdir() if re.fullmatch(r'h\d{3}\.tsv(\.zst)?',f.name))
    if not files or len({f.name[:4] for f in files})!=len(files):p.error('Expected one input per Hodge number')
    args.destination.mkdir(parents=True,exist_ok=False)
    parts=[]; totals=[]
    for f in files:
        a,b=export(f,args.destination,args.chunk)
        parts.extend(a)
        totals.extend(b)
    data=dict(schema=1,version=args.version,shards=parts,counts=totals)
    (args.destination/'manifest.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')

if __name__=='__main__':main()
