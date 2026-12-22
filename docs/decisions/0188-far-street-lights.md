# 0188: Street lights in blocks, simpler far off

## Context

Every street light in town (about 3,000) was drawn in full detail all the time: about 820,000 triangles, even for lights behind the camera or so far off that a pole is a pixel wide. On a laptop that took about 6 of the 87 milliseconds each picture takes.

## Decision

- **Blocks.** The wooden poles, the metal poles and the lenses are drawn in the same 500 m blocks as the trees (`TownTiles`, decision 0179), so those out of view are skipped. `buildStreetLightPoles` puts them in block order.
- **A simpler shape far off.** Blocks 300 m or more from the camera draw `farStreetLightShape`: a four-sided pole, a three-sided arm and a plainer head, without the bracket, the brace or the metal pole's foot. That is 36 triangles instead of 214 (wooden) or 276 (metal).
- **The same to look at.** The far shape is as tall, reaches as far over the street and has the same colours. Fewer sides would make a pole look thinner, so its corners are moved out until it's as wide on average, seen from all round.
- **The light is untouched.** The lenses keep their full shape at every distance. The glows round the lamps and the pools of light on the ground are drawn separately and haven't changed.

## Consequences

- From high over the town, where everything is in view and far off, the lights take about 230,000 triangles instead of 820,000. In the streets it's fewer still. On the development laptop a picture took 2 to 7 ms less with the far shapes than with the full ones everywhere (3 to 7%, summer, day and night). The two looked the same: under 0.02% of the picture visibly differed.
- The lenses are now over half of what is left. A simpler far lens is possible, but could change how the lamps look at night.
- There are up to three more things to draw for each block with lights in it.
- Far poles cast their shadows from the simpler shape too.
- Drive mode doesn't knock these poles over: the car bumps off them (decision 0054). Should that change, move them in the whole mesh and the blocks follow, near and far.
- Tested in `tests/streetLightPoles.test.ts`.
