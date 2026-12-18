# 0120: BellTower Event Venue remade from photos

## Context

The BellTower Event Venue, the old stone church on SE Spring Street, was painted in an early batch from a rough block model. A photo of its south front, an aerial view and the 2024 lidar survey show the real building: a Gothic church of brown-grey rough stone with a crenellated bell tower, on ground that falls away to the west. After the Pullman depot (decision 0119), it was the next town landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/belltower_event_venue.py` builds the church in Blender, square in its own frame and turned 5 degrees to sit on the OpenStreetMap outline. It uses the same roofs as Daggy Hall (decision 0118): five overlapping parts, each roofed with the lowest of its own slopes, so they meet in real valleys. The roofs are within about a metre or two of the survey. It builds:
  - the west wing, running north to south, with its steep south gable, a rose window with white tracery between two arched windows, three windows below and a door into the base storey, and a small round window in its north gable;
  - the long nave crossing it, as tall as the survey shows, with a gable on its south side over the terrace and the chancel's gable at its east end;
  - a square bell tower at the south-west corner and a smaller tower at the other end of the south gable, both with stone string courses, arched windows, a corbelled band and a crenellated top, and a weather vane on the bell tower;
  - a many-sided bay under its own hipped roof, with wide white-framed windows;
  - brown-grey stone walls on a dark stone base storey where the ground falls away, white-framed windows (arched on the main floors), dark grey shingle roofs, stone copings along every gable, three tall stone chimneys, a raised terrace with an iron railing along the nave, and three lamps.

  It's about 2,500 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time. The belfry's louvres never glow.
- **No picture of its own.** Everything is built shapes, so the shared painted sheet keeps its room.

## Consequences

- The church now looks like the real one: a stone church with its crenellated towers and rose window facing Spring Street.
- The photo shows the south front. The north and east walls, the windows there and the terrace are estimates. The towers follow the photo; the survey shows them a little lower, perhaps because its points are sparse over such small tops.
