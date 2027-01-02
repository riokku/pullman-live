# 0368: Terrace, Chief Joseph Village and Kamiak, matched to their photos and floor plans

**Context.** The last three of WSU's apartment villages north of campus still stood as plain boxes in made-up colours, without their lots and walks.

**Decision.** 45 models, one for each building on the map, from three scripts on top of `village_kit.py`. Which building belongs to which village comes from the university's own map of its student housing (July 2024). Roofs, steps, stairs, wings and ridge heights are where the 2024 lidar survey's own points put them. The photos and plans, all from the university's housing pages, were looked at and never copied.

| Buildings | Triangles each | Compared with | Estimated |
| --- | --- | --- | --- |
| Terrace, 9 blocks | 1,096 to 1,432 | the photos of G's and B's fronts, the plans | the backs; the letters on the other blocks; the windows in the east ends |
| Chief Joseph, 6 buildings in 15 pieces | 972 to 4,189 | the photo of E's front, the floor plans of B to F | the whole south side's colours and railings; all of A's windows, which follow D's |
| Kamiak, 13 blocks in 21 pieces | 602 to 1,156 | the one outside photo, the plans of both flats | which way round each pair of flats is; the stairs' doorways; the back windows' sizes |

- Chief Joseph's stairs carry their flats' numbers on B to E, as in the photo, with the numbers the plans give. A has no plan and F's stairs are of another kind, so theirs are plain.
- Kamiak's two shapes follow from its plans: two-bedroom flats behind one gallery, or one-bedroom flats back to back with a gallery on both sides.
- Where the ground stands higher than a lower floor, its windows and doors show only as far as they clear the ground.
- Boards' shadow lines lie on walls of one piece (`LIGHT` in the kit), which keeps the downloads small.
- The lots, planted islands, walks, patios and play beds are in `src/sites/` and `src/parks/` (`terrace-apartments`, `chief-joseph-village`, `kamiak-apartments`), traced over the aerial view. It shows climbing frames in Terrace's and Kamiak's play beds but not which kind, so each has the map's ordinary one.

**Consequences.** 45 more models, and every WSU village north of campus is now built from real evidence. Photos of Chief Joseph's south side and Terrace's backs would settle most of what is estimated.
