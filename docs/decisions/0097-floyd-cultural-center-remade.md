# 0097: The Elson S. Floyd Cultural Center remade from photos

## Context

The Elson S. Floyd Cultural Center was painted in an early batch from a rough block model. WSU's photos and the 2024 lidar survey show the real building, which opened in 2018 on the slope between East Main Street, below it to the south-west, and Southeast Spokane Street, above it to the north. It is two rounded halls under one swelling roof of copper-coloured metal, with a row of long rounded humps along its crest. Big glued-wood beams fan out past its wavy eaves all the way round. Along its south-west side, facing the street, runs a curved wall of glass on a dark stone base under a band of grey metal; the rest is dark stacked stone. A tall drum of rusted steel panels stands at its west end, by a small terrace with a fire bowl and boulders. Down by the street, a curved stone wall carries WASHINGTON STATE UNIVERSITY and the Cougar shield. After The Spark (decision 0096), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/elson_s_floyd_cultural_center.py` builds the building in Blender. It's all curves, so it is built straight in the map's frame on the OpenStreetMap outline. It builds:
  - the roof as one surface. Its height comes from a small table of the survey's roof heights on a 4 m grid, smoothed so the humps don't count. The eaves stand 1.3 m out and rise and fall gently, with a deep wooden edge and a wooden underside;
  - six long rounded humps along the crest, where the survey finds them;
  - glued-wood beams about every 2.3 m all the way round, with their ends cut on a slant;
  - the curved glass wall: two rows of glass with dark mullions on a stone base, under the grey metal band, and lamps under the eaves;
  - glass doors at the waist on the uphill side, level with the path, and dark stone walls everywhere else;
  - the drum: fourteen rusted steel panels, stepped in and out, on a concrete base;
  - the terrace with its fire bowl (the fire glows at night) and three boulders, the planter wall along the south-west side, and the sign wall by the street.

  It's about 3,600 triangles.
- **The sign in block letters.** WASHINGTON STATE UNIVERSITY is built from small flat pieces, with the first letter of each word taller, as on the real sign. The letters glow softly at night, as the real ones are lit. Between the words is the Cougar shield in WSU crimson with a grey Cougar head, in WSU's brand colours. No picture is needed, so the shared painted sheet keeps its room.
- **Some windows stay dark at night.** About a quarter of the glass panes, chosen with a fixed seed so they're the same every time.

## Consequences

- The building now has its real shape: the swelling copper roof and its humps, the beams fanning out from the eaves, the long glass wall facing the street and the rusted drum.
- The photos show the street side and the west end. The doors on the uphill side, the stone on the north-east side and the planter wall's line are estimates.
- The survey reads about 21 m at the drum, but that is the tall spruce beside it. The photos show the drum about as tall as the eaves, so it's 9.5 m.
- The Cougar head on the shield is a simple outline. At map distances it reads as the logo, but up close it's rougher than the real one.
