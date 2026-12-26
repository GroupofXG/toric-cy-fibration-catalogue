# Toric Calabi–Yau fibration catalogue

[Search the catalogue](https://groupofxg.github.io/toric-cy-fibration-catalogue/) · [Field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html) · [Release v1.0.0](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/tag/v1.0.0)

The catalogue lists 151,207,909 realizable projections on 114,663,768 polytopes. Of these projections 89,022,029 are flat and 62,185,880 are non-flat. A realizable projection admits at least one compatible fine, regular, star triangulation for its prescribed base fan.

## Find a record

Open [P13_K4658_q5](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658_q5) to inspect the projection matrix, primitive base rays, Jacobian data and K3 directions. Drop the suffix to see [the whole polytope](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658). Each exact signature lists all labels compatible with one phase. Several phases can have the same signature.

- [Projections](https://groupofxg.github.io/toric-cy-fibration-catalogue/) filters by Hodge numbers, fiber type, flatness, base smoothness, Mordell–Weil group, gauge factor and K3 rulings.
- [Exact signatures](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=sets) compares complete sets or searches for sets containing a selected combination. Repeat a polygon to require distinct embeddings of the same type.
- [Coexisting pairs](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=pairs&k3=1) counts each unordered pair once. This link requires a shared K3 direction.
- [Fiber census](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=census) counts projections. Choose a fiber type to inspect individual records.

## Data and code

| File | Contents |
| --- | --- |
| [Full ZIP, 2.11 GB](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/toric-cy-fibrations-v1.0.0.zip) | 3,652 compressed TSV files, 14 CSV tables, manifest, checksums and an offline Python reader |
| [Paper tables, 1.39 MB](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/fibration-tables-v1.0.0.zip) | The same 14 summary tables and their conventions |
| [SHA256SUMS.txt](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/SHA256SUMS.txt) | SHA-256 digests for both archives |
| [Download one file](https://groupofxg.github.io/toric-cy-fibration-catalogue/#data) | Individual CSV tables or a verified TSV selected by Hodge number and slot interval |

The individual records cover polytopes with at least one realizable projection. The census tables include aggregate counts for the full KS sample. In v1.0.0 the corrected split-fiber calculation replaces 318 G2 factors by D4 on 288 F1 projections. The nonabelian column is available for flat maps. The [field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html#schema) gives the conventions for unavailable values, torsion and signatures.

### Query from Python

The [reader](tools/catalogue.py) uses Python 3.10 or later and the standard library. From this repository, use the live manifest to retrieve a single record.

```sh
python tools/catalogue.py https://groupofxg.github.io/toric-cy-fibration-catalogue/data/manifest.json --id P13_K4658_q5
```

Inside the extracted full ZIP, run the bundled reader against the local manifest.

```sh
python catalogue.py manifest.json --h11 13 --flat 1 --limit 5
python catalogue.py manifest.json --h11 13 --pairs --shared-k3
python catalogue.py manifest.json --h11 13 --signatures --size 3
```

Each table groups all projections of a polytope together. The reader checks the digest before returning results. Schema 2 is the archival format. Schema 3 stores the web index with a second digest for the original uncompressed TSV. Both give the same records.

### Build the web edition

Extract the full release into a directory called archive. On Linux with g++, Node.js and Python 3.10 or later, run

```sh
python tools/build_pages.py archive public
node tests/verify_web.js public
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost](http://127.0.0.1:8000/). The verifier runs the browser decoder over every part and compares all reconstructed TSV digests with the original release. The deployment workflow builds the static site on GitHub from the pinned archive. The repository contains the site source and readers. STIX Two Text is provided under the [SIL Open Font License](docs/fonts/stix-two-text-OFL.txt).

Run the unit tests with

```sh
node tests/check.js
python -B -m unittest discover -s tests
```
