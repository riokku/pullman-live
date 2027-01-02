# 0389: College Hill's apartments built to their measured height

## Context

The house survey (0248) left out apartment buildings. Between downtown and campus twenty of them had guessed roofs, in bright orange or red, and three full floors above the highest ground beside them, so on a slope they stood on tall stone cliffs. Four big ones with no label were drawn as flat-roofed offices.

## Decision

- **Outlines, eaves and ridges from the 2024 USGS lidar**, in `src/buildingFixes.ts` (0260). Fifteen outlines move by up to about 6 m to where the walls really are; the other five were right.
- **Apartment buildings can carry measured eaves.** `look.eaves` gives how high the walls stop, and the building's height gives the ridge. The apartment kit works out its floors, and how steep its roofs are, from those.
- **Flat-roofed ones use the block kit** (0019), which now puts windows on the lower floors down a hillside building's open side.
- **Roof colours are read off the aerial photo.** So are the walls of three buildings.
- **One house is gone.** The photo and the survey show lawn at 363, -141.

## Consequences

- Wall colours and finishes are still guesses, except for those three. Street photos would settle them.
- Trees hide parts of the two at 513, -845 and 490, -799. The first keeps its mapped outline; the second isn't changed at all.
- The building across from the park has a small three-cornered light well, which isn't drawn.
- A new test checks that every measured eave is below its roof's ridge.
