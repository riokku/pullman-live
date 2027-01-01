# 0311: University Crossing and Valley Crest Village, matched to photos

**Context.** Two big apartment complexes on the north and east side of town were still plain boxes made from map data: University Crossing on North Fairway Road (its long building was the largest plain one left) and Valley Crest Village, WSU's family housing.

**Decision.** All eight buildings are modelled. Outlines, roofs and heights come from the 2024 lidar survey's own points; the walls come from photos, which were looked at and never copied. Alike buildings share a script, and each stands at its own measured place and turn. `docs/painting/village_kit.py` holds the parts they share.

| Building | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| University Crossing D, E, F | 2,960 / 2,645 / 3,056 | the builder's two photos (both of F), the leasing agent's drawing of D, the aerial view | the north ends of E and F, the notches on the lot side; that D and E repeat F |
| University Crossing A, with the shops | 5,108 | the leasing agent's drawing, the aerial view; the builder's photo shows it far off | the back, the wing, the lower doors, how many windows |
| Valley Crest A, B, C | 2,916 / 1,988 / 2,920 | the housing pages' photos (close views of both sides of B), the aerial view | that A and C repeat B, the end walls, the sheds' doors |
| Valley Crest D, the service building | 142 | the aerial view only | everything but its shape |

- No photo of the finished long building close up was found, so its front follows a drawing made before it was built.
- Signs are the real name in plain letters. The round emblem beside it is left out.
- The carports, the walks, the square with its blue shade, the lots' spaces and beds and the playground are traced over the aerial view and the survey (`src/sites/`, `src/parks/`; the carports are part of the models). The playground's tower is a stand-in.

**Consequences.** Eight more models of 21 to 165 KB each, loaded like every other landmark. A new building of either design needs only its place, turn and roof height.
