# 0132: Bare trees that grow as one

## Context

After decision 0131, Chris still found the bare winter trees' limbs clearly disconnected from
their trunks: thick, flat, plank-like limbs crossing past orange-brown trunks. There were four causes:

- **Two colours.** The limbs took the seasons' grey-purple winter tint, while the trunk kept its
  own orange-brown bark.
- **Two sizes.** The limbs were part of the crown, which is stretched to each tree's measured
  spread, while the trunk is sized only to the tree's height. On a wide tree the limbs came out
  as fat as the trunk, or fatter, and poked out of it.
- **Two pieces.** The trunk's carry-on into the crown was part of the trunk, the limbs part of the
  crown, so where one met the other never quite lined up.
- **Planks.** Limbs had three sides, which look like flat boards close up.

## Decision

- The trunk's carry-on up into the crown moves into the bare crown (`bareCrown` in
  `src/bareBranches.ts`), so it and the limbs are one piece. It starts inside the top of the plain
  trunk, as wide as it. Each limb springs from its middle line, at most 60% of its width there
  (75% far off). Branches are 55% of their limb, twigs 80% of their branch. `bareTrunk` is now
  just the plain trunk.
- Every part marks how far each corner sits out from its middle line (`bareGirth`). The crown's
  shader (`bareCrowns` in `src/bareTrees.ts`) resizes that thickness to the trunk's sizing, so
  trunk, limbs and twigs stay in proportion on every tree, wide or narrow.
- The branches' colours are the trunk's own bark, paler toward the twigs, divided by the average
  winter tint (`WINTER_TINTS`, now shared with `src/seasons.ts`), so once each tree's tint
  multiplies them back they come out the colour of its trunk, varying a little from tree to tree.
- Limbs have five sides, near and far; branches four. Twigs are two crossed slivers, so they show
  from every side and cost less than round sticks.
- When it snows, snow lies along the tops of bare branches (faces turned to the sky) instead of
  whitening whole trees, and the far haze greys as before. Bare bushes get the same snow.

## Consequences

- Bare trees read as one tree: trunk, limbs and twigs in one bark colour and in proportion.
- Wide trees' limbs are thinner than before (they now match the trunk).
- The branches' grey-purple tinge is gone: they are brown like the trunks.
- Close-up bare crowns cost about as much as before; far ones a little more (round limbs and the
  carry-on, which used to be counted with the trunk).
