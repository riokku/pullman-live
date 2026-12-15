# 0080: Dog parks and benches

## Context

OpenStreetMap maps two dog parks in the map's area, both small fenced runs beside apartment buildings in north-east Pullman (one about 20 × 15 m, one about 50 × 8 m). The aerial photos show both as bare, trodden ground. It also maps 14 benches away from downtown, scattered around town, three of them marked as having no back (two of those beside The Caring Call). The map drew none of these; downtown's benches are placed by rule along Main (see `src/benches.ts`).

## Decision

- **Read from the map.** `tools/fetch-map.mjs` keeps every `leisure=dog_park` outline and every `amenity=bench`, noting `backrest=no`.
- **Dog runs.** The ground inside is painted packed dirt. A 1.2 m chain-link fence, the kind the map's other chain-link fences use, runs round the outline, leaving a gap for a shut gate on the side nearest a path or street. Just inside the gate stands a green dog-waste bag station with a bag dispenser and a small bin. Bushes stay out of the runs.
- **Benches.** Each mapped bench stands where it's mapped, moved off a street or out of a building if it's mapped there, and turned to face the nearest path or street within 20 m. A bench with a back is downtown's bench; one without is two wooden planks on dark metal legs.
- **Solid in drive mode.** The car bumps into benches, gate posts and bag stations. (The fences are drawn with the town's other fences, which the car doesn't bump, so a run's fence doesn't either.)

## Consequences

- Both dog runs are where they are in real life, at their real size and shape.
- The gate's place and the bag station are storybook guesses: OpenStreetMap doesn't map them, and the photos are too small to show them.
- Every bench with a back looks like downtown's, whatever the real one is like.
