# 0285: A fight outside Bryan Hall

## Context

Food fight had three places, none of them on campus. Chris asked for a fourth outside Bryan Hall, with the clock striking as its surprise.

## Decision

- **The lawn on Bryan Hall's west side,** 40 by 19 metres, square on to the clock tower and rising about two metres to its door. A student clubs' fair is out, with striped stands and bunting in crimson and gray (no WSU logos).
- **The clock strikes three.** From the second wave on, every 15 to 22 seconds, it ticks for 2.6 seconds, then each stroke rolls a ring of sound across the grass. It takes a heart from you and bowls over any enemy on the ground. Jump it, stand on something, or dash through it.
- **It's true to the place.** Bryan Hall's carillon has chimed the hour, and it has played again since 2019 (Wikipedia, *Bryan Hall (Washington State University)*).
- **More Snaps than elsewhere.** They climb the stands, out of the rings' way, so you have to knock them down.
- **The big tree on the lawn is solid.** It's really there in the lidar survey. You run round it and can bonk enemies into it.
- While you choose a hero here, the view faces the tower.

## Consequences

- A place can now have a clock tower and trees of its own (`src/invasion/places.ts`). The clock's rules are in `src/invasion/clock.ts`.
- Trees in the other places can still be run through, as before.
- The striped stands are the ones from Main Street, so they bounce you too.
