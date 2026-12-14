# 0055: Driveways in concrete, asphalt and gravel

## Context

Every driveway (decision 0048) was pale concrete. Real Pullman driveways are mostly concrete, with plenty of dark asphalt, and gravel is common out of town. Chris chose a mix: mostly concrete, some dark asphalt, and a few gravel ones out in the country, the same way every time.

## Decision

- **Picked by rule, the same on every visit.** `drivewaySurface` in `src/driveways.ts` picks each driveway's surface with a seeded random number from where it meets the curb, so it never changes between visits.
- **Town and country.** A driveway is "out in the country" when it meets a side of a street that has no curb or sidewalk, the same rule the curbs use (`streetSides` in `src/curbs.ts`). In town about 3 in 4 driveways are concrete and 1 in 4 asphalt. In the country about 3 in 5 are gravel, 1 in 4 asphalt and the rest concrete (`SURFACE_SHARES`). Across town this gives about 2,500 concrete, 900 asphalt and 115 gravel driveways.
- **Painted like the rest.** Each surface has its own small painted texture, repeated every 3 m: concrete keeps its slabs and joints; asphalt is a little darker than the street, with paler grit, a darker patch where cars stand and a hairline crack, and no joints; gravel is small warm grey and tan stones, packed darker along two wheel tracks. All three keep the storybook brush strokes and get snow in winter.
- **Still one surface.** The driveways are still drawn as one shape, in three groups with a material each, so the extra surfaces cost two more materials, not thousands of shapes.

## Consequences

- Neighbourhoods look less uniform, and the edge of town looks more rural.
- Which driveway gets which surface is made up, not surveyed; changing one means changing the rule, not a list.
- Placement is unchanged: the same driveways in the same places.
- Tested in `tests/drivewaySurfaces.test.ts`: the same surface every time, the town's and the country's shares, a mix across the real map with gravel only off country roads, and one material group per surface covering every triangle.
