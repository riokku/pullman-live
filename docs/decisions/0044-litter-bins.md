# 0044: Downtown's litter bins

## Context

Chris asked for all the missing pieces of downtown Main, as part of making it look the way it does since Main Street was rebuilt in 2024. One of his photos shows a tall black bin of upright slats standing at the curb right beside one of the black lamp posts. Before this, downtown had no litter bins. The aerial photo can't show the bins, so their real positions aren't known.

## Decision

- **Beside the lamp posts.** `src/litterBins.ts` stands a bin beside every other lamp post (decision 0036), 0.75 m along the curb from the post, the same distance back from the curb, as in the photo. It goes on whichever side of the post is at least 1.2 m from a street tree and a bench. Where neither side is, that post has none. This gives 14 bins, 8 on the north sidewalk and 6 on the south.
- **Built in code, storybook style.** A round bin about 0.95 m tall and 0.56 m across: a ring of black upright slats over a dark liner, between a foot band and a top band, under a low domed lid with a dark opening facing the street. It has the painted light in its colours, is about 540 triangles, and all the bins are one instanced mesh.

## Consequences

- Downtown's sidewalks have litter bins, in the style of the real ones.
- The exact spots are approximate; moving one means changing the rule, not a list.
- In drive mode the bins were at first solid (decision 0047); now they tip over when the car hits them fast enough, and the car bumps off them at a crawl (decision 0053).
- Tested in `tests/litterBins.test.ts`: beside about every other lamp post on both sidewalks, behind the curb, out of the buildings and the crossing streets, clear of trees and benches, and bin-sized.
