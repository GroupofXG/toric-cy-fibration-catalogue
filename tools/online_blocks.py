"""Copy verified, independently compressed release members to an orphan data ref.

Run only in the dedicated workflow. Never stage the checked-out working tree.
The last verified batch is resumable and the archival ZIPs are not modified.
"""
from pathlib import Path
import hashlib
import json
import os
import subprocess as sp
import tempfile
import time

REPO = 'GroupofXG/toric-cy-fibration-catalogue'
REF = 'refs/heads/data/ks-reader-v1.1.0'
URL = 'https://github.com/'+REPO+'/releases/download/v1.1.0/'
MANIFEST = '1e83287cca2336278e0c842cc52fa958c401f2faf8dd4d64744ec68f0444f4ec'
FOLDERS = {'geometry':'geometry','candidates':'candidates','certificates':'certificates'}


def check(x, label):
    if not x:
        raise ValueError(label)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fetch(name, path, digest):
    sp.run(['curl','--fail','--location','--silent','--show-error','--retry','5',
            '--retry-all-errors','--output',str(path),URL+name], check=True)
    with path.open('rb') as f:
        check(hashlib.file_digest(f,'sha256').hexdigest() == digest, name)


def git(*args, data=None):
    return sp.check_output(['git','-c','core.compression=0','-c','gc.auto=0',
                            '-c','pack.window=0','-c','pack.threads=2',*args],
                           input=data).decode().strip()


def head():
    refs = git('ls-remote','--refs','origin',REF)
    return refs.split()[0] if refs else ''


def path_for(kind,row):
    return f'{FOLDERS[kind]}/{row[0]:03}/{row[1]}.bin'


def put(path, body):
    obj = git('hash-object','-w','--stdin',data=body)
    return f'100644 {obj}\t{path}\n'


def group(volumes):
    # Launch small mixed cohorts first so all three codecs are testable.
    volumes=sorted(volumes,key=lambda v:(0 if v['file'] in
        ('geometry-h001-011.zip','geometry-h012-014.zip','candidates-h001-011.zip',
         'candidates-h012-016.zip','certificates-A.zip') else 1,v['file']))
    batches=[];size=0
    for i,v in enumerate(volumes):
        if i in (0,5) or size+v['size']>390000000:
            batches.append([]);size=0
        batches[-1].append(v)
        size+=v['size']
    return batches


def publish(base, rows, completed, count, total, batches):
    state=dict(source=MANIFEST,batch=completed,files=count,bytes=total,batches=batches)
    note=('# Browser data for toric Calabi–Yau fibrations\n\n'
          'These are unmodified compressed members of the [v1.1.0 release]('+URL.replace('download','tag')[:-1]+'). '
          'Use the [online reader](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html). '
          'The numeric directories give h11. Filenames give the first slot in a geometry or candidate block, '
          'or a certificate slot. The versioned ks-manifest.json in the release lists the SHA-256 digests.\n\n'
          'Geometry adapted from [Kreuzer–Skarke](https://huggingface.co/datasets/calabi-yau-data/polytopes-4d), '
          'hep-th/0002240, distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).\n')
    rows.extend([put('reader.json',json.dumps(state).encode()),put('README.md',note.encode())])
    git('update-index','--add','--index-info',data=''.join(rows).encode())
    tree=git('write-tree')
    args=['commit-tree',tree]+(['-p',base] if base else [])
    commit=git(*args,'-m',f'Index release v1.1.0 for the browser, batch {completed} of {batches}')
    for attempt in range(4):
        current=head()
        if current==commit:
            break
        check(current==base,'Data ref changed during publication')
        try:
            git('push','--quiet','origin',commit+':'+REF)
        except sp.CalledProcessError:
            time.sleep(8*(attempt+1))
        if head()==commit:
            break
    check(head()==commit,'Push did not complete')
    print('VERIFIED',completed,batches,count,total,commit,flush=True)
    return commit


def main(folder):
    check(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('GITHUB_REPOSITORY')==REPO,'Workflow only')
    index=folder/'ks-manifest.json'
    fetch(index.name,index,MANIFEST)
    volumes=json.loads(index.read_bytes())['volumes']
    groups=group(volumes)
    check(len(volumes)==54,'Expected 54 volumes')
    paths={path_for(v['kind'],r) for v in volumes for r in v['blocks']}
    check(len(paths)==14972,'Expected unique blocks')
    os.environ.update(GIT_INDEX_FILE=str(folder/'reader.index'),
        GIT_AUTHOR_NAME='github-actions[bot]',GIT_COMMITTER_NAME='github-actions[bot]',
        GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com',
        GIT_COMMITTER_EMAIL='41898282+github-actions[bot]@users.noreply.github.com')
    base=head();count=total=skip=0
    if base:
        git('fetch','--quiet','--depth=1','--filter=blob:none','origin',REF)
        check(git('rev-parse','FETCH_HEAD')==base,'Unexpected head')
        git('read-tree',base)
        prior=json.loads(git('show',base+':reader.json'))
        check(prior['source']==MANIFEST and prior['batches']==len(groups),'Unrelated branch')
        skip=prior['batch'];count=prior['files'];total=prior['bytes']
        already={path_for(v['kind'],r) for g in groups[:skip] for v in g for r in v['blocks']}
        check(set(git('ls-files').splitlines())==already|{'reader.json','README.md'},'Incomplete previous batch')
    else:
        git('read-tree','--empty')
    for i,group_ in enumerate(groups,1):
        if i<=skip:continue
        rows=[]
        print('PROCESS',i,len(groups),[v['file'] for v in group_],flush=True)
        for v in group_:
            tmp=folder/'volume'
            fetch(v['file'],tmp,v['sha256'])
            with tmp.open('rb') as f:
                for row in v['blocks']:
                    pos,size,digest=row[-3:]
                    f.seek(pos)
                    b=f.read(size)
                    check(len(b)==size and sha(b)==digest,v['file'])
                    rows.append(put(path_for(v['kind'],row),b))
                    count+=1;total+=len(b)
            tmp.unlink()
        base=publish(base,rows,i,count,total,len(groups))
    check(count==len(paths) and set(git('ls-files').splitlines())==paths|{'reader.json','README.md'},'Unexpected contents')
    print('COMPLETE',base,count,total)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        main(Path(folder))
