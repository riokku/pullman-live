# 0391: Cars parked along College Hill's curbs

## Context

On aerial photos almost every College Hill street has a row of parked cars down one side. Ours were empty. Many were also drawn 7 m wide, the map's guess for a small street, where the photo shows 8 to 10 m.

## Decision

- Each street was straightened out of the aerial photo (looked at, never copied) to measure it curb to curb, and to note where cars park, on which side and how full it was. `src/curbParking.ts` holds both lists: 13 widths and 56 stretches of curb.
- Cars stand along the curb, facing the way that side drives. On California Street and upper Ruby Street they stand nose-in on a slant.
- They keep clear of corners, lanes, driveways, hydrants and bus stops, and 2.5 m off every bus route's line.
- The traffic moves over for them in good time, and back again, and nobody overtakes where cars are parked on the other side. This relies on one-way streets being driven one way (0390).
- The wider streets are painted as in the photo: a dashed line on Campus and Opal Streets, and none on Oak, California, Ruby and the two-way block of Kamiaken Street.

## Consequences

- Lower Maiden Lane and two blocks of Colorado Street have parked cars in the photo but not here: the transit feed's own line for the buses runs right where they'd stand.
- The steep block of Monroe Street is left empty, as it's a food fight's battlefield.
- The cars are solid when you drive. Phones show half of them, as in the parking lots.
- Streets are widened evenly about the map's line, so a curb can be up to a metre from its real place.
