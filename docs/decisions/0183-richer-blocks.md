# 0183: Richer shops, offices, schools and halls

## Context

The houses now have solid woodwork and gardens (decisions 0181 and 0182). Next to them, the 160 flat-roofed blocks built by the shop kit (decision 0019) looked bare: flat windows, a thin strip for a cornice, blank upper walls, and no doors on anything but the shops. The apartments use the houses' kit, so they already had the woodwork.

## Decision

`src/shopKit.ts` keeps its five styles and the buildings' outlines and heights, and adds:

- **Walls.** A deep, stepped cornice mitred round the corners, a stone footing that follows the ground down, and piers at the corners and between pairs of windows. Offices, schools and halls share their height out between their floors, with taller windows. Where the ground drops away, a basement row fills the wall.
- **Doors.** Offices, schools, the hospital and halls get glass doors under a coloured canopy, on the side facing the street. These and the shop fronts open at the ground outside, so none float on a slope.
- **Shops.** Striped awnings with pointed edges. About 7 in 10 one-floor shops with a wide enough front get a raised middle. One with no name on the map gets framed panels where its sign would go.
- **Roofs.** More air conditioning, and skylights and vents, squared up with the building.
- **Near the camera,** solid window frames, sills, glazing bars and cornice brackets, drawn by the houses' woodwork layer (`src/houseTrim.ts`). A block hands these over in 20 m stretches of wall, so a big building isn't left out because its middle is far away.

## Consequences

- About 73,000 more triangles, 3% more than all the town's buildings had.
- The doors, canopies and raised fronts are invented. A building's real entrance may be elsewhere, until it gets its own model.
- Hand-made models aren't affected.
- Tested in `tests/shopKit.test.ts` and `tests/shopSigns.test.ts`.
