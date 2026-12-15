# 0082: Beasley Coliseum remade from photos

## Context

Beasley Coliseum was painted in batch 25 from a rough block model: an eight-sided box with glass walls all round and a plain grey roof. The real hall has no glass walls. A tall band of brown metal panels stands out over a recessed pale concrete base, and its flat white roof has a huge crimson Cougar head and GO COUGS painted on it, easy to see from the air. After Martin Stadium (decision 0081), Chris asked for Beasley next. He chose to paint the roof logo, which extends the "for now" logo exception to Beasley.

## Decision

- **True shape, built from a script.** `docs/painting/beasley_coliseum.py` builds the hall in Blender from its OpenStreetMap outline and the lidar ground:
  - the eight-sided hall, with its brown panel band 7 to 14.4 m up, marked with dark joints, standing 1.6 m out over the pale concrete base;
  - a light edge flashing, the flat roof with its four round vents and the hatch;
  - the main glass entrance facing the south plaza, and the west doors where the footbridge over Stadium Way comes in;
  - the paved south terrace with broad steps down to the lower walk, and railings where there are no steps;
  - the sign by Stadium Way: BEASLEY COLISEUM over a GO COUGS message board.

  It's about 820 triangles.
- **Its own picture.** Like Martin Stadium, it has its own picture, painted by `docs/painting/beasley_coliseum_picture.py`. It's 1024 × 768, kept smaller than Martin's so the shared atlas (4,096 rows at most) still has room. It holds the roof and the sign. Everything else uses the shared painted sheet.
- **The roof design, as on the real roof.** From the 2024 aerial photo: WSU's official Cougar head (about 44 m across) and GO COUGS (about 52 m long), the whole design turned so that it reads with east at the top. The paint is a little worn, as in the photos. The colour is WSU's crimson (#A60F2D), used flat. The Cougar head is WSU's own drawing, never redrawn or stretched. WSU publishes no GO COUGS lettering, so it's written in Kaushan Script, a free brush font (SIL Open Font Licence) close to the real brush letters. The sign uses Montserrat, WSU's brand font.
- **The logo and fonts are not in the repo.** The picture script takes them as arguments, and its header gives where to download them. Only the baked picture inside the model is committed.

## Consequences

- From above, Beasley now looks like the aerial photo. From the street, the brown band and pale base read as the real hall.
- The Cougar head is a WSU trademark, not covered by our CC0 licence. `assets/LICENSES.csv` and the README say so, as they do for Martin Stadium.
- The sign's place by Stadium Way is estimated from a photo taken along the road. The doors, steps and railings are storybook simplifications.
- With Beasley's picture, the atlas holds 3,840 of its 4,096 rows. Another big picture would make every landmark picture a little smaller.
