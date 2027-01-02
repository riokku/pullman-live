# 0349: Columbia Village, matched to its photo and floor plans

**Context.** Columbia Village, WSU's apartments on Forest Way, was the last complex south of campus still standing as plain three-storey boxes in made-up colours. It really has two storeys.

**Decision.** 27 models, one for each building on the map, from one script (`docs/painting/columbia_village.py`) on top of `village_kit.py`. Every roof, step, stair roof, shed and ridge height is where the 2024 lidar survey's own points put it. The survey shows two designs, and they match the two floor plans the university publishes: counted up, they come to the 54 apartments it lists. The photo and plans were looked at and never copied.

| Buildings | Triangles each | Compared with | Estimated |
| --- | --- | --- | --- |
| Flats: A, G, J, M, N, P, Q (13 pieces) | 1,121 to 1,197 | the housing page's one outside photo (taken to be P, with Q's end beside it) and the plan of the flat | the deck railings; the backs' colours |
| Townhouses: B, C, D, E, H, K, L (13 pieces; C is one piece of two halves) | 789 to 1,099, and 2,071 for C | the survey, the aerial view, the plan of the townhouse | the walls and colours follow the photo of the flats; the ends; the door colour |
| The small hall, F | 380 | the survey, the aerial view | everything but its shape |

- Where the hill falls away behind a townhouse, its patio is a deck on posts.
- The white boards are plain painted boards with a shadow line every 40 cm: the shared siding paint turned white walls brown.
- The square between F and G, two walks down to the south lot and P's shrubs are in `src/parks/columbiaVillage.ts`.

**Consequences.** 27 more models. A clear photo of a townhouse's front would settle most of the estimates, and one change to the script then corrects all of them. No university complex with plain blocks is left south of campus; the ones left are on the north side.
