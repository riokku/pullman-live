# 0260: Buildings the map data has wrong on South Grand Avenue

## Context

Tracing the lots on South Grand Avenue (decision 0258) showed that many buildings there are wrong in OpenStreetMap: too big or too small, standing off their real walls, or drawn with a roof they don't have. A few are missing, and one home is gone. The map data is fetched afresh every week, so correcting `public/data/map.json` by hand wouldn't last.

## Decision

- **Corrections go on as the map loads.** `src/buildingFixes.ts` lists each building by where OpenStreetMap has its middle, with its real outline, height, tag and look. `fixBuildings` puts them on the map before anything else reads it, like the surveyed tags (decision 0021) and the shop surroundings (decision 0171).
- **They stop by themselves.** If someone redraws a building in OpenStreetMap, its own outline is used again, and a building added here is left out once OpenStreetMap has one there.
- **Shapes and heights come from the USGS lidar, roof colours from the aerial photo.** The photo sits one to four metres off the lidar and the streets, so it isn't used for positions.
- **Two ways to build them.** Shops with flat roofs keep the shop kit, now with a measured roof height, a wall colour, or a sloping skirt of roof all round. Metal buildings, sheds, storage units and towers are built from measured parts (`src/measuredParts.ts`): flat, sloped or hipped roofs over plain walls.
- **Plain walls where nobody could look.** No street photo we may use was found for these buildings, so nothing is invented for them beyond the kits' usual windows and doors, and roll-up doors on storage units.
- **The yards here are grey.** The five drawn as tan gravel are grey in the photo.

## Consequences

- 40 buildings are corrected, 10 added (six homes, three sheds and a wing) and one taken away.
- The long house up the lane was built after the lidar was flown. Its outline is its foundations, set 1.2 m back so its doorstep clears the lane as we draw it; its height, about two floors, is judged from its shadow.
- Wall colours and front doors are still guesses. A street photo of any of these buildings would improve it.
- A white shed south of the two long sheds is past the edge of the map, so it's left out.
