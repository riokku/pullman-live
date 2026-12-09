# 0003: Driving game groundwork

## Context

Chris wants an arcade driving game inside our 3D Pullman, in the spirit of the "pick up a passenger, race them across town" games. It has to be our own game, in that genre: its own name, characters, look and sound, with nothing taken from any existing game. The map already has the town, real streets from OpenStreetMap, ground heights, buildings, traffic and live buses, so the game can reuse all of it instead of building a separate world.

## Decision

- Drive mode runs in the same page and the same Three.js scene as the map. While you drive, the map controls are switched off and a chase camera follows the car. When you stop, the map takes over again, looking at the car.
- The car uses simple arcade rules (`src/drive/car.ts`): accelerate, brake, then reverse, steering that only works while moving, and a lower top speed off the road. No physics engine: the rules are a few lines, are easy to tune for fun, and are tested.
- `src/drive/roads.ts` files the drivable OpenStreetMap streets (not footpaths) in a grid, so "am I on the road?", "where's the nearest street?" and "how high is this bridge deck?" are quick to answer every frame.
- For now drive mode is reached only through the `#drive` link, with no button, until it's fun. Keyboard (W A S D or arrows) and on-screen pedals on touch screens.

## Consequences

- No new libraries, and nothing extra loads for people who only use the map, apart from the small drive code.
- Cars can drive through buildings, trees and other traffic for now. Collisions are the next big piece (building outlines are already in the map data).
- Later steps, each a small PR once Chris has chosen: passengers waiting at real places who want to go to other real places, a fare and timer, a score, traffic and buses as obstacles, a car model made in Blender, sound, and a way in from the map.
