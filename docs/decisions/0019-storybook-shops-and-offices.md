# 0019: Storybook shops, offices, schools, the hospital and dormitories

## Context

After the complexes and farms (decisions 0017 and 0018), the plain blocks left were the town's shops, offices and public buildings without a hand-made model: the stores along Bishop Boulevard and Grand Avenue, Schweitzer Engineering's offices, Pullman High School and the other schools, Pullman Regional Hospital, two WSU dormitories and about 30 small shops that only have a shop pin. Satellite photos show nearly all of them with flat, pale roofs behind a low wall, stucco or brick walls, and shop windows on the street side.

## Decision

A new kit, `src/shopKit.ts`, builds them from their real outlines, in five styles:

- **Shops** (tagged `retail`, and any other building with a shop pin inside): painted stucco (two in three) or brick, big shop windows between narrow piers on the side facing the nearest street, a door in the middle and a coloured awning over them. A big store (over 900 m²) has its windows and awning round the entrance only and blank side and back walls, like the real big boxes; a small one has windows on every wall.
- **Offices** (tagged `office`, `commercial` or civic, and big unlabelled buildings): stucco, brick or siding, with rows of windows on every wall and floor and painted bands between floors.
- **Schools** (brick, wide windows), **the hospital** (cream, rows of windows, many lit at night) and **dormitories and hotels** (brick, closely spaced windows, many lit at night).
- All have a flat roof (mostly white or pale grey, some dark) behind a parapet with a painted cornice, and rooftop units on the bigger ones. Floors are counted from the map's height (4.2 m for shops, schools and the hospital, 3.8 m for offices, 3.2 m for dormitories).
- Holiday lights on shops hang just under the cornice.
- Buildings tagged `industrial` or `warehouse` anywhere are steel sheds from the outbuilding kit (decision 0018).

Shops with a hand-made model keep it; a shop that later gets one in Blender (for example the shops still to paint) replaces the kit's building.

## Consequences

- No plain blocks left in town except about 100 small unlabelled buildings outside the storybook neighbourhoods (they might be houses, shops or sheds) and a handful of odd ones (a stadium stand, a storage tank, a church).
- About 180 more buildings are built by kits, with no extra download.
- Shop windows face the nearest street, which can be the side street on a corner.
- A store's real colours, signs and brands aren't drawn; the colours are picked by the building's own seed.
