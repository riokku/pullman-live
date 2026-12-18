# 0106: Heald Hall remade from photos

## Context

Heald Hall was painted in an early batch from a rough block model. WSU's photo of it, an aerial view and the 2024 lidar survey show the real building. It stands in the middle of campus, just south of Eastlick Hall and between Veterans Mall and Abelson Hall. It is a tall block of tan panels between white fins, on ground that falls away to the west. After Cleveland Hall (decision 0105), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/heald_hall.py` builds the hall in Blender, square in its own frame and turned about 3 degrees to sit on the OpenStreetMap outline. It builds:
  - the block at the survey's height, about 23 m, with white fins standing out from every wall at each bay, rising from the ground to just above the roof, and a wider white post at each corner;
  - tan panels between the fins, each with a dark green window on every floor, the windows stepping from side to side up the walls as in the photo;
  - red brick round the bottom floor wherever the ground falls away and leaves it showing;
  - a pale coping round the flat roof, and the plant room with its louvres where the survey shows it;
  - a door on the low west side, with a step and a white canopy, and two lamps.

  It's about 2,300 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: the tall tan block striped with white fins.
- The photo shows two walls. The door, the brick and the plant room's look are estimates, and the real windows have air-conditioning units in some of them, which ours leave out.
