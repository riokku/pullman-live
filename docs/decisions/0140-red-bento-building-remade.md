# 0140: The Red Bento building remade

## Context

Red Bento, at 395 NE Stadium Way, is in a one-storey row of shops between Stadium Way and the houses up the hill behind it. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 52 m by 39 m, with two steps in the back wall. The ground rises about 5 m from the front to the back, so the back of the building is cut into the hill. The aerial view shows a white flat roof with seams and units dotted about.

No photo could be fetched from the sites this project can reach. A first version was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures (December 2026). The front was only seen in pictures from August 2018 and the back in pictures from September 2025, so the line-up of shops may have changed. The notes describe:

- smooth grey-beige stucco walls with a faint joint line, behind a tall plain parapet that steps up slightly at the ends of the row; the back in grey painted concrete block with a dark grey metal band at the top;
- glass shop fronts in aluminium frames across every unit, each with a glass door;
- one continuous flat blue-grey metal canopy along the whole front with a row of small white triangular teeth along its top edge, held up by square grey piers between the units;
- Red Bento in the west end unit: RED BENTO in big red letters on the wall, "Sushi & Asian Fusion" in white on a dark band under it with a small white fish, red panels with small white words inside the windows and a red OPEN sign;
- the next unit east: a round dark navy badge and NUTRITION in red capitals; further east, one more red sign too far away to read; no pole sign.

## Decision

- **True shape, built from a script, matched to the notes.** `docs/painting/red_bento_strip.py` builds the building in Blender. Its walls follow the outline's eight sides, so it's built straight in the map's frame. It builds:
  - one storey, with the parapet at 6 m above the front walk, a joint line in the stucco and a raised block at each end of the front;
  - six shops along the north-east front and four along the north-west side, each glass from a low stucco foot up to the canopy in aluminium frames, with glass doors and square grey piers between the shops;
  - the flat blue-grey canopy along both sides, turning the north corner, with the white teeth along its top and lights underneath;
  - Red Bento's signs, the NUTRITION badge and letters, and a plain red board for the sign that couldn't be read. The other shops have no signs, since the notes don't name them;
  - grey block walls with a dark metal band round the back and the south-east end, with downpipes, two back doors under small hoods and a loading door;
  - the white flat roof, with two seams and sixteen units, as in the aerial view.

  It's about 2,030 triangles.
- **The signs and the canopy's lights come on after dark.** They use the map's lamp material. About a quarter of the shop windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The shops' own logos aren't copied; the fish is a simple shape.

## Consequences

- The row now looks like the real one from the lot: one long canopy with its white teeth, and Red Bento's red name at the west end.
- Still estimates: how many units there are and where their doors are, the north-west side, the back doors, and the other shops' signs. If newer notes turn up, the script can be changed and run again.
