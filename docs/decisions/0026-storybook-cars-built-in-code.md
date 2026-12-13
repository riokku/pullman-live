# 0026: The storybook cars, built in code

## Context

The made-up traffic and drive mode used the Blender cars from before the storybook look (decision 0010): a taxi, a hatchback, a pickup and a tractor, with small wheels and flat colours. The traffic used the first three, the taxi without its sign. The style guide asks for cars "a little rounder and shorter, with big wheels and chunky bumpers, like toys". The bus is now built in code (decision 0025), and the cars should match it.

## Decision

`src/carKit.ts` builds three traffic cars in code from a short description of each (length, width, where the windows sit, the shape of the cabin seen from the side, the wheel size and where the axles are):

- A **saloon** (4.6 m), a **hatchback** (4.0 m) and a **pickup** with an open bed (5.2 m), all about 1.9 m wide.
- A body with rounded corners and a waist line, under a cabin that leans back at the windscreen. The windscreen, back window and side windows are teal glass with a painted pillar between the side windows.
- Big wheels (0.42 to 0.5 m) in dark arches, with pale hubcaps; chunky dark bumpers, a dark grille, round headlamps, red tail lamps, a number plate and mirrors.
- The painted light (warm on top, cool and a little darker underneath) is in the vertex colours, like the bus. Each car's own colour is laid over it, and the brush-stroke finish, rolling wheels and brake lights work as before.

Each car is about 1,400 triangles. `src/vehicleKit.ts` holds the shapes the bus and the cars share: rounded slabs, side outlines and the painted light.

The cars you drive (`DRIVE_CARS`) are built the same way, a little bigger than the traffic so you stand out from it: the yellow taxi (5.0 m, with a cream sign on its roof and a band of black and white checks along each side), the teal hatchback (4.0 m) and the red pickup (5.6 m). The tractor (`buildTractor`) is built on its own: a narrow red bonnet with an exhaust stack and two round lamps, a glass cab with a cream roof, big back wheels (0.85 m) under curved red mudguards and small front ones, with yellow hubs. Each is about 1,350 to 1,600 triangles. Where their windows crack and where a battered car smokes follow each car's shape (`drive/carModels.ts`). The car you drive gets the brush-stroke finish too.

Nothing is downloaded for the cars any more, so the car you pick shows straight away instead of a plain box first. The Blender files (`assets/cars/` and `public/models/cars/`) are removed, with their rows in `assets/LICENSES.csv`.

## Consequences

- The traffic matches the bus and the town, and appears as soon as the map starts.
- Changing a car means changing its description in code, checked by `tests/trafficCars.test.ts`, `tests/carModels.test.ts` and `tests/wheels.test.ts` (triangle budget, size, painted light, wheels, lamps and where the windows are).
- Bumping still uses each car's two circles (`drive/cars.ts`), so how the cars drive and crash is unchanged.
