# Reduced FRST witnesses, batch 01

This batch contains original lifts and cones for 200,870 realizable labels on 118,026 polytopes. It complements the supplementary certificates. The [catalogue](https://groupofxg.github.io/toric-cy-fibration-catalogue/?id=P13_K4658_q5) joins each witness to the projection table by (h11, K, q). See the [field guide](https://groupofxg.github.io/toric-cy-fibration-catalogue/guide.html#evidence).

Each .bin is gzip-compressed JSON Lines. Its name gives h11 and the first K slot. Each row is `[K, ordered_points, witnesses]`. Each witness is `[decision, exact_signature, integer_heights, maximal_cones]`. Point 0 is the origin at height 0. Decimal strings give heights for points 1 through N, in order. Indices in each maximal cone address the stored point table. An empty signature realizes no projection and is omitted.

Geometry adapted from the [Kreuzer–Skarke list](https://huggingface.co/datasets/calabi-yau-data/polytopes-4d) ([hep-th/0002240](https://arxiv.org/abs/hep-th/0002240)). Adapted geometry is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
