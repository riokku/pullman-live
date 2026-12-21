# 0142: Evergreen Tire and Auto Repair remade

## Context

Evergreen Tire and Auto Repair, at 300 NE Stadium Way, is a long, narrow shop building between the railway and its service yard, with its front end on Stadium Way. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 47 m long and 12 m wide. Its last 8 m at the north-east end are about 2 m narrower on the yard side. The aerial view shows a pale ribbed metal roof with a ridge down its length and a brighter, separate roof over the narrower north-east end.

No photo could be fetched from the sites this project can reach. A first version was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of September 2025 (December 2026). They describe:

- white corrugated metal on the upper walls, the lower walls painted white over a blue base, with a thin red stripe along the side wall, and a low metal gable roof running back from the street;
- across the front, glass shop windows and a glass door under a mansard awning in segments, with a red top band and faces printed with a black-and-white tire-tread pattern;
- a navy sign panel set into the middle of the awning: EVERGREEN TIRE in white between white tread stripes, with FULL SERVICE • AUTO REPAIR • TIRES under it;
- red and white window banners, red, white and blue pennants along the awning, and a stars-and-stripes tube man by the service bays;
- two or three white roll-up doors for the service bays along the side;
- a pole sign at the corner by Stadium Way: a white box with black tread stripes down each side, a black winged badge and "Service · Tires · Repairs" in black, over a dark message board, on a dark steel pole with a small blue and white plate.

## Decision

- **True shape, built from a script, matched to the notes.** `docs/painting/evergreen_tire.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the walls in white corrugated metal over painted white lower walls and a blue base, with the red stripe along both side walls;
  - the front as in the notes: shop windows with TIRES and ALIGN banners, the glass door, the tread awning in four segments with its red band, the navy sign panel and the pennants;
  - three white roll-up service bays on the yard side with a light over each, a window near the front, and a side door and a small window further back;
  - the tube man by the bays, as a wavy stack of red, white and blue with its arms out;
  - the pole sign, with the message board lit and the same face on both sides;
  - the low gable roof with vents along the ridge, and the taller flat-roofed block at the north-east end with its own roll-up door.

  It's about 2,020 triangles.
- **The sign panel's letters, the message board and the bay lights come on after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The badge is a simple disc with two wings; no logos are copied. The tire brands on the banners couldn't be read, so they say TIRES and ALIGN.
- The long green sign on the railway side from the first version is gone: the notes don't show one.

## Consequences

- From Stadium Way the shop now has its real face: the black-and-white tread awning, the navy EVERGREEN TIRE panel and the pole sign on the corner.
- Still estimates: how far back the bays run, the back half of the building, the railway side and the north-east block. If newer notes turn up, the script can be changed and run again.
