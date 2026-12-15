# 0059: Painted grass

## Context

The lawns, parks, verges and open grass were one flat green, painted into the big ground picture laid over the hills (`src/ground.ts`). Up close it looked plain and blurry, unlike the buildings and trees, which have the storybook brush finish (decision 0010). Chris asked to make the plain-looking surfaces less plain, and picked the grass first.

## Decision

- **Painted in the ground's shader.** `src/paintedGrass.ts` adds four layers to the ground's material, worked out from where each pixel is in the world, so nothing new is downloaded or stored:
  - broad patches tens of metres across, a little lighter and yellower or darker and bluer;
  - a sponge-dabbed mottle inside them;
  - brush strokes, each patch of them laid one of three ways, blending softly between patches: broad ones, and fine ones close to the camera. (At first each patch turned its strokes by an amount that drifted across the map, which swept them into long arcs like wood grain; a fixed set of three ways keeps them straight.);
  - clover, little clusters of darker leaves in patches of the lawn, and drifts of tiny white daisies and yellow buttercups.
- **Only the grass.** It uses the same test as the seasons (how much greener than red and blue the ground is), so sidewalks, parking lots, trails, wood chips and fields are left as they are.
- **Calm far away.** The strokes and clover fade out where a pixel covers more than about a metre, and the flowers where it covers more than a few centimetres, so the far hills don't shimmer. The broad patches stay, so distant grass isn't flat either.
- **With the seasons.** It is painted before the seasons' colours go on, so the patterned grass greens in spring, goes golden in summer and greys in winter like before. Flowers show fully in spring, half as many in summer, and none in fall, in winter or under snow.

## Consequences

- Grass looks painted, close up and far away, and matches the brush finish on the buildings.
- It costs a few more sums per pixel of ground; the far detail is skipped, but the sums still run.
- The trails, sports fields, parking lots and wheat fields are still flat colours; they come next, one PR each.
- Tested in `tests/paintedGrass.test.ts`: the shader gets the grass layers, the season sets the flowers, and the grass is painted before the seasons' colours.
