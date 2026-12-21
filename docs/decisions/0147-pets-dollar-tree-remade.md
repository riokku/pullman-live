# 0147: The Dollar Tree and Pets Are People Too building remade

## Context

In the row of shops off Bishop Boulevard, between South Fork Public House to the north and a neighbouring shop building to the south, one building holds Dollar Tree in its south part and Pets Are People Too in its north part. On the map it was a plain 6.5 m box. Its OpenStreetMap outline is a box of about 42 m by 37 m, its long sides running a little east of north, with the parking lot on its west side. The aerial view shows:

- a white flat roof with units;
- a dark strip along the west edge, like the shade of a covered walk along the shop fronts;
- its neighbours standing against its north and south ends, and a service drive along its east side.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view and from how shops of this kind are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/pets_dollar_tree.py` builds the building in Blender, in its own frame, turned to the map. It builds:
  - cream walls over a brown brick foot, up to a 6.5 m parapet round the white flat roof and its seven units;
  - along the west front, a covered walk 2.6 m deep under a dark brown metal roof on nine posts, with lights in its ceiling, and the shop windows and glass doors behind it;
  - Dollar Tree's part, about 27 m of the front, with a tall flat-topped entrance tower rising to 8.6 m and DOLLAR TREE on a green board;
  - Pets Are People Too's part, the northern 15 m, with a gabled entrance tower and PETS ARE PEOPLE TOO in two lines on an orange board;
  - plain walls at the ends, where the neighbours stand against it, and a roll-up door and two back doors on the east side;
  - the concrete walk along the front, raised where the ground falls away to the south.

  It's about 950 triangles.
- **The signs and the walk's lights come on after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136). The brands' own logos aren't copied.
- **Green for Dollar Tree and orange for Pets Are People Too.** Green is Dollar Tree's usual colour; the pet shop's orange is a guess.

## Consequences

- The building now reads as two shops sharing a covered walk, each with its own tower and sign, instead of a grey box.
- Without a photo, these are estimates: the wall colours, the covered walk, where the shops meet, the towers and the signs. If photos turn up, the script can be changed and run again.
