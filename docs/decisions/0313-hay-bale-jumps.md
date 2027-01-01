# 0313: Hay-bale jumps

## Context

Chris wants driving to feel like a certain well-known open-town driving game, and to be fun in itself. Cars could already fly over a hill's crest, but there was nowhere to go looking for it.

## Decision

Ten ramps of planks on hay bales stand around town in free drive (`src/drive/jumpRamps.ts`, drawn by `jumpRampPicture.ts`). Jumping each one ticks it off, and your longest off each is kept in the browser.

- **Where.** A search of the real map found lanes and parking lots at least 9 m from any busy street, with 48 m or more of straight, clear run-up, and 39 m or more without a building or tree ahead. The ten were chosen from those, spread across town.
- **How they work.** A ramp is added to the height of the ground the car drives on, so the jumps of `air.ts` work on it unchanged. Its tall end and sides are solid; the low end isn't.
- **Only in free drive.** Deliveries, buses and timed runs use the same lanes, and a ramp could block them.
- A jump counts from 0.6 s in the air.

## Consequences

- The ramps are made up. Nobody has put hay bales in these places.
- A new building or tree in the map data could stand in a landing. Running the search again is the way to check.
- The golden-lentil and jump lists are separate. If a third list comes along, they should share one book.
