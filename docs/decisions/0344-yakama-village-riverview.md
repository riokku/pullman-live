# 0344: Yakama Village and the Riverview Apartments, matched to photos

**Context.** After University Crossing and Valley Crest Village (decision 0341), two more apartment complexes were still plain boxes made from map data, in colours and with balconies they don't have: Yakama Village, WSU's family housing off Forest Way, and the Riverview Apartments on the Bypass Drive hill. The map showed Riverview with no parking at all.

**Decision.** Seventeen models, from two scripts on top of `docs/painting/village_kit.py`. Every roof, step, ridge height and small gable is where the 2024 lidar survey's own points put it. The walls come from photos, which were looked at and never copied.

| Building | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| Yakama A, B, C, D, E, F, G, H, J, K | 1,921 / 868 / 908 / 1,086 / 978 / 951 / 1,239 / 1,456 / 1,348 / 754 | the survey, the aerial view | their walls follow the photo of L; the backs, the ends, and the flats at the ends of G, H and K |
| Yakama E's low wing | 198 | the survey, the aerial view | its door and windows |
| Yakama L | 1,482 | the university housing page's photo of its front | the back, the west end |
| Riverview north (N) | 2,934 | a listing's photo of its front | the back and the ends |
| Riverview south (W, S) | 1,834 / 3,018 | the survey, the aerial view | their walls follow the photo of N |
| Riverview office and shed | 304 / 114 | the survey, the aerial view | everything but their shape |

- Riverview has three storeys in front and four behind: the survey shows the hill falling a storey, and a listing says four.
- The lots, walks and play yard at Riverview, and the spruces and clipped shrubs by Yakama L, are in `src/sites/` and `src/parks/`. The play yard's tower is a stand-in.
- Left out: Yakama's fenced bin yards, and the three-storey buildings south and east of L, which are a different design.

**Consequences.** Seventeen more models of 20 to 110 KB each. A clear photo of any back or end wall would settle the estimates, and one change to a script then corrects every building that shares it.
