# 0220: WSU's engineering buildings remade

## Context

The engineering buildings on NE Spokane Street were early models: plain brick blocks with the same windows on every side. Photos show buildings that look quite different from that and from each other.

## Decision

Remake them one at a time to their true shape. **Shape** comes from the OpenStreetMap outlines, the lidar ground, the aerial view and WSU's published floor plans of Dana Hall, which also show part of its neighbour. **Look** comes from WSU's own photos and Wikimedia Commons. All were looked at, not copied. Names are in plain letters, with no WSU logos.

- **Sloan Hall** (3,222 triangles, 108 KB): the five-storey block with ribbon windows between cream piers and plain brick ends, the low rooms round the courtyard, the curved canopy on two round columns, the glass front and the red name board.
- **Dana Hall** (4,840 triangles, 141 KB): the long two-storey street front that becomes four storeys behind, its many-paned windows, and the two sandstone doorways with their steel panels. The crests on the panels are simplified to plain shapes.
- **The Electrical and Mechanical Engineering building** (4,460 triangles, 129 KB): the tower, whose upper doors now meet the end of the footbridge, the low range with its glazed corridor, and two laboratory wings with raised rooflights.
- **One shared kit**, `docs/painting/engineering_kit.py`, on top of the hospital's (decision 0214).
- **The ground outside** is in site files (decision 0206), one for each building in `src/sites/`: the paving at the doors, the beds and the yards.

## Consequences

- Guesses, where no photo was found: Sloan Hall's north-west corner, its windows there and its back doors; the spacing of some of Dana Hall's back windows; every window on the laboratory wings and the back of the Electrical and Mechanical Engineering tower, and the wings' doors.
- Trees stay where the map already had them, so one conifer stands in front of Sloan Hall's name board from some angles.
- The Engineering Teaching and Research Laboratory, the Engineering Laboratory and Albrook are remade in decision 0224.
