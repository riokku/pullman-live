# 0075: Bike racks across town

## Context

Downtown Main has black hoop bike racks beside its benches (decision 0043). Elsewhere the map had none, though OpenStreetMap maps 84 bike racks in Pullman, most of them on campus outside the libraries, dining halls and teaching buildings, many with how many bikes they take. Combing campus block by block, the empty spaces outside its busiest doors were the most noticeable gap at street level.

## Decision

- **Where OpenStreetMap maps them.** `fetch-map` now keeps each `amenity=bicycle_parking` spot and its capacity. Those among downtown's blocks are left to downtown's own racks.
- **Rows of the same hoops.** Each rack is a row of downtown's black hoops, two bikes to a hoop: as many hoops as the rack's mapped capacity needs, or two (four bikes) where OpenStreetMap doesn't say, up to ten.
- **Along the nearest wall or path.** The row runs along the nearest building wall within 8 m, or failing that the nearest path, with each hoop standing out from it, 0.9 m apart. A rack mapped right against a wall is stepped out to stand 1 m from it; one beside a path is stepped back so the bikes on it are clear of the path. A rack mapped just inside a building's outline (10 are, probably under an overhang or mapped slightly off) stands out by its nearest wall instead.
- **Left out where it can't stand.** A hoop that would still stand in a building or on a street is left out. 300 of the 306 hoops stand.
- **Bikes on some.** About 45% of the hoops have a bike locked to them, in the downtown bikes' colours, from a seeded draw so they're the same on every visit.
- **Solid in drive mode,** as downtown's are, and the lidar-survey bushes keep clear of them.

## Consequences

- Campus has rows of racks, many with bikes, outside its buildings.
- The number of bikes doesn't change with the season or time of day.
- Covered racks (9 are mapped as covered) stand in the open; their shelters aren't drawn.
