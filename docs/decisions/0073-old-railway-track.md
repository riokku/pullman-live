# 0073: The old railway track

## Context

OpenStreetMap maps about 29 km of disused railway around Pullman, about 11 km of it within reach of the map: branch lines named the Washington and Idaho Railway and the P&L Subdivision. "Disused" means the track is still in the ground, though no trains run. The aerial photos show rails and sleepers still there, crossing East College Ave and running behind the buildings, with old rail cars parked on one stretch. The map read only `railway=rail` (of which there is none in town), so it drew none of this.

## Decision

- **Disused lines are read.** `tools/fetch-map.mjs` keeps `railway=disused` ways with `d: 1`, as well as any `railway=rail`. Abandoned lines (whose track is gone, some now trails such as the Bill Chipman Palouse Trail) and bridges are left out.
- **A bed of ballast with sleepers.** Each line is a strip 3.2 m wide on the ground (`src/railTracks.ts`), painted with grey-brown ballast and weathered wooden sleepers 0.6 m apart, with ragged edges that fade into the grass. On a disused line, clumps of grass and weeds grow through it, mostly along its edges. Snow covers it in winter.
- **Two rusty rails.** Steel rails a standard gauge apart (1.435 m) stand on the bed, rusty brown on their sides and worn bright on top.
- **Across the streets.** The bed is hidden under a street's asphalt, but the rails run across it, just above its surface, as they do where track crosses a street.
- **Only within reach.** Track more than 300 m past the map's edge isn't drawn: the fog hides it.

## Consequences

- The old branch lines can be seen again: behind the shops, beside the campus and across the streets.
- Old crossing signs and the parked rail cars aren't drawn: OpenStreetMap doesn't say which crossing signs still stand, and the cars may move.
- Where OpenStreetMap's line is a little off the real track, so is the map's.
