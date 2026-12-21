# 0165: Imported Car Service remade

## Context

Imported Car Service is a garage off Southeast Bishop Boulevard, near Southeast Johnson Road. Its OpenStreetMap outline is about 22 m by 13.5 m, turned about 6 degrees to the map, with its long front facing south across the lot. The aerial view shows a low gable roof and a small flat-roofed office at the south-west corner.

The first model was read from the aerial view alone, so its colors and sign were estimates. Written notes taken by hand from Street View pictures of July 2025 now describe it:

- tan horizontal siding with brown trim, under a low gable roof with grey shingles;
- one large picture window and a glass office door at the left, then a row of white roll-up doors with window strips, in brown frames;
- a small white oval sign with a dark rim over the office door, with IMPORTED CAR SERVICE in black block capitals;
- a railway level crossing with crossbuck signs just east of the garage.

## Decision

- **Matched to the notes.** `docs/painting/imported_car_service.py` keeps the true shape and builds:
  - tan siding with brown corner boards and fascia, under a grey shingle gable roof;
  - the office with its picture window and glass door, under its flat roof;
  - the white roll-up doors with a strip of windows across each, in brown frames;
  - the small white oval sign with its dark rim and black letters over the office door;
  - two white crossbucks on posts where the service road to Bishop Boulevard crosses the old railway track, one each side of the track, on the right of each way in.

  It's about 720 triangles.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The sign isn't lit; the notes show a small painted sign.

## Consequences

- The garage now reads as the real one: tan with white doors and its small oval sign, with the crossing beside it.
- Still estimates: the heights, the side and back windows, and where exactly the crossbucks stand. The crossbucks' RAILROAD CROSSING lettering is left off; it would be too small to read.
