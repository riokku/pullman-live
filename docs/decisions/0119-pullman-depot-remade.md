# 0119: Pullman Depot Heritage Center remade from photos

## Context

The Pullman Depot Heritage Center, Pullman's old Northern Pacific railway depot on North Grand Avenue, was painted in an early batch from a rough block model. A photo of it, an aerial view and the 2024 lidar survey show the real building: long and low, of dark red brick under steep red metal roofs, bending with the old railway line. It was the first town landmark with a good photo to rebuild after the campus halls (decisions 0105 to 0118).

## Decision

- **True shape, built from a script.** `docs/painting/pullman_depot_heritage_center.py` builds the depot in Blender. Each part is laid along its own line, because the building bends: the north wing is turned about 3 degrees from north and the rest about 16. It uses the same roofs as Daggy Hall (decision 0118): seven overlapping parts, each roofed with the lowest of its own slopes, so they meet in real valleys. The finished roofs are within about a metre of the survey. It builds:
  - the tall middle, its steep roof crossed by two gables with small windows high in their ends, and three tall brick chimneys with corbelled tops;
  - low red canopies along both long sides of the middle, on white brackets, as at a railway platform;
  - the north wing with its gable facing North Grand Avenue and a white name board reading PULLMAN, in block letters;
  - the hipped freight room at the south end;
  - dark red brick walls on a grey stone base, with tall white-framed sash windows under stone lintels and white doors on the east, red metal roofs with white eaves, and old-style lamps.

  It's about 1,300 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The board's letters are built shapes, so the shared painted sheet keeps its room.

## Consequences

- The depot now looks like the real one: a long brick station under red roofs, gables and chimneys.
- The photo shows the north and east sides. The other walls, the doors and the canopy on the west are estimates. The board reads PULLMAN as a station's would; the real board shows the name of whoever uses the building, so we left that and the shop signs out. The old railcar beside it is not part of this model.
