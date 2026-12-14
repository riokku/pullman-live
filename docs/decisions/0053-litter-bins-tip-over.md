# 0053: Downtown's litter bins tip over in drive mode

## Context

When downtown's street furniture was made solid in drive mode (decision 0047), the litter bins were bolted down with the lamp posts, benches and bike racks, and whether they should be knockable instead was left open. Chris chose: the bins tip over, like the garden fences and mailboxes (decision 0031).

## Decision

- **Knocked over when hit fast enough.** A litter bin goes flying when the car hits it at about 7 mph (3 m/s) or more. Slower than that, the car bumps off it, as it did before, so creeping along the sidewalk still means steering round them. The fences and mailboxes go over at almost any speed; a bin full of rubbish is heavier.
- **Like the other street things.** A knocked bin spins through the air, lands with a low metal clang, rolls to a stop on its side and counts towards free drive's tally of things smashed. It is put back once the car is well away, and all of them stand back up when the driving stops.
- **The same bin.** Drive mode draws the 14 bins with the map's own model and brush-stroke finish, and hides the map's copy while you drive, so they don't change when the driving starts. They are drawn within 260 m of the car, like the other street things; further off, a bin is too small to see.
- `src/drive/smashables.ts` holds the rule (`PROPS.litterBin`, `LITTER_BIN_BREAK_SPEED`), `src/drive/scenery.ts` draws them, and `src/drive/streetFurniture.ts` no longer lists them.

## Consequences

- The lamp posts, benches and bike racks stay solid.
- The bins' model is about 540 triangles, more than the other street things, but there are only 14.
- Tested in `tests/smashables.test.ts` (bumps at a crawl, tips over faster, in reverse too), `tests/litterBinsInDrive.test.ts` (joins drive mode's scenery and stands back up) and `tests/streetKit.test.ts` (bin-sized).
