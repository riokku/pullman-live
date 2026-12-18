# 0112: The Fine Arts Center remade from photos

## Context

The Fine Arts Building, known on campus as the Fine Arts Center, was painted in an early batch from a rough block model. WSU's photo of its south front, an aerial view and the 2024 lidar survey show the real building. It is WSU's concrete arts building of the 1970s on the east side of campus, by Northeast Stadium Way, set into a hill: its roof is about 27 m above the lots to the south but only about 11 m above the plaza to the north. After WSU Health & Wellness Services (decision 0111), it was the next landmark with a good picture to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/fine_arts_building.py` builds the building in Blender, square to the map, on the OpenStreetMap outline. The outline is split where the survey's heights change. It builds:
  - the main block at the survey's height, its walls following the hill down, with up to six floors on the south side and two on the north;
  - board-formed concrete walls with a band of windows on every floor that stands clear of the ground, each under a deep concrete hood, and concrete piers dividing the long walls, with a narrow bay of dark red brick at each end;
  - a taller concrete box over the middle of the south half, and a raised block at the west end with a brick panel;
  - concrete stair towers and flues rising above the roof where the survey shows them, several with brick panels, as the photo shows;
  - over the studios in the east half, two saw-tooth skylights with their glass facing north, a clerestory and a glass spine between them;
  - two low wings on the south side, each with a glass front under a dark band onto an open court ringed by planters of sagebrush. The east court is the old museum's entrance, with MUSEUM OF ART and WSU in white block letters over its glass, as the photo shows;
  - the FINE ARTS CENTER sign wall by the walk, the north entrance with its concrete canopy on the plaza, and three lamps along the south walk.

  It's about 3,800 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters are built from small shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: a stepped concrete mass with dark window bands, brick and towers on its hillside.
- The photo shows the south front. The other walls, the skylights' glass and the north entrance are estimates from the aerial view and the survey.
- The museum has since moved to the Jordan Schnitzer Museum of Art, but its letters are kept because the photo shows them.
