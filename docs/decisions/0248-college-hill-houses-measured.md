# 0248: College Hill's houses built to their measured shapes

## Context

Houses stood on their true outlines, but the house kit made up the rest: roof shape, which way the ridge runs, height, porches and colours. Chris wants them to match the real town.

## Decision

- **Roofs are measured.** The USGS lidar survey of 2024 (the one the hills come from) has several heights for every square metre of roof. Gables, hips, slopes, flat roofs, dormers and chimneys were fitted to it, once, for 452 houses and garages between downtown and campus. The result is `src/houseRoofs/collegeHill.ts`, a line for each house, found by the middle of its outline.
- **Facts are written by hand** in `src/houseSurvey.ts`: brick or plaster walls, closed-in porches and, where a photo shows them, real colours.
- **`src/surveyedHouse.ts` builds them** from the kit's own painted pieces. Walls run up to whatever roof is over them. A low, shallow roof along the front is an open porch on posts.
- **Every other house is unchanged.** The kit still builds it.

## Where each thing comes from

| Thing | Source |
| --- | --- |
| Roof shape, ridge, heights, dormers, chimneys | Lidar. Fitted roofs are typically within 10 cm of it, and nine in ten within 25 cm |
| Roof colour | Esri aerial photo of April 2025, warmed a little for the storybook look |
| Brick, plaster, closed-in porches | The National Register nomination for the College Hill Historic District (2006). The shade is a guess |
| Casa Latina (955 B), 1120, 1110 and 1060 Indiana | Photos on Wikimedia Commons (about 2016). At the first three, some roof parts were reshaped by hand to match |
| Wall, trim and door colours of all the rest; every window and door position; which low front roofs are open porches | Guesses, by the kit's rules |
| 70 roof parts under trees, and 117 small bits of outline with no roof seen | Guesses, from the parts beside them |

## Checked against photos

All 460 were compared from above with the aerial photo, and the four photographed houses side by side at street level. Still different there: 1120 has clipped roof ends, a curved gable, arched windows and a wide front window; 1110 has a bay window, a second door and no garage door; 1060 has a two-storey bay and a covered corner entrance; and Casa Latina's big chimney runs down the outside of a gable with no door in it.

## Consequences

- To correct a house, add its middle to `FACTS`; `shape` replaces its measured roof.
- Eight outlines keep the kit's roof shape in their real roof colour, as trees hide them or they aren't square. Five more stand where a big new building is now (near 770, -440 and 250, -270) and are left as they were.
- Outlines are OpenStreetMap's: some are 1 to 3 m out, a few houses are missing, and two (near 652, -441 and 418, -455) seem to be gone since.
- The scripts are in `tools/house-survey` since decision 0251. They have been tidied since this hill was done, so running it again gives nearly the same roofs (half are identical, nine in ten within 50 cm), not exactly these.
- `tests/houseSurvey.test.ts` checks that every line finds its house.
