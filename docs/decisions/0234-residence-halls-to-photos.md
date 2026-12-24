# 0234: Residence halls rebuilt from photos

## Context

WSU's residence halls still had their first models: plain boxes with made-up windows, roofs and entrances. Set beside photos, none of the ones checked looked like the real place.

## Decision

Each is rebuilt the way City Hall was (decision 0228): a script in `docs/painting/` using `shop_kit.py`, with its outline, roofs and ground from the lidar survey, its window bays from WSU's own floor plans, and the rest matched by eye to photos that are never copied.

- **Regents Hall** (7,022 triangles, 203 KB, from 164 KB). From two WSU Housing photos, two on Wikimedia Commons (2017), one of 1959 and the aerial view: the two long wings standing clear of the slope on brick piers, bands of windows between pale panels, the stacked decks round the corner, the wide flat eaves, the stair towers, the courtyard, and the links to Stearns Hall. The broad front walk, its bark beds, poles and benches, and the narrow walks round it are traced over the aerial (`src/sites/campus-regents-hall.ts`). Estimated: most of Stearns Hall's and the links' walls, the wings' far ends, the rooms tucked under the wings, and what's planted in the beds.
- **Global Scholars Hall** (7,694 triangles, 222 KB, from 132 KB). From WSU Housing's winter photo, the builder's photos (the south-east corner at dusk, the north-west side, the terrace, the lobby) and the aerial view: the orange brick and slate-blue panels, the two-storey glass lounge over the plaza on concrete columns, the set-back top floor, the pale courtyard walls with red panels, the terrace with its umbrellas, the broad timber steps, and the wall by Northside Commons. OpenStreetMap's outline is 2 to 4 m off, so the walls follow the lidar. Its pavement and beds were already done (decision 0225). Estimated: the west side, the bay rhythm along much of the south front, and exactly where the name banner stands.
- **Community and Duncan Dunn halls** (9,318 triangles, 258 KB, from 147 KB; it's two halls and the two links between them). From WSU Housing's photos of Duncan Dunn's front and of the west side, and the aerial view: the dark red brick with blind arches and pale keystones, two cream cornices, small-paned windows, the bowed porch on paired columns with its name, lantern and curved brick steps, the west link's arched door, the hipped roofs with their eight-sided lanterns, and the court with its raised deck. The walks, beds and lamps are in `src/sites/campus-community-duncan-dunn.ts`. Estimated: Community Hall's front door (a copy of Duncan Dunn's without a name), the raised front garden's planting and steps, the court's walls and the east side.

## Consequences

- The halls can be recognised from the street, the courtyards and the air, and their windows light at night.
- They're over the usual 6,000 triangles, as each is several buildings in one.
- Wilmer-Davis, McEachern, the Stephenson Complex and McCroskey keep their models for now.
- Where a wall is an estimate, a photo taken on the spot would be enough to correct it.
