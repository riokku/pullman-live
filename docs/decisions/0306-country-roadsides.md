# 0306: Country roadsides

**Context.** Outside town, the roads were plain strips of asphalt laid straight onto the wheat, with nothing beside them. Recent street details had also put storm drains and manholes out among the fields (decision 0298).

**Decision.** `src/roadsides.ts` gives every open roadside a gravel shoulder and a rough verge with tall grass that nobody mows. State highways and other main roads also get white reflector posts every 56 m.

- **Where.** Wherever the map says a street has no curb, and no building is within 42 m. They stop for side streets, lanes, paths, lots, pitches and water. A test checks Pullman's own map for any that stray onto a street.
- **Seasons.** The grass is green in spring, gold in summer and straw in winter. Snow covers the gravel, and the tall grass stands out of it.
- **No drains or manholes without a curb.** They now appear only on streets that have one.

**Consequences.**

- Like the other street details, these are invented: they're where such things go, not surveyed.
- Phones get half the grass. Grass and posts are drawn a block at a time and only nearby.
- Farm fences were left out. Most wheat fields on the Palouse have none.
