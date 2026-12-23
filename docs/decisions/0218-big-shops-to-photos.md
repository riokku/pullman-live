# 0218: The big shops rebuilt from photos

## Context

The first models of Pullman's big shops (9 December) were made from their outlines alone. Next to current photos they were wrong: blank or bent walls, fronts that aren't there any more, and no signs, entrances or walks.

## Decision

Each is rebuilt by its own script in `docs/painting/`, with shared parts (walls with openings, glazing, canopies, letters, the painted light) in `docs/painting/shop_kit.py`. The outline and ground come from the map data and lidar. Everything else is matched by eye to photos, which are looked at and never copied. Signs are the shop's real name in plain letters and its real colours, never the official logo. The walk outside each door is traced in `src/sites/`.

- **Zeppoz** (7,762 triangles). From photos of 2020 to 2026: the two round-topped towers, canopies, colour bands, awnings, patio, gable and pole signs. Estimated: heights (scaled from the doors) and the doors on the north side.

## Consequences

- The fronts can be recognised from the street, and the signs and windows light at night.
- The files are bigger than before: Zeppoz is 266 KB, from 46 KB.
- A shop that changes its front needs its script changed and run again.
