"""Query a release manifest on disk or by URL. Standard library, Python 3.10+."""
import argparse
import csv
import gzip
import hashlib
import io
import itertools
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlparse
from urllib.request import urlopen

FIELDS = ('h11 slot h21 q F flat n_rays smooth_base MW_rank torsion gauge_algebra '
          'k3_directions signatures_with_q empty_signature projection_matrix base_rays').split()
ARRAYS = {'torsion', 'k3_directions', 'signatures_with_q', 'projection_matrix', 'base_rays'}


def decode(row):
    item = {}
    for key, val in zip(FIELDS, row, strict=True):
        if key in ARRAYS:
            item[key] = json.loads(val)
        elif key == 'gauge_algebra':
            item[key] = None if val == '.' else val
        else:
            item[key] = int(val)
    return item


def read(source, relative=''):
    if relative and not re.fullmatch(r'(?:parts/h[0-9]+-[0-9]+\.tsv\.gz|index/h[0-9]+-[0-9]+\.bin)', relative):
        raise ValueError('Unexpected shard path')
    if urlparse(str(source)).scheme in ('http', 'https'):
        with urlopen(urljoin(str(source), relative), timeout=90) as reply:
            return reply.read()
    path = Path(source).resolve()
    return (path.parent / relative if relative else path).read_bytes()


def decode_columns(raw, part):
    """Rebuild one canonical TSV from the compact web edition."""
    pos = 4

    def integer():
        nonlocal pos
        value = 0
        for shift in range(0, 35, 7):
            b = raw[pos]
            pos += 1
            value |= (b & 127) << shift
            if b < 128:
                return value
        raise ValueError('Invalid web index integer')

    n, h = integer(), integer()
    if raw[:4] != b'CYF1' or n != part['rows'] or h != part['h']:
        raise ValueError('Invalid web index header')

    def column():
        return [integer() for _ in range(n)]

    def dictionary():
        nonlocal pos
        values = []
        for _ in range(integer()):
            end = raw.index(b'\n', pos)
            values.append(raw[pos:end].decode('ascii'))
            pos = end + 1
        return values, column()

    slots = list(itertools.accumulate(column()))
    j, q, f, flat, rank, empty = (column() for _ in range(6))
    (t, ti), (g, gi), (s, si), (m, mi), (b, bi) = (dictionary() for _ in range(5))
    if pos != len(raw) or slots[0] != part['first'] or slots[-1] != part['last']:
        raise ValueError('Unexpected slot bounds')
    fans = [json.loads(x) for x in b]
    matrices = [json.loads(x) for x in m]
    base, opposite = [], []
    for rays in fans:
        smooth = all(x*v-y*u == 1 for (x,y),(u,v) in zip(rays,rays[1:]+rays[:1]))
        base.append((len(rays), int(smooth)))
        opposite.append([(x,y) for x,y in rays if (x,y) > (0,0) and [-x,-y] in rays])
    directions = {}
    lines = ['\t'.join(FIELDS)]
    for i in range(n):
        a, d = mi[i], bi[i]
        if (a, d) not in directions:
            u, v = matrices[a]
            found = []
            for x,y in opposite[d]:
                w = tuple(y*l-x*r for l,r in zip(u,v))
                found.append(max(w, tuple(-l for l in w)))
            directions[a,d] = json.dumps(sorted(found), separators=(',',':'))
        row = [h, slots[i], j[i], q[i], f[i], flat[i], *base[d], rank[i], t[ti[i]],
               g[gi[i]], directions[a,d], s[si[i]], empty[i], m[a], b[d]]
        lines.append('\t'.join(map(str, row)))
    table = ('\n'.join(lines)+'\n').encode('ascii')
    if hashlib.sha256(table).hexdigest() != part['tsv_sha256']:
        raise ValueError('Reconstructed TSV differs from the release')
    return table


def groups(source, h=None, slot=None, *, fiber=None, rank=None):
    """Yield all the rows of each selected polytope together, including companions."""
    manifest = json.loads(read(source))
    if manifest['schema'] not in (2, 3):
        raise ValueError('Unsupported catalogue schema')
    for part in manifest['shards']:
        if h is not None and part['h'] != h:
            continue
        if slot is not None and not (part['first'] <= slot <= part['last']):
            continue
        if 'ix' in part:
            fs, ranks = part['ix'][:2]
            if fiber is not None and not (fs & (1 << (fiber - 1))):
                continue
            if rank is not None and not (ranks & (1 << rank)):
                continue
        data = read(source, part['path'])
        if len(data) != part['bytes'] or hashlib.sha256(data).hexdigest() != part['sha256']:
            raise ValueError('Checksum mismatch in ' + part['path'])
        plain = gzip.decompress(data)
        if manifest['schema'] == 3:
            plain = decode_columns(plain, part)
        reader = csv.reader(io.StringIO(plain.decode('ascii')), delimiter='\t')
        if next(reader) != FIELDS or plain.count(b'\n') != part['rows'] + 1:
            raise ValueError('Unexpected schema or row count')
        for k, rows in itertools.groupby(reader, key=lambda row: int(row[1])):
            if slot is None or k == slot:
                yield [decode(row) for row in rows]


def polytope(r):
    return f"P{r['h11']}_K{r['slot']}"


def projection(r):
    return f"{polytope(r)}_q{r['q']}"


def signatures(group):
    """Return each exact set of q labels once, including the empty set when present."""
    sets = {tuple(qs) for r in group for qs in r['signatures_with_q']}
    if group[0]['empty_signature']:
        sets.add(())
    return sorted(sets, key=lambda qs: (len(qs), qs))


def shared(members):
    if len(members) < 2:
        return []
    return sorted(set.intersection(*(set(map(tuple, r['k3_directions'])) for r in members)))


def pairs(group):
    """Yield two projections, all signatures containing both, and common K3 covectors."""
    for x, y in itertools.combinations(group, 2):
        found = [q for q in x['signatures_with_q'] if y['q'] in q]
        if found:
            yield x, y, found, shared([x, y])


def record(source, key):
    m = re.fullmatch(r'P([1-9]\d*)_K([1-9]\d*)(?:_q(\d+))?', key, re.I)
    if not m:
        raise ValueError('Expected P{h11}_K{slot} with optional _q{q}')
    for rows in groups(source, int(m[1]), int(m[2])):
        if m[3] is None:
            return dict(id=polytope(rows[0]), exact_signatures=signatures(rows), projections=rows)
        for r in rows:
            if r['q'] == int(m[3]):
                return dict(id=projection(r), **r)
    raise KeyError(key)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('manifest', help='URL or path to manifest.json')
    ap.add_argument('--id', help='A polytope or projection identifier')
    ap.add_argument('--h11', type=int)
    ap.add_argument('--h21', type=int)
    ap.add_argument('--fiber', type=int, choices=range(1, 17), metavar='1..16')
    ap.add_argument('--flat', type=int, choices=[0, 1])
    ap.add_argument('--smooth-base', type=int, choices=[0, 1])
    ap.add_argument('--rank', type=int, choices=range(7))
    ap.add_argument('--torsion', choices=['0','2','3','2,2'])
    ap.add_argument('--factor', help='A Lie algebra factor, e.g. A1 or D4')
    ap.add_argument('--pairs', action='store_true', help='Match either member of an unordered pair')
    ap.add_argument('--shared-k3', action='store_true', help='Require a common K3 direction in pair mode')
    ap.add_argument('--signatures', action='store_true', help='Exact sets on every selected polytope')
    ap.add_argument('--size', type=int, help='Exact cardinality in signature mode')
    ap.add_argument('--limit', type=int, default=20, help='Maximum results. Use 0 for all.')
    a = ap.parse_args()
    filters = dict(F=a.fiber, flat=a.flat, smooth_base=a.smooth_base, MW_rank=a.rank)
    projection_filters = any(v is not None for v in filters.values()) or a.torsion or a.factor
    if a.id:
        if a.pairs or a.signatures or projection_filters or a.shared_k3 or any(v is not None for v in (a.h11,a.h21,a.size)):
            ap.error('--id selects one record. Use it without other filters.')
        try:
            print(json.dumps(record(a.manifest, a.id)))
        except (ValueError, KeyError) as exc:
            ap.error('Record lookup failed: ' + str(exc))
        return
    if a.shared_k3 and not a.pairs:
        ap.error('--shared-k3 requires --pairs')
    if a.limit < 0 or (a.size is not None and (not a.signatures or a.size < 0)):
        ap.error('Check --limit and --size. The latter requires --signatures.')
    if a.signatures and (a.pairs or projection_filters):
        ap.error('Signature mode accepts Hodge numbers and size.')
    def match(r):
        if any(val is not None and r[k] != val for k,val in filters.items()):
            return False
        if a.torsion and (','.join(map(str, r['torsion'])) or '0') != a.torsion:
            return False
        return not a.factor or any(t.split('^')[0] == a.factor.upper()
                                   for t in (r['gauge_algebra'] or '').split('+'))
    def results():
        for group in groups(a.manifest, a.h11, fiber=a.fiber, rank=a.rank):
            if a.h21 is not None and group[0]['h21'] != a.h21:
                continue
            if a.pairs:
                for r, b, sets, winds in pairs(group):
                    if (match(r) or match(b)) and (not a.shared_k3 or winds):
                        yield dict(ids=[projection(r),projection(b)], common_signatures=sets, shared_k3=winds)
            elif a.signatures:
                for qs in signatures(group):
                    if a.size is None or a.size == len(qs):
                        members = [r for r in group if r['q'] in qs]
                        yield dict(polytope=polytope(group[0]), signature=qs, shared_k3=shared(members))
            else:
                for r in group:
                    if match(r):
                        yield dict(id=projection(r), **r)
    for r in itertools.islice(results(), a.limit or None):
        print(json.dumps(r, separators=(',',':')))


if __name__ == '__main__':
    main()
