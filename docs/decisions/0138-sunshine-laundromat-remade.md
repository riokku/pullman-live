# 0138: Sunshine North Laundromat remade

## Context

Sunshine North Laundromat stands on North Grand Avenue, south of Cougar Country (decision 0136). On the map it was a generic shop built in code. OpenStreetMap's outline is a long rectangle of about 23 × 13 m, its long front onto Grand Avenue.

The look comes from written notes on street-level photos (Street View, July 2025), taken in December 2026. No pictures were saved or committed. The notes describe:

- red-brown brick at both ends and along the base under the windows, and a band of pale grey panels above the windows;
- a low-pitched gable roof with wide overhanging eaves, a maroon fascia board and dark red beam ends under the eaves, two air-conditioner boxes and a round onion-shaped vent;
- about six tall glass panes along the front on a low brick wall, and a single glass door with a tall side panel at the right-hand end of the glass;
- no signboard: SUNSHINE NORTH (arched) over LAUNDROMAT in black capitals on the second window from the left, and OPEN 24 HRS on the next;
- a small white-sided lean-to at the south end with a blue bin, and big concrete planters with shrubs along the front walk.

## Decision

- **True shape, built from a script.** `docs/painting/sunshine_laundromat.py` builds the laundromat in Blender, square in its own frame and turned onto the outline.
- **Matched to the notes.** The model has:
  - the brick ends and base, the six panes, the door and its side panel, and the grey panel band;
  - the low gable roof, with its ridge along the building, 1.1 m eaves, the maroon fascia, a row of beam ends front and back, the two air-conditioners and the onion vent;
  - the black window lettering, painted on the glass with the top line bowed into an arch;
  - the lean-to, the bin and four planters with shrubs.

  It's about 1,300 triangles.
- **Every window glows at night.** The laundromat is open 24 hours, so none of its windows go dark.

## Consequences

- From Grand Avenue the laundromat now reads as the real one: a low brick building with a shallow roof and deep eaves, its name on the glass.
- The lettering is small and dark, as on the real windows, so it's easiest to read at night against the lit glass.
- Still guesses: the back and the ends (the notes describe the front), where the roof units sit, the lean-to's size and the number of planters. The red machines inside don't show, because the map's glass isn't see-through.
