# 0099: Smith Gym remade from photos

## Context

Smith Gym was painted in an early batch from a rough block model. A WSU photo of its south front, an aerial view and the 2024 lidar survey show the real building. It's a tall brick hall running north to south under a long grey-green pitched roof, with a band of windows along each side above flat-roofed brick wings. The south front is a big brick gable with a frieze of little stepped brick arches under its coping and a stone diamond near the peak. A stone band runs across it, and a stone entrance bay holds tall glass over the doors, a sign reading WOMEN'S HEALTH AND PHYSICAL EDUCATION and a lamp either side. A short bridge with concrete rails crosses to the doors. After Terrell Library (decision 0098), it was the next landmark with a good photo to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/smith_gym.py` builds the gym in Blender, straight in the map's frame on the OpenStreetMap outline. It builds:
  - the hall at the survey's heights: eaves 19.2 m and ridge 23.6 m above where the map seats it, with a ridge cap and a row of roof vents as in the aerial view, and a band of windows along each high side wall;
  - the wings' flat roofs at 16.1 m behind brick parapets;
  - the south gable with its coping, the stepped-arch frieze, the stone diamond, the stone band, and rows of white-framed windows either side of the entrance, with three windows over it;
  - the stone entrance bay: pilasters, a carved panel, the tall window over the doors, the sign with its words in dark block letters, two lamps, and the bridge's rails;
  - a plainer north gable, and windows, the stone band and parapets round the other sides.

  It's about 3,400 triangles.
- **The sign's letters are built from small flat pieces**, so no picture is needed and the shared painted sheet keeps its room.
- **Some windows stay dark at night.** About a quarter, chosen with a fixed seed. The entrance and its lamps always glow.

## Consequences

- The gym now looks like the real one from the mall: the brick gable with its arches, the stone entrance and its sign.
- The photo shows only the south front. The other walls' windows follow the same pattern, spaced from the survey's heights, and are an estimate.
- The real frieze, carving and window panes are finer than the map can show. The frieze is simplified to a repeating row of brick steps, and the carving to a plain pale panel.
