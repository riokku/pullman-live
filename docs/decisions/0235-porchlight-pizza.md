# 0235: Porchlight Pizza rebuilt from photos

## Context

The triangular building at Northeast Kamiaken and Olsen is the Hutchison Studio of 1926, on the National Register of Historic Places. The map had a plain tan box there with red and white awnings, and two blank walls that showed from the river and the bridge.

## Decision

It's rebuilt the way City Hall was (decision 0228): `docs/painting/porch_light_pizza.py` with `shop_kit.py`, matched by eye to photos that are never copied (The Clio's walking tour, 2010s and 1930s, and Waymarking's).

- **The front:** blonde brick with a taller middle, a scrolled arch over a deep doorway, shop windows under clay tiles and a copper valance, vent pipes, the pizza-paddle sign, and two terraces with arched black railings, high tables, planters and strings of lights.
- **The other sides:** red brick on the alley with a toothed corner, and a pale wall on a concrete footing along the river.
- **The outline** follows the aerial photo, a clean triangle with a 15 m front. The mapped outline is a few metres off and has five sides.
- **Outside** (`src/sites/porch-light-pizza.ts`): concrete from the terraces to the curb instead of grass. The riverside trail's bridge now ends at the bank; its railings used to run on across the front of the building.

## Consequences

- 5,750 triangles and 180 KB, from 41 KB: a lot for a small shop, but it's one of downtown's landmarks and is seen close up.
- Estimated: heights (scaled from the front's width), and where the door and windows are in the alley and river walls.
- The real bridge has a concrete balustrade with lamp pillars. The map still draws green railings.
