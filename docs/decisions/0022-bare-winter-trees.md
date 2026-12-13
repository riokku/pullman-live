# 0022: Bare trees in winter

## Context

From November to March, Pullman's maples, poplars and cottonwoods have no leaves. The map showed
them in winter as smaller solid crowns painted brown, which read as dead leaves still hanging on,
not as the bare grey branches you see around town. The evergreens (spruces and ponderosa pines)
were already right.

## Decision

- In winter, the leafy trees' crowns are drawn see-through (`src/bareTrees.ts`): a shader change on
  their crowns keeps only thin branch lines that rise and fan out from the middle of the crown and leaves the rest out, so the
  sky, the houses and the snow show through the branches.
- Further from the camera, where those lines would be thinner than a pixel, the crown becomes an
  even, sparse stipple instead, which reads as the purple-grey haze of bare trees seen from afar and
  doesn't shimmer.
- The branches are grey-brown, a few with a purple tinge, and nearly as wide as the summer crowns.
- Bare crowns cast no shadow; their trunks and limbs still do.
- Only the leafy kinds change. Spring, summer and fall are untouched.

## Consequences

- The twig lines are a pattern on the crown's surface, not real branches, so close up they look
  painted rather than modelled. That suits the storybook style, and needs no new models.
- The leafy crowns now use their own material, separate from the evergreens'.
