# 0153: The Domino's building remade

## Context

The Domino's pizza shop at 845 NE Monroe Street stands on its own on the west side of Monroe, with parking round it. On the map the building was a plain box. Its OpenStreetMap outline isn't square: it's a four-sided wedge about 15 m by 20 m, wide at the north end and coming to a blunt point at the south, with its east side along Monroe Street.

A first version was guessed from the aerial view: pale walls, a teal roof and the door facing the lot. Since then, written street-level notes were taken by hand from Street View pictures of July 2025 (from Monroe) and July 2023 (from the lot behind) (December 2026). They show:

- walls of grey-taupe scored concrete block that looks like square tiles;
- a green standing-seam metal hip roof with rows of dark green snow-guard bars and a white gutter;
- "Domino's" in white letters on a navy panel just under the eaves on the Monroe Street wall, with the company's domino logo to its left;
- a glass door under that sign, and narrow punched windows with dark frames along Monroe;
- on the back corner, a smaller logo sign and a red scrolling message board reading NOW HIRING;
- a blue poster board in a window, and white notices on the walls;
- a plain grey steel back door and outdoor lamps at the corners;
- no awnings and no pole sign.

## Decision

- **Rebuilt to the notes.** `docs/painting/dominos.py` builds the building in Blender, straight from the outline's four corners. It builds:
  - grey-taupe block walls up to 3 m, with a slightly darker course near the foot;
  - the green metal hip roof over the whole wedge, with a short ridge along its length, two rows of dark green snow-guard bars on each slope, eaves 0.6 m out, a pale soffit and a white gutter;
  - on Monroe Street: DOMINO'S in white on a navy panel under the eaves, the glass door below it with a concrete step, four narrow dark-framed windows (one with the blue poster board) and three white notices by the door;
  - two narrow windows on the lot side, and at the back corner the black message board with NOW HIRING in red and a plain smaller sign beside it;
  - the grey steel back door with its step, and six small lamps at the corners.

  It's about 580 triangles.
- **The signs, the message board and the lamps light up after dark**, using the map's lamp material, which glows a warm white at night like the other lit signs. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters, no logo**, as on the other built signs (decisions 0113, 0136). The domino logo isn't copied: the smaller sign at the back corner is left plain, and there's no logo beside the name.

## Consequences

- The shop now looks like the real one from Monroe Street: a grey block building under a green metal roof, with its navy sign over the door.
- Some parts are still guesses, because the notes don't cover them: how many windows there are on each side, the lot side and the back, exactly where the message board hangs, and the heights. If better pictures turn up, the script can be changed and run again.
