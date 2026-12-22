# 0176: Streets with some texture

## Context

Chris named flat ground and roads as a weak spot. The streets already had painted patches, brush strokes and tyre tracks (decision 0015), but those are broad and soft. From the driver's seat a street was still a smooth grey sheet.

## Decision

- **What a street is made of, up close.** Pale and dark stones in the tar, a dabbed mottle about a metre across, thin cracks, wider cracks mended with wandering lines of black tar, and dust in ragged drifts along the gutters.
- **Old and newer stretches.** The tar lines show in some parts of town and the thin cracks in others, so streets aren't all worn the same way.
- **Laid by place in town.** The details follow the map rather than each strip of street, so they run unbroken through junctions, where strips overlap. Only the gutters' dust follows the strip.
- **Calm from afar.** Each layer fades before it gets as small as a pixel, so nothing shimmers. From the usual map height only the mottle shows.
- It is all worked out by the graphics card in `src/roads.ts` (`ROAD_GRAIN`), so there is nothing to download.

## Consequences

- Winter's salt and slush, and the road markings, are painted over it as before.
- Where the cracks and mends are is made up. It says nothing about the real state of a street.
- Parking lots, driveways and trails have their own surfaces and are unchanged.
- Tested in `tests/roadGrain.test.ts`: the details are laid by place in town, under winter's salt and snow.
