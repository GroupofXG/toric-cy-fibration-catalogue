"""Build a static Pages tree from the extracted, verified v1 catalogue."""
import argparse
import concurrent.futures
import ctypes
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from catalogue import FIELDS

ROOT = Path(__file__).resolve().parents[1]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def build(src, target, jobs):
    m=json.loads((src/'manifest.json').read_bytes())
    check(m['schema']==2 and m['version']=='v1.0.0','Unexpected data release')
    check(sum(r['rows'] for r in m['shards']) == m['totals']['projections'] == 151207909,'Coverage')
    check(len(m['shards'])==3652 and len(m['tables'])==14,'Expected 3652 shards and 14 tables')
    shutil.copytree(ROOT/'docs',target,dirs_exist_ok=True)
    shutil.copyfile(ROOT/'tools'/'catalogue.py',target/'catalogue.py')
    # Make the original offline metadata readable alongside the rebuilt index.
    archive=target/'archive'
    archive.mkdir(exist_ok=True)
    for name in ('README.md','catalogue.py','manifest.json','SHA256SUMS'):
        shutil.copyfile(src/name,archive/name)
    dst=target/'data'
    for sub in ('tables','index'):
        (dst/sub).mkdir(exist_ok=True,parents=True)
    for t in m['tables']:
        b=(src/t['path']).read_bytes()
        check(digest(b)==t['sha256'],t['path'])
        (dst/t['path']).write_bytes(b)
    with tempfile.TemporaryDirectory() as tmp:
        libpath=Path(tmp)/'columns.so'
        subprocess.run(['g++','-std=c++17','-O3','-fPIC','-shared',str(ROOT/'tools'/'columns.cpp'),'-o',str(libpath)],check=True)
        enc=ctypes.CDLL(str(libpath)).encode
        enc.restype=ctypes.c_void_p
        enc.argtypes=[ctypes.c_char_p,ctypes.c_uint,ctypes.c_uint,ctypes.POINTER(ctypes.c_size_t)]
        def compress(shard):
            path=shard['path']
            file=src/path
            b=file.read_bytes()
            check(len(b)==shard['bytes'] and digest(b)==shard['sha256'],path)
            raw=gzip.decompress(b)
            header,rows=raw.split(b'\n',1)
            check(header.decode().split('\t')==FIELDS and rows.count(b'\n')==shard['rows'],path)
            sz=ctypes.c_size_t()
            ptr=enc(rows,shard['rows'],shard['h'],ctypes.byref(sz))
            check(ptr,path)
            packed=gzip.compress(ctypes.string_at(ptr,sz.value),compresslevel=6,mtime=0)
            name='index/'+file.name.replace('.tsv.gz','.bin')
            (dst/name).write_bytes(packed)
            return dict(shard,path=name,bytes=len(packed),sha256=digest(packed),tsv_sha256=digest(raw))
        with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
            parts=[]
            for i,p in enumerate(pool.map(compress,m['shards']),1):
                parts.append(p)
                if i%500==0:print('Indexed',i,'files',flush=True)
    m.update(schema=3,shards=parts)
    raw=json.dumps(m,separators=(',',':')).encode()
    (dst/'manifest.json').write_bytes(raw)
    checksums=[digest(raw)+'  manifest.json\n']+[s['sha256']+'  '+s['path']+'\n' for s in parts+m['tables']]
    (dst/'SHA256SUMS').write_text(''.join(checksums),encoding='ascii')
    size=sum(f.stat().st_size for f in target.rglob('*') if f.is_file())
    check(size < 985000000,'Pages size limit')
    print('Verified',len(parts),'files,',size,'bytes in Pages tree')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('data',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--jobs',type=int,default=min(os.cpu_count() or 2,4))
    a=p.parse_args()
    build(a.data,a.output,a.jobs)
