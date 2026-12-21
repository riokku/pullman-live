# 0170: The South Grand shops by Blaine Street remade

## Context

Three small shop buildings stand in a row on the south-east side of South Grand Avenue, at 360 to 370 South Grand, just north-east of Southwest Blaine Street. From north-east to south-west, OpenStreetMap places these businesses in them:

- Zelda's Pet Grooming, in a building about 20.3 m along the avenue and 15.4 m deep;
- Blades and Fades and Wildflower Aesthetics, side by side in a little building about 10.7 m by 8.3 m;
- AugyTek, in a five-sided building about 24.4 m along the avenue and 11 m deep.

All three are turned about 33 degrees to the map, square to the avenue. The first models were read from the aerial view alone. Written notes taken by hand from Street View pictures of July 2025 now describe them:

- **Zelda's (360):** charcoal-black walls with a black sloped metal band (a fake mansard) across the top, "Zelda's Pet Grooming" in white hand-drawn letters with a white paw print along it, a string of lights along the eave, dark-framed punched windows and a door at the right.
- **A shared pole sign by the street:** a black box reading CROSSFIT in pink-red, a second box with a logo, and a reader board.
- **The second building** is white painted stucco or block with a white parapet edge.
  - **362:** a white panel reading BARBERSHOP in heavy black capitals, with a phone number and a small barber-pole emblem at its left. **The barbershop has changed name:** it's signed and listed as Epic Fades, and no Blades and Fades listing appears.
  - **Wildflower (364):** a square taupe panel with a white lotus outline and WILDFLOWER in small white capitals, and the same lotus on its glass door.
  - Both have dark-framed glass storefronts, "S. 362" and "S. 364" on the doors, and hanging flower baskets.
  - **AugyTek (370):** its end is a rounded corner, with tall glass windows in bright red frames, and a black vinyl banner with AugyTek in gold, a winged emblem in the middle and a list of services (electronics, web design, tablets, computers, cell phone repairs, security systems) in white and gold.

## Decision

- **Matched to the notes.** The three scripts keep the true shapes and build:
  - `docs/painting/zeldas_pet_grooming.py`: charcoal-black walls; the black sloped band across the front with seams, carrying ZELDA'S PET GROOMING and a paw print in white; a string of warm lights along its foot; four dark-framed windows and the door at the right; and the shared pole sign at the street edge of the lot, its faces turned to the traffic: CROSSFIT in pink-red on a black box, a black box with a plain pale emblem, and a reader board. About 1,450 triangles.
  - `docs/painting/blades_and_wildflower.py`: white painted walls with a white parapet edge; two dark-framed glass storefronts with S. 362 and S. 364 on the doors and the lotus on Wildflower's door; the white BARBERSHOP panel with a little red, white and blue striped barber pole at its left; Wildflower's square taupe panel with the white lotus and WILDFLOWER; and three hanging flower baskets. About 1,050 triangles.
  - `docs/painting/augytek.py`: white walls, its south-west corner rounded with tall red-framed windows all the way round; red-framed windows and door along the front; and the black banner with AUGYTEK and the winged emblem in gold and the services listed in white and gold either side. About 1,300 triangles.
- **Plain block letters** for the signs (decisions 0113, 0136); ZELDA'S PET GROOMING is in block capitals rather than hand-drawn letters, and the emblems are plain shapes. No business's logo is copied. The lit parts are the names on Zelda's and AugyTek, Wildflower's panel and the pole sign.
- **The barbershop's name.** The building now shows what the notes saw, BARBERSHOP, the new name. The map's label still says Blades and Fades, because it comes from OpenStreetMap, which this project doesn't edit by hand; it changes when OpenStreetMap does. The model's file name stays.

## Consequences

- The row now reads as the real one from South Grand Avenue: the black pet groomer's with its lights, the little white building with the barbershop and Wildflower, and AugyTek's rounded white corner with its red frames and black banner.
- Still estimates: the heights, how many windows there are and where, the corner's radius, where the pole sign stands, and the second box's emblem. The phone number and the "Epic Fades" lettering in the barber pole are left off, being too small to read at this size.
