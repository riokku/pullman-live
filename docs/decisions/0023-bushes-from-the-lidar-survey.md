# 0023: Bushes from the lidar survey

## Context

The map had Pullman's real trees, from the 2024 USGS lidar survey (decision 0004), and willow brush
drawn along the river banks (decision 0016), but no bushes anywhere else: no shrubs by the houses,
no hedges, no scrub on the steep banks and in the draws. The same survey sees them. Its raw laser
points cover everything on the ground, and `tools/fetch-trees.mjs` already read them for the trees,
skipping anything under 3 m tall.

## Decision

- `tools/fetch-trees.mjs` also finds the bushes (`tools/bushes.mjs`) and writes
  `public/data/bushes.json`: where each one stands, how tall and how wide it is, and whether it
  is an evergreen.
- A bush is something from half a metre to 3 m tall that the laser partly went through. A pulse
  that meets leaves often comes back more than once, from the outer leaves, the twigs and the
  ground, while a car, a roof or a wall stops it in one go. That is what keeps parked cars out.
- Patches narrower than about two metres are left out (fences, posts, signs), and so is anything
  on a street, inside a building's outline or within 2 m of a tree's crown (that is the tree's
  lowest branches).
- Each local high point in a patch is one bush, about as far from the next as bushes that size grow, and
  each square metre of the patch goes to its nearest bush, so a bush is as wide as its share. A
  hedge becomes a row of bushes, a thicket a cluster.
- Bushes that hardly let the laser reach the ground are drawn as evergreens (junipers, yews,
  arborvitae): one dense, dark green dome all year. The rest are leafy: three rounded leaf masses
  in the trees' faceted storybook style, lit on top and cool underneath. They flower here and
  there in spring, are green in summer, turn red and yellow in autumn, and are bare grey-brown twigs in winter,
  drawn the same way as the bare trees (decision 0022).
- The survey finds about 85,000 bushes. Computers draw up to 60,000 and phones 10,000, thinned out evenly across the town.

## Consequences

- Bushes hidden under trees can't be seen by the laser, so they're missing. So are shrubs within a
  metre of a wall: the map keeps that strip clear so roofs aren't mistaken for plants.
- The evergreen test is a guess from how dense a bush is. The survey was flown from September to
  December, so some leafy bushes still had their leaves and may be drawn as evergreens.
- A few short straight rows are probably fences with plants growing against them.
- Rerunning `pnpm fetch-trees` rewrites both `trees.json` and `bushes.json`.
