# 0232: Hotels rebuilt from photos

## Context

The Residence Inn, the Courtyard, the Quality Inn and Regency Pullman (a senior living home, not a hotel) had plain first models: the wrong number of floors, no real entrances, no court, and grass where their drives and lots are.

## Decision

They're rebuilt the way the big shops were (decision 0221): scripts in `docs/painting/` using `shop_kit.py`, plus a small `hotel_kit.py` for what the hotels share. Outlines and ground come from the map data and lidar; the rest is matched by eye to photos that are never copied. Names are in plain letters, without the chains' emblems. The lots, drives, walks and beds are traced from aerial photos in `src/sites/`.
- **Residence Inn** (7,820 triangles, 249 KB, from 159 KB). From three photos of the road side and the doors: the bays, the red ground storey, the tower, the low rooms in front, the canopy and the end doors. From the aerial view: the roofs, the patio and the small sports court. Estimated: the back, the northeast side and the southwest end, whose windows repeat the front's, and heights.

## Consequences

- All four can be recognised from the road and from the air, and their windows light at night.
- These are long buildings with many windows, so two of the models are over the usual 6,000 triangles.
- Where a side is called estimated, a photo taken on the spot would settle it.
