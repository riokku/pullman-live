# Painting scripts

The scripts that turn a landmark into the hand-painted storybook look (decision 0010, [storybook style guide](../storybook-style.md)). They are kept here, not in `tools/blender/`, which is never committed (see the [hand-off note](../handoff/landmark-families.md)).

They run in Blender without a window: either Blender itself (`blender -b --python <script> -- <arguments>`) or Blender as a Python module (`pip install bpy`, then `python -I <script> <arguments>`).

| Script | What it does |
| --- | --- |
| `audian_theater.py` | Makes the approved Audian Theater (version 2) from its flat-coloured model: storybook shapes, marquee bulbs and letter board, roof clutter, a painted 1024 × 1024 picture baked from Blender shaders, and the glTF. Usage: `audian_theater.py <flat model .blend> <out.blend> <out.glb> [picture size]`. Then run `gltf-transform meshopt` on the glTF. |
| `render.py` | Renders a `.blend` from a few angles to check it. Usage: `render.py <file.blend> <out prefix> name:azimuth:elevation:distance ...`, with `TARGET=x,y,z` set to the point to look at. |

`audian_theater.py` is written for the theater: it finds the theater's own objects and materials by name. For other buildings, reuse its steps (listed in the hand-off note), not the script as it is.
