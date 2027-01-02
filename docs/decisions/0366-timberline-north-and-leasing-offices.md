# 0366: The rest of Timberline, three leasing offices, and walks that end at the lots

**Context.** Decision 0363 left Timberline on the Green's buildings north of Terre View Drive, and the leasing offices, as plain blocks. Some walks there also ran over painted parking spaces, because that's how they are drawn in OpenStreetMap.

**Decision.** 39 more models, made the same way: the lidar survey's own points for roofs, heights and ground, and photos for the look (looked at, never copied).

| Models | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| Timberline A to N north of Terre View Drive, 35 | 933 to 2,206 (most 1,273) | three listing photos of A to D from near the ground, a view from a flat's window toward I to N, the complex's site plan and an aerial photo | the colours of E to H, which follow A to D by their roofs; the stair halls' doors and windows; the white walls beside them, seen only from the air |
| Timberline's office and pool | 1,655 | two listing photos, of its front and its pool | windows on the north and east sides; where the chairs stand |
| Aspen Village's office, in two models | 700 and 358 | a listing photo of the front | the backs' windows and doors |
| Maple Valley's office | 1,066 | a listing photo of the front | the backs' windows and doors |

- The 17 buildings of 0363 were checked against the same photos and built again: their balcony side is slate blue from end to end, with two rooms between each pair of balconies and wider balconies.
- `SiteFix` has a new optional list, `ways.cuts`: it takes out the stretch of a mapped path between two of its points and keeps the path on both sides. It's used where a path lies along or across a lot and the aerial photo shows no crossing. Walks that only overrun at the end are pulled back with `ways.points`.
- The lots, walks and pool terrace north of Terre View Drive are in `src/sites/timberline.ts`, traced over an aerial photo.

**Consequences.**

- The listing photos show the complex's former name, The Ruckus, on a sign. The map keeps its present name, and the sign isn't modelled.
- The plain blocks along Westwood Drive are Maple Valley's other buildings (G to P, and R): the survey shows the same plans. They come next, with the carports left as they are.
- The new models add about 2.3 MB to the download.
