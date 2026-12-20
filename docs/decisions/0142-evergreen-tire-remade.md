# 0142: Evergreen Tire and Auto Repair remade

## Context

Evergreen Tire and Auto Repair, at 300 NE Stadium Way, is a long, narrow shop building between the railway and its service yard, with its office end towards Stadium Way. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is about 47 m long and 12 m wide. Its last 8 m at the north-east end are about 2 m narrower on the yard side. The aerial view shows:

- a pale ribbed metal roof with a ridge down its length;
- a brighter, separate roof over the narrower north-east end;
- cars waiting in the yard along the south-east side, and parking spaces at the south-west end.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view and from how tire and auto shops like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/evergreen_tire.py` builds the building in Blender, in its own frame along its length, turned to the map. It builds:
  - a metal shop building: cream walls over a dark green metal foot, green trims at the corners and eaves, and a low gable roof along its length, with its eaves at 4.6 m and its ridge at 6 m;
  - six white roll-up service bays along the yard side, each with a row of little windows and a light over it;
  - the office at the south-west end, by the parking spaces and towards Stadium Way. It has windows, a glass door under a little green canopy, and a green board on the gable with EVERGREEN TIRE;
  - on the north-west side, facing the railway and the Grand Avenue Greenway trail, a long green board with EVERGREEN TIRE AND AUTO REPAIR, and a side door;
  - at the north-east end, a taller flat-roofed block with its own roll-up door, a side door, a window and a unit on its roof;
  - vents along the ridge.

  It's about 1,150 triangles.
- **The signs and the bay lights come on after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with a P added.
- **Green as the shop's colour**, after its name. This is a guess.

## Consequences

- The building now reads as a busy tire shop, with its bays facing the yard and its name facing the railway and the trail, instead of a grey box.
- Without a photo, these are estimates: the colours, the number of bays and where they are, the office end and the signs. If photos turn up, the script can be changed and run again.
