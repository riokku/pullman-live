# 0390: Traffic drives one-way streets the right way

## Context

OpenStreetMap marks Pullman's one-way streets: Oak, Linden, California and Ash on College Hill, and each half of a divided road such as Stadium Way. The made-up traffic ignored that and drove them both ways, so cars met head-on where nobody in Pullman would. Directions for errands already followed the one-way marks.

## Decision

- The traffic's street network only joins a one-way street's points in its own direction (`src/oneWayTraffic.ts`).
- The map stops at the edge of town and leaves out car parks' lanes, so a few one-way streets lead nowhere, or can't be driven into. Cars would pile up there, so any such street would stay two-way (none needs it today): each place on the network must be reachable from the busiest junction, and the junction from it.
- Whether a point is a junction (for turn signals and overtaking) is now counted by the stretches that meet there, not by the ways out of it.

## Consequences

- No more oncoming cars on College Hill's one-way streets or on the wrong half of Stadium Way.
- Cars parked at the curb can be added on both sides of a one-way street without the traffic needing room to pass.
- You can still drive the wrong way yourself. The buses follow their own live positions and aren't affected.
