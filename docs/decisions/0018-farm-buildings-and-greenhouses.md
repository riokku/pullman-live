# 0018: Farm buildings, sheds, greenhouses and country houses

## Context

After the apartment complexes (decision 0017), most of the plain blocks left were farm and field buildings: about 60 unlabelled buildings on WSU's research farms east of campus, 15 greenhouses, and the sheds, garages and barns tagged as such around town. A dozen buildings tagged as houses also stayed plain, because they stand outside the storybook neighbourhoods (out in the country, mostly). Satellite photos of the farms show steel buildings with white or pale grey walls and metal roofs, a few dark or red ones, and long glass greenhouses in rows.

## Decision

The outbuilding kit (`src/outbuildingKit.ts`) builds two more kinds:

- **Steel barns and sheds** for everything tagged `barn`, `farm_auxiliary`, `shed`, `garage` or `garages`, and every unlabelled or industrial building on WSU's farms (drawn as an outline, `WSU_FARMS`). Ribbed metal walls, mostly white, cream or pale grey (one in ten barn red, and all of those tagged `barn`), with a darker band along the foot; a big roll-up door and a walk-in door at one end (a garage door on a small shed); small windows high on the long walls, some lit at night; and a low ribbed metal roof. The walls stand as high as the map's height allows, between 3.4 and 7 m.
- **Greenhouses** for everything tagged `greenhouse` and WSU's buildings named "Greenhouse": a low wall at the foot, pale glass walls with white frames every 3 m, and a glass roof; a wide greenhouse has several 7 m spans side by side, each with its own ridge, like WSU's. The glass is painted plainly (not with the window glass), so greenhouses don't light up like windows at night.

And buildings tagged as houses are storybook houses wherever they stand (decision 0012), not only in the storybook neighbourhoods. Unlabelled buildings outside the neighbourhoods stay as they are: they might be shops.

## Consequences

- WSU's farms read as farms: white steel barns and rows of glass greenhouses, no beige boxes.
- About 90 more buildings are built by kits, with no extra download.
- Big farm buildings with flat roofs in real life get a low pitched roof.
- Unlabelled buildings out in the country (farmhouses and their barns) are still plain; telling them apart needs another rule or a hand-drawn list.
