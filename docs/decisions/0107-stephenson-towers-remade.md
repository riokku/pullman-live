# 0107: Stephenson towers remade from photos

## Context

Stephenson North, South and East were painted in an early batch from rough block models. WSU's photo of them, an aerial view and the 2024 lidar survey show the real buildings. They are the three tall residence towers on the south-east edge of campus: Stephenson North by Northeast Stadium Way, and South and East side by side near East Main Street, joined by the low Stephenson Complex. All three are the same design. After Heald Hall (decision 0106), they were the next landmarks with a good photo to rebuild.

## Decision

- **One script for all three.** `docs/painting/stephenson_towers.py` builds whichever tower it is asked for in Blender, square to the map, from its own OpenStreetMap outline, its lidar ground and the shared design. Each tower has:
  - square orange-red brick walls at the survey's height, about 36 m, with twelve floors above a tall ground floor;
  - deep brick piers running up every wall, wider at the corners, rising past the roof and stepping back at the top so they stand above it like a crown;
  - between each pair of piers, a column of windows, one on every floor, each with a grey concrete panel under it, as in the photo;
  - a grey concrete band over the ground floor, which has a door in the middle of each wall where the ground allows and dark windows beside it;
  - a flat roof with a brick plant room where the survey shows it, with louvres near its top;
  - lamps by the doors.

  Each is about 3,700 to 3,900 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The towers now look like the real ones: tall brick blocks striped with deep piers.
- The photo shows two walls of two towers. The doors, the plant rooms' look and the ground floor's windows are estimates, and the low Stephenson Complex between them is left as it was.
