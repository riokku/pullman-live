# 0060: Trails

## Context

The paths and trails that aren't sidewalks (the Bill Chipman Palouse Trail, Koppel Farm, the Riverwalk, the campus walks and the park paths, about 1,400 of them and 109 km in all) were pale sandy bands painted into the big ground picture (`src/ground.ts`). That picture has only so many pixels per metre, so up close they were soft and blurry, and every path looked the same whatever it was made of. After the grass (decision 0059), Chris picked the trails next.

## Decision

- **Laid as strips, not painted.** `src/trails.ts` lays each trail as a strip over the ground, hugging it the way the streets, sidewalks and driveways do (`stripOnGround`), so its edges are crisp at any distance. The ground picture no longer paints them; it still keeps trees off them.
- **What it's made of, from OpenStreetMap.** `tools/fetch-map.mjs` now stores each trail's surface as one letter (`s` in `map.json`), read by `tools/trails.mjs`:
  - its `surface` tag where it has one (asphalt or paved; concrete or paving stones; gravel, compacted or unpaved; dirt, ground or grass);
  - otherwise by the kind of path, since most aren't tagged: footways, steps and plazas are concrete, cycleways asphalt, farm tracks gravel and other paths dirt.
  The result is about 1,080 concrete, 200 asphalt, 70 gravel and 80 dirt trails. The named trails (Chipman, Koppel Farm, Terre View, the Grand Avenue Greenway and the Riverwalk) are all tagged asphalt or paved.
- **A painted surface for each**, in the style of the driveways (decision 0055): speckled grey asphalt, pale concrete slabs with a joint every 2 m, a speckle of gravel stones in warm greys and tans, and brown dirt with a few pebbles. The painting is to scale (it repeats every 2 m), so a narrow footway and a wide plaza match.
- **Edges.** Paved trails get a crisp, slightly darker rim. Gravel and dirt ones have a ragged edge, with the grass growing over it, and are worn a little paler down the middle.
- **Seasons and snow.** Snow settles on them in winter, like the driveways. They are laid a few centimetres up, under the streets, sidewalks and driveways, so those stay on top where they meet.
- **Footbridges** keep their wooden deck as their surface, so their paths aren't laid again.

## Consequences

- Trails are crisp up close and show what they're made of.
- About 160,000 more triangles and a third of a second to build on a slow computer. They are built just after the first view of the map appears, like the driveways, so the map doesn't show any later.
- `map.json` grows by about 11 KB.
- Untagged footways are drawn as concrete, which is a guess: some park paths may really be asphalt. Tagging them in OpenStreetMap fixes them on the next `fetch-map`.
- Tested in `tests/trails.test.ts`: the surface rules, which paths become trails, the strips' grouping and scale, and the edges in the shader.
