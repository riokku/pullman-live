# 0170: The South Grand shops by Blaine Street remade

## Context

Three small shop buildings stand in a row on the south-east side of South Grand Avenue, just north-east of Southwest Blaine Street, with the river behind them. On the map all three were generic shops with signs, built in code: two grey ones and a red brick one. From north-east to south-west, OpenStreetMap places these businesses in them:

- Zelda's Pet Grooming, in a building about 20.3 m along the avenue and 15.4 m deep;
- Blades and Fades and Wildflower Aesthetics, side by side in a little building about 10.7 m by 8.3 m;
- AugyTek, in a five-sided building about 24.4 m along the avenue and 11 m deep.

All three are turned about 33 degrees to the map, square to the avenue. The aerial view shows a pale tan flat roof on the first and white flat roofs with units on the other two.

No photo of the buildings could be fetched from the sites this project can reach. Their looks are read from the aerial view, the outlines and how small shops like them are usually built.

## Decision

- **True shape, built from scripts.** `docs/painting/zeldas_pet_grooming.py`, `docs/painting/blades_and_wildflower.py` and `docs/painting/augytek.py` build the buildings in Blender round their outlines' corners as the map gives them, with the stone foot following the ground and a parapet round each flat roof.
- **Zelda's Pet Grooming**: grey-beige stone walls with brown trim, shop windows and a glass door under a long brown awning, and ZELDA'S PET GROOMING in cream letters on a brown board. About 620 triangles.
- **Blades and Fades and Wildflower Aesthetics**: grey board walls with white trim, two glass doors, each beside a window, and two boards over them: BLADES AND FADES on black and WILDFLOWER AESTHETICS on plum. About 710 triangles.
- **AugyTek**: pale blue-grey ribbed metal walls with dark trim, shop windows and a glass door under a small navy awning, a roll-up door at the back, and AUGYTEK in white letters on a dark blue board. About 550 triangles.
- **The signs light up after dark.** They use the map's lamp material. Some windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136), with a Z added to the letters for Zelda's. No business's logo is copied.

## Consequences

- The row now reads as three small shops with their names facing South Grand Avenue, instead of three generic shops built in code.
- Without photos, these are estimates: the colors, the heights, the doors and windows, the awnings and the signs. If photos turn up, the scripts can be changed and run again.
