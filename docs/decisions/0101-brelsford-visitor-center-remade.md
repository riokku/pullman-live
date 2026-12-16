# 0101: Brelsford WSU Visitor Center remade from photos

## Context

The Brelsford WSU Visitor Center was painted in an early batch from a rough block model. WSU's photos, an aerial view and the 2024 lidar survey show the real building. It is the first stop for visitors driving in on East Main Street. It is a low crimson block on its north side and a glass hall on its south side, under one wide roof that slopes gently down to the east. The roof's top is pale, its edge is thin and its ceiling is warm wood, held up on wood posts. Off its west corner, giant grey WSU letters stand on a paved pad, a favourite spot for photos. After the Jordan Schnitzer Museum of Art (decision 0100), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/brelsford_visitor_center.py` builds the center in Blender, straight in the map's frame on the OpenStreetMap outline. It builds:
  - the crimson block in WSU crimson from the brand site, with its pale flat roof, roof units, doors on the north side and a slot window on the west;
  - the glass hall with dark mullions and a transom, its doors and a crimson panel on its west side;
  - the big roof at the survey's heights, about 6.2 m at its west edge and 5.1 m at its east edge. It has a tan top, a thin pale edge and a wood ceiling, on wood posts, and reaches out over the crimson block with a band of glass under it;
  - the giant W, S and U, built as thick letters from stroke outlines, standing on their pad and turned and leant a little, as the real ones are.

  It's about 600 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters are built shapes, not painted on, so the shared painted sheet keeps its room.

## Consequences

- The center now looks like the real one: the crimson block and glass hall under the floating wood-lined roof, with the WSU letters out front.
- The real letters are stone with a rough face. Ours are plain grey, and their exact sizes and angles are estimates from photos.
- The east and north walls show less in the photos; their doors and windows are estimates.
