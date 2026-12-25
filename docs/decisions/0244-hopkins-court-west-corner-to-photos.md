# 0244: The west corner of Northeast Hopkins Court, rebuilt from photos

## Context

Decision 0240 finished SEL 2350 and Meter Group. The buildings beside them still had first models or plain made-up boxes: 2345 was tan with tall windows, SEL University had grey lower walls and too many windows, Whitcom 911 was orange brick, and the white building between was tan with three storeys. The map's outlines are also smaller than the real roofs.

## Decision

Five models from two scripts on top of `sel_kit.py`. Two Port of Whitman photos (one from 2025, one from 2021 or before) were lined up with roof corners in the lidar survey's own points, which gives the spot each was taken from. So walls, windows and paving could be measured from them, not judged by eye. Photos are never copied; no Google photos were used, and logos are left out.

- **SEL University** (1,502 triangles, 59 KB): white between navy corners under a deep navy band, four white fins, three canopies.
- **The white building south of it** (2,366, 80 KB): two rows of small windows, the middle of the west wall standing forward, three navy awnings, the white tank.
- **2345 NE Hopkins Court** (1,348, 56 KB): ribbed light blue walls, a teal band, a brick entrance, blue doors, two containers behind.
- **Whitcom 911** (2,030, 72 KB) and **the building joined to its north** (1,122, 48 KB): tan walls, white trim, a blue tower each, red-brown hipped roofs. The teal-green roof seen in photos is a different building, 2255, across the street. Both roofs are red-brown in 2025 too.

`src/sites/` has a file for the ground of each part. Two new settings there:

- `spruces`: surveyed trees the photos show to be spruces. They are drawn as spruces and kept on every device; before, some became pines and others were left out of the town's limit on trees.
- `concreteDrives`: lots whose drives are concrete, where the streets' asphalt isn't laid. Used here and at SEL 2350.

**Estimated:** the north and east walls of all five, the doors under the awnings, exact colours, where each low juniper stands, how far the row of spaces on 2345's west side runs under its trees, and the small young trees' heights.

## Consequences

- 2255 NE Hopkins Court still has a made-up brick box; it should be a low building with a teal-green gabled roof.
- The marked spaces for disabled drivers, the lots' lamp posts and the Port's sign at the corner aren't drawn.
- White lines are faint on the pale concrete, as they are in the photos.
