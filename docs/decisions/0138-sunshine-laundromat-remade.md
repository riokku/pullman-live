# 0138: Sunshine North Laundromat remade

## Context

Sunshine North Laundromat sits on North Grand Avenue, across the parking lot from Cougar Country (decision 0136). On the map it was a plain 6.5 m box. OpenStreetMap's outline is a rectangle of about 23.4 × 12.9 m, turned about 52 degrees so its long front faces Grand Avenue. The aerial view shows:

- a dark flat roof, dotted with small vents (a laundromat's dryers vent through the roof);
- a pale box on the roof towards its south-west end;
- a pale wall along its back, where the ground falls away to the creek.

No photo of it could be fetched from the sites this project can reach. Its look is read from the aerial view and from how small laundromats like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/sunshine_laundromat.py` builds the laundromat in Blender, square in its own frame and turned onto the outline. It builds:
  - pale painted block walls over a darker foot, 4.4 m high;
  - a band of big windows along the front, so the machines show through, with glass doors in the middle;
  - a deep yellow fascia along the top of the front, with brown edging, SUNSHINE LAUNDROMAT in brown letters, and a little sun at each end;
  - a window at its north end, and doors at its south end and back;
  - the dryers' vent hoods on the back wall;
  - the parapet and the dark flat roof, with fifteen vents, the pale plant box from the aerial view, and two units.

  It's about 880 triangles.
- **The sign lights up after dark.** The letters and the suns use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136).

## Consequences

- From Grand Avenue it now reads as a cheerful little laundromat, not a grey box.
- Without a photo, the wall colours, the yellow fascia, the suns and the doors on the other sides are estimates, suggested by its name. If Chris has a photo, the script is quick to change.
