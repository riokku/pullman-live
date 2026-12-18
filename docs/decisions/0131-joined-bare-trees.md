# 0131: Bare trees in one piece

## Context

After decision 0129, Chris found that many bare winter trees looked disconnected: the trunk
stopped and the branches floated above it, or a thinner pole stuck out of the trunk's flat top.
There were three causes:

- The bare branches carried their own trunk, sized to the crown, not to the real trunk. It was
  often thinner than the trunk below. For cottonwoods seen from afar, it started 2 m above where
  the plain trunk ended.
- Close up, the full trunk model's limbs, cut off where the leaves used to be, still showed.
- The wind swayed crowns by their height above the crown's middle and trunks by their height
  above the ground. The top of a trunk moved downwind while the branches resting on it barely
  moved, so in a breeze they slid apart. Decision 0020 meant them to move together.

## Decision

- In winter each leafy tree's trunk becomes its plain trunk (the simple far shape's, without the
  cut-off limbs), carried on up the middle of the crown (`bareTrunk` in `src/bareBranches.ts`).
  The continuation starts inside the trunk's top, centred on it and as wide as it, then tapers to
  where the limbs spring from it. The limbs (`bareCrown`) no longer carry a trunk of their own.
- Crowns now sway from the tree's foot (a `swayFoot` mark on every crown shape, `src/treeSway.ts`),
  so crown and trunk lean together at every height, leafy or bare, evergreen or not.

## Consequences

- Bare trees are one piece, even in strong wind.
- In a strong wind the treetops lean further than before, as decision 0020 intended.
- The winter trunk costs a few more triangles (one tapered, six-sided piece per tree).
