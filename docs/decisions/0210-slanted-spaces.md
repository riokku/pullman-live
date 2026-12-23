# 0210: Slanted parking spaces

## Context

Every parking space was painted square to its lane. Aerial photos show that in some of Pullman's lots the spaces slant, often one way on one side of a lane and the other way on the other.

## Decision

- Every lot with ten or more painted lines, about 150 of them, was looked at in aerial photos (Esri World Imagery, looked at and never copied, as in decision 0171) with our own lines drawn over the top.
- Thirteen lots have slanted rows. Each row is listed in `src/parkingSlants.ts`: where it lies and which way its lines run, read off the photo by eye. Any row not listed stays square.
- A slanted space is as wide across the car as a square one, so its lines are further apart along the lane. They're also longer, up to 6.2 m, as the painted ones are.
- Parked cars stand along the lines, so they slant too.
- Where two lanes are too close together for a row each, they now share one. Before, both were painted, one in among the other, which made spaces half as wide as a car.

## Consequences

- The angles are right to within about 5°. The number of spaces isn't exact: rows still start a fixed distance from each bend in a lane, and only lanes that OpenStreetMap marks as parking aisles have spaces at all.
- Where the paint was too faint to see, the slant was taken from the parked cars.
- Slanted paint too faint to see, with no cars to go by, will have been missed.
- The photos are a snapshot; a lot repainted since won't match.
