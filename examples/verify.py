"""Run with Python 3.9+ from any directory. Checks these two simplex examples only."""
import itertools as it
import math
import json
from pathlib import Path
from fractions import Fraction


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def det(a):
    if len(a) == 1:
        return a[0][0]
    return sum((-1)**j * x * det([r[:j]+r[j+1:] for r in a[1:]])
               for j, x in enumerate(a[0]) if x)


def solve(a, b):
    return [Fraction(det([r[:j]+[x]+r[j+1:] for r, x in zip(a, b)]), det(a))
            for j in range(4)]


def configuration(v):
    # The five supporting hyperplanes of this reflexive 4-simplex.
    assert len(v) == 5 and det([[1]+p for p in v])
    normals = [solve(list(f), [1]*4) for f in it.combinations(v, 4)]
    assert all(x.denominator == 1 for m in normals for x in m)
    assert all(dot(m, p) <= 1 for m in normals for p in v)
    box = [range(min(u), max(u)+1) for u in zip(*v)]
    # Omit the origin and relative facet interiors (reduced FRST).
    a = []
    for p in it.product(*box):
        cuts = [dot(p, m) for m in normals]
        if max(cuts) == 1 and cuts.count(1) >= 2:
            a.append(list(p))
    return a, normals


def compatible(points, matrix, rays):
    images = [[dot(r, p) for r in matrix] for p in points]
    cones = list(zip(rays, rays[1:]+rays[:1]))
    assert all(det([u, v]) > 0 for u, v in cones)
    return any(all(det([u, p]) >= 0 and det([p, v]) >= 0 for p in images)
               for u, v in cones)


def lower_cones(a, heights):
    # h(0)=0. A strict lower supporting graph gives one star simplex.
    for indices in it.combinations(range(len(a)), 4):
        pts = [a[i] for i in indices]
        if not det(pts):
            continue
        form = solve(pts, [heights[i] for i in indices])
        if all(i in indices or dot(form, p) < heights[i] for i, p in enumerate(a)):
            yield list(indices)


def verify(case):
    v, mat, rays = (case[k] for k in ('vertices', 'projection', 'rays'))
    a, normals = configuration(v)
    assert a == case['reduced_points']
    if case['result'] == 'SAT':
        cones = list(lower_cones(a, case['heights']))
        assert cones == case['cones'] and set(sum(cones, [])) == set(range(len(a)))
        total = 0
        for indices in cones:
            pts = [a[i] for i in indices]
            assert any(all(dot(m, p) == 1 for p in pts) for m in normals)
            assert compatible(pts, mat, rays)
            total += abs(det(pts))
        # Distinct strict lower faces have disjoint projected interiors.
        assert total == abs(det([[1]+p for p in v]))
        return f'{len(cones)} lower cones, normalized volume {total}'
    assert case['result'] == 'UNSAT'
    p, q = (a[i] for i in case['segment'])
    assert math.gcd(*(x-y for x, y in zip(p, q))) == 1
    assert sum(dot(m, p) == dot(m, q) == 1 for m in normals) == 3
    # Every fine triangulation of this edge contains this primitive segment.
    assert not compatible([p, q], mat, rays)
    return 'forced primitive edge segment meets no common base cone under projection'


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run without -O to enable checks')
    for name in ('sat', 'unsat'):
        example = json.loads(Path(__file__).with_name(name+'.json').read_text())
        print(example['id'], name.upper(), verify(example))
