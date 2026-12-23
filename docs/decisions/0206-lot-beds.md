# 0206: Planting beds in the parking lots

## Context

The lidar survey finds real trees standing in the parking lots, and the map drew their trunks straight out of the asphalt. Real lots have curbed beds round them, but OpenStreetMap doesn't map most of those.

## Decision

- **A bed for each tree drawn in a paved lot** (`src/lotBeds.ts`): the streets' concrete curb round dark soil, square to the nearest aisle, as the spaces are.
- **As big as there's room for:** 3.9 by 2.3 m, about a parking space, then two smaller sizes. It keeps clear of aisles, streets, paths, buildings, the lot's edge and other beds. Where even the smallest doesn't fit, the tree has none.
- **Low bushes** in the larger beds, planted with the town's own bushes (decision 0023), so they get leaves, seasons and snow.
- **Left out** of gravel lots, and of lots traced by hand, which have their real islands (`src/siteFixes.ts`).

## Consequences

- 187 beds on computers, about 21,000 triangles. Phones draw fewer trees, so they have fewer beds.
- The trees are real; the beds' shapes and bushes are a guess.
- Space lines run up to a bed and under it. Anything that parks in the lots should use `onLotBed` to keep off them.
- Like the lots' curbs, they're only to look at: in the driving game the car drives over them.
- Tested in `tests/lotBeds.test.ts`.
