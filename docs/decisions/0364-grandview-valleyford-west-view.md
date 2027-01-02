# 0364: Grandview Park, Valleyford and West View Terrace

**Context.** Between NE Valley Road, NE Stadium Way and N Grand Avenue, the apartment blocks were still plain map buildings. Three complexes have both a sure name and outside photos.

| Complex | Buildings | How we know which is which |
| --- | --- | --- |
| Grandview Park, 955 NE Maple Street | one, 32 flats | named on OpenStreetMap |
| The Valleyford Apartments, 1205 NE Valley Road | one | its address on OpenStreetMap and on the sign in the photo |
| The West View Terrace Apartments, NE Markley Drive | 1130, 1134, 1138, 1142, 1146 | named on OpenStreetMap; numbered by the layout plan on its own listing |

**Decision.** Each has its own script in `docs/painting/` (`grandview.py`, `valleyford.py`, `west_view.py`), using the kit of decision 0348. Shapes, heights and roofs come from the lidar survey.

| Seen in photos | Estimated |
| --- | --- |
| Grandview Park: the open stair and walkways on the lot side, the valley side with its balconies, part of an end | both ends' windows; how the doors and balconies repeat along the building |
| Valleyford: the whole front, the west end at a slant, the white wall, the sign with its stones, basalt and grasses | the back's and both ends' windows |
| West View Terrace: one small photo over a court (taken as 1142's), showing brick, roofs, windows, railings and fences; the plan gives the floors and which side the doors are on | all of 1130 and 1134 beyond that; the backs; the stairs' exact places; where the pale bricks fall |

- Grandview's lot and Valleyford's are traced over the aerial view in `src/sites/`. Valleyford's mapped walk follows the white wall, where the photos show only grass, so it is moved up beside the building.
- The managers' logos are left off the signs.

**Consequences.** Left out: Grandview's basketball hoop (seen in a photo, but which wall it hangs on isn't clear). Still plain blocks: Willow Place, 1125 NE Valley Road (photos exist, but which buildings are its isn't settled) and Kenwood Square, 1225 NW Nye Street (not yet studied).
