# 0240: Three more SEL buildings, and Meter Group, rebuilt from photos

## Context

Decision 0233 rebuilt four of Schweitzer Engineering Laboratories' buildings. The two Zocholl buildings, 2350 NE Hopkins Court and Meter Group next door kept their first models: boxes with a made-up grid of windows, blue caps and brown roofs. 2350 had three storeys where it has one. The footbridge between the Zocholls was drawn as planks lying on the hillside.

## Decision

All four are rebuilt the same way, on top of `sel_kit.py`: outline and ground from the map data and lidar, the rest matched by eye to photos that are never copied (the company's campus pictures, a newspaper's drawing of the footbridge, a property listing, a jobs site, a visitor's photo and the aerial view). No Google photos were used, and company logos are left out.

- **Zocholl** (5,878 triangles, 185 KB) and **Zocholl 2** (3,956, 133 KB), from one script. From photos: three storeys, white over a grey ground floor, every window on the west and south sides, the first's canopy and the second's dark entrance tower. From the air: roof machines, stair houses, canopies, umbrellas. Estimated: heights and the east sides' windows.
- **The footbridge** leaves Zocholl's top floor level with the hill at Zocholl 2, between two pairs of lattice masts made like power line towers. The masts are part of Zocholl's model and their size is estimated. The deck is the map's own bridge: a site's `bridgeRises` says how high it starts above the ground. People on it stay up on the deck.
- **SEL 2350** (2,032 triangles, 81 KB). From photos: one tall storey, cream under a teal or blue metal band, the south windows and the white roll door. From the air: the canopy, roof machines and rooflights, yard, curving wall and generator. Estimated: heights and the small doors.
- **Meter Group** (5,477 triangles, 160 KB). From photos: cream ribbed walls with a dark red cap, the address, the recessed entrance and balcony, the arched stair cover, the west and south windows. From the air: the red roof monitor and the three roofs. Estimated: heights, the north side and the middle block's windows.

Each has a file in `src/sites/` for its walks, plazas, terraces, drives, yards and planted beds.

## Consequences

- SEL 2390, SEL University, 2535, 2545 and the Family Center still have their first models.
- The survey had taken the footbridge's masts for trees; those four are gone.
- Another footbridge out of an upper floor needs one line in its site file, and something in the building's model to hold it up.
