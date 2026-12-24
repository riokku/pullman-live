# 0232: Hotels rebuilt from photos

## Context

The Residence Inn, the Courtyard, the Quality Inn and Regency Pullman (a senior living home, not a hotel) had plain first models: the wrong number of floors, no real entrances, no court, and grass where their drives and lots are.

## Decision

They're rebuilt the way the big shops were (decision 0221): scripts in `docs/painting/` using `shop_kit.py`, plus a small `hotel_kit.py` for what the hotels share. Outlines and ground come from the map data and lidar; the rest is matched by eye to photos that are never copied. Names are in plain letters, without the chains' emblems. The lots, drives, walks and beds are traced from aerial photos in `src/sites/`.

Each was then checked against real photos side by side (December 2026). None of the photos is newer than the last known look of its building, and no news of a repaint, sale or new name was found. The Quality Inn was open under that name on 24 December 2026.

- **Residence Inn** (8,698 triangles, 278 KB, from 159 KB). Compared with Marriott's photos of the road side, entrance, doors, pool room, fire pit and sports court. The check corrected the north end (red ground storey, stair windows half a storey down), the green and dark red court with its two hoops, the patio and the colours. Estimated: the back, the northeast side, the southwest end (a copy of the north end), and heights.
- **Courtyard** (6,669 triangles, 227 KB, from 102 KB). Compared with Marriott's photos of the road side, entrance, view from campus, hot tub, patio and north lot. The check replaced the plain back with the dark red wall by the hot tub, the taupe gym, the pale lounge, the covered seats and the fences, and gave the north end its stair tower and name. Estimated: the south end, the lounge's far windows, what its roof hides, and heights. A patch of brick at the lounge's far end is left out.
- **Quality Inn** (4,907 triangles, 156 KB, from 79 KB). It had three storeys here; it has two. Compared with six listing photos of the north side, west end and pool. The check lowered the west end, removed a second sign no photo shows, brightened the siding, and added the pool's fence and yellow shed. Estimated: the south side, the east end, the west wall's windows, and heights.
- **Regency Pullman** (8,200 triangles, 253 KB, from 113 KB). It was a solid block here; it's a ring of two-storey wings round a garden court. Compared with its own and two listings' photos, which show only the front and the court. The check added the missing column of front windows, the benches, utility boxes, roof vent and looser trees, and greyed the siding. Estimated: the east, west and south sides, and heights.

## Consequences

- All four can be recognised from the road and from the air, and their windows light at night.
- These are long buildings with many windows, so three of the models are over the usual 6,000 triangles.
- Where a side is called estimated, a photo taken on the spot would settle it.
