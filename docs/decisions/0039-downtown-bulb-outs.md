# 0039: Downtown's bulb-outs

## Context

When Main Street was rebuilt in 2024, the curb at its corners was pushed out across the parking lane: bulb-outs, so people have less street to cross. In photos of the new downtown, each is paved in red brick inside a concrete curb, with a curved planting bed of low shrubs. White diagonal stripes are painted on the street beside some of them. The map had none: the curb ran straight past every corner.

The aerial photo is too coarse to measure each bulb-out, but the photos show one at the corners of Main and its crossing streets.

## Decision

- `src/bulbOuts.ts` puts a bulb-out at each end of a stretch of downtown Main's sidewalk (decision 0037) where a crossing street runs across the sidewalk just past its end. That gives seven: all four corners at Kamiaken Street, the two south corners at Pine Street, and the south corner at Grand Avenue. The two places where a street splits off Main at a shallow angle (towards North Grand, and towards Paradise Street) are not square corners and get none.
- Each one reaches 2.4 m into the street (a parking lane) and runs 7 m along the curb. It has a rounded corner facing the crossing street and a rounded nose at the other end. Cars keep 2.2 m right of the middle of the street, so they pass clear of it.
- It's built in code: a concrete curb round its edge, from under the street up to the top of the curbs along Main; red brick paving inside it, running back over the old curb; and a planting bed with a low concrete rim, dark mulch and three or four low shrubs, mostly green and now and then red-leaved. The brick is the same as the sidewalks' brick band.
- White stripes at 45°, with a line along the lane's edge, are painted on the street for 4 m past each bulb-out's nose, where the parking lane runs into it.
- Snow settles on the paving and the bed.

## Consequences

- Downtown's corners look like the rebuilt ones: brick, planting and a curb that juts out.
- Where each bulb-out stands is worked out from the sidewalks and crossing streets, so its exact length, and which have stripes beside them, may differ from the real ones.
- Drive mode doesn't stop at bulb-outs yet: the car drives through them, as it does through the curbs.
