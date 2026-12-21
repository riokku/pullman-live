# 0141: The Minh's Restaurant building remade

## Context

Minh's Restaurant, at 1235 NW Stadium Way, is in a one-storey row of shops on the corner of its parking lot and Stadium Way, just south of Pizza Hut. On the map it was a plain 4.4 m box. Its OpenStreetMap outline has nine sides:

- about 45 m along the parking lot (south-west) and 40 m along Stadium Way (south-east);
- a jagged north side, cut into the hill behind it.

The ground falls about 2 m along the parking-lot side, and rises about 4 m to the back. The aerial view shows a white flat roof in sections, with units dotted about.

Minh's is the only business in the building that the map names. Its point is near the south corner, at the traffic lights. A first version was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of September 2025 (December 2026). Google gives Minh's address as 102 NW Stadium Way, on the corner with North Grand Avenue, facing Stadium Way. The notes describe:

- cream painted concrete block walls with maroon trim along the roof edges, and a white upper storey with maroon trim set back above part of the building;
- a deep flat canopy along the front on maroon steel posts, with a maroon edge band and a long white sign board reading MINH'S RESTAURANT & CAFE in dark navy capitals;
- a large corner window over a glass-block panel, under a rounded red fabric awning with RESTAURANT & CAFE in white;
- a black window banner with Minh's in big red-orange letters and "Vietnamese & Asian Fusion Cuisine" in white;
- punched windows with dark frames, the door under the canopy, a small cream sign on the west end wall and blue planters by the corner;
- on the upper wall above the canopy, a dark red billboard for an injury law firm: IN A MESS? CALL HESS. in white.

## Decision

- **True shape, built from a script, matched to the notes.** `docs/painting/minhs_restaurant.py` builds the building in Blender. Its walls follow the outline's nine sides, so it's built straight in the map's frame. It builds:
  - one storey under one flat roof, with the parapet 6.1 m above the lowest ground, at the south corner, and maroon trim along it;
  - Minh's at the south corner, facing Stadium Way, with everything in the notes above. Its west end, on the parking lot, is a block wall with the corner window turning onto it, a punched window and the small cream sign standing out from the wall;
  - the white upper storey set back above Minh's, with two windows and the billboard on its front;
  - four more shops along the parking lot and two along Stadium Way. Each shop's floor sits just above the ground in front of it, so the shops step down the slope. Each has shop windows, glass doors, a maroon awning, a maroon band along the top of the wall and a plain sign board, since the notes don't name them;
  - plain cream walls round the back, with downpipes and two back doors on the north-east end, where the ground is low enough;
  - the white flat roof, with two seams and ten units, as in the aerial view.

  It's about 2,380 triangles.
- **The signs light up after dark.** Minh's sign board, the white and red-orange letters and the billboard's letters use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with an apostrophe, an ampersand, a question mark and a full stop added. No logos are copied.

## Consequences

- Minh's corner now looks like the real one: cream and maroon, the white sign board on its canopy, the red rounded awning and the billboard above.
- Still estimates: the other shops and their doors, the size of the upper storey, the back doors and the phone number on the banner, which is left off. If newer notes turn up, the script can be changed and run again.
