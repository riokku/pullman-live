# 0010: The storybook look

## Context

The map was a clean, soft low-poly "model town": flat colours, plain white daylight and a plain blue sky. Chris wants Pullman to feel like a storybook fantasy game instead, and is happy to change the whole art direction to get there. What he likes most is the storybook feel, the exaggerated proportions of the characters, and the painted art, models and movement. He chose hand-painted textures for the models.

The style is our own. It aims for the feel of an illustrated storybook town. It copies no game's art, characters or places, and Pullman stays recognisably Pullman: the layout, hills and buildings are as accurate as before (decision 0001). Only how they're drawn changes.

## Decision

The change happens in layers, cheapest first, so every step shows on the map straight away:

1. **Light and colour (this change).**
   - Sunlight is gold even at noon.
   - Shade is filled by a cool blue sky with warm light bounced up from the ground, so shadows read as painted blue rather than grey.
   - Distance fades into a warm haze, and a painted sky dome (`dayNight.ts`) runs from that haze at the horizon up to blue overhead.
   - Grass is richer, streets are warm stone greys rather than blue asphalt, and house roofs are bolder (terracotta, slate blue, moss).
2. **A painted finish on every model (this change).**
   - `storybook.ts` adds soft brush strokes to the buildings, landmarks, trees, walls, bridges, bus shelters, traffic and people: long strokes along a wall or roof, short ones across it.
   - It also adds broad patches of warmer and cooler colour, a little more colour overall, and warmer sunlit tops.
   - The strokes fade out where a pixel covers more than about a metre, so the far town doesn't shimmer.
   - The ground, roads, water and live buses keep their own look, so routes and streets stay easy to read.
3. **Hand-painted textures and new shapes (next, one family at a time).**
   - New and remade models follow [the storybook style guide](../storybook-style.md).
   - Painted textures need texture coordinates, and a shared texture for each family of models, so the town can still draw its buildings in one go on phones. The test landmark, the Audian Theater, was approved in its second version on 12 December 2026: Chris chose that look for everything on the map. Everything else is painted with one shared painted sheet (decision 0011).
4. **Storybook people and movement (after that).**
   - Walkers are remade with exaggerated proportions.
   - The walking and driving get bouncier.

## Consequences

- Everything already on the map, about 340 models, looks more painted without being remade, and nothing is lost if a family is redone later.
- The finish costs a little more on each drawn pixel of the models. The tests, build and a full play-through pass, but it should be checked on an older phone.
- Night still works: windows glow and the sky dome follows the dark sky colours. So do mist and snow.
- The "Look" row in `CLAUDE.md` changes from "stylized model town" to the storybook look.
- **The first painted landmark is the Audian Theater**, the test building Chris chose:
  - Its picture is one 1024 × 1024 painted texture, baked in Blender, with painted bricks, brush strokes, warm tops, cool shade and light-catching edges.
  - Its second version leans harder into the style while staying recognisable: a rounded crown over the entrance (our addition), a marquee ringed with bulbs, bigger tipsy letters, leaning and puffed walls, a stepped cornice, roof clutter and weathering (ivy, streaks, cracks).
  - On the map, `paintedAtlas.ts` copies each painted landmark's picture into one shared atlas and marks the landmark's corners as painted. The town stays one mesh drawn in one go, and buildings that aren't painted never read the picture.
  - Painted glass glows warm at night instead of getting the made-up lit-window pattern. Parts whose material ends in `_lamp` (bulbs, lanterns) keep a plain colour and glow brightly at night.
  - The model is 437 KB and about 10,200 triangles (the first version: 207 KB, about 1,000), against about 17 KB for a flat-coloured one.
  - The atlas holds about four 1024 pictures before each has to shrink. A family of landmarks should share one picture, as the style guide says.
- Models made before the painted-texture test (step 3) keep flat colours but should follow the shapes and colours in the style guide, so they need less work when their family is painted.
- **The approved look.** Chris compared the first and second versions and picked the second, after a clean-up pass so no shapes overlap, cut into each other or float. It is the standard for every model from now on. The polish rules learned on it are in the style guide.
- **Scaling it to the whole town.** The theater's own 1024 picture and 10,200 triangles are fine for one showpiece, not for 340 landmarks and thousands of houses. The rest of the town gets the same look through shared painted sheets (one per family of buildings, with brick, stone, siding, roof, glass and trim patches) and the same reshaping steps, so models stay near the old budgets.
