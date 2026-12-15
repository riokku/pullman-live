# 0065: Swimming pools

## Context

OpenStreetMap maps seven outdoor swimming pools in Pullman: two side by side in a park, and five backyard and apartment pools. The map drew none of them, so each showed as plain grass. Chris asked for the small details around town to match the real Pullman. For the rest of the year, when the real pools are closed, he chose covered pools.

## Decision

- **From OpenStreetMap.** `tools/fetch-map.mjs` stores each `leisure=swimming_pool` outline as `pools` in `map.json`, unless it is tagged indoor or covered. A pool tagged `sport=swimming` also gets `l`, meaning it is for laps. Only the two park pools have that tag.
- **Level in a concrete deck.** `src/swimmingPools.ts` finds the smallest rectangle around each pool. It lays a pale concrete deck, poured in squares, 1.6 m out from that rectangle on every side. The pool sits level, its stone edge 0.14 m above the highest ground under it. The edge is 0.35 m wide and runs round the pool's real outline, so L-shapes and kidney shapes keep their shape. On a slope, a skirt reaches down to the ground.
- **Painted water.** The shader paints:
  - turquoise water, deeper toward one end and lighter near the white walls;
  - a soft net of light rippling across the floor, which fades out with distance;
  - dark lane lines with cross bars at the ends, only in a pool for laps that is at least 15 m by 8 m.
- **Covered outside summer.** From 1 June to 19 September (the map's summer) the pools are open. The rest of the year they wear a dark green-grey cover with straps across it. Snow settles on the covers, the deck and the edge.
- **Clear of bushes.** The bushes from the lidar survey are kept off the decks. No surveyed tree stands on one.

## Consequences

- Each mapped pool looks like a pool, crisp from above and up close, and changes with the season.
- The depth gradient, lane count and cover colour are typical, not checked against each real pool. There are no diving boards, ladders, slides or fences, and the park pools' changing rooms aren't mapped as a building.
- A pool added to OpenStreetMap after the last `fetch-map` appears on the next one. Tagging it `sport=swimming` gives a big pool its lanes.
