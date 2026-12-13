# 0025: The storybook bus, built in code

## Context

The live buses are the heart of Pullman Live, but they were still the plain Blender bus from before the storybook look (decision 0010): a flat-sided box with small wheels and flat colours. The style guide asks for vehicles "a little rounder and shorter, with big wheels and chunky bumpers, like toys", with the bus keeping its route colour and staying clearly a city bus. Since the houses, apartments and shops (decisions 0012, 0013 and 0019), new models have been built in code rather than in Blender, which needs Chris's computer.

## Decision

`src/transit/busModel.ts` builds the bus in code, out of rounded slabs (side outlines with rounded corners, pushed out across the bus with softened edges), boxes and cylinders:

- A body in the route's colour with rounded bottom corners, under a cream roof that sits on it like a lid, with an air conditioner towards the back.
- Six teal windows down each side, a cream stripe under them, and two pairs of glass doors on the kerb side.
- A big windscreen, an amber destination sign above it, a smaller back window, round headlamps and tall red tail lamps.
- Chunky dark bumpers, a bike rack folded up on the front one, and mirrors on chunky arms.
- Big wheels (0.66 m) in dark arches, with cream hubcaps, sitting flat on the road.
- The painted light (warm on top, cool and a little darker underneath) is in the vertex colours. On the livery it is a tint over the route's colour. Both parts also get the town's brush-stroke finish.

It is 10.6 m long with its bumpers (the old one was 11.4 m), 2.7 m wide, and 3.3 m to its roof, about 1,800 triangles. Every bus on the map shares the one geometry. The route-coloured heading arrow lies on top of the roof, over its front half (Chris asked to see it, 13 December), so each bus shows its route and which way it's going from far away.

The old `assets/buses/bus.blend` and `public/models/buses/bus.glb` are removed, with their rows in `assets/LICENSES.csv`.

## Consequences

- The bus matches the town, with no file to download: it is built as soon as the map starts.
- Changing it means changing code, checked by `tests/busModel.test.ts` (size, facing, painted light, triangle budget).
- The traffic and the drive-mode cars are still the Blender models; they are next, the same way.
- Night lights on the bus (a lit sign and windows) would be a later change.
