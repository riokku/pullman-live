# 0217: Parks that match current photos

## Context

OpenStreetMap gives the parks' outlines, some walks and little else. Reaney Park's 1915 bandstand was a closed hut, Lawson Gardens' reflecting pool was a muddy pond with no gardens round it, and Sunnyside Park's biggest pond was missing.

## Decision

- Each park put right has its own file in `src/parks/`. `src/parks.ts` first corrects the map's data (walks, ponds, playgrounds, wrong outlines) before anything reads it, then builds what the map has no word for: paving, beds, hedges, low walls, basins and the park's own structures.
- Done so far: Reaney Park, Lawson Gardens and Sunnyside Park.
- Positions are traced from aerial photos (Esri World Imagery). Shapes and colours are from photos on the city's and builders' pages, Wikimedia Commons and visitors' pages. All were looked at, never copied.
- The structures are code geometry, so no model file is downloaded: 17,000 triangles for Reaney Park, 4,900 for Lawson Gardens, 8,300 for Sunnyside Park, and 14,000 for all the paving, walls, hedges and shrubs.
- About 2,100 flowering plants: whole within 75 m, simple tufts of colour out to 650 m, half as many on phones. They bloom by season, stand bare or are cleared in winter, and are hidden under snow.
- The ground is made level round Sunnyside's lower pond, as the coarse ground would otherwise cut through the water.
- Each park is built in its own frame after the first view.

## Consequences

- These are guesses: where each plant, umbrella, chair and bench stands, which way the bandstand's steps face, the pool house's doors, what is under the blue roof at Lawson Gardens, and the backstop at Sunnyside.
- The play sets have the photos' colours and general make-up, not their exact parts.
- If fresh map data moves something a park file names, `tests/parks.test.ts` fails and says which.
- Every other park still has only what the map gives it.
