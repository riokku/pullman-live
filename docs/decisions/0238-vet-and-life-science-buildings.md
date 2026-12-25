# 0238: Johnson Tower and the veterinary buildings matched to photos

## Context

The rest of WSU's science campus and the veterinary buildings were still early models: brick or tan boxes with the same windows on every side. Johnson Tower's tower even stood in the wrong place.

## Decision

Remake the four that were furthest from their photos, as decision 0230 did. **Shape** comes from the OpenStreetMap outlines, the lidar ground and the aerial view. **Look** comes from photos, looked at and not copied: WSU Libraries' archive, a 2018 set of campus photos, and the engineers' picture of the research building. No WSU logos are used. The ground outside each is in its own site file (decision 0206).

- **Johnson Tower** (2,176 triangles, 77 KB): a brick slab at the west end with upright strips of windows, its stair shaft, brick plant room and sunk cooling yard; the low, almost windowless lecture hall; and the link to Todd Hall.
- **Bustad Hall** (2,622 triangles, 89 KB): a tall brick block, mostly blank to the west and south with small groups of deep windows; its north side, corrected later from a 2013 photo by the College of Veterinary Medicine, has seventeen strips of windows and pale panels over a set-back ground floor on columns, and a plain concrete stair tower; the lower ranges south of it with their concrete fins, dock canopies and cooling towers; and the covered way to the teaching hospital. Outside: the shared yard, the dock's ramp and the garden court.
- **McCoy Hall** (4,301 triangles, 141 KB): the brick front with its stone doorway and carved "Veterinary Clinic", the pale painted wings and yards behind it, the two docks, and the bridge to Bustad Hall. Outside: three car parks, one inside a curved concrete wall, and the walk along the front.
- **The Veterinary and Biomedical Research Building** (3,772 triangles, 118 KB): brick and tall glass bays with sunshades to the south, silver bays between glass to the north, the curved silver plant roof, and the glass entrance end with coloured fins under a wide, thin roof on tall posts. Outside: the concrete walk and court, a planted strip and the walled service drive.

They use the shared `science_kit.py`. The Veterinary Teaching Hospital was already remade from photos (decision 0125) and stays as it is.

## Consequences

- Guesses, where no photo was found: Johnson Tower's west side and the hall's doors; Bustad Hall's north door, and its east arm's and south range's windows; McCoy Hall's sides away from the front door; the research building's east end.
- Heights are read from photos and the aerial view's lean, so they may be a metre or two out.
- Owen Science Library, Wegner Hall, the Biotechnology / Life Sciences building and the Animal Disease Biotechnology Facility are still early models that don't match their photos: decision 0239 remakes them.
- The four models together are 36 KB smaller than the ones they replace.
