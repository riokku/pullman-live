# 0241: Storybook water

## Context

Chris asked for the most beautiful water graphics we can make, and to look at other three.js water online and replicate it. Ours was one blue-grey with white streaks, pale bands along both edges and hard diagonal lines, and it mirrored only the sky.

We studied these, and wrote our own version for the renderer we use:

- [ghibli-threejs](https://github.com/nicksonthc/ghibli-threejs): stones on the bed, the net of sunlight, banks mirrored at low angles.
- [three-stylized-water](https://github.com/norio/three-stylized-water), after Uber Stylized Water for Unity: colour by depth, star-like glints, foam at the shore.
- [Codrops' stylized water](https://tympanus.net/codrops/2025/03/04/creating-stylized-water-effects-with-react-three-fiber/): patterns from noise alone, with no second drawing of the scene.

No code or pictures were copied.

## Decision

- **The water knows its shape** (`src/waterSurface.ts`). Every point carries how far it is from the edge, which way is downstream and how steeply it runs. Ripples follow the stream round bends, which removes the diagonal lines.
- **Colour by depth** (`src/waterPaint.ts`): clear over sandy stones at the edge, jade, then deep teal in the pools.
- **Light:** a net of sunlight in the shallows, dabs and star-shaped glints of sun, and moonlight at night.
- **Mirrored banks.** Where a line of sight bounces off the water into the bank, the season's willow colour shows instead of the sky. It is worked out, not drawn a second time.
- **White water** only where a stream runs steeply, and a thin broken line of foam at the edge.
- **Rain** makes rings. Ice and snow are as before.
- **Ponds fill their shores.** The ground under them is levelled, as the park ponds' already was, unless the map drew the pond across a slope.
- Phones leave out the stones and the net of sunlight.

This replaces the water colours of decisions 0006 and 0016. Pools and fountains keep decision 0066's look.

## Consequences

- It is clearer and greener than the real South Fork, which photos show as silty grey-green. That is a choice for the storybook look; three colours in `palette.ts` change it.
- With the river filling the screen, drawing it takes under 2 ms a frame on a desktop computer; a phone hasn't been measured. All the water is about 59,000 triangles.
- The golf course's big pond, which the map draws across a hillside, still fills only its low end.
- Buildings and bridges aren't mirrored, as that would need the town drawn twice.
