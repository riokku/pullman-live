# 0161: Sunset Mart remade

## Context

Sunset Mart is the convenience store and Chevron fuel station on Southeast Bishop Boulevard, beside the Bill Chipman Palouse Trail. Its OpenStreetMap outline has seven sides, about 21 m by 15 m, turned about 31 degrees to the map, with its east corner cut off to face Bishop Boulevard. A second, unnamed outline just north of it, about 11.5 m square and turned the same way, showed in the game as a small house.

The first model was read from the aerial view alone, so its colors and signs were estimates (tan walls, orange boards). Written notes taken by hand from Street View pictures of July 2025 now describe it:

- cream-white stucco walls over a tan split-face block base, with a red stripe and a blue stripe under the roof edge;
- a green standing-seam metal roof edge (the aerial view shows a flat roof inside it), with a tall white gable at the entry rising above it, with its own green metal edge;
- on the gable, "Sunset" in blue in front of a red half-sun, with "MARTS" in red underneath; glass double doors under a blue band; "1455" over the door; a white ICE freezer by the wall; a row of large windows along the side;
- a pole sign by Bishop Boulevard: a tall grey frame, a white Chevron panel with the chevron badge, blue TECHRON, gasoline-with-price and ATM panels, and a small Sunset Marts badge;
- a fuel canopy with a blue fascia, white top and bottom edges, a red strip at the end and "Chevron" in white letters, on white columns over the pumps;
- picnic tables and rental scooters on the corner, a row of yellow-railed vacuum stands, and a small car-wash building behind the canopy.

## Decision

- **The store, matched to the notes.** `docs/painting/sunset_mart.py` keeps the true shape and builds:
  - the stucco walls, the split-face base, and the red and blue stripes on every side;
  - the green metal roof edge with standing seams round the flat roof;
  - the white entry gable over the cut corner, with green metal slopes and edges, the half-sun, SUNSET and MARTS, the blue band with 1455, the glass doors and windows, the step and yellow bollards;
  - the ICE freezer, the pole sign, two picnic tables and three scooters.

  It's about 2,100 triangles.
- **The canopy is its own model.** The unnamed outline north of the store is taken to be the fuel canopy. `docs/painting/sunset_mart_canopy.py` builds it, with two pump islands, the lights under it, the vacuum stands and the car wash. It's about 800 triangles.
- **Plain block letters and simple shapes.** Block capitals stand in for the "Sunset" script. The Chevron badge is two plain stacked V shapes, not the brand's own artwork (decisions 0113, 0136).
- **The signs, the half-sun and the lights under the canopy light up after dark.** They use the map's lamp material.

## Consequences

- The store now reads as the real one: the white gable with its sun, the Chevron pole sign by the road and the canopy beside it, instead of an orange-signed box beside a house.
- Some things are still guesses. The notes don't say where the canopy, the car wash, the vacuum stands or the pole sign stand, so they are placed from the aerial view. The heights, the price shown, the picnic tables' and scooters' colors and the exact window layout are estimates too.
