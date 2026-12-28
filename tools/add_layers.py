"""Validate and install v1.1.0 files after build_pages.py has built the core."""
import collections
import csv
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import struct
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def sha(b):
    return hashlib.sha256(b).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def add(public, files):
    data = public/'data'
    manifest = json.loads((data/'manifest.json').read_bytes())
    require(manifest['schema'] == 3 and manifest['version'] == 'v1.0.0', 'Build a fresh core first')
    shards = {Path(s['path']).name: s['rows'] for s in manifest['shards']}
    package = files/'supplement-v1.1.0.zip'
    with ZipFile(package) as z:
        layer = json.loads(z.read('data/layers.json'))
        require(len(layer) == len(shards) == 3652, 'Shard count')
        pairs = collections.Counter()
        for name, digest, compressed, size in layer:
            b = z.read('data/layers/'+name)
            require(len(b) == compressed and sha(b) == digest, name)
            raw = gzip.decompress(b)
            n = shards.pop(name)
            require(len(raw) == size and struct.unpack_from('<4sI',raw)==(b'KSL1',n), name)
            pairs.update(v & 7 for v, in struct.iter_unpack('<H',raw[8+n:]))
        require(pairs[0] == 17536124 and pairs[0]+pairs[1] == 23652818 and
                sum(pairs[i] for i in range(4)) == 23789479, 'Pair census')
        for f in z.namelist():
            if f.startswith(('data/layers/','paper/')) or f in ('data/layers.json','data/quick.json','LAYER-README.txt'):
                require('..' not in Path(f).parts,'Archive path')
                z.extract(f,public)
    ks = json.loads((files/'ks-manifest.json').read_bytes())
    volumes = ks['volumes']
    for kind,expected in [('geometry',473800776),('candidates',473800776),('certificates',9620)]:
        require(sum(v['rows'] for v in volumes if v['kind']==kind)==expected,kind)
    indices = [r[:2] for v in volumes if v['kind']=='certificates' for r in v['blocks']]
    require(len(set(map(tuple,indices)))==len(indices)==9620,'Certificate IDs')
    table = list(csv.reader((files/'pair_counts.csv').open()))
    require(sum(int(r[-1]) for r in table[1:])==23789479,'Summary total')
    for name in ['pair_counts.csv','ks-manifest.json']:
        shutil.copyfile(files/name,data/name)
    for name in ['ks_data.py','layers.py']:
        shutil.copyfile(ROOT/'tools'/name,public/name)
    shutil.copytree(ROOT/'examples',public/'examples',dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__'))
    manifest.update(version='v1.1.0',core_version='v1.0.0',signature_scope='reduced_FRST',
                    extensions={name:sha((data/name).read_bytes()) for name in
                                ['ks-manifest.json','pair_counts.csv','layers.json','quick.json']},
                    coexistence_pairs=dict(common_CY=23789479,full_FRST=23652818,reduced_FRST=17536124))
    (data/'manifest.json').write_bytes(json.dumps(manifest,separators=(',',':')).encode())
    checksums = (data/'SHA256SUMS').read_text().splitlines()
    require(checksums[0].endswith('  manifest.json'),'Core checksum layout')
    checksums[0] = sha((data/'manifest.json').read_bytes())+'  manifest.json'
    checksums.extend(d+'  '+name for name,d in manifest['extensions'].items())
    checksums.extend(d+'  layers/'+name for name,d,*_ in layer)
    (data/'SHA256SUMS').write_text('\n'.join(checksums)+'\n')
    size = sum(p.stat().st_size for p in public.rglob('*') if p.is_file())
    require(size < 985000000, 'Pages size')
    print('Installed',len(layer),'verified layers,',len(volumes),'indexed volumes,',size,'bytes')


if __name__ == '__main__':
    add(Path(sys.argv[1]),Path(sys.argv[2]))
