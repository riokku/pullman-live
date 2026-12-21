# 0148: Paradise Creek Brewery's Trailside Taproom remade

## Context

Paradise Creek Brewery makes its beer in a long building on SE Riverview Street, where it also runs its Trailside Taproom. (Its restaurant downtown, in the old post office, is a separate landmark.) On the map the building was a plain box. Its OpenStreetMap outline is a rectangle of about 58 m by 16 m, turned about 45 degrees to the map, with its long street side facing Riverview Street. The aerial view shows:

- a long gable roof with its ridge running the length of the building;
- a lower, flatter roof over the south-east end;
- open paved ground between the building and the street.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how small breweries with taprooms are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/paradise_creek_brewery.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - the long hall, about 45 m, under a red-brown metal gable roof with green trim, and a lower annex at the south-east end under a grey metal lean-to roof, with the hall's gable standing over it;
  - cream board walls with a green trim line over a concrete foot;
  - on the street side, four big glass roll-up doors and a glass front door into the taproom, brewhouse windows, and PARADISE CREEK BREWERY on a long green board above the doors;
  - TRAILSIDE TAPROOM on a green board on the north-west gable;
  - a roll-up door and a back door in the annex, and a row of windows and a back door on the far side;
  - a narrow patio between the building and the street (whose edge is only about 4 m from the wall), with six picnic tables, orange umbrellas over half of them, lamp posts and a low fence with a gap for the gate.

  It's about 1,650 triangles.
- **The names and the lamps light up after dark.** They use the map's lamp material, and the windows and glass doors glow.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The brewery's own logo isn't copied.

## Consequences

- The brewery now reads as a working brewery and taproom with a patio, and its name faces Riverview Street, instead of a plain box.
- Without a photo, these are estimates: the colours, the roofs' materials, the doors and windows, the patio's furniture and the signs. If photos turn up, the script can be changed and run again.
