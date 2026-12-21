# 0165: Imported Car Service remade

## Context

Imported Car Service is a garage off Southeast Bishop Boulevard, near Southeast Johnson Road. On the map the building was a generic shop with a sign, built in code. Its OpenStreetMap outline is about 22 m by 13.5 m, turned about 6 degrees to the map, with its long front facing south across a gravel lot. The aerial view shows:

- a brown metal gable roof with its ridge along the building;
- a small white flat roof at the south-west corner, like an office built onto the front;
- cars parked along the front and at the east end, where the service doors would be.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how garages like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/imported_car_service.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - cream ribbed metal walls over a concrete foot, under a brown metal gable roof that stands out past the walls;
  - three roll-up doors along the front and one on the east end;
  - the small white office at the south-west corner, with a flat roof, a glass door, a window and two lamps;
  - IMPORTED CAR SERVICE in cream letters on a brown board over the front doors.

  It's about 610 triangles.
- **The sign lights up after dark.** It uses the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The garage's own logo isn't copied.

## Consequences

- The building now reads as a working garage with its doors and name facing the lot, instead of a generic shop.
- Without a photo, these are estimates: the colors, the heights, the doors and windows and the sign. If photos turn up, the script can be changed and run again.
