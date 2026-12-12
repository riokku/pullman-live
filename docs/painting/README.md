# Painting scripts

The scripts that turn a landmark into the hand-painted storybook look (decision 0010, [storybook style guide](../storybook-style.md)). They are kept here, not in `tools/blender/`, which is never committed (see the [hand-off note](../handoff/landmark-families.md)).

They run in Blender without a window: either Blender itself (`blender -b --python <script> -- <arguments>`) or Blender as a Python module (`pip install bpy`, then `python -I <script> <arguments>`).

| Script | What it does |
| --- | --- |
| `audian_theater.py` | Makes the approved Audian Theater (version 2) from its flat-coloured model: storybook shapes, marquee bulbs and letter board, roof clutter, a painted 1024 × 1024 picture baked from Blender shaders, and the glTF. Usage: `audian_theater.py <flat model .blend> <out.blend> <out.glb> [picture size]`. Then run `gltf-transform meshopt` on the glTF. |
| `painted_sheet.py` | Paints the shared painted sheet, `public/models/painted_sheet.jpg` (decision 0011): seamless tiles of brick, cut stone, trim, slate, flat roof, glass, iron and wood. Usage: `python painted_sheet.py <out folder>` (plain Python with numpy and Pillow, no Blender). It also saves each tile on its own, for `preview.py`. |
| `brick_hall.py` | Makes a flat-coloured brick building storybook, painted with the shared sheet: bigger framed windows, chunky roofs, leaning towers, wonky walls, ivy and painted light. Used for the WSU halls and the downtown brick shops. Usage: `brick_hall.py <flat model .blend> <out.blend> <out.glb> <name> [grid across] [grid up]` (a coarser bending grid in metres, such as `12 5`, keeps big halls near the triangle budget; the default is 7 and 4), then `gltf-transform meshopt`. The walls' wobble grows with a coarser grid. Tan or buff brick keeps its own colour (a strong orange is calmed a quarter of the way to grey first); red brick gets the shared brick red. For downtown shops, run it with `SHOPFRONTS=1` so ivy keeps off any wall with ground-floor windows and only climbs blind and back walls. Cone and spire roofs stay closed when thickened. It reads each material by the words after the building's own name, so a building called `grand_arched_brick` doesn't turn its trim and signs into brick. White-painted doors stay white. |
| `preview.py` | Renders a model painted with the sheet the way the map paints it. Usage: `preview.py <file.blend> <tiles folder> <out prefix> name:azimuth:elevation:distance ...`, with `TARGET=x,y,z`. |
| `render.py` | Renders a `.blend` from a few angles to check it. Usage: `render.py <file.blend> <out prefix> name:azimuth:elevation:distance ...`, with `TARGET=x,y,z` set to the point to look at. |

`brick_hall.py` works on any of our brick halls whose parts are named as it expects (see the top of the script). `audian_theater.py` is written for the theater: it finds the theater's own objects and materials by name. For other buildings, reuse its steps (listed in the hand-off note), not the script as it is.
