# 0130: Real bare stems for the bushes in winter

## Context

Decision 0129 gave the leafy trees real bare branches in winter. The leafy bushes still used the
older look from 0022: thin lines drawn across the outside of the summer bush. Close up that read as
a wire cage or a dotted outline, not a bare shrub, and Chris asked for the bushes to look better too.

## Decision

- In winter each leafy bush is swapped for a fountain of bare stems built in code
  (`bareShrub` in `src/bareBranches.ts`): nine thin stems spring from a clump at the ground, some
  nearly upright and the outer ones leaning far out, with twiggy side shoots along them. This is
  how lilac, spirea, snowberry and rose look in a Pullman winter.
- The side shoots and twigs are flat slivers rather than round sticks, so a bush costs about 150
  triangles. There can be 60,000 bushes, so this matters.
- From about 25 m away, a faint stipple of the bush's outline fades in, full by 150 m, so bushes
  seen from afar still read as soft brown clumps (the far haze of 0129, with a shorter range to
  suit their size).
- The colours still come from the winter palette in `src/bushes.ts`, including the red dogwood
  stems. Evergreen bushes are unchanged.
- The line-pattern shader from 0022 is gone: nothing uses it now.

## Consequences

- Bushes look like bare shrubs from every angle and distance.
- In winter a leafy bush draws about 150 triangles instead of 60. On the low-quality setting
  there are at most 10,000 bushes.
- This supersedes the bush part of 0022.
