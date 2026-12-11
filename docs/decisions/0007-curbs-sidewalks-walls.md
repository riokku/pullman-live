# 0007: Curbs, sidewalks, walls and fences

## Context

Chris asked for curbs, walls, railings and the like to be on the map, and to be accurate. Until now, every street had the same pale edge painted along it, and nothing stood up from the ground. We looked at close aerial pictures of town (Esri World Imagery, looked at only and never shipped) and at ground photos of downtown and campus. They show:

- **Downtown:** a concrete curb with the sidewalk right behind it, running up to the shopfronts.
- **Streets of houses:** a curb, a strip of grass, then a sidewalk.
- **Edge of town and country roads** (for example North Grand): gravel shoulders, with no curb and no sidewalk.
- **Bridges:** railings on the bridges. These are already hand-modelled in Blender (`src/bridges.ts`, #202), so this change leaves them alone.

## Decision

**Map data.** `tools/fetch-map.mjs` now keeps:
- OpenStreetMap's sidewalk tags for each main and minor street: on both sides, one side, none, or drawn as a separate path. The rules are in `tools/sidewalks.mjs`.
- Which paths are sidewalks.
- Fences, walls, retaining walls and hedges, with their height where it's tagged.

The rebuilt map has 22 of these: 19 chain-link fences, 2 retaining walls and 1 hedge.

**Which sides of a street have a curb** (`src/curbs.ts`):
- A side tagged in OpenStreetMap uses its tag.
- An untagged side (580 streets have no tag) is guessed:
  - If a sidewalk path runs alongside it for at least 40% of its length, it has a curb, and the sidewalk is that path.
  - Otherwise, if there are houses or other buildings along it, it has a curb and a sidewalk.
  - Otherwise it has no curb: a gravel shoulder, like the country roads.
- Result: about 196 km of street side with a curb and sidewalk, 32 km with a curb and a separate sidewalk path, and 141 km with a shoulder only.

**Curbs.**
- Standing 15 cm above the street and 25 cm wide, in pale concrete.
- They follow the ground, with gaps where side streets join.
- They are left off bridges, service roads and alleys.

**Sidewalks.** Painted on the ground only where there is one: right at the curb downtown, or as their own path where the map draws one. Sides with no sidewalk get a gravel shoulder.

**Walls and fences** (`src/walls.ts`), each standing on the ground along its line:
- **Chain-link:** 1.8 m, with posts every 3 m, a top rail and see-through mesh. Only 2 of the 19 fences in the map data say what kind they are, and both are chain-link, so the 17 fences with no type are drawn as chain-link too.
- **Wooden fences:** 1.5 m.
- **Walls:** 1.5 m.
- **Retaining walls:** 1.2 m.
- **Hedges:** 1.4 m.

A height tagged in the map data is used instead of these.

## Consequences

**Cost.**
- Curbs add about 336,000 triangles on computers, and fewer on phones because they follow the coarser ground there.
- Building them takes about a quarter of a second at load.
- Walls and fences add very little.

**Guesses and limits.**
- Untagged sides are guesses, so a few streets may show a sidewalk that isn't there, or miss one that is. Tagging sidewalks in OpenStreetMap fixes these the next time the map data is refreshed.
- Only 22 fences and walls are mapped in Pullman, so most real ones are still missing. Like the sidewalks, more will appear as OpenStreetMap gains them.
- In drive mode, cars don't bump into curbs, walls or fences yet. The made-up picket fences in drive mode are separate and unchanged.
