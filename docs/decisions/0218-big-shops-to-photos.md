# 0218: The big shops rebuilt from photos

## Context

The first models of Pullman's big shops (9 December) were made from their outlines alone. Next to current photos they were wrong: blank or bent walls, fronts that aren't there any more, and no signs, entrances or walks.

## Decision

Each is rebuilt by its own script in `docs/painting/`, with shared parts (walls with openings, glazing, canopies, letters, the painted light) in `docs/painting/shop_kit.py`. The outline and ground come from the map data and lidar. Everything else is matched by eye to photos, which are looked at and never copied. Signs are the shop's real name in plain letters and its real colours, never the official logo. The walk outside each door is traced in `src/sites/`.

- **Zeppoz** (7,762 triangles). From photos of 2020 to 2026: the two round-topped towers, canopies, colour bands, awnings, patio, gable and pole signs. Estimated: heights (scaled from the doors) and the doors on the north side.
- **Safeway** (5,880 triangles). From photos and the aerial view: the two hip-roofed towers on stone piers, the arched entrance, the covered walk with its seamed roof and red curb, the painted crossings, the split-face sides, the loading ramp and the roof units. Estimated: heights, the second tower's doors and the plain back wall.
- **Rosauers** (4,591 triangles). From photos of its 2023 rebuild and just after: the white barn gable with its cupola and barn lamps, the timber-framed windows, the wing, the blue corner tower, the grey ribbed front with three framed pictures. The arched middle roof and its ducts are from the aerial view, which is older than the rebuild. Estimated: heights, the tower's top band and awnings (unfinished in the photos), and the south, west and north walls. The pictures show plain wheat hills of our own, not the real ones.

## Consequences

- The fronts can be recognised from the street, and the signs and windows light at night.
- The files are bigger than before: Zeppoz is 266 KB (from 46 KB) and Safeway 189 KB (from 85 KB). Rosauers is 140 KB.
- Bushes the survey put on traced concrete, such as Safeway's loading ramp, are now left out everywhere (`bushesOffSpaces` in `src/siteFixes.ts`).
- A shop that changes its front needs its script changed and run again.
