# 0177: Leafy bushes

## Context

The trees near the camera are covered in painted leaves (decision 0173), but the bushes and hedges beside them were still plain lumps with a few big flat sides (decision 0023). Side by side, they looked unfinished.

## Decision

- **The trees' own leaves.** Each bush gets the painted leaf cover and sprays of painted leaves the trees have, so its edge is ragged. Evergreen shrubs get smaller, closer leaves. Places, sizes and the seasons' colours are as they were.
- **Only near the camera.** A computer draws 60,000 bushes, and giving every one its leaves added about five million triangles. So the town's bushes stay as simple as before, and only those within about 200 m of the camera get sprays (`BushFoliage` in `src/bushes.ts`), picked again as it moves. The sprays shrink away between 70 and 190 m, so nothing pops.
- **Phones** get half as many sprays, each a little bigger, as for the trees.

## Consequences

- In winter the leafy bushes are bare stems, as before (decision 0130), and only the evergreens have leaves.
- A bush's shadow is that of its plain shape.
- Far bushes keep the painted leaf cover but have smooth edges.
- Tested in `tests/bushes.test.ts`: only near bushes get leaves, in the bush's own place and colour, and they drop in winter.
