# 0133: Evergreens in winter

## Context

After the leafy trees and bushes got proper winter looks (decisions 0129 to 0132), Chris asked
for the evergreens to look better in winter too. The spruces and ponderosa pines didn't change
at all in winter: they kept their bright summer green. When it snowed, each whole tree was
mixed a third of the way to white, so it looked faded, pale grey-green, rather than snowy.

## Decision

- In winter the evergreens take a deeper, cooler green (`WINTER_NEEDLES` in `src/seasons.ts`),
  as real conifers do in the cold.
- When it snows, snow settles on the boughs (`src/snowyBoughs.ts`) instead of whitening the whole
  tree. Snow lies on faces turned to the sky, so each tier gets a white top and its underside
  stays dark green. It thins out along each tier toward the drooping tips, which stay green.
  - Spruce boughs all tilt at much the same angle, so tilt alone would make each tier all white
    or all green. So `markBoughs` marks how far out along its tier each part of a crown sits,
    measured against the widest the crown gets at that height.
  - It's one shader on the evergreen crown material, near and far, driven by the same snow
    switch as the ground, roofs and trails.
- Evergreen bushes keep paling as before when it snows.

## Consequences

- Snowy evergreens read as snowy: white-capped tiers, green tips and dark undersides.
- Evergreens are darker in winter, so a winter woods has more contrast against snowy ground.
- Each evergreen crown carries one extra number per corner. Drawing cost is otherwise unchanged.
