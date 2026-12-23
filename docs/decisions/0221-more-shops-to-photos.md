# 0221: More big buildings rebuilt from photos

## Context

After Zeppoz, Safeway and Rosauers (decision 0218), more of the big shops still had their first models: plain walls, made-up fronts and no real entrances.

## Decision

They're rebuilt the same way: one script each in `docs/painting/`, using `shop_kit.py`, with the outline and ground from the map data and lidar, and the rest matched by eye to photos that are never copied. Signs are plain letters.

- **Walmart Supercenter** (8,728 triangles). From photos: the blue sign panel and entrances, their curved roofs, the dark block bays, awnings and pergola, the corner towers and the garden centre's pillars, fence and gate. From the aerial view: the white roof's skylights and units, the curbs, crossings, truck yard and bin store. Estimated: heights (scaled from the doors), the number of dock doors, the plants, and the side, back and garden centre colours, which the photos show only from when it was new. The yellow spark is Walmart's logo, so it's left out.
- **Planet Fitness** (3,669 triangles). From its builder's photos, a newer picture from the air and the aerial view: the purple gable, pillars and bowed canopy, the pale front with its lines, windows and name, the tiled mansards at both ends, the ribbed side wall and roof, the yellow curb and the loading ramp's wall. Estimated: heights (the gable's partly from the lidar), the roof's fall, and the back walls and doors. The gear and thumb are the logo, so a plain disc with the name hangs in their place.

A site file can now list `notTrees`: spots where the survey counted something else, such as a sign or a lamp, as a tree.

## Consequences

- The fronts can be recognised from the street, and the signs and windows light at night.
- Walmart's file is 259 KB (from 84 KB) and Planet Fitness's 133 KB. Walmart covers about 1.5 hectares, so it's over the usual 6,000 triangles.
- A shop that changes its front needs its script changed and run again.
