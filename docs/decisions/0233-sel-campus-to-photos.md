# 0233: Schweitzer Engineering Laboratories rebuilt from photos

## Context

SEL's campus on the north side still had its first models: plain boxes with the same made-up windows on every wall. Several were the wrong shape or height. Manufacturing had two storeys of windows where it has one, and SDAC had three storeys where it has two.

## Decision

Four of its buildings are rebuilt the way the big shops were (decision 0221): a script each in `docs/painting/`, sharing `sel_kit.py` on top of `shop_kit.py`, with the outline and ground from the map data and lidar. The rest is matched by eye to photos that are never copied: the company's own film and campus pictures, a newspaper's photo, visitors' photos and the aerial view. No Google photos were used. The SEL logo is left out.

- **Manufacturing Facility** (8,833 triangles, 266 KB, from 143 KB). From photos: the taller west entrance with its clock, address and pointed canopy, the west wall's louvres, doors and windows, the panels of sunk squares, the blue caps. From the air: every roof level, unit and rooflight, the slanted truck docks, the yard and tank. Estimated: heights, the north wall's doors, the south wall behind the trees and the dock doors. It covers 1.7 hectares, so it's over the usual 6,000 triangles, like Walmart.
- **SDAC** (3,960 triangles, 128 KB, from 102 KB). From photos: two storeys, pale over grey, set into the hill, the west side's windows and blue doors, the blue tables. From the air: the south side's twelve bays, canopies, front block, docks, sheds and roof. Estimated: heights, the east and north walls, the front block's doors.
- **Event Center** (3,248 triangles, 121 KB, from 59 KB). From photos: the tilted roof on its beams over a band of glass, the entrance and flower pots, the wings. It's painted white and grey, as in the newer pictures; it used to be salmon and red. Estimated: heights and the hall's back and north walls.
- **Solution Delivery Center** (3,542 triangles, 117 KB, from 65 KB). From photos: three storeys, the long side's seven bays, the short side's six windows, the white screen on the roof. From the air: canopies, garage, sunken dock and mast. Estimated: the east and north windows, and the garage's walls and doors.

Each has a file in `src/sites/` for its walks, terraces, yards and planted beds. A site's paved ground can now be marked `yard`: a walk, or where trucks turn, on which no parking spaces are painted. Without it, spaces and parked cars appeared on the plazas.

Paving is laid on the ground piece by piece, and a lot with inward corners could leave stray slivers of asphalt across its neighbours, 81 of the 330 lots among them. `groundPatch.ts` now checks each piece covers only its own shape, and lays it from the outline's own triangles if not.

## Consequences

- The four can be recognised from the street and from the air, and their windows light at night.
- Meter Group, Zocholl, Zocholl 2 and SEL 2350 keep their models for now. There are fair photos of the Zocholls and 2350 to work from; none was found of Meter Group.
