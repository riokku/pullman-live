# 0216: The south side's big plain buildings, modelled by hand

## Context

Three of the largest buildings on the south side have no name in the map data, so they were plain generated blocks with invented awnings and windows. They are the former Pullman Building Supply at 400 SE Fairmount Drive (closed late 2024), Lincoln Middle School at 315 SE Crestview Street, and the empty former Rite Aid at 1630 South Grand Avenue.

## Decision

- **One model each, from real photographs and plans**, looked at and never copied: the sale and letting listings, the school's architects and district plans, and aerial photos.
- **Pullman Building Supply** (5,829 triangles): the blue-trussed entrance with its red sign, block piers, department names, drive-in bays, loading docks and ridged roof; and the garden yard's bare white frame, fence and stone wall. The photos show no cover on the frame and no cart shelters. It stands about 2 m north and west of the map's outline, where the aerial photo puts it.
- **Lincoln Middle School** (5,895 triangles): one storey of cream block and green panels under stepped metal roofs, not the three storeys the map guessed from its height; the west entrance, its message board, and the 2021 classroom wing.
- **The former Rite Aid** (716 triangles): the cream box over a dark shop front, tiled roofs over the covered walk, and the ramp behind. It is empty, so it has no sign and its windows are mostly dark.
- **The store's sign stays.** A sale was announced in 2026, but no photo shows the sign gone. It has no shop card.
- **The ground round them** (walks, yards, lanes) is in site files, as in decision 0171. A site file can now say its paving is `bare`, which takes away bushes the survey put on it.
- **A shared kit**, `docs/painting/paint_kit.py`, holds what every painting script used to copy.

## Consequences

- Heights are scaled off photos. The store's FLOORING, PLUMBING, CABINETS and LUMBER names, the school's south, east and north windows, and the Rite Aid's doors and back are likely guesses.
- If the store's new owner changes the sign, only the `letters` lines in its script need changing.
