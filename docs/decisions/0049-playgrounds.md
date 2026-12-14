# 0049: Playgrounds

## Context

Chris asked for the neighbourhoods across town to be polished, landmarks included. OpenStreetMap outlines 30 playgrounds, in the parks (Mary's, Kruegal, Reaney, Sunnyside, McGee, Military Hill, Terre View) and the elementary school yards (Franklin, Jefferson, Kamiak, Sunnyside). The map drew them only as park grass, so a playground looked like any other lawn. Aerial photos show each as a patch of tan wood chips with play equipment.

The 2024 lidar survey that gives the map its bushes (decision 0023) picked up that equipment as bushes: 143 "bushes" stand inside the playgrounds. At Mary's Park they trace the long timber swing frame and the red slide seen in the aerial photo, and at Kruegal Park the pieces of equipment.

## Decision

- **Outlines in the map data.** `tools/fetch-map.mjs` lists each playground's outline under a new `playgrounds` key in `map.json`. They stay among the parks in `areas` too, so nothing else changes.
- **Wood chips and edging.** The ground painter fills each playground with wood-chip tan over the park grass, and a low timber edging (0.15 m tall) runs round its outline, in boards about 2 m long that follow the ground.
- **The survey's bushes there are equipment.** Bushes inside a playground aren't drawn. Instead, `src/playgrounds.ts` gathers them into groups (points within 4 m of each other) and puts the equipment there: the swings at the biggest group that runs long (a swing set is a long frame), along it; a play tower at the biggest of the rest; then spring riders, one for about every 250 m² of playground, from one to three. Each goes to the nearest spot within 6 m of its group where it fits, or, once the groups run out, the spot nearest the playground's middle.
- **Where it fits:** inside the playground and clear of its edge, of tree trunks (1 m), of the other bushes, paths, streets and buildings, and of the other pieces (0.6 m between them). A piece that fits nowhere is left out.
- **The same storybook set everywhere.** The photos can't say what each piece is, so every playground gets the same kinds: a tower with a red pyramid roof, yellow panels, a ladder and a yellow slide; a blue swing set with two swings; and spring riders in red, green, blue or yellow. They're built in code with the painted light, instanced, and cast shadows.
- **Built just after the first view**, like the street names, so they don't slow the start (about 60 ms).

## Consequences

- 30 playgrounds have wood chips and edging, with 29 towers, 23 swing sets and 50 spring riders. Decision 0057 mixes climbing frames and see-saws in among the riders.
- Pieces are near where the real equipment stands, but not what it really looks like; a playground's own look would mean modelling it by hand.
- In drive mode the car bumps off the equipment (decision 0054).
- Tested in `tests/playgrounds.test.ts`.
