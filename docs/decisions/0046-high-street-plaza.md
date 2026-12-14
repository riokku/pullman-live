# 0046: The plaza at the end of High Street

## Context

Chris asked for every missing piece of the rebuilt downtown. Just east of Grand Avenue, on the south side of Main, a walk runs south between two buildings to where High Street ends. The map has it as a little park of grass with a footpath across it. An aerial photo taken in April 2025 shows it paved, in squares laid on the diagonal, with trees standing in the paving.

## Decision

- **Paved, in light concrete squares on the diagonal.** `src/highStreetPlaza.ts` lays the same light concrete as Pine Street Plaza (decision 0041), 2 m squares turned 45 degrees, over the map's park. It runs from just under Main's south sidewalk to the parking lot by High Street, a little under the walls either side. To make this possible, Pine Street Plaza's paving grid can now lay its squares another way (`tileAt` in `grid`), and its helpers are shared.
- **Measured from the photo and the map.** Its corners are the park's corners from the map, moved out to the walls and north to Main's sidewalk.
- **The trees stay.** The trees the survey found there keep standing in the paving.
- **Snow** settles on it like on Pine Street Plaza.

## Consequences

- The corner by Grand reads as a paved downtown plaza instead of a lawn.
- The details in the photo (the brick panel by Main and what looks like a round planter) aren't added, because the photo is too blurry to be sure what they are.
- The footpath line from OpenStreetMap still runs underneath, hidden by the paving.
- Tested in `tests/highStreetPlaza.test.ts`: it fills the gap between its two buildings, covers the map's park, starts under Main's south sidewalk, and its squares are on the diagonal.
