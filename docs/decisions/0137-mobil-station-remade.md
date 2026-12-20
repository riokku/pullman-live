# 0137: Mobil station remade

## Context

The Mobil station sits on North Grand Avenue, next to Cougar Country (decision 0136). On the map its food mart was a generic shop built in code, and its fuel canopy wasn't there at all: OpenStreetMap maps the shop as a building, but the canopy only as a point marking the fuel station. The aerial view shows the shop, a long, low building with a grey flat roof, and in front of it the canopy: a bright white square of about 16 m, square to the shop and about 3 m from it.

The look comes from written notes on street-level photos (Street View, July 2025), taken in December 2026. No pictures were saved or committed. The notes describe:

- the shop: a low box behind a deep fascia of two beige-tan bands, with beige ribbed wall panels over a tan split-face block base and split-face block piers;
- its glass front and doors facing the pumps, FOOD MART in white capitals on a dark navy panel, and a blank panelled wall at the south end with a large FREE poster;
- the canopy: white with a thick royal-blue band along its top edge, MOBIL on its white end panel nearest the road, red SYNERGY pennant boards on its square white columns, and two pump islands;
- pumps with white tops and blue lower bodies;
- a tan wooden shed with a gable roof just south-east of the shop, and no pole sign.

## Decision

- **One model for the whole station, built from a script.** `docs/painting/mobil_station.py` builds the shop to its true shape and the canopy where the aerial view shows it. Both are square in the shop's own frame, turned onto the outline.
- **Matched to the notes.** The model has:
  - the fascia's two bands, the ribbed panels, the split-face base and piers;
  - the glass front and doors, with the navy FOOD MART panel over them and the FREE poster on the blank south end;
  - the canopy, white with its blue top band, on four square white columns, with MOBIL in blue (its O red) on the end facing the street, a red SYNERGY pennant on each column and sixteen lights underneath;
  - the pumps, blue below and white on top, with lit screens, and yellow bollards at the islands' ends;
  - a concrete forecourt under the canopy, since the map has no paving there;
  - the shed.

  It's about 1,300 triangles.
- **The canopy belongs to the shop's model.** It isn't a building in the map's data, so it can't have a model of its own.
- **Plain block letters, not the brand's logo.** MOBIL, SYNERGY and FOOD MART are written in the same square capitals as the other built signs (decision 0113). Only their wording and colours follow the real signs.

## Consequences

- From Grand Avenue the station now reads as the real one: the white-and-blue canopy with its pumps, and the tan shop behind.
- Still guesses: which way the pump islands run and how many pumps there are, the back and ends of the shop (the notes describe its front), and the shed's size.
- In drive mode a car can drive under the canopy, as at the real station, but its posts and pumps aren't solid: only buildings in the map's data are.
