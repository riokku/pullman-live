# 0100: Jordan Schnitzer Museum of Art remade from photos

## Context

The Jordan Schnitzer Museum of Art was painted in an early batch from a rough block model with plain crimson walls. WSU's photos, an aerial view and the 2024 lidar survey show the real building. The gallery is a tall box clad in shiny glass panels that shift from orange to deep red as the light changes. It seems to float, because its dark glass ground floor is set back under it. West of it, a lower entrance block clad in dark grey panels faces the plaza. It has glass garage-style doors, a pale grey frame round the front doors, and JORDAN SCHNITZER MUSEUM OF ART | WSU in dark letters standing on its roof edge. After Smith Gym (decision 0099), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/jordan_schnitzer_museum.py` builds the museum in Blender, straight in the map's frame on the OpenStreetMap outline. It builds:
  - the gallery box at the survey's height: its skin of glass panels rises 13.8 m above where the map seats it, from an underside 2.8 m up. Behind the skin is a flat roof with a long duct and two boxes, as in the aerial view;
  - the dark glass ground floor, set back 0.9 m under the box wherever the ground falls below it;
  - the entrance block at its surveyed 10 m. Its plaza front has four garage-style glass doors, the pale grey frame round the front doors, and the letters on the roof edge. Its other walls are dark panels.

  It's about 1,800 triangles.
- **The glass skin is painted in four tones**, orange high up and deep red low down, drifting along each wall. That suggests the way the real panels change colour without a picture of their own.
- **The letters are built from small flat pieces**, with a back and a top so they read from the roof too. No picture is needed, so the shared painted sheet keeps its room.
- **Some windows stay dark at night.** About a quarter, chosen with a fixed seed. The front doors always glow.

## Consequences

- The museum now looks like the real one: the floating red box beside the dark entrance block with its name on top.
- The real panels are mirror-like and show the sky and the buildings round them. Ours are flat colours, so the box doesn't change as the camera moves.
- The photos show the plaza front and the box. The entrance block's west and south walls are plain dark panels, an estimate.
