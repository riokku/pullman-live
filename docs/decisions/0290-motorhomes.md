# 0290: Motorhomes at the tailgates

## Context

Chris asked for all the little details at the tailgates, motorhomes included. The lots had only canopies between parked cars.

## Decision

- **Up to nine motorhomes on a computer and four on a phone,** in the lots nearest Martin Stadium. Which lots is our guess: we haven't checked where WSU really sends them.
- **Parked sideways across three empty spaces,** against their far end, with the door and awning to the lane. At 7.6 by 2.3 metres, that's the only way one fits without blocking the lane. They never cover a parked car (`src/motorhomes.ts`).
- **They choose first** and the canopies fill in round them, because a canopy needs only one space.
- **Our own design, made in code** (`src/motorhomePicture.ts`), not a real make. It carries the Cougar head, as the other gear does (decision 0289).
- **Friends outside:** two in camp chairs on a mat, and two standing by a table of food, who are ordinary tailgaters (decision 0287).

## Consequences

- Some canopies have moved to make room.
- On a slope, each stands level with the highest ground under it, so a wheel can sit a few centimetres off the ground.
- They're solid in the driving game while game day is on.
