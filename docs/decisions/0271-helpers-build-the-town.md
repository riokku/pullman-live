# 0271: Helpers build the town beside the page

## Context

Since decision 0270 nobody is let in until the whole town is there, which made the wait plain to see: most of a minute on a laptop. Little of it is downloading. The browser works out millions of triangles afresh on each visit, one job after another, on the one thread that also draws the page.

Working the shapes out ahead of time, as 0270 suggested, isn't possible: they come to about 800 MB, against the few megabytes of map they're made from.

## Decision

- **Three helpers (web workers) work out the biggest shapes at once** while the page does the rest (`src/ahead/`): `buildings`, `approaches` (the other half of the buildings, the driveways, front walks and landmarks) and `ground` (streets, curbs, sidewalks, trails, lots, yards and wheat). They hand shapes to the page, and to each other, without copying them.
- **Each big thing is split in two**: working out its shape, which a helper can do, and making it drawable, which only the page can.
- **The page can do it all itself.** If a browser has no helpers, or one fails, the page runs the same jobs. The town is the same, but takes about as long as before.
- **A helper goes as soon as its own job is done**, and the biggest lists of numbers grow in place (`src/longList.ts`), as three helpers at once need a lot of memory.

Measured on the same laptop, with nothing stored from an earlier visit:

| Way in | Before | After |
| --- | --- | --- |
| Start screen | 51 s | 30 s |
| Start screen, phone-sized | 43 s | 27–30 s |
| `#drive` | 50 s | 31 s |
| `#invasion` | 59 s | 42 s |

Every fixed shape in the town was compared, number for number, and is the same. The most memory used while loading is about what it was (3.1 GB, against 3.0–3.7 GB); once loaded it's half (1.6 GB).

## Consequences

- Code that runs in a helper can't touch the page, its textures or anything drawn. A new big shape belongs in a job in `src/ahead/jobs.ts`, with its result in `Results`.
- Jobs wait for each other's work by name. A job that waits for something nobody passes would keep the loading screen up for good.
- The page still waits a few seconds for the houses, and about eight for the graphics card at the end. Those are next if it's to be shorter still.
