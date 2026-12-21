# 0147: The Dollar Tree and Pets Are People Too building remade

## Context

In the Wheatland Shopping Center off Bishop Boulevard (1670 S Grand Ave), between South Fork Public House to the north and a neighbouring shop building to the south, one building holds Dollar Tree in its south part and Pets Are People Too in its north part. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is a box of about 42 m by 37 m, its long sides running a little east of north, with the parking lot on its west side.

A first version of the script was read from the aerial view alone. Since then, written street-level notes were taken by hand from Street View pictures of July 2023, from the parking lot, in December 2026. They describe:

- a white stucco fascia with two thin maroon stripes, one near the top and one along its bottom edge, overhanging a covered walk along the shop fronts on square columns clad in dark ribbed block;
- full glass shop fronts with glass doors set back behind the columns, and darker brown panels where the shop fronts end;
- "DOLLAR TREE" in green slanted block capitals mounted straight on the fascia;
- to its left, Pets Are People Too's long dark charcoal panel on the fascia, with "PETS" in gold serif capitals, "are people too" in gold lower case, and a tall grey cut-out of a sitting animal, seen from the side, between them;
- a flat roof. The terracotta-tile mansard the notes mention caps the next building to the south, not this one.

## Decision

- **Rebuilt to the notes.** `docs/painting/pets_dollar_tree.py` now builds:
  - the white fascia over the covered walk with its two maroon stripes, the dark ribbed columns, and the lights in the walk's ceiling;
  - the glass shop fronts with low brown kicks, and the brown panels at the ends of the shop fronts;
  - DOLLAR TREE in green slanted letters on the fascia, lit after dark;
  - the charcoal panel with PETS and ARE PEOPLE TOO in gold, and a grey cut-out of a sitting dog standing up past the panel between them.
  It's about 1,180 triangles.
- **Kept from the first version:** the outline, the flat roof and its units behind the parapet, the plain ends where the neighbours stand, and the roll-up door and back doors behind. The entrance towers and sign boards that version guessed are gone.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). Pets Are People Too's serif and lower-case lettering is shown in plain capitals, and neither shop's logo is copied. The animal on the real sign isn't named in the notes, so the cut-out is a simple sitting dog.

## Consequences

- The front from the parking lot now reads like the real one: one long white fascia with its maroon stripes, the green Dollar Tree name and the dark Pets panel.
- The back, the roof units and where exactly each door sits are still guesses. If more photos turn up, the script can be changed and run again.
