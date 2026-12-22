# Toric Calabi–Yau fibration catalogue

[Open the catalogue](https://groupofxg.github.io/toric-cy-fibration-catalogue/) · [Field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html)

**Interface preview.** The public site contains synthetic UI examples only. No research dataset has been released here. Example IDs beginning with `EX` have no scientific meaning.

The catalogue is designed to compare genus-one fibrations of toric Calabi–Yau threefolds in a common resolution.

- **Projections** filters maps by Hodge numbers, fiber polygon, flatness, section, base rays, multisection degree, Mordell–Weil group and physics fields.
- **Coexisting pairs** requires a single exact signature containing both labels. Each unordered pair counts once. Shared K3 directions can be required separately.
- **Fiber census** groups the matching projections by polygon. Select a polygon to inspect its members.

A record lists every realizable projection of its polytope, its exact signatures of size at least two, and the primitive covectors common to the maps in each signature. Searches are linkable. Page exports are CSV and record exports are JSON.

## Run the preview

From the repository root, run `python -m http.server 8000 --directory docs` and visit [localhost](http://localhost:8000/). The reader uses a Web Worker and requires HTTP on localhost or HTTPS. Run the synthetic checks with

```sh
node tests/check.js
python -B -m unittest discover -s tests
```

The frontend uses native browser APIs. STIX Two Text is bundled under the [SIL Open Font License](docs/fonts/stix-two-text-OFL.txt).

## Data interface

The source checkout is separate from the release files. [build_index.py](tools/build_index.py) creates a local manifest and gzip-compressed TSV shards from sorted, validated input. A polytope always stays in one shard. Each manifest entry gives its Hodge number, inclusive slot interval, row count, compressed size and SHA-256 digest. Shards contain no header. Their column order is defined by [catalogue.py](tools/catalogue.py). The [field guide](docs/guide.html) describes the quantities.

The browser and Python reader check the SHA-256 digest before reading records. In a release, the browser resolves each path relative to a pinned manifest. Serve gzip files as binary objects without a transport-level Content-Encoding header. The sample configuration intentionally sets the manifest to null. Building a local index cannot publish or enable it.

For local analysis, supply a manifest and its corresponding shards to the reader.

```sh
python tools/catalogue.py path/to/manifest.json --h11 12 --fiber 8 --flat 1
python tools/catalogue.py path/to/manifest.json --h11 12 --pairs --shared
```

Related resource · [Toric Calabi–Yau orientifold catalogue](https://groupofxg.github.io/toric-cy-orientifold-catalogue/)
