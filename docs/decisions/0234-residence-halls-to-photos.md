# 0234: Residence halls rebuilt from photos

## Context

WSU's residence halls still had their first models: plain boxes with made-up windows, roofs and entrances. Set beside photos, none of the ones checked looked like the real place.

## Decision

Each is rebuilt the way City Hall was (decision 0228): a script in `docs/painting/` using `shop_kit.py`, with its outline, roofs and ground from the lidar survey, its window bays from WSU's own floor plans, and the rest matched by eye to photos that are never copied.

- **Regents Hall** (7,022 triangles, 203 KB, from 164 KB). From two WSU Housing photos, two on Wikimedia Commons (2017), one of 1959 and the aerial view: the two long wings standing clear of the slope on brick piers, bands of windows between pale panels, the stacked decks round the corner, the wide flat eaves, the stair towers, the courtyard, and the links to Stearns Hall. The broad front walk, its bark beds, poles and benches, and the narrow walks round it are traced over the aerial (`src/sites/campus-regents-hall.ts`). Estimated: most of Stearns Hall's and the links' walls, the wings' far ends, the rooms tucked under the wings, and what's planted in the beds.

## Consequences

- The halls can be recognised from the street, the courtyards and the air, and their windows light at night.
- They're a little over the usual 6,000 triangles, as each is several buildings in one.
- Where a wall is an estimate, a photo taken on the spot would be enough to correct it.
