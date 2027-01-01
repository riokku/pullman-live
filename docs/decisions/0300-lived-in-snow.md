# 0300: Snow that looks lived in

## Context

Under snow the town was handsome but blank: smooth white slopes and lawns with nothing in them, and every roof one flat pale grey.

## Decision

- **Grass shows through.** Where the wind has thinned the snow, tips of grass show: a little on lawns, more on the open slopes.
- **Straw on the slopes.** Clumps of last summer's bunchgrass (`src/strawClumps.ts`) stand on the wild ground all winter, tall enough to show above the snow. They're drawn a block at a time, not far off, and half as many on phones.
- **Trails of prints** wander across the snow: boots on the lawns, and smaller, closer prints on the slopes.
- **Roofs** have drifts like the ground's, and patches on the sloping ones where the snow has slid off.

The grass tips, prints and roofs are only paint, in the shaders that already draw the snow.

## Consequences

- All of it is made up, and the same on every visit. The prints don't follow real paths and don't grow as people walk by.
- The straw also gives the slopes some texture in winters without snow.
