# 0155: Heritage Auto Repair remade

## Context

Heritage Auto Repair is a garage at 520 South Grand Avenue, with its parking lot on the west and north. Its OpenStreetMap outline is an L about 21 m by 26 m, turned about 10 degrees to the map: a long workshop with a shorter block along the north half of its west side, facing the lot and the road.

The first model was read from the aerial view alone: pale ribbed walls, a grey gable roof, an office with glass doors and a name board. Written notes taken by hand from Street View pictures of July 2025 now describe it:

- a large steel building with white or light grey corrugated metal sides, under a low tan metal gable roof;
- across the front, a blue steel canopy on blue square posts over open service bays, with stacks of tyres in the bays and few windows;
- no sign on the building itself;
- by the road, a pole sign: a white box with a black outline drawing of a sports car, HERITAGE in heavy black italic capitals and AUTO REPAIR smaller in red italic, over an LED screen in a green frame that showed TIRES in orange-red.

## Decision

- **Matched to the notes.** `docs/painting/heritage_auto_repair.py` keeps the true shape and builds:
  - white-grey corrugated metal walls over a concrete foot, under a tan metal gable roof on the workshop and tan metal on the lower block's roof;
  - two open service bays in the front facing the lot, dark inside with stacks of tyres, beside a plain door and a small window;
  - the blue steel canopy over them on four blue square posts, with lights underneath;
  - the pale roll-up doors at the workshop's south end and on its west side, as before;
  - the pole sign by Grand Avenue, its faces turned up and down the road: the white box with a simple line drawing of a low car, HERITAGE in black and AUTO REPAIR in red, both leaning like italics, over the green-framed screen with TIRES in orange-red.

  The office's glass front and the name board are gone. It's about 1,030 triangles.
- **No logos.** The car is a plain generic drawing in a few strokes, and the words are block capitals given a lean, as on the other built signs (decision 0137).
- The sign box, the screen and the canopy's lights light up after dark.

## Consequences

- From the road the garage now reads as the real one: a white steel shop with a blue canopy over bays full of tyres, and the white car sign by the road.
- Still estimates: the heights, the roof's pitch, how many bays there are and where, how far the canopy reaches, and where the pole sign stands.
