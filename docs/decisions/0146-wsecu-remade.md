# 0146: The WSECU building remade

## Context

WSECU, the credit union, has a branch on the corner of SE Brelsford Drive, just off Bishop Boulevard, in a long single-storey building with parking all round. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 43 m by 29 m and is made of three parts: a west block, a longer east block and a wing standing out to the south into the parking lot. Its east end faces Brelsford Drive.

A first version of the script was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of July 2025, from Brelsford Drive, in December 2026. They describe:

- tan-beige horizontal lap siding with white trim over a stacked stone base;
- a flat main roof with a plain edge (not the mansard the first version guessed);
- punched windows in pairs with dark frames, each under a brown standing-seam metal shed awning on dark brackets;
- a green box sign with WSECU in white capitals high on the wall facing Brelsford Drive;
- a glass entry at the right-hand corner of that wall, under a porch with its own pitched roof of brown standing-seam metal on square stacked-stone pillars, with a smaller green sign on it;
- shrubs, a lawn and gravel beds along the street. Google notes a drive-through, which wasn't in view.

## Decision

- **Rebuilt to the notes.** `docs/painting/wsecu.py` now builds:
  - the lap siding over the stone base, with white corner boards and a plain white edge round the flat roof and its units;
  - every window as a pair with dark frames, each with a brown metal awning on two dark brackets;
  - on the end facing Brelsford Drive, the green WSECU box sign and the porch at its right-hand (north) corner: brown metal pitched roof, stone pillars, the glass entry and the smaller green sign on its gable, with a lamp under it;
  - gravel, shrubs and a walk along that end.
- **Kept from the first version, as guesses:** the glass doors at the south end of the wing (now under a brown metal awning), the side and service doors, and the gabled porch on the north side, which the aerial view shows. That porch now has the same brown metal roof on stone pillars, and may be the drive-through. The ATM and the blue boards are gone.
- It's about 2,590 triangles. The signs' letters glow after dark, and about a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). WSECU's own logo isn't copied.

## Consequences

- The end facing Brelsford Drive now looks like the real one: tan siding on stone, green sign, brown awnings and the stone-pillared porch.
- The other sides weren't in the photos, so their doors and windows, the north porch and the drive-through are guesses. If more photos turn up, the script can be changed and run again.
