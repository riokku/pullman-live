# 0076: Outdoor stairs

## Context

OpenStreetMap maps 92 flights of outdoor steps in Pullman, most of them on campus's hillsides, and 25 of them with handrails. The map laid them as flat paths over the slope like any other walk, so from the street they looked like ramps. Combing campus block by block, they were the most noticeable thing that didn't look like what it is.

## Decision

- **Kept from the map data.** `fetch-map` now marks steps (`st`: 1, or 2 where OpenStreetMap says they have handrails). They're no longer laid as flat trails.
- **Stepping with the ground.** Each flight reads the ground every 25 cm along its middle (the highest point across its width) and steps up from its bottom end in 16 cm risers: at each point, the lowest whole number of risers that stands clear of the ground, never stepping back down on the way up. Where the ground climbs steeply the treads are short; where it levels off they run on as a landing. That follows the hillside the lidar survey measured, which is smoothed over a few metres, rather than counting the real steps; OpenStreetMap gives a step count for only 8 flights.
- **Concrete, closed to the ground.** The flight is pale concrete, its sides carried down into the ground, so it reads as a solid flight wherever the ground falls away beside it. A flight on nearly level ground is a concrete walk with a step or two.
- **Handrails where mapped.** Flights OpenStreetMap marks with handrails have a dark metal rail on each side, 0.9 m over the steps, following the flight's slope on posts about every 2.4 m and at each end.

## Consequences

- Campus's hillside walks now read as stairs from across the street.
- A flight's steps can differ in number from the real one's, and may start or end a little away from its real first and last step.
