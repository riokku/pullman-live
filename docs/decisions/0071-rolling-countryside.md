# 0071: Rolling countryside past the map's edge

## Context

The lidar survey stops at the map's edge. Past it, the map drew a flat skirt at the edge's own height out to the fog. From any high view the town sat on a tablecloth, while the real Palouse round Pullman is rolling wheat hills all the way to the horizon. This is part of Chris's "storybook ground" request.

## Decision

- **Made-up hills, not surveyed ones.** `src/countryside.ts` builds the countryside from a seeded pattern (no `Math.random`, so it is the same on every visit): big hills about 500 m across, smaller ones on them and gentle swells on those, up to about 55 m up or down.
- **They grow out of the edge.** At the map's edge the countryside meets the lidar ground exactly. The hills grow to full height over the first few hundred metres, and the edge's own height eases towards the edge's average over about 1.5 km, so there's no step or cliff.
- **Sunk under the fog far away.** Far out (7 km) the ground sinks about 30 m, out of sight under the fog.
- **Rings round the edge.** The countryside is rings that follow the edge outward, close together near the map where they show and wide apart far away, with the corners filled ring by ring.
- **Roads follow them.** Some roads, and a few buildings, run past the map's edge. `Terrain.heightAt` now gives the countryside's height there, matching its triangles exactly, so they sit on the hills rather than floating over them or sinking in. Before, they used the height at the nearest edge point.
- **The wheat paint follows the hills.** The contour strips of the wheat paint (decision 0063) turn with the slope of the countryside's hills, like the ones in the fields on the map.

## Consequences

- The town now sits in rolling Palouse hills that fade into the haze.
- The hills past the edge are not the real ones. If a wider lidar survey is added, they can be replaced.
- A road out in the countryside goes up and down with the made-up hills.
