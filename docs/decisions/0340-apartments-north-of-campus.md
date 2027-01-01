# 0340: The apartments north of campus, matched to photos

**Context.** Between Valley Road, Stadium Way and Brandi Way stand four student apartment complexes, all run by one local company. On the map they were plain blocks named "Building A", "K" and so on, and several share a name. Their areas and addresses in OpenStreetMap, checked against the roofs in the aerial view, tell them apart:

| Complex | Its buildings of 450 m² or more | State |
| --- | --- | --- |
| Emerald Downs, 910 NE Providence Court | A, B, C, D, F, G, H, I, J, K, Q | done |
| Churchill Downs, 1365 NE Brandi Way | A, B, D, F, G, H, I, K, M, O (named with the letter only) | done |
| Pimlico, 1455 NE Brandi Way | G, H, J, K, L, JJ, LL | to come |
| Providence Court, 880 NE Providence Court | A, B, C, E | to come |

**Decision.** Blocks, wings, ridges and eaves come from the lidar survey; the walls come from the complexes' listing photos (on WSU's off-campus housing site and Rentable), which were looked at and never copied. Three complexes share one design, so `docs/painting/downs_kit.py` holds its parts, and each complex has a script with a table of its buildings. Each model is 1,500 to 3,500 triangles.

| Seen in photos | Estimated |
| --- | --- |
| Emerald Downs: the three-storey face (buildings M and P), a two-storey gabled wing, the deck and stone bay above Valley Road, the tower behind the entrance sign | the photos don't name A to K or Q, so each repeats the design its roof shows; Q's west side; the ends and uphill side of the tower wings |
| Churchill Downs: O from its walk, a building with a two-storey wing each side, three views of the corner towers, a flat-fronted building with chimneys | that A, B, D and M repeat O; F, G, H, I and K's flat bays; G's two odd wings; the sides away from the lots |

- Letters are the buildings' own, in plain type. Which side each hangs on is a guess (the side facing the lot), except O's. Entrance signs are left out.
- Parking lots, walks and planted islands are traced over the aerial view (`src/sites/emerald-downs.ts`, `churchill-downs.ts`). Each carport is part of the nearest model.
- On a hill, a face shows only the floors that stand clear of the ground.

**Consequences.** Smaller neighbours in both complexes (such as Emerald's E, L, M, N, O, P and R) are still plain blocks beside the new ones. The same kit can build them, and Pimlico, from a few measurements each.
