# 0184: Open railings on the apartment buildings

## Context

The town's apartment buildings (about 740) have walkways, outside stairs and balconies, all with solid
panels for railings, so they looked boarded up. On slopes the stairs also stopped at the ground floor,
in mid-air. Snow whitened the undersides of decks and eaves.

## Decision

- Each stretch of railing is one flat panel, and the shader (`src/railings.ts`) cuts the gaps between
  its posts and uprights. Only the handrail along the top is modelled, as part of the building.
- The panels are separate meshes, one per 250 m square, with their own material. A material that cuts
  holes is slower for the graphics card, and the town's walls shouldn't pay for that.
- Where a pixel covers a good part of the gap between uprights, the gaps close and the panel darkens to
  the average of upright and shade, so distant railings stay calm instead of shimmering.
- Stairs near the camera have real steps, drawn with the houses' woodwork (decision 0181).
- Where the ground is more than 0.7 m below the front doors, and the wall is long enough, the ground
  floor gets a walkway too, and the stairs start on the ground.
- Snow settles only on surfaces that face up.

## Consequences

- About 20,700 panels in 78 squares. A frame took the same time with and without them, on computer
  (98 ms) and phone (37 and 38 ms) settings, on the development computer. Not timed on a real phone.
- The panels have no thickness, so a railing seen nearly end-on looks thin; the handrail hides most of it.
- Railings receive shadows but don't cast them.
- The walkways, stairs and railings are still invented: map data doesn't say which buildings have them.
