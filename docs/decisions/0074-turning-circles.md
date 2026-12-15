# 0074: Turning circles at dead ends, and mini roundabouts

## Context

OpenStreetMap marks 99 turning circles in Pullman, nearly all at the end of a court in the newer neighbourhoods, and 6 mini roundabouts. Aerial photos show each turning circle as a round bulb of asphalt about 22 to 27 m across, with a curb round it and, where the street has a sidewalk, the sidewalk carrying on round the bulb. The map drew those streets simply stopping, with a square end, and drew nothing at the mini roundabouts.

## Decision

- **Which turning circles.** `fetch-map` now keeps the turning circles and mini roundabouts. A bulb is drawn where a turning circle ends exactly one street (not a service road or a path). One on a street that runs on past it, or where two streets meet, is left as it was.
- **How big.** 12 m from the middle to the curb, about what the aerial photos show, but kept at least 6.5 m short of the nearest building (room for the curb, the sidewalk and a bit of yard). With less than 6 m of room, there's no bulb. 80 of the 99 turning circles get one.
- **Part of the street.** The bulb is drawn with the street's own asphalt, its edge darkening like a gutter and a paler ring of tyre wear round it. The street stops just inside it, so the two don't overlap. The asphalt's random mended patches are kept off the bulbs, where they'd be straight-edged slices across a circle.
- **Curb and sidewalk round it.** Where the street has a curb, the curb runs round the bulb, open where the street (or a service road) comes in. Where it has a sidewalk behind its curb, the sidewalk follows round too, and the street's straight curbs and sidewalks stop where they meet the bulb's.
- **Mini roundabouts.** Each has a small round island in the middle of the junction, 5 m across: a pale concrete curb and a low concrete dome, as the aerial photos show at most of them.

## Consequences

- The courts now end in round bulbs, as they do in town.
- Driveways and front walks are still placed by the street's line, so near a bulb some run under its asphalt or stop at its sidewalk rather than meeting its curb.
- Dead ends without a turning circle in OpenStreetMap still end square. When one is added to OpenStreetMap, it appears after the next `fetch-map`.
- The islands aren't solid in drive mode yet.
