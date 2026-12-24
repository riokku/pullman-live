# 0234: Residence halls rebuilt from photos

## Context

WSU's residence halls still had their first models: plain boxes with made-up windows, roofs and entrances. Set beside photos, none of the ones checked looked like the real place.

## Decision

Each is rebuilt the way City Hall was (decision 0228): a script in `docs/painting/` using `shop_kit.py`, with its outline, roofs and ground from the lidar survey, its window bays from WSU's own floor plans, and the rest matched by eye to photos that are never copied.

- **Regents Hall** (7,300 triangles, 213 KB, from 164 KB): two long wings on brown piers, bands of windows between smooth pale walls, the stacked decks round the corner, ramp towers, courtyard and links to Stearns Hall. The walks and beds round it are in `src/sites/campus-regents-hall.ts`.
- **Global Scholars Hall** (8,942 triangles, 257 KB, from 132 KB): brick and grey-blue metal, the glass lounge over its porch, the terrace, and the courtyard's timber steps. OpenStreetMap's outline is 2 to 4 m off, so the walls follow the lidar. Its walks, drive, beds and the parking lot to the north, which the map lacked, are in `src/sites/campus-global-scholars.ts`.
- **Community and Duncan Dunn halls** (12,048 triangles, 333 KB, from 147 KB): two halls and two links round a court, with blind arches, cream cornices, porches and rooftop lanterns. The walks, ramps' paving, beds and lamps are in `src/sites/campus-community-duncan-dunn.ts`.

## Compared side by side with photos

| Hall | Photo | What it settled |
| --- | --- | --- |
| Regents | Wikimedia Commons, May 2017, the decks | Brown corner and soffit, smoked glass, wall colours |
| Regents | WSU Housing, the courtyard | Windows, chamfered corner, tower with its flue |
| Regents | Wikimedia Commons, May 2017, the garden | The bronze sculpture in its pool |
| Global Scholars | WSU Housing, winter | East side; where the banner and the Northside Commons wall stand, from the photo's perspective |
| Global Scholars | BNBuilders: north side, terrace, courtyard | Each window and door on the north, terrace furniture, steps, benches and bed |
| Community/Duncan Dunn | BNBuilders, about 2012: west front, court, deck | Eight and six bays, west steps and ramp walls, chimney, dormers, balconies, court |
| Community/Duncan Dunn | WSU Housing: front door, west lawn | Duncan Dunn's front and name |

Still guesses, as no usable photo was found: Stearns Hall's walls, the links' walls and the far ends of Regents' wings, and the sculpture's exact spot; Global Scholars' west side and much of its south front's window rhythm; Community Hall's south door (its place and long steps come from WSU's written history, its look from Duncan Dunn's), its front garden's planting, and the east side. News searches in December 2026 found no change to these halls since the photos.

## Consequences

- The halls can be recognised from the street, the courtyards and the air, and their windows light at night.
- They're over the usual 6,000 triangles, as each is several buildings in one.
- Wilmer-Davis, McEachern, the Stephenson Complex and McCroskey keep their models for now.
- Where a wall is an estimate, a photo taken on the spot would be enough to correct it.
