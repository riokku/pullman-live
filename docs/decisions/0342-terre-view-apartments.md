# 0342: The apartments round Terre View Drive, matched to photos

**Context.** The apartment complexes off Terre View Drive and Westwood Drive were plain blocks put together by rule: invented colours, roofs, stairs and balconies, on bare grass. The Flats at Terre View (Buildings A to E and its office) and Birch Hills (Buildings A to V and its office) are large, and the Terre View buses pass them.

**Decision.** All 29 buildings are modelled from their real look. Outlines, roofs, heights and ground come from the 2024 lidar survey's own points. Walls, windows, doors, balconies and colours come from the complexes' own photos, which were looked at and never copied. `docs/painting/apartment_kit.py` holds the parts they share, and each complex has one script, as its buildings are one plan in several versions.

| Building | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| The Flats, Building E | 4,979 | the complex's photos, drawing and site plan | the back, and the parking floor under the building |
| The Flats, Buildings A to D | 2,004, 1,114, 2,002 and 1,994 | the complex's photos of each | the backs; D's far side follows C's |
| The Flats, office | 989 | the complex's own drawing and the aerial view (no photo found) | colours, and the north and west windows |
| Birch Hills, plain (D K M N S T V) | about 2,050 each | rental listing photos of V and of the row it stands in | each building's unseen sides, which follow the plan |
| Birch Hills, with end pieces (A C E G H I L P Q R U) | about 2,040 each | listing photos of A and C | the same, the end windows, and the one-floor pieces on A, H, I, M and Q |
| Birch Hills, with wings (B F J O) | about 2,710 each | listing photos of a maroon-trimmed one and its wing, and of O | the same |
| Birch Hills, office | 412 | two listing photos | north and west windows |

- Birch Hills has two paints: cream shakes, sage boards and maroon beams on A to K, and tan shakes, grey boards and barn red on L to V.
- Each letter is on the side of the building that faces its parking.
- The lots, walks, planted corners and the grass bank between the carports are in `src/sites/`, traced over an aerial photo.
- Signs are the real names and letters in plain lettering, with no logos.

**Consequences.**

- Each building is its own landmark, because each is fitted to its own hill. Together they add about 2.5 MB to the download.
- The carports and garages stay as the map's own simple ones.
- All 29 were built again after decision 0347, so their roofs show real courses of shingles, as the photos do. The Flats' roof colours match their photos and are kept; Birch Hills' came out too brown, and are a cooler grey now. Its shake walls are drawn as rows of boards: the map's round shingles don't suit a wall.
- The complexes further along Terre View Drive and Merman Drive can use the same kit.
