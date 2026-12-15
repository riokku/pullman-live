# 0087: Bryan Hall remade from photos

## Context

Bryan Hall was the first landmark modelled for the map, by hand in Blender, and later reshaped and repainted in the storybook style. It had a hipped roof, three rows of plain square windows and a clock tower, and at about 7,700 triangles it was the heaviest landmark after the Audian Theater. The 2024 lidar survey and photos show the real building differs in several ways. The roof is low, with wide eaves at about 12.6 m and a flat top at about 16.8 m. The clock tower stands in the middle of the west side and reaches about 36 m to its corner balls and 41 m to the top of its flagpole. The windows come in groups between brick piers: square-headed below and round-headed above. After the Compton Union Building (decision 0086), Chris picked Bryan Hall next.

## Decision

- **True shape, built from a script.** `docs/painting/bryan_hall.py` builds the hall in Blender from its OpenStreetMap outline, which lines up with the lidar survey here. The hall stands about 3.2 degrees off north, so the script builds it square and turns it at the end. It builds:
  - two tall floors of red-orange brick over a raised basement, with a cream water table, groups of tall white-framed windows between brick piers (square-headed below, round-headed above), basement windows where the ground leaves room, and a cream frieze under the eaves;
  - the low green-grey hipped roof with a flat top and skylights, reaching out over cream brackets, with its thick cream edge, and a smaller hip over the bay on the east side;
  - the clock tower: a brick shaft with battered corner piers and three tall recessed arched panels on each side, a cream band on brackets, the clock stage with a white clock on each side, a cream cornice, a parapet with a ball on each corner, and the flagpole;
  - the gabled cream canopy over the doors at the foot of the tower, another in the middle of the east side (as in the photos), two smaller ones over the doors in the south-east and north-east corners, and the low entrance block on the south side.

  It's about 4,300 triangles, so Bryan Hall is no longer an exception to the 5,000-triangle budget.
- **The clocks glow at night.** The clock faces use the lamp material, as the real ones are lit after dark. The map's lamps all glow the same warm white, so they glow warm white, not the red-orange of the real clocks.
- **Some windows stay dark at night.** About a quarter of them, chosen with a fixed seed so they're the same every time.
- **No picture of its own.** Everything uses the shared painted sheet, and the clocks are made from shapes.

## Consequences

- The tower now stands at its real height and place, and the hall's roof and windows match the photos.
- The notches in the south-east and north-east corners, the canopies there and the window counts on the north and south sides are estimates from the outline, the aerial photo and the survey. No clear photos of those sides were found.
