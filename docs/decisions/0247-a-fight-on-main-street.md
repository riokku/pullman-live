# 0247: A fight on Main Street, tried out behind its own link

**Context.** Chris would like to protect Pullman from an invasion: silly slapstick, very polished, with Hades-like sweeping attacks. The plan is in `docs/combat-plan.md`. Its first step is the Cook against Roly, a runaway lentil, "until that alone is fun".

**Decision.** `#invasion` on the end of the address opens the fight. It has no button on the start screen until Chris is happy with it.

- **The rules** (`src/invasion/fight.ts`) know nothing about drawing, so they're tested on their own: a three-blow combo ending in a full spin, two dashes, Rolys that mark their path before they roll, and ones knocked flying that burst on whatever they hit. Losing your last heart only starts the wave again.
- **The characters** are sculpted by `tools/invasion/make.mjs` (114 KB for both) in the townspeople's style, but with real joints, because they need far more moves. The moves are poses at moments in time, written by hand in `poses.ts`.
- **The place** is East Main Street between Kamiaken and Pine, dressed for a lentil festival (`festival.ts`, `bales.ts`): chalk art, straw, bunting and bales across both ends. The real festival is held in August, so it's always a late August afternoon there.
- **The camera** looks along the street from behind, high and tilted, so no shop is ever in the way.
- **Smoothness** comes first. Only things within 75 m are drawn (`nearby.ts`): from 2.2 million triangles to 0.5 million. Traffic, passers-by, birds and grass blades rest. Slow devices draw fewer dots until they keep up, and phones get at most 9 Rolys at once.

- **The jump** (added after Chris played it: Space jumps, Shift dashes) clears a rolling Roly, and swings and dashes work in mid-air. K and the right mouse button also dash, because Windows offers its Sticky Keys setting after five quick taps of Shift, which a web page can't prevent.

**Consequences.**

- None of it is downloaded unless the link is opened, and leaving puts the map back as it was.
- Anything new spread over the whole town is thinned during a fight by itself, unless it changes its own copies every frame.
- The second hero, other enemies and streets are later steps, each after Chris has played the one before.
