# 0187: Painted clouds

## Context

The painted sky (decision 0010) was an empty gradient. The weather only greyed it. The map view shows just
the lowest 8 degrees or so of sky, when tilted right down; driving shows much more.

## Decision

- The clouds are part of the sky dome's own shader (`src/paintedClouds.ts`), so they add no draw call. The
  dome is drawn first, behind everything, so clouds can never cover the town.
- One 1024 x 256 picture of side-on clouds is painted in code when the map opens, from a fixed seed. The
  shader draws it twice: big clouds higher up, and small ones low down that show in the map view too.
- The picture stores how deep inside a cloud each spot is, not the finished clouds. The weather's cloud cover
  moves one threshold, so clouds grow and join smoothly from a few on a clear day to a full sheet.
- Puffs melt into each other: depth and light are blended from every puff near a spot, not taken from the
  nearest one, which left creases like folded paper. Each puff is then dabbed over those behind it with a soft,
  curved edge. The big clouds get finer brush strokes on top, as they are drawn about 4 times larger than painted.
- Colours follow the sun: cream over lilac by day, gold and pink at dusk, dim blue-grey at night. Under
  overcast they take most of the grey sky's colour; thick fog hides them.
- They fade into the haze near the horizon, and drift by the real clock, so everyone sees the same sky at the
  same moment. They hang still when the device asks for reduced motion.
- The sky's colour blending moved to `src/skyColours.ts`, shared by the sky and the clouds.

## Consequences

- Phones and computers get the same clouds: three picture reads for each sky pixel, and no noise in the shader.
- Painting the picture took about 0.2 seconds (up to 0.5 with the computer busy) on the development computer, once, while the map loads.
  It uses 1 MB of graphics memory. Not timed on a phone.
- The amount of cloud is real; the shapes, positions and drift are invented.
- Straight overhead stays clear, because the picture stops about 49 degrees up.
- The water mirrors the sky's colours but not the clouds, and the clouds cast no shadows on the ground.
