# 0173: Leaves and needles on the trees

## Context

Decision 0014 gave the trees full, clumpy crowns, but each clump was a twenty-sided ball in one flat
colour per side, and each spruce five plain skirts. Close up, on the street or in the driving game,
they read as faceted shapes. Chris named the trees as one of the town's weak spots and shared a
painted harbour village as the look to aim for: layered dark conifers and foliage you can see.

## Decision

- **Painted sprays over the same crowns** (`src/leafyCrowns.ts`). Small flat sprays, each painted with
  a clump of leaves or a burst of needles, are scattered over the crown of every maple, cottonwood,
  poplar and pine near the camera, tipped at different angles so the edge is ragged from every side.
  The crown under them is shaded round and painted with overlapping leaves.
- **Spruces are built afresh**: thirteen tiers of drooping boughs round a dark middle, closer together
  toward the top, dark by the trunk and pale at the tips.
- **Everything is made in code**, with the seeded generator: no photos, no downloads. The Blender
  models stay as they are, and still set each tree's size, trunk and far shape.
- **Only near the camera.** Sprays are full size up to 260 m and shrink away by 600 m, while the plain
  crown fills out to its full size, so nothing jumps when the far shape takes over at 650 m.
- **Phones** get the same look with half as many sprays, each a little bigger.
- **One shadow per tree.** A tree near the camera used to cast two: its far shape's and its own. Leafy
  crowns now leave it to the far shape. Bare winter branches still cast their own.

## Consequences

- Trees read as foliage from above and from the street. Their places, sizes, kinds, season colours,
  sway, snow, bare winter branches and drive mode's knocking-over work as before.
- A tree near the camera is about 300 to 520 triangles, up from 110 to 225; dropping the doubled
  shadows pays for part of it. On a laptop with built-in graphics a frame takes about 5% longer.
- Shadows on the ground keep the plain crown's outline, not a leafy one.
- The bushes keep their simple faceted look for now.
