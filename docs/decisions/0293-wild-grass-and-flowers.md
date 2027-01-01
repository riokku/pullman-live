# 0293: Wild grass and wildflowers on the open slopes

## Context

With the missing wheat fields in (decision 0292), about a fifth of the map was still open ground drawn as mown lawn. Pullman's uncut slopes are really tall grass: green and full of lupine and balsamroot in spring, gold by July.

## Decision

- `src/wildGround.ts` works out where nobody would mow: away from buildings (22 m), streets (9 m), paths (5 m) and everything mapped, and only in stretches of 1.6 hectares or more, so lawns between buildings stay lawns. It's worked out when the map loads (about 0.15 s), so new buildings on the map tame the ground round them.
- The ground's paint (`src/paintedGrass.ts`) draws it there in two grasses, in clumps with shade between them, combed by the wind, with a ragged edge. Each season has its own colours.
- The grass tufts near the camera grow about twice as tall there.
- Standing flowers (`src/wildFlowers.ts`) grow in drifts: full in spring, about half in summer, a few in fall, dried stalks in winter, none under snow. Phones get half as many.

## Consequences

- The flowers' places are invented, like the houses' flower beds.
- Flowers are drawn only within about 300 m. Further off, the drifts are a tint in the paint.
- The open green by the intramural fields and some of WSU's pasture is treated as wild too. Anything that's really mown can be mapped as grass to tame it.
