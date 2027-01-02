# 0373: The little drive-through on East Main

## Context

Chris asked for the plain buildings on East Main to be finished. The small one beside the Armory showed as a tall white shop with a striped awning, standing on a lawn. The aerial photo and the 2024 lidar show something else: a low building with a glass room at the front, parking down one side, and a lane looping round behind it to a window on the other.

## Decision

- **Built in Blender** by `docs/painting/east_main_drive_through.py`. The walls, the roof, the lower back part, the side canopy, the glass room, and the cover where you order are where the lidar has them.
- **Its outline is corrected** in `src/buildingFixes.ts`: it's 5 m longer than mapped and reaches the sidewalk. `tools/landmark-footprint.mjs` can now measure the ground under a corrected outline (`--outline`).
- **It has no name on it.** We searched and found neither a photo nor who is there. Its signs say only DRIVE-THRU, PICK UP and ORDER HERE, and it isn't tappable.
- **Its colours, doors and windows are a guess.**
- **Its lot is asphalt**, with the curb that leads the lane, in `src/sites/east-main-drive-through.ts`.

## Consequences

- Once someone tells us what it is, its name goes in `src/buildingFixes.ts` and its real colours and signs in the script.
