# 0113: The WSU Public Safety Building remade from photos

## Context

The WSU Public Safety Building, home of the WSU Police, was painted in an early batch from a rough block model. WSU's photos of its lobby corner and of its west front from across the street, an aerial view and the 2024 lidar survey show the real building. It is a one-storey building on the east edge of campus by Southeast Olympia Avenue. After the Fine Arts Center (decision 0112), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/wsu_public_safety.py` builds the building in Blender, square to the map, on the OpenStreetMap outline. It builds:
  - red brick walls on a concrete base, with a band of grey metal siding above them up to the roofs, small windows in the brick and strips of high windows in the siding;
  - three sloping metal roofs at the survey's heights: the north and middle roofs meet in a valley, the middle roof rises south to about 6 m, and steps down to the south roof over a strip of high glass. Each roof has deep eaves lined in orange wood, as the photos show;
  - a raised clerestory box over the south roof where the survey shows it;
  - on the west front, the lobby's tall glass wall between concrete piers, its door, and glulam beams reaching out under the eaves;
  - PUBLIC SAFETY BUILDING in white block letters beside a small crimson mark on the brick by the lobby;
  - the radio mast on the roof, the flagpole flying the US flag on the lawn, and two lamps by the walk.

  It's about 1,000 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters and the flag's stripes are built from small shapes, so the shared painted sheet keeps its room.

## Consequences

- The building now looks like the real one: low brick under grey siding and big sloping roofs, with its glass lobby on the west.
- The real sign has WSU's shield and mixed-case letters. Ours is a crimson mark and plain block letters.
- The photos show the west front and the lobby corner. The other walls' windows, the flagpole's exact place and the mast's shape are estimates.
