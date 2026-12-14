# 0043: Downtown's bike racks

## Context

Chris asked for all the missing pieces of downtown Main, as part of making it look the way it does since Main Street was rebuilt in 2024. One of his photos shows bikes locked to a rack right beside a dark bench, close to the shopfronts. Before this, downtown had no bike racks. The aerial photo can't show the racks, so their real positions aren't known.

## Decision

- **Beside the benches, out from the shop walls.** `src/bikeRacks.ts` puts a pair of hoops beside every other bench (decision 0040), 1.9 m and 2.8 m along the wall from the bench's middle, standing straight out from the wall with their middles 1.05 m from it, so a locked bike runs out across the sidewalk the way it does in the photo. They go on whichever side of the bench has a shop wall behind both hoops, room for a whole bike, and at least 1.5 m to a street tree or lamp post. Where neither side does, that bench has none. This gives 16 hoops beside 8 benches, half on each side of Main.
- **Some with bikes.** A seeded random draw locks a bike to about two hoops in three (11 of the 16), each in one of six colours, so the street looks the same on every visit.
- **Built in code, storybook style.** The hoop is an upside-down U of black tube, 0.7 m long and 0.8 m tall, on two little foot plates. The bike is a diamond frame in its colour, black tyres, a saddle and handlebars, about 1.7 m long. Both have the painted light in their colours and are well inside the props budget (about 350 and 650 triangles). All the hoops are one instanced mesh, with one more per bike colour.

## Consequences

- Downtown's sidewalks have bike racks, in the style of the real ones.
- The exact spots are approximate; moving one means changing the rules, not a list.
- In drive mode the racks and bikes are solid: the car bumps off them (decision 0047).
- Tested in `tests/bikeRacks.test.ts`: in pairs on both sidewalks, beside a bench, out from a shop wall with room for a bike, clear of trees and lamp posts, bikes on most of them in several colours, and the right sizes.
