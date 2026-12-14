# 0045: Sidewalks along the streets crossing downtown Main

## Context

Chris asked for every missing piece of the rebuilt downtown. Downtown Main has its brick-banded concrete sidewalks (decision 0037), but they stopped at each corner: along Grand Avenue, Kamiaken Street and Pine Street the map showed only grass verges and a thin footpath line. An aerial photo from April 2025 shows concrete sidewalks along those streets, from the curb to the shopfronts. They look plain grey there: the brick bands of the 2024 rebuild don't show on them.

## Decision

- **Plain scored concrete, the same as Main's but without the brick.** `src/sideStreetSidewalks.ts` lays the same pale concrete, scored into 1.6 m squares, with the same snow in winter. The tile painter can now leave out the bricks (`withBricks` in `paintPaving`), and the material is shared (`pavingMaterial`).
- **For a block from Main.** Along Grand Avenue and North Grand Avenue for 45 m, Kamiaken north of Main for 50 m, and Kamiaken and Pine south of Main for 75 m, to Paradise Street. Both sides of each street, wherever there's room. Only the piece of each street that meets Main counts, because the same street names run on across town.
- **From the curb to the shopfronts.** Each sidewalk is measured the way Main's is: from the curb out to the first shop wall within 8 m, running 0.3 m in under it. Where no shop stands it's 3 m wide, and across a gap between shops it takes its width from the shops either side.
- **Clear of Main and the other streets.** A sidewalk leaves off where it would reach Main, Main's own sidewalks or another street, and scraps shorter than 5 m are left out.
- **Faster loading.** Main's sidewalk stretches are now worked out once per map and remembered, since the paving, the benches and these sidewalks all ask for them. Downtown loads about a second sooner.

## Consequences

- Downtown's paving now carries on round the corners into the side streets.
- The details of the real side-street sidewalks (planters, tree wells, ramps, the reddish paving at Kamiaken's south-west corner) aren't added.
- The footpath lines from OpenStreetMap still run underneath, hidden by the paving.
- Tested in `tests/sideStreetSidewalks.test.ts`: on both sides of Kamiaken, Pine and Grand, about a block long, from the curb to the shopfronts or 3 m wide, and clear of Main, Main's sidewalks and the other streets.
