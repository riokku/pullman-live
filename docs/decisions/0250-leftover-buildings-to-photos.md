# 0250: The leftover buildings, matched to photos

**Context.** Six buildings and their grounds still didn't look like today's photos: Kamiak Elementary, Living Faith Fellowship (whose roof was wrong), the Chevrolet dealership, the Crop Improvement Association's office on Hopkins Court, the Grimes Way steam plant and Village Centre Cinemas.

**Decision.** Each was compared with photos and the aerial view first; none matched, so all six are remade. Roofs, outlines and heights come from the 2024 lidar survey's own points. What the walls look like comes from the photos, which were looked at and never copied. `docs/painting/slope_kit.py` holds the parts they share.

| Building | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| Kamiak Elementary | 6,277 | the architect's photos, a 2019 news photo | gym's north and west walls, the service end, part of the west side |
| Living Faith Fellowship | 3,040 | the aerial view only | wall colour, windows and doors |
| Chevrolet and its two sheds | 3,092 | two of the dealer's photos | number of garage openings, back and east walls, shed doors |
| Crop Improvement Association | 1,613 | a 2025 Port of Whitman aerial | the north, east and front walls' windows, and the doors |
| Grimes Way steam plant, its small building and tank | 5,222 | the aerial view only | doors, louvres and wall colour |
| Village Centre Cinemas | 4,685 | a Cinema Treasures photo, two 2024 news photos | the ends and the back |

- Their walks, lots, beds, playgrounds and walls are files in `src/sites/` and `src/parks/`, traced over the aerial view.
- Signs are the real names in plain letters. The carmaker's emblem and the university's are left out.
- The cinema closed in September 2024 and a church has since bought the building. No source shows the signs changed, so it keeps the last look photographed.
- `tools/landmark-footprint.mjs` has a new `--around` option, which gives the ground's height on all four sides of a building.

**Consequences.**

- The sheds and small buildings beside the dealership and the steam plant are part of those models, so the map's own plain ones there are taken away.
- When a ground-level photo of the church or the steam plant turns up, or the cinema's new owner changes its front, only that building's script needs to change.
