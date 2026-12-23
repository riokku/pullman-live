# 0226: Rounded street corners

## Context

Streets are drawn as straight-edged strips, so where two met the corner between them was square, with its curb and sidewalk. Real corners are curves. Sixteen junctions were looked at in aerial photos (Esri World Imagery, looked at and never copied), with trial curves drawn over them:

| Kind of corner | Looked at | Real radius | Used |
| --- | --- | --- | --- |
| Downtown | High at Paradise, Grand at Olsen | 3.5–4 m | 4 m |
| Two small streets | six, from Ritchie at Windus to Golden Hills at Waha Court (one hidden by trees) | 4.5–7 m | 5.5 m |
| A collector or one main road | Bishop at King and at Harvest, Terre View at Merman, Grimes at Olympia, Greyhound at Arcadia, Colorado at Monroe, South Grand at Baldwin | 4–12 m, mostly 6–9 m | 7 m |
| Two main roads | North Grand at Stadium Way | 8–10 m | 10 m |

## Decision

- `src/roundCorners.ts` finds, for each two neighbouring streets round each junction, the circle that just touches both edges. This works at T's, skewed crossings and bends alike.
- If the full curve would touch a building, tree trunk, driveway, bulb-out, island or anything standing downtown, smaller ones are tried down to 1.2 m. If none fits, the corner stays square.
- Everything else is drawn from that one list: the asphalt out to the curve (`src/cornerPaving.ts`), the curved curb, and the sidewalk behind it where both streets have one. Country roads only get the asphalt.
- The new asphalt also covers the dark gutter that used to run across the mouth of a side street.
- Crosswalks and stop lines reach out to the curve. Edge lines stop where it starts.
- Stop signs, hydrants, post boxes, street lights and signals that would stand on the new asphalt are moved back behind the curb. Bushes there are left out.

## Consequences

- 1,420 corners are rounded and 71 stay square.
- Finding the corners takes about 0.1 s as the page loads. The streets, curbs and sidewalks have about 79,000 more triangles between them (8%), and only those in view are drawn (0227).
- Where a street bends right at a corner, a smaller curve is used, so no sliver of the old curb is left in the road.
- One radius per kind of corner: a real one can be a few metres off, as Bishop at King Drive is (about 12 m really).
- Corners with alleys, driveways and parking lot entrances are still square, and so are those on bridges.
- Where only one of the streets has a sidewalk at its curb, that sidewalk runs straight into the curve instead of round it.
