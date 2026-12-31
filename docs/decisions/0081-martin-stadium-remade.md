# 0081: Martin Stadium remade from photos

## Context

Martin Stadium was painted in batch 25 from a rough block model: a ring of grey stands around a plain green field. It didn't look like the real stadium. There are plenty of photos of it, from WSU's news site and from the air, so it can be made to its true shape. Chris chose "true shape, storybook paint", and said the field can carry the full logos "for now". He asked for WSU's colours and logo to come from WSU's brand site (brand.wsu.edu).

## Decision

- **True shape, built from a script.** `docs/painting/martin_stadium.py` builds the whole stadium in Blender from its OpenStreetMap outline and the lidar ground, so it can be rebuilt and tweaked. It builds:
  - the horseshoe bowl: the tall north stand with its cross aisle, tunnel portals and ribbon board, the open west end with its low bleachers and players' tunnel, and the east end curving round;
  - the south side: the glass-fronted premium seating and press box under a white canopy with eight floodlight racks, the grey tower at its east end, and the brick entry building and stair tower along Stadium Way;
  - the video board over the east end, the concourse buildings with red banners, three flagpoles and six light poles;
  - the painted field with white goalposts: two padded supports set in from the uprights curve forward to hold the crossbar, as in WSU's 2024 and 2025 photos (they were plain yellow two-post ones until Chris spotted it).
  It's about 4,400 triangles, under the 5,000 landmark budget.
- **Its own picture.** Like the Audian Theater, it has its own 1024 × 2048 picture, painted by `docs/painting/martin_stadium_picture.py`. It holds the field (yard lines and numbers, hash marks, end zones, the midfield logo) and the boards, ribbons, banners and flags. Everything else uses the shared painted sheet.
- **WSU's logo and colours, for now.** This is an exception to the rule against copying logos (`docs/storybook-style.md`), only for Martin Stadium and only for now, as Chris asked. It uses WSU's official crimson (#A60F2D), red (#CA1237) and gray (#4D4D4D) from brand.wsu.edu, flat as the brand asks, never as a gradient. The Cougar head is WSU's own drawing (the `icon.svg` on WSU's site), never redrawn, stretched, rotated or repeated in a pattern. The lettering is Montserrat, WSU's brand font. The Gesa and conference shields on the field are simple made-up marks, not copies.
- **The logo and font are not in the repo.** The picture script takes the Cougar head SVG and the Montserrat font as arguments, and its header gives where to download them. Only the baked picture inside the model is committed.

## Consequences

- From any angle the stadium reads as Martin Stadium: the press box and canopy, the horseshoe stands and the crimson field.
- The Cougar head is a WSU trademark, not ours, so it isn't covered by our CC0 licence. `assets/LICENSES.csv` and the README say so. The repo is public, so if WSU objects, or when Chris decides the exception is over, rerun the picture script with plain marks.
- The seat rows, portals and boards are storybook simplifications from the photos, not surveyed. The field isn't lit at night, though the floodlights glow.
