# 0362: Nez Perce Village and Steptoe Village, matched to their photos and floor plans

**Context.** Two of WSU's apartment villages on the north side of campus still stood as plain boxes in made-up colours, with no lots or walks. Many buildings there look alike, and the villages border one another.

**Decision.** 45 models, one for each building on the map, from two scripts on top of `village_kit.py`. Which building belongs to which village, and its letter, comes from the university's own map of its student housing (July 2024), checked against the addresses in OpenStreetMap. Roofs, steps, stair bays, decks and ridge heights are where the 2024 lidar survey's own points put them. The photos and plans were looked at and never copied.

| Buildings | Triangles each | Compared with | Estimated |
| --- | --- | --- | --- |
| Nez Perce flats, one storey: A, B, D, F | 1,074 to 1,270 | the housing page's photos of a flat's front and back, and its plan | the small end room's door |
| Nez Perce townhouses: C, G, H, J to N, P to U | 1,266 to 1,664 | the photo of a row's front, the plan | the backs, above the patios; the blank ends |
| Steptoe flats with the stairs set in: D, G, K, N, W (6 pieces) | 1,156 to 3,520 | the photo of G's front, the plans | the backs' windows and the decks' railings |
| Steptoe flats with stair bays: A, B, C, F, J, L, R, T, V (13 pieces) | 824 to 2,558 | the photo of a two-floor block's front, the plans | the same |
| Steptoe townhouses: E, H, M, P, Q, S, U, X | 756 to 3,932 | the survey, the aerial view, the plan | no photo shows them: boards and colours follow the flats; the canopies' posts; the doors |

- Steptoe has two roof colours, brown and pale grey-tan: each block has the one the aerial view shows.
- On Steptoe's big blocks the boards' shadow lines lie on walls of one piece (`LIGHT` in the kit), which takes half the triangles.
- The lots, planted islands, walks and play courts are in `src/sites/` and `src/parks/` (`nez-perce-village`, `steptoe-village`). The play courts have their bark and concrete but no climbing frames: no photo shows which ones stand there.
- Nez Perce's tiny shed, which the university's map letters I, isn't on ours, so it is left out.

**Consequences.** 45 more models. A photo of a Steptoe townhouse would settle most of what is estimated. Terrace, Chief Joseph and Kamiak villages are still plain, and the same university map says which buildings are theirs.
