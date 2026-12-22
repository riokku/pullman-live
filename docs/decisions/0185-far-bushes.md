# 0185: Simple shapes for bushes far away

## Context

The survey found about 57,000 leafy bushes, and every one in view was drawn at full detail: 60 triangles in
leaf, 146 as bare winter stems. In winter that was 8.3 million triangles, and about 31 of the 144
milliseconds a street-level picture took on the development laptop. Most stood too far away to be more
than a few dots on the screen.

## Decision

- `TownTiles.add` takes an optional far shape. A block of the town (500 m square) uses it when every plant in
  the block is at least 300 m from the camera.
- A far bush in leaf is a five-sided dome of 15 triangles, painted and lit like the full shape. In winter
  the dome is drawn only as the haze bare bushes already have at that distance, without stems.
- The 2,900 evergreen bushes, and the trees, keep their shapes: evergreens are few, and trees show their
  outline from much further off.

## Consequences

- In winter, pictures from a hillside and from high above took 19 to 26% less time on the development
  laptop (for example 153 down to 117 ms from above). In summer the hillside took 9% less, and the view from
  above was unchanged.
- The two versions of each of those views differ by about 1 to 2 levels out of 255 on average, part of it
  from moving buses, cars and smoke.
- Not timed on a real phone.
