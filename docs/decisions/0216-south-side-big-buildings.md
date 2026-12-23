# 0216: The south side's big plain buildings, modelled by hand

## Context

The largest buildings on the south side were plain generated blocks with invented awnings and windows. The biggest, with no name in the map data, is the former Pullman Building Supply at 400 SE Fairmount Drive (opened 2015, closed late 2024).

## Decision

- **One model each, from real photographs and plans**, looked at and never copied: the owners' sale listing (photos of every side and a floor plan) and aerial photos.
- **Pullman Building Supply** (about 5,180 triangles): the blue-trussed gable with its red sign, block piers, silver panels and blue band of department names; the Rentals & Pro-Sales entrance; roll-up doors, five drive-in bays and two loading docks; the low ridged roof with its vents; and the garden yard's white frame, fence and stone wall. The frame has no cover and the photos show no cart shelters, so neither is there. It stands about 2 m north and west of the map's outline, where the aerial photo and the floor plan put it.
- **The sign stays.** The store has closed and a sale was announced in 2026, but no photo shows the sign gone. It has no shop card.
- **The ground round it** (asphalt yards, the concrete walk, the docks' ramp) is a site file, as in decision 0171. A site file can now say its paving is `bare`, which takes away bushes the survey put on it.
- **A shared kit**, `docs/painting/paint_kit.py`, holds what every painting script used to copy.

## Consequences

- Heights are scaled off photos, and the department names FLOORING, PLUMBING, CABINETS and LUMBER, too small to read, are likely guesses.
- If the building's new owner changes the sign, only `letters` lines in the script need changing.
