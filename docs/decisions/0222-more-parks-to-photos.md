# 0222: More parks that match current photos

## Context

Decision 0217 put three parks right. City Playfield, Kruegel Park, McGee Park and Military Hill Park still had only what OpenStreetMap gives: every ball diamond was painted on the wrong corner of its field, there were no backstops, dugouts or lights, and the survey's readings of the outfield fences had been planted as rows of bushes.

## Decision

- Each park has its own file in `src/parks/`, as in 0217. Positions are traced from aerial photos (Esri World Imagery); shapes and colours are after ground photos on the city's website and in its 2019–2024 parks plan. All were looked at, never copied. The city's public list of park amenities told us what some of the things are.
- `src/parkSports.ts` lays out ball fields (dirt, chalk, bases) and courts from a few measured points. The map's own shape underneath becomes plain grass (`regrassed`).
- New shared pieces in `src/parkThings.ts`: dugouts, bleachers, floodlights, a hooded backstop, nets, hoops, sheds, shelters, and the play sets in the photos.
- A chain-link fence can have a yellow safety cap. Bushes are kept off every fence a park file adds.
- 14,000 to 18,500 triangles a park. Each takes 50 to 85 ms to build, after the first view.

## Consequences

- Seen only from above, so guessed from the side: the dugouts, the sheds and blue-roofed shelter at City Playfield, Military Hill's brown shelter, and Kruegel Park's 2022 shelter (no photo of the new one was found).
- The play sets have the photos' colours and general make-up, not their exact parts. Which way each one faces is a guess.
- McGee's ball field is plain grass: no dirt shows from the air.
- The floodlights didn't light up at night (they do since decision 0229).
- Left out: Quann Field's scoreboard, batting cages and green-roofed shed, whose shapes can't be made out.
