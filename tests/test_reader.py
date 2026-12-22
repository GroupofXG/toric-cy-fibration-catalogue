"""Round-trip artificial projections and reject corrupted or inconsistent input."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import build_index as builder
import catalogue as reader

class Checks(unittest.TestCase):
    def test_roundtrip(self):
        import json
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            p=root/'h005.tsv'
            mask=format((1<<75)|1,'x')
            def line(slot,q,sig):
                return f'5\t{slot}\t21\t{q}\t8\t1\t1\t4\t1/0/0/0\t{sig}\t1\t0\t1\tA1\t1\t4\t248\n'
            p.write_text(builder.HEADER+'\n'+line(1,0,mask)+line(1,75,mask)+line(2,2,'.'))
            shards,counts=builder.export(p,root,1)
            self.assertEqual([2,1],[s['rows'] for s in shards])
            self.assertEqual(3,sum(x[-1] for x in counts))
            manifest=root/'manifest.json'
            manifest.write_text(json.dumps(dict(schema=1,shards=shards)))
            a,b=reader.groups(manifest)
            self.assertEqual([([mask],['1/0/0/0'])],[(m,w) for _,_,m,w in reader.pairs(a)])
            self.assertEqual([],list(reader.pairs(b)))
            (root/shards[0]['path']).write_bytes(b'incomplete')
            with self.assertRaises(ValueError):list(reader.groups(manifest))
            p.write_text(builder.HEADER+'\n'+line(1,0,mask)+line(1,75,'.'))
            with self.assertRaises(ValueError):builder.export(p,root,1)

if __name__=='__main__':unittest.main()
