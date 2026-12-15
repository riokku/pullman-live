# 0068: Painted hills

## Context

Chris asked for the grass, hillsides and dirt to look beautiful in the storybook style. The ground was lit only by the real sun and sky, so the Palouse's rolling hills read as flat sheets of colour. Their slopes and gullies hardly showed, except low in the evening.

## Decision

The ground's material paints the hills' shape into their colour (`src/paintedHills.ts`), as the buildings and trees are painted (decision 0010):

- **Light and shade.** Slopes facing the painted sun get warmer and lighter. The painted sun is in the south-west, where the painted building shadows say it is. Slopes facing away get cooler and a little bluer. The change comes in soft bands, as if painted in a few strokes.
- **Crests and hollows.** When the map loads, it measures how far each point of the ground lies below or above the ground around it, at two sizes: about 24 m (gullies) and 64 m (valleys). Crests come out a little paler and yellower, like sun-bleached grass. Hollows come out a deeper, richer green.
- **Everywhere, every season.** It works on all the ground (fields, lawns, paths) and on top of the seasons' colours and snow. It doesn't follow the real sun round the sky, so the hills keep the same painted shape all day; the real lighting still changes on top.

## Consequences

- The hills read as hills from every height. It shows most on the farm slopes round town, and flat ground in town is unchanged.
- The cost is one number per ground point, worked out once at load, and a few sums per pixel.
- The far countryside beyond the map's edge is a separate, plain skirt, and isn't painted yet.
