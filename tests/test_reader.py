"""Synthetic round trip with a sparse label, a shared direction and an empty set."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import build_index as builder
import catalogue as reader


def row(slot,q,sets):
    return (f'5\t{slot}\t21\t{q}\t8\t1\t4\t1\t1\t[]\tA1\t[[0,1,0,0],[1,0,0,0]]'
            f'\t{sets}\t1\t[[1,0,0,0],[0,1,0,0]]\t[[1,0],[0,1],[-1,0],[0,-1]]\n')


class Checks(unittest.TestCase):
    def test_roundtrip(self):
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            src=root/'sample.tsv'
            src.write_text(builder.HEADER+'\n'+row(1,0,'[[0],[0,75]]')+row(1,75,'[[0,75]]')+row(2,2,'[[2]]'))
            obj=builder.build(src, root, 1)
            self.assertEqual([2,1],[s['rows'] for s in obj['shards']])
            self.assertEqual(3,sum(x[-1] for x in obj['counts']))
            path=root/'manifest.json'
            a,b=reader.groups(path)
            self.assertEqual([(),(0,),(0,75)],reader.signatures(a))
            self.assertEqual(2,len(next(reader.pairs(a))[3]))
            self.assertEqual([],list(reader.pairs(b)))
            self.assertEqual(75,reader.record(path,'P5_K1_q75')['q'])
            self.assertRaises(KeyError,reader.record,path,'P5_K1_q1')
            (root/obj['shards'][0]['path']).write_bytes(b'incomplete')
            self.assertRaises(ValueError,list,reader.groups(path))

    def test_incomplete(self):
        with self.assertRaises(ValueError):
            builder.validate([reader.decode(row(1,0,'[[0,2]]').strip().split('\t'))])


if __name__ == '__main__':
    unittest.main()
