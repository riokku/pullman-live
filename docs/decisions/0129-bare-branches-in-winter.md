# 0129: Real bare branches in winter

## Context

Decision 0022 made the leafy trees bare in winter by drawing thin branch lines on the surface of
their summer crowns. Seen from above or at an angle, those lines read as drooping strands hanging
off a floating dome, over a trunk with no limbs: Chris said he couldn't tell what they were meant
to be.

## Decision

- In winter each maple, poplar and cottonwood crown is swapped for real bare branches built in code
  (`src/bareBranches.ts`): the trunk carries on up into the crown and splits into limbs, which fork
  into branches and twigs. Each kind has its own habit: maples a rounded vase, poplars a narrow
  column with short limbs all the way up, cottonwoods a few heavy limbs arching wide.
- The branches fill the same space as the summer crown, so each tree keeps its size, and they no
  longer shrink in winter.
- Close up (the detailed trees within about 800 m) the branches are full: limbs, branches, twigs,
  and they cast lacy shadows on the snow.
- Far off, each tree has three chunky limbs, and the summer crown's outline stays as a faint stipple
  that thickens with distance: the purple-grey haze bare woods make from afar (the far look of 0022,
  kept). Far bare crowns cast no shadow.
- The colours still come from the winter palette (`src/seasons.ts`), darker at the trunk and paler
  out at the twigs.
- The bushes keep 0022's branch lines; they are small enough that they read fine.

## Consequences

- Winter trees look like trees from every angle, including from above.
- Close-up bare trees cost about 250–410 triangles each instead of 80–160; far ones add about 80.
  The swap happens once per season change, not every frame.
- This supersedes the tree part of 0022.
