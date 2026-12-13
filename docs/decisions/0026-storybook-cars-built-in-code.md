# 0026: The storybook traffic cars, built in code

## Context

The made-up traffic drove the Blender cars from before the storybook look (decision 0010): the taxi without its sign, the hatchback and the pickup from drive mode, with small wheels and flat colours. The style guide asks for cars "a little rounder and shorter, with big wheels and chunky bumpers, like toys". The bus is now built in code (decision 0025), and the cars should match it.

## Decision

`src/carKit.ts` builds three traffic cars in code from a short description of each (length, width, where the windows sit, the shape of the cabin seen from the side, the wheel size and where the axles are):

- A **saloon** (4.6 m), a **hatchback** (4.0 m) and a **pickup** with an open bed (5.2 m), all about 1.9 m wide.
- A body with rounded corners and a waist line, under a cabin that leans back at the windscreen. The windscreen, back window and side windows are teal glass with a painted pillar between the side windows.
- Big wheels (0.42 to 0.5 m) in dark arches, with pale hubcaps; chunky dark bumpers, a dark grille, round headlamps, red tail lamps, a number plate and mirrors.
- The painted light (warm on top, cool and a little darker underneath) is in the vertex colours, like the bus. Each car's own colour is laid over it, and the brush-stroke finish, rolling wheels and brake lights work as before.

Each car is about 1,400 triangles. `src/vehicleKit.ts` holds the shapes the bus and the cars share: rounded slabs, side outlines and the painted light.

The traffic no longer loads any model file. Drive mode still uses the four Blender cars, so `public/models/cars/` stays for now.

## Consequences

- The traffic matches the bus and the town, and appears as soon as the map starts.
- Changing a car means changing its description in code, checked by `tests/trafficCars.test.ts` (count, triangle budget, painted light, wheels).
- The drive-mode cars (taxi, hatchback, pickup and tractor) are next, built the same way. When they are, the Blender cars and their rows in `assets/LICENSES.csv` go.
