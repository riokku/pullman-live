# 0158: The Mang's Sushi and Lilly Bee's block remade

## Context

Mang's Sushi and Lilly Bee's share a single-storey shop block at 400 East Main Street, on the corner of East Main and Spring Street, with its back to the river. On the map it was a generic red brick block with a green awning and two signs, built in code. Its OpenStreetMap outline is about 36 m by 23 m.

A first version of the script was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of July 2025, in December 2026. They describe:

- a white upper wall, peeling in places, with two square diamond-lattice vents, and the corner shop's part painted grey-blue;
- red brick under full glass shop fronts, and "400" in grey numbers on the corner pier;
- a flat metal canopy along the whole front, hung on diagonal rods, painted white with a slate-blue band and a thin teal edge;
- Lilly Bee's with a recessed glass door at the left of its windows, "Lily Bee's" (one l) in large gold script on the main window with a small bee, and a black A-frame with a white "LB" on the pavement;
- a flat roof behind a plain parapet.

In July 2025 the corner shop was still Thomas Hammer Coffee, with its name in white on the grey-blue wall and orange COFFEE blade signs. That shop has since closed and Mang's Sushi is now listed at the address, but no Mang's sign shows in any photo yet.

## Decision

- **Rebuilt to the notes.** `docs/painting/mangs_lilly_bees.py` now builds:
  - red brick under full glass fronts, the corner shop's upper wall grey-blue round the corner onto Spring Street, and white over Lilly Bee's with the two lattice vents;
  - "400" on the corner pier, and Lilly Bee's recessed door at the left of its windows;
  - the white canopy with its slate-blue band and teal edge on diagonal rods, with lamps under it;
  - "LILY BEE'S" in gold on the glass with a small bee, and the black A-frame with "LB";
  - a brick back with a few windows and doors, and the flat roof with its units inside the parapet.

  It's about 830 triangles.
- **Mang's sign is a guess.** The Thomas Hammer name and the COFFEE blades are left off, because that shop has closed. "MANG'S SUSHI" goes in plain white letters on the grey-blue wall, where the old name was, and lights up after dark.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Neither shop's own logo or script lettering is copied.

## Consequences

- The block now looks like the real one from the street: the two-colour upper wall, the white canopy, the gold name on Lilly Bee's glass.
- Mang's sign, the back wall and the roof units are guesses. The plaza with chairs and umbrellas west of the corner isn't part of this building, so it isn't built here. When Mang's puts up its sign, the script can be changed and run again.
