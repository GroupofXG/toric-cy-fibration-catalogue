# Toric Calabi–Yau fibration catalogue

[Catalogue](https://groupofxg.github.io/toric-cy-fibration-catalogue/) · [Field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html) · [Python reader](tools/catalogue.py)

**Interface preview.** The public site uses synthetic records with `EX` identifiers. They illustrate the controls and carry no scientific meaning. No research dataset is included in this checkout.

## Find a record

Open a polytope or one of its projections by ID. The projection page displays the two rows of the quotient matrix, a plot of the base fan, the primitive rays in cyclic order and the determinant of each adjacent pair. Use **Copy LaTeX** for the matrix or **Export JSON** for the complete polytope.

- **Projections** filters by Hodge numbers, fiber type, flatness, base smoothness, Mordell–Weil group, gauge factor and K3 rulings.
- **Exact signatures** finds sets on individual phases. Repeat a fiber type to request distinct embeddings of the same polygon. “Contains these” allows additional members. “Exactly these” fixes all multiplicities. On a record, the corresponding controls use individual q labels.
- **Coexisting pairs** counts each unordered pair once. Require a shared K3 direction to compare the primitive covectors on a common phase.
- **Fiber census** counts projections. Click a fiber type to inspect its members.

Links preserve the filters and page. Export matching rows on the current page as CSV. The [field guide](docs/guide.html) describes the counting conventions and schema.

## Run locally

Serve the files with `python -m http.server 8000 --bind 127.0.0.1 --directory docs`. Open [localhost](http://127.0.0.1:8000/). The reader uses native browser APIs including a Web Worker, Web Crypto and gzip decompression. STIX Two Text is included under the [SIL Open Font License](docs/fonts/stix-two-text-OFL.txt).

## Read a schema 2 release

The Python reader requires Python 3.10 or later and the standard library. With a manifest and its data files, run

```sh
python tools/catalogue.py manifest.json --h11 13 --flat 1 --limit 5
python tools/catalogue.py manifest.json --h11 13 --pairs --shared-k3
python tools/catalogue.py manifest.json --h11 13 --signatures --size 3
```

A manifest URL also works. Its relative paths point to gzip-compressed TSV files with headers. The reader checks each file's length, SHA-256 digest, header and row count. The manifest partitions the data by Hodge number and slot interval, placing all projections of a polytope in the same file. A lookup with `--id` needs at most one such file.

The TSV cells for torsion, K3 directions, signatures, matrices and rays are JSON arrays. Each row lists all signatures containing its label. Deduplicate these sets across the polytope and include the empty set if its flag is one. The Python function `signatures(group)` performs both steps.

To browse a sorted local selection with the same columns, run `python tools/build_index.py input.tsv docs/data` and set `self.CATALOGUE_MANIFEST = "data/manifest.json";` in the local copy of `docs/config.js`. Keep complete polytopes together. Serve the gzip files as binary objects without a transport-level Content-Encoding header.

## Tests

```sh
node tests/check.js
python -B -m unittest discover -s tests
```
