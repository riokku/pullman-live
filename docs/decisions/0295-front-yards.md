# 0295: Fences, mailboxes and bins on the map too

## Context

The driving game puts picket fences, mailboxes and wheelie bins along the residential streets to knock over. On the live map those front yards were empty lawn.

## Decision

The map now draws the same fences, mailboxes and bins in the same places (`src/frontYards.ts`), a block at a time like the trees. While you drive, the game draws its own and the map hides its copies, so you never see two.

Beyond about 300 m (110 m on phones) a fence panel is drawn as one pale board, and mailboxes and bins aren't drawn. The power lines' crossarms, transformers and birds (decision 0294) now stop there too: with the yards added, a phone was being sent far more than it could show.

They're placed once the whole town is laid out, so they now keep off sidewalks, driveways and front walks, and clear of trees, bushes and poles. Where a sidewalk is in the way, a garden's whole fence steps back behind it.

## Consequences

- In the driving game some fences have moved back, and ones that crossed a driveway have a gap.
- They're still made up: no free map lists them.
- They're hidden during the invasion game, as before.
