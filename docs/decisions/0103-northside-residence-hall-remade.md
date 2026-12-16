# 0103: Northside Residence Hall remade from photos

## Context

Northside Residence Hall was painted in an early batch from a rough block model. WSU's photo of it at dusk, an aerial view and the 2024 lidar survey show the real building. It is one of the campus's newest halls, at the north end of campus by Northeast Cougar Way. It is a five-storey U of dark red-brown brick wings round a raised courtyard deck, with the lower Northside Commons at its south tip. After the Elmina White Honors Hall (decision 0102), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/northside_residence_hall.py` builds the hall in Blender, straight in the map's frame on the OpenStreetMap outline. The outline is split where the survey's heights change. It builds:
  - the five-storey wings, about 20 m tall: brick walls with columns of windows on light grey panel strips, a dark course over the ground floor, a top floor clad in dark grey panels and a pale parapet;
  - two-storey glass lounges at the wings' corners, and rows of balconies with white rails on the south-east front;
  - the courtyard deck at about 6 m, with planting beds and a small brick pavilion;
  - the commons at the south tip, about 9.4 m tall: a glass ground floor set back behind concrete columns, with big windows in the brick above;
  - the stair and lift towers on the roof where the survey shows them;
  - the NORTHSIDE COMMONS sign in light block letters on a dark panel, on a low concrete wall by the road, and lamps along the walk.

  It's about 3,200 triangles.
- **Some windows stay dark at night.** About a quarter of the glass, chosen with a fixed seed so it's the same every time.
- **No picture of its own.** The letters are built shapes, not painted on, so the shared painted sheet keeps its room.

## Consequences

- The hall now looks like the real one: the brick U with its grey panels, dark top floor and corner lounges, round its raised courtyard.
- The real sign has serif letters. Ours are plain block letters.
- The courtyard and the north and west walls show little in the photos. Their windows, lounges, planting beds and pavilion are estimates.
