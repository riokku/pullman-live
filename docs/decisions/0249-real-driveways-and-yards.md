# 0249: Real driveways and yards on Pioneer Hill and Military Hill

## Context

Driveways were placed by rule beside each house (decisions 0048, 0051, 0055 and 0056), so many were on the wrong side, the wrong size, or at houses that have none. Chris wants yards to match the real town.

## Decision

- **Traced by hand.** `src/yards/pioneerHill.ts` and `src/yards/militaryHill.ts` hold what aerial photos show: 278 driveways (line, width, concrete, asphalt or gravel, shared lanes), 111 front walks, 78 patches of paving, bare earth or bark, and 7 hedges. The photos were only looked at; none is in the project.
- **A traced area replaces the rule.** Inside it, a house with no traced driveway has none: that's 263 of the 459 houses and outbuildings traced. Another 104 hidden by trees or shadow are listed as unsure and keep the rule, as does the rest of town.
- **Everything follows.** `src/realYards.ts` stops each driveway at our curb. Garage doors stand where a traced driveway reaches a garage, two on a wide one, and move over to cover a window whole. Front walks bend from the foot of our front steps onto the real walk, and a raised door keeps its flight of steps even where the photo shows no walk. Retaining walls, flower beds and rule driveways keep off them.
- **Trees move, driveways don't.** A surveyed tree standing on a traced driveway moves just beside it (68 trees move, about 4 m at most).

## Checked against photos

Every traced block was drawn over Esri's aerial photo and corrected, then nine views of our town were compared with the same nine views of the photo. That caught a hedge in the wrong place, a driveway laid over a hedge and a missing bare yard.

## Consequences

- No free street-level photo shows these driveways, so street level was checked for looks only, not against photos.
- Still guesses: which plants grow in the bark beds, garage door styles, and exact widths to about half a metre.
- Real garages and a few houses missing from OpenStreetMap leave some driveways ending at nothing. Two swimming pools aren't drawn.
- Three garages have no room for a door on our simpler houses.
- To add a street: add its lines to an area's file, or a new area to `REAL_YARDS`. `tests/realYards.test.ts` checks them.
