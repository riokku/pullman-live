# 0343: The big plain buildings, matched to photos

## Context

The largest buildings still drawn as plain boxes were hard to recognise, and several were wrong: Bishop Place was a four-storey brick block, and the Discovery Science Center had none of its colour.

## Decision

Each was first identified, then modelled in Blender from the 2024 lidar survey (shape, heights, roofs) and real photos (walls, windows, doors, colours), with `docs/painting/big_plain_kit.py`. Lots and walks the map lacked are in `src/sites/`, traced from aerial photos.

| Building | Photos used | Estimated |
| --- | --- | --- |
| Gannon-Goldsworthy Halls | WSU Housing's photos and floor plans | Both north walls (drawn from the plans), the lounge's doors and windows, and the end doors |
| Gladish Community and Cultural Center (main building, gym, annex) | Wikimedia Commons; The Spokesman-Review, December 2025 | The back of the school, the gym's north side and most of the annex |
| WSU Research Park, Building One | The park's own photos | The backs and east end, and all of the link and the rear hall |
| WSU Research Park, Building Two | The park's own photos and floor plan | The long back wall, the two porches (drawn from the plan), and where the directory board stands |
| Palouse Discovery Science Center | The centre's own photo (2023); an older one on Clio | The mural is only suggested, and how far it runs is a guess. The porch and lean-to are newer than both photos, so their colours and posts are guesses. The back and far side |
| Bishop Place Senior Living | The home's photos on Seniorly and CareListings, all of the front entrance | Every other side; the west building's three rows of windows, from its height, and its front door |

Signs are the real names in plain letters, with no logos.

## Left as they were

- Franklin Elementary: only an architect's drawing found.
- 1300 NE Henley Court and Pullman Christian School: no photo of the outside found.
- The large building beside Bishop Place: its use isn't confirmed.
- The campus greenhouses and the Bailey-Brayton grandstand already look right.

## Consequences

- The Gladish closed in September 2025 and is for sale. It stays on the map while it stands.
- The science center's mural is a simple pattern of its colours, not a copy of the artwork.
- A photo of any estimated side can correct that side alone: each building has its own script.
