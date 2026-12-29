# Toric Calabi–Yau fibration catalogue

[Search the catalogue](https://groupofxg.github.io/toric-cy-fibration-catalogue/) · [Field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html) · [Release v1.1.0](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/tag/v1.1.0)

The catalogue lists 151,207,909 realizable projections on 114,663,768 polytopes. Of these projections 89,022,029 are flat and 62,185,880 are non-flat. A realizable projection admits at least one compatible fine, regular, star triangulation for its prescribed base fan.

### Combined search

Use the [homepage](https://groupofxg.github.io/toric-cy-fibration-catalogue/) without an ID. Search the two releases together by Hodge numbers, geometry, candidate and realization counts, fiber type, flatness, sections, physics and certificate method. [Filter definitions](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html#search)

- [637 excluded F1 labels at (7,55)](https://groupofxg.github.io/toric-cy-fibration-catalogue/?h=7&j=55&f=1&status=excluded) belong to [465 polytopes](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=polys&h=7&j=55&f=1&status=excluded).
- [Polytopes with both flat and non-flat projections](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=polys&nflat=1..&nn=1..) use counts over each complete slot.
- [Certificates with the new quotient fan ray exclusion](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=polys&method=UNSAT_AT_LEAST_SIGNATURE_NEW_QUOTIENT_FAN_RAY) link directly to one matching target set per polytope.

The data branch `data/filters-v1.1.0` holds 277 MB of derived indexes. The worker uses joint histograms to count matching labels and distinct slots. For filters spanning separate histograms, it checks individual records before counting. The deployment verifies every file against [the pinned manifest](docs/query.json). No data service or account is required.

### Read the release files online

[All 64 files](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html?view=files) are indexed by release and collection. The browser requests the blocks needed for a record and checks them against the release manifest.

| Data | Online view |
| --- | --- |
| Ordered vertices, fiber polygons and decisions | [KS record](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html?id=P13_K4658) · [a rejected label](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html?id=P7_K5_q1) |
| Projections, sections, obstructions and pair data | [3,652 projection files](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?part=h013-0000&column=Projection+ID&find=P13_K4658_q) |
| Reconciled cases | [9,620 certificates](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html?view=certificates) · [one decision](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html?id=P7_K48102&decision=3#certificate) |
| Independently checkable examples | [SAT](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?example=sat) · [UNSAT](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?example=unsat) · [verifier](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?doc=verify.py) |
| Core statistics and paper tables | [21 CSV files](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html) · [pair counts](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?table=pair_counts.csv) |
| Readers, format notes, manifests and checksums | [Reference files](https://groupofxg.github.io/toric-cy-fibration-catalogue/tables.html?doc=LAYER-README.txt) |

In **KS records**, enter any polytope or candidate ID, or choose a Hodge number and slot. **Browse this block** filters the indicated range of K. A missing compatible FRST leaves flatness inapplicable. On the certificate page, each decision refers to a set of labels. Excluding one exact set does not by itself exclude its members.

The original ZIPs are the archival copies. The separate `data/ks-reader-v1.1.0` branch holds the same compressed geometry, candidate and certificate members, about 9.51 GB in all. **For the code alone**, clone just the main branch.

```sh
git clone --single-branch --branch main https://github.com/GroupofXG/toric-cy-fibration-catalogue.git
```

## Inspect a single record

Each record shows the projection, FRST evidence, polytope, coexistence and exact signatures together. All **151,207,909** realizable projections have archived FRST evidence.

| Archive | Projections | Nonempty signatures |
| --- | ---: | ---: |
| [Original scan](https://groupofxg.github.io/toric-cy-fibration-catalogue/?cert=scan) | 151,190,352 | 169,978,537 |
| [Supplementary certificates](https://groupofxg.github.io/toric-cy-fibration-catalogue/?cert=with) | 17,557 | 69,050 |

A signature can contain several projection labels. Open a projection to inspect its original integer heights and maximal cones, select another decision or download JSON.

The original scan spans 114,654,870 polytopes. The [initial batch](https://github.com/GroupofXG/toric-cy-fibration-catalogue/tree/57667d8e8ebb6cfac7b83d536516e3af7d6cfe6a) covers 200,870 projections. The remaining 150,989,482 are in [210 ZIP volumes](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/tag/frst-witnesses-v1) totalling 78,687,344,567 bytes. The [volume 0001 index](docs/frst-vol-0001.zip.json) accounts for 403,687 projections. The [registry](docs/frst-registry.json) covers volumes 0002–0210, with [individual indexes](https://github.com/GroupofXG/toric-cy-fibration-catalogue/tree/data/frst-live-v1) for range requests. See the [field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html#scan-volumes) for the array layout, SHA-256 checks, relays and local ZIP reader.

- [P6_K3842_q0](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P6_K3842_q0#certificate) opens the stored heights and 25 maximal cones for decision 1.
- [P7_K5_q1](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P7_K5_q1#certificate) shows the forced edge segment that obstructs the projection.
- [P13_K4658_q5](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658_q5#certificate) shows all ten original witnesses whose signatures contain q5. Decision 5 realizes {q4, q5}. The downloadable JSON preserves the ordered points, integer heights and maximal cones.

## Find a record

Open [P13_K4658_q5](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658_q5) to inspect the projection matrix, primitive base rays, Jacobian data and K3 directions. Drop the suffix to see [the whole polytope](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658). Each exact signature lists all labels compatible with one reduced FRST. Several phases can have the same signature.

- [Projections](https://groupofxg.github.io/toric-cy-fibration-catalogue/) filters by Hodge numbers, fiber type, flatness, base smoothness, section, multisection index, Mordell–Weil group, gauge factor and K3 rulings.
- [Exact signatures](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=sets) uses **reduced FRST** and compares complete sets or searches for sets containing a selected combination. Repeat a polygon to require distinct embeddings of the same type.
- [Coexisting pairs](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=pairs&k3=1) defaults to **Common CY** and counts each unordered pair once. This link requires a shared K3 direction.
- [Fiber census](https://groupofxg.github.io/toric-cy-fibration-catalogue/?view=census) counts projections. Choose a fiber type to inspect individual records.

## Candidate decisions, geometry and coexistence

[KS records](https://groupofxg.github.io/toric-cy-fibration-catalogue/volumes.html) · [Paper results](https://groupofxg.github.io/toric-cy-fibration-catalogue/paper.html) · [Checksums](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.1.0/SHA256SUMS.txt)

The v1.1.0 extension covers all **473,800,776** polytopes, including 29,223 without a candidate. For each of **2,264,992,252** original candidates it gives the fiber type, the single-projection decision and the flatness obstruction when applicable. The geometry volumes store ordered vertices in N and a one-based source row. The certificate volumes cover the 9,620 reconciled polytopes. Some legacy exclusions retain only their branch status. See the [independent examples](examples/) for two small proofs.

| Marked pairs | Common CY | Full FRST | Reduced FRST |
| --- | ---: | ---: | ---: |
| Genus one | 23,789,479 | 23,652,818 | 17,536,124 |
| Both flat | 10,127,958 | 10,085,558 | 7,661,303 |
| Both flat elliptic | 9,318,176 | 9,294,008 | 7,085,442 |

[Compare q3 and q5](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658_q5&contains=3,5) to see a pair which coexists on the hypersurface without a common ambient realization. Labelled exact signatures and the original forbidden sets refer to reduced FRST. The paper tables add the three-level comparison, a 560-triple lookup and the multiplicity-vector crosswalk. The pair summary file uses first_scope = 0 for reduced, 1 for full but not reduced, and 2 for CY only. Pick a threshold of 0, 1 or 2 and sum each row at most once. Endpoints a and b are unordered.

```sh
python tools/ks_data.py P7_K5_q1
python tools/ks_data.py P36_K209429 --only certificates
python tools/layers.py toric-cy-fibrations-v1.0.0.zip supplement-v1.1.0.zip P13_K4658
python examples/verify.py
```

The first two commands use byte ranges and verify each compressed block. To read offline, download ks-manifest.json and the relevant unopened ZIPs into the same directory and use `--directory DIR`. Keep the original K slot and zero-based q. A rejected projection has null flatness. The two-volume join in the third command runs locally. In Python, `layers.records(core, supplement, h=13)` streams a whole Hodge block.

Geometry in the release and examples is adapted from the [Kreuzer–Skarke list](https://huggingface.co/datasets/calabi-yau-data/polytopes-4d) ([hep-th/0002240](https://arxiv.org/abs/hep-th/0002240)), regrouped by h11 and encoded in indexed blocks. The adapted geometry is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Core data · v1.0.0

| File | Contents |
| --- | --- |
| [Core ZIP, 2.11 GB](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/toric-cy-fibrations-v1.0.0.zip) | 3,652 compressed TSV files, 14 CSV tables, manifest, checksums and an offline Python reader |
| [Paper tables, 1.39 MB](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/fibration-tables-v1.0.0.zip) | The same 14 summary tables and their conventions |
| [SHA256SUMS.txt](https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/SHA256SUMS.txt) | SHA-256 digests for both archives |
| [Download one file](https://groupofxg.github.io/toric-cy-fibration-catalogue/#data) | Individual CSV tables or a verified TSV selected by Hodge number and slot interval |

The core records cover polytopes with at least one realizable projection. The census tables include aggregate counts for the full KS sample. In v1.0.0 the corrected split-fiber calculation replaces 318 G2 factors by D4 on 288 F1 projections. The nonabelian column is available for flat maps. The [field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html#schema) gives the conventions for unavailable values, torsion and signatures.

### Query from Python

The v1.0.0 [reader](tools/catalogue.py) uses Python 3.10 or later and the standard library. From this repository, use the live manifest to retrieve a single record.

```sh
python tools/catalogue.py https://groupofxg.github.io/toric-cy-fibration-catalogue/data/manifest.json --id P13_K4658_q5
```

Inside the extracted core ZIP, run the bundled reader against the local manifest.

```sh
python catalogue.py manifest.json --h11 13 --flat 1 --limit 5
python catalogue.py manifest.json --h11 13 --pairs --shared-k3
python catalogue.py manifest.json --h11 13 --signatures --size 3
```

Each table groups all projections of a polytope together. The reader checks the digest before returning results. Schema 2 is the archival format. Schema 3 stores the web index with a second digest for the original uncompressed TSV. Both give the same records.

### Build the web edition

Extract the v1.0.0 core into a directory called archive. Put supplement-v1.1.0.zip, ks-manifest.json and pair_counts.csv from v1.1.0 in the current directory. On Linux with g++, Node.js 20+ and Python 3.10 or later, run

```sh
python tools/build_pages.py archive public
python tools/add_layers.py public .
git fetch --no-tags --depth=1 origin refs/heads/data/filters-v1.1.0
python tools/install_query.py public
node tests/verify_query.js public
node tests/verify_web.js public
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost](http://127.0.0.1:8000/). The verifier runs the browser decoder over every part and compares all reconstructed TSV digests with the original release. The deployment workflow builds the static site on GitHub from the pinned archive. The repository contains the site source and readers. STIX Two Text is provided under the [SIL Open Font License](docs/fonts/stix-two-text-OFL.txt).

The online reader uses [xz-decompress](docs/vendor/LICENSE.txt) to unpack the geometry and candidate blocks in a worker. With the 36 geometry and 10 candidate ZIPs in `release-dir`, run the following optional check to compare every realizable label with the reconstructed projection rows and their obstruction codes.

```sh
node tests/verify_records.js public release-dir
```

Run the unit tests with

```sh
node tests/check.js
python -B -m unittest discover -s tests
```
