# 0137: Mobil station remade

## Context

The Mobil station sits on North Grand Avenue, next to Cougar Country (decision 0136). On the map its food mart was a plain 6.5 m box, and its fuel canopy wasn't there at all: OpenStreetMap maps the shop as a building, but the canopy only as a point marking the fuel station. The aerial view shows:

- the shop: a long, low building with a grey flat roof and a few units on it, its long front facing Grand Avenue;
- in front of it, the canopy: a bright white square of about 16 m, square to the shop and about 3 m from it, casting a tall shadow.

No photo of the station could be fetched from the sites this project can reach. Its look is read from the aerial view, and from how small fuel stations like it are usually built.

## Decision

- **One model for the whole station, built from a script.** `docs/painting/mobil_station.py` builds the shop to its true shape and the canopy where the aerial view shows it. Both are square in the shop's own frame, turned onto the outline. It builds:
  - **the food mart:**
    - tan walls over a darker foot, 4.2 m high;
    - a glass front with glass doors in the middle;
    - a blue band with a thin red stripe along the top of its front, with FOOD MART in lit letters;
    - a window at its north end and a grey back door;
    - the flat roof behind a parapet, with three units;
    - an ice chest by the doors;
  - **the fuel canopy:**
    - a white flat roof on four posts, its underside at 4.8 m;
    - a deep edge banded in blue with a red stripe, and MOBIL in lit letters on the three sides seen from the street;
    - sixteen lights underneath, which glow after dark;
    - two pump islands, each with two pumps with lit screens, and a yellow bollard at each end;
    - a concrete forecourt under it, out to the shop's front, since the map has no paving there.

  It's about 900 triangles.
- **The canopy belongs to the shop's model.** It isn't a building in the map's data, so it can't have a model of its own. The shop's model is the only place it can go.
- **Plain block letters, not the brand's logo.** MOBIL and FOOD MART are written in the same square capitals as the other built signs (decision 0113).

## Consequences

- From Grand Avenue the station now reads as a fuel station: a white canopy with pumps under it, and a shop behind.
- Without a photo, the wall colours, the band and lettering, how many pumps there are and which way the islands run are estimates.
- In drive mode a car can drive under the canopy, as at the real station, but its posts and pumps aren't solid: only buildings in the map's data are.
