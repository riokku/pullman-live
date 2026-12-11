# 0006: Waterways drawn from photos

## Context

The river, creeks and ponds were painted on the ground in bright sky blue, with a faint sparkle. Chris asked for them to look beautiful, and to always work from reference photos. We looked at:

- Aerial pictures of each named waterway in town (Esri World Imagery tiles, downloaded only to look at; never shipped).
- Ground photos of the South Fork of the Palouse River and the downtown Riverwalk on Flickr, by Terry Gray and Sunny Walter (also only looked at).

Wikipedia and Wikimedia Commons had only 1910 flood photos.

They show:
- Narrow, murky grey-green water, darker mid-stream and muddier at the edges, low in its channel.
- Banks thick with willow and red-osier dogwood brush, which is bare with red stems in winter.
- A strip of tall grass along each bank, golden in summer.
- Dark basalt boulders along the downtown Riverwalk.
- From above, the creeks are mostly a dark line hidden in brush.

## Decision

- **Map data.** `tools/fetch-map.mjs` now leaves out stretches piped under roads and car parks (OpenStreetMap's `tunnel`), which were painted across them. Small creeks marked intermittent get `d: 1`: they run only in wet months. The river is never marked this way, even where OpenStreetMap calls a stretch intermittent.
- **Ground.** `ground.ts` paints the river's and creeks' banks: a strip of tall bank grass (the seasons turn it golden like other grass), a muddy edge and the bed. Ponds get the same edge. Seasonal creeks are a grassy dip, with no water.
- **Water.** `water.ts` draws the water as its own surface, 75% of the channel's width, following the ground.
  - It's grey-green, darker in the middle, with soft edges.
  - Ripples drift downstream (OpenStreetMap draws waterways in the direction they flow), and there are glints of sun.
  - Ponds are a level sheet that shimmers.
  - In snowy weather the water ices over.
  - The old blue sparkle on the ground is gone.
- **Brush.** Willow brush grows in clumps along both banks, clear of roads, paths and buildings, and changes with the seasons:
  - fresh green in spring
  - green in summer
  - yellow in fall
  - bare red stems in winter

  Computers show up to 14,000 clumps; phones show 3,000, spread evenly.
- **Boulders.** Basalt boulders line the water's edge where the Downtown Riverwalk path follows the river.

## Consequences

- About 14,000 clumps of brush (40 triangles each) and 670 boulders, so about 0.6 million more triangles on a computer.
- The brush and boulders are placed by rule, not surveyed: their exact spots are made up, though where they grow follows the photos. Taller willows and cottonwoods are already real trees from the lidar survey.
- Cars in drive mode pass through the brush and boulders.
- Twenty small seasonal creeks show no water, which is right for most of the year. In a wet spring they really do run.
