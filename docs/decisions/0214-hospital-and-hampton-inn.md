# 0214: Pullman Regional Hospital and the Hampton Inn modelled

## Context

Two of the biggest buildings on Bishop Boulevard were plain boxes: the hospital a cream slab with a blank white roof, the hotel red brick, which it isn't. OpenStreetMap doesn't name either. The addresses and the owners' own pages do: Pullman Regional Hospital (835 SE Bishop Boulevard) and the Hampton Inn by Hilton Pullman (1190 SE Bishop Boulevard, a Holiday Inn Express until 2024).

## Decision

- **Shape** from the OpenStreetMap outlines, the lidar ground and the aerial view (looked at, not copied). **Look** from the hospital's and Hilton's own photos. Names are in plain letters; no logos are copied.
- **The hospital** (about 5,500 triangles): the main entrance under its deep canopy, the lobby range, the west block with its loading docks, the medical offices, the helicopter pad, the south block with its red band, the red EMERGENCY canopy and the patients' wings.
- **The hotel** (about 5,000 triangles): gabled bays with timber trusses, the square tower, the drive-through canopy, the bar's terrace, the garden rooms and the flagpole.
- **One shared kit**, `docs/painting/bishop_kit.py`: walls that run into the ground however it slopes, windows, hipped roofs, letters and the painted light. Points are given in the map's own metres, so the scripts can be checked against the aerial view directly.
- **The grounds** are site files (decision 0206), `src/sites/pullman-regional-hospital.ts` and `src/sites/hampton-inn-pullman.ts`: the loading yard and emergency drive, the walks, the medical offices' paved circle and the garden path; the hotel's lawn, garden patio, terrace and beds. The hotel's courtyard was drawn as parking before.

## Consequences

- The hospital is shown as it was before the expansion that began in November 2025. It will need changing when that opens.
- Guesses: the hospital's north and east wing windows and the south block's east side; the hotel's west wing on its west and south sides, and its exact number of windows.
- The hotel stands where OpenStreetMap puts it, about 4 m east of where it looks to be in the aerial view. The bed at its canopy and the beds along its walls are fitted to the model.
- The striped crossing outside the hospital's front door isn't drawn: OpenStreetMap doesn't have it.
- Cost: the two models download as 178 KB and 162 KB. The site files add about 6,400 triangles and about 20 ms to the start (development build on a computer that was busy with other work).
