# 0070: Retaining walls estimated from the ground

## Context

Chris asked for the walls across town to be in place. OpenStreetMap maps only two retaining walls in Pullman, but the hill neighbourhoods, such as College Hill and Pioneer Hill, have many low walls holding the yards back from the sidewalk. Chris chose to estimate these walls from the lidar ground, where it rises steeply right behind a sidewalk. He chose not to estimate guardrails (decision 0069).

## Decision

- **Where.** A wall runs along the back of each sidewalk that sits behind a curb, outside downtown and off bridges, wherever the ground climbs more than 1 m in the 3 m behind the sidewalk. It carries on while the ground still climbs 0.75 m over that distance, so it doesn't flicker on and off. Runs shorter than 6 m are left out. The ground used is the one the map draws, so each wall fits the bank it holds.
- **How tall.** The wall's top stands 0.15 m above the ground 0.8 m behind it, evened out along the wall. It is never less than 0.45 m or more than 1.6 m above the sidewalk. Most come out between half a metre and 0.8 m.
- **Gaps.** A wall breaks for every driveway, front walk and path, with 0.4 m to spare each side. It stops short of side streets and their sidewalks, and of buildings.
- **Look.** Stacked grey and brown stones in level courses, as a wall on a slope is built, with dark mortar, under a pale concrete cap that snow settles on. The front leans back a little. The stones are painted in code, in the storybook style.
- **Solid in drive mode.** The car bumps off the walls.
- **Built after the first view,** with the driveways and front walks, since the gaps need them.

## Consequences

- About 2–3 km of walls now line the steep streets, such as NE Kamiaken St, NE Maple St and SE Pioneer Way.
- The walls are estimates. A real wall may be concrete, timber or missing, and a wall may be missing where the lidar ground is gentle. Where OpenStreetMap maps a wall, that one is drawn too (`walls.ts`).
- On phones, the ground mesh is coarser, so a few walls differ.
