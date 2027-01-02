# 0371: The Pullman Armory

## Context

Chris asked for the plain buildings on East Main, between Subway and the Brelsford Visitor Center, to be finished. The largest showed as a red brick office block with no name. It's 540 East Main: the Pullman Armory, built for the Washington National Guard. The [Moscow-Pullman Daily News](https://www.dnews.com/business/pullman-armory-retooled-for-a-different-agea50c9490/) says it was finished in 1938, and [HistoryLink](https://www.historylink.org/file/10452) that it was dedicated in 1942. Since about 2012 it has been lofts over offices and a studio. It's cream concrete, not brick.

## Decision

- **Modelled in Blender** by `docs/painting/pullman_armory.py`, like the town's other landmarks.
- **The shape is from the 2024 lidar survey:** the walls, the roof and its skylight, the chimney, the taller block behind and the canopy over each upstairs window. The survey puts the front about a metre nearer the street than the mapped outline.
- **The front follows [a photo of November 2024](https://www.flickr.com/photos/61278305@N00/54194567061)**, looked at and never copied: the stepped arch, red doors, WASHINGTON NATIONAL GUARD, tan panels, red canopies on rods, steps, planters, blue spruce and the string of lights.
- **It has a name.** `BUILDING_FIXES` can now name a building the map data leaves unnamed, so the Armory can be tapped and searched for.
- **Its yard is asphalt**, traced from the aerial photo in `src/sites/pullman-armory.ts`.
- **Signs say ARMORY only.** The businesses on the real signs are left off, as they change.

## Consequences

- Estimated: the windows below the canopies on the other three sides, the back doors, and the lines on the sidewalk sign.
- It's about 5,140 triangles, a little over the usual 5,000.
- The spruce is part of the model, since the surveyed one stood inside the wall. It doesn't change with the seasons.
