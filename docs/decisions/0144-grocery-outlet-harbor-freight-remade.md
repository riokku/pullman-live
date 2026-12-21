# 0144: The Grocery Outlet and Harbor Freight building remade

## Context

At 1450 South Grand Avenue, one big store building holds Grocery Outlet at its north end and Harbor Freight Tools (suite 3) at its south end, with the parking lot along its west front. Its OpenStreetMap outline is a big square, about 82 m by 82 m, with a strip 4.4 m deep along most of its west front. The aerial view shows a dark flat roof dotted with units, reaching right out over the strip, and loading doors along the east side, where the ground is lower.

The first model was read from the aerial view alone, with tan block walls, a covered arcade along the front and two entry towers. Written notes taken by hand from Street View pictures from the car park (September 2022) now describe it:

- Grocery Outlet's part is pale grey block with a darker grey band and a red strip along the bottom. Its sign is a red panel reading GROCERY OUTLET in white with "bargain market" in yellow-gold, and under it, on the darker band, the words Produce Dairy Meat Organics Wine in white. It has a row of windows full of promotional posters and glass doors at its right end, and no awning.
- Harbor Freight's part is a taller tan box of square-scored panels with a thin navy stripe and a navy cap. Its sign is HARBOR FREIGHT in red block capitals with a dark outline, over a blue band reading QUALITY TOOLS LOWEST PRICES in white. A bright blue standing-seam shed awning covers its white-framed glass double doors, marked STE 3 and 1450.
- The roof is flat behind the parapets. Cart corrals, stacked bags of soil on pallets and yellow bollards stand along the front. No pole sign was seen.

## Decision

- **Matched to the notes.** `docs/painting/grocery_outlet_harbor_freight.py` keeps the true shape and builds:
  - the front strip as part of the building, under the main roof (the arcade, its piers and the entry towers are gone, since the notes and the aerial view show neither);
  - Grocery Outlet's front in pale grey block with the red strip and the darker band, its row of windows mostly filled with posters in a few bright colours, two pairs of glass doors at its south end, and its red panel with the departments written on the band below;
  - Harbor Freight's taller tan box, about 9 m high and reaching about 18 m back, with its scored panels, navy stripe and navy cap, its white-framed glass doors and side lights with STE 3 and 1450 over them, the blue awning, the red outlined letters and the blue band;
  - the back and sides in plain pale grey block, with the side doors and loading docks as before;
  - two cart corrals by Grocery Outlet's doors, six pallets of soil bags along its windows, and yellow bollards at both doors.

  It's about 2,550 triangles.
- **Plain block letters** for all the signs (decisions 0113, 0136); "bargain market" is written in the same capitals rather than in script. The signs light up after dark, each in its own colour.

## Consequences

- From the car park the building now reads as the real one: Grocery Outlet's grey front with its red panel and poster-filled windows, and Harbor Freight's taller tan box with its red letters, blue band and blue awning.
- Still estimates: the heights, how far back Harbor Freight's box reaches, where the two stores meet along the front, and where the corrals and pallets stand on any given day.
