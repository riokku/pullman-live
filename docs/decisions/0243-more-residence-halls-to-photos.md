# 0243: The rest of WSU's open residence halls rebuilt from photos

## Context

Decision 0234 rebuilt four residence halls. The others still had plain first models, and the two blocks north-west of Regents Hall were bare red brick boxes. Those two are **Scott-Coman Hall**, which is cream, not brick.

## Decision

Each is built as in decision 0234: a script in `docs/painting/` using `shop_kit.py`, with outline, roofs and ground from the lidar survey, window bays from WSU's floor plans, and the rest matched by eye to photos that are never copied.

- **Scott-Coman Hall** (2,960 and 3,094 triangles, 92 and 108 KB): smooth cream walls, thin dark roofs, ribbon windows, glass balconies, the canopy, the sloping wall and the glass link.
- **Stephenson North, East, South** (6,470 to 6,690 triangles, about 185 KB each): five bays a side between brick piers, a window under a flared concrete hood on each of twelve floors.
- **Stephenson Complex** (4,949 triangles, 127 KB): red brick, not tan stone, with the west wing's five deep balconies, outside stairs, stair towers and glass walkways to the towers.
- **McEachern North** (5,527 triangles, 163 KB) and **South** (2,212 triangles, 83 KB): concrete grids of windows and brick ends; North on sloping buttresses, with a glass roof between its wings.
- **McCroskey Hall** (6,469 triangles, 189 KB): an H of red brick with cream cornices, Ionic pilasters, dormers, the arched chimney, the columned north door and the east terrace.

The walks, yards, steps, beds and spaces round them are in `src/sites/campus-*.ts`.

**Wilmer-Davis Hall is closed**, empty since the pandemic (Daily Evergreen) and not among the halls WSU Housing offers for 2026-27, so it is left as it was.

## Compared side by side with photos

| Hall | Photo | What it settled |
| --- | --- | --- |
| Scott-Coman | WSU Housing, winter; Wikipedia, April 2019 | Colours, windows, balcony, name, sloping wall, rocks |
| Stephenson | WSU Libraries, 1966 to 1971; WSU Housing | Hoods, piers, balconies and their stairs, walkways |
| McEachern North | WSU Housing; WSU booklet | Window grid, buttresses, brick end, open undercroft, glass roof |
| McCroskey | Rolluda Architects; SAH Archipedia; WSU Libraries, 1956 and 1979 | Pilasters, cornice, dormers, doors, chimney, north front |

Still estimates:

- McEachern South's whole look (made like North; its size, floors, rooms, ribs and roof colours are measured or from plans), the commons' walls and doors, and North's uphill side.
- McCroskey's north steps (from 1956) and the window count on its inner sides. The white wavy sculpture on its south lawn is not built.
- Scott-Coman's far ends and some ground-floor walls and doors, and where Coman's south steps start.
- The Stephenson Complex's east side and roof machines' details, as its close photos are from about 1970.

## Consequences

- The halls can be recognised from the street and the air; their windows light at night and their roofs take snow.
- The towers and McCroskey are a little over the usual 6,000 triangles.
- A photo taken on the spot would be enough to correct each estimate.
