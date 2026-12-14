# 0062: Parking lots

## Context

The town's 201 mapped parking lots were painted into the ground picture (`src/ground.ts`) as flat pale shapes, soft at the edges and with no spaces marked. The aisles through them were already drawn as roads, so a big lot looked like pale sand with grey strips across it. Chris asked for the sports fields (0061) and parking lots across town next. This record covers the parking lots.

## Decision

- **What a lot is made of, from OpenStreetMap.** Most lots are asphalt. `tools/fetch-map.mjs` stores `m` in `map.json` for the few tagged otherwise: `g` for gravel or other unpaved surfaces (4 lots) and `c` for concrete or pavers (3 lots), read by `tools/parking.mjs`. It also marks each of the 634 parking aisles with `a`.
- **Laid as crisp patches.** `src/parkingLots.ts` lays every lot over the ground with `groundPatch` (from 0061), so the edges are sharp and nothing pokes through. Asphalt is a painted dark grey with fine grit and a faint mottle. Gravel and concrete reuse the trails' painted surfaces (0060). The ground picture no longer paints the lots, but still keeps trees off them.
- **Space lines worked out from the aisles.** OpenStreetMap rarely maps single spaces, so the lines come from the aisles:
  - white lines run square to the aisle on both sides, 2.75 m apart and 5 m long, starting just past the aisle's edge;
  - a line is kept only if it lies inside the lot and keeps clear of every street and other aisle; where 5 m doesn't fit, a 4 m line is tried, then none;
  - no line within 2.5 m of a bend or the end of an aisle, and none that crosses or touches a line from another aisle where rows meet.
  That gives about 14,000 lines across town, worked out in under a tenth of a second.
- **Seasons and snow.** Snow settles on the lots and, a little more, on the lines.

## Consequences

- Parking lots look like parking lots, crisp at any distance, with rows of spaces along their aisles.
- The lines follow the mapped aisles, so they are a good guess, not the real painted layout: angled spaces, disabled spaces and arrows aren't drawn, and a lot with no mapped aisles has no lines. Mapping aisles in OpenStreetMap adds lines on the next `fetch-map`.
- The lots and lines are built just after the first view of the map appears.
- Tested in `tests/parkingLots.test.ts`: the surface rules, where lines go (both sides, spacing, shortening, keeping off streets, never crossing), and that the lines and lots face up and sit just above the ground.
