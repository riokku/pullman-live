# 0154: The Texaco station and Jin's Mart remade

## Context

The Texaco station is on the east side of South Grand Avenue, around 507 South Grand, below a basalt rock cut. It has a pump canopy near the road and a small shop behind it, Jin's Mart. Their OpenStreetMap outlines are about 10 m by 6.4 m (the canopy) and 19 m by 6.7 m (the shop), both turned about 60 degrees to the map, with the shop's long front facing the canopy and the road.

The first models were read from the aerial view alone. Written notes taken by hand from Street View pictures of July 2025 now describe them:

- **The canopy:** a black fascia with a red band that fades from dark red to bright red, and the brand's red star in a white circle at the corner, over red and white pumps.
- **The pole sign:** a tall slim column with the star at the top and fuel prices below in green and red digits.
- **The shop:** a small single-storey box with grey siding under a red standing-seam gable roof, a small red flat porch roof over the door, a glass door and a few small windows with posters. It has no name sign of its own.
- **On the hillside behind:** a big billboard with Pepsi on a blue panel and Mtn Dew on a green panel over a white strip reading JIN'S MART in red, and a Monster billboard further along.
- **Out front:** a white ICE chest and a blue propane-exchange cage. A chain-link fence runs along the road, with the dark basalt cliff behind.
- Google has no listing for Jin's Mart, only a bus stop with that name.

## Decision

- **Matched to the notes.** The two scripts keep the true shapes and build:
  - `docs/painting/texaco.py`: the canopy's black fascia with a red band along its foot, in five steps from dark red to bright red; at one corner of each long face a white disc with TEXACO in small red letters; the red and white pumps on their islands; and the pole sign by the road, a slim dark column carrying a dark price panel with 3.89 and 4.19 in green and 4.39 in red, under a white top with TEXACO in red, its faces turned up and down the road. About 730 triangles.
  - `docs/painting/jins_mart.py`: the grey-sided box with white corner boards under a red standing-seam gable roof with seams and overhanging eaves; four small windows with posters and the glass door under a little red flat porch roof on two posts; the white ICE chest and the blue propane cage out front; the billboard on the slope behind (MTN DEW on green and PEPSI on blue over the white JIN'S MART strip); and the black MONSTER billboard further along. The old red name board is gone. About 820 triangles.
- **No logos.** As at the Mobil station (decision 0137), the brand's star isn't copied: the disc on the canopy and the top of the pole sign carry TEXACO in plain red block letters instead. The billboards' brands are written in plain block letters in their colors. The prices are made up and stand for whatever is posted.
- **Left out:** the chain-link fence along the road, which can't be drawn see-through here, and the rock cut, which is the map's own ground.
- The disc, the pole sign, the prices and the billboards light up after dark, as do the canopy's lights.

## Consequences

- The station now reads as the real one: a black and red canopy with red and white pumps, a little grey shop with a red tin roof, and the big soda billboard with JIN'S MART on the hill.
- Still estimates: the heights, the roof's pitch, where the windows, the porch, the ice chest and the cage are, where the pole sign and the billboards stand, and their sizes.
