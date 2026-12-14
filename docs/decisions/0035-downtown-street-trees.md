# 0035: Downtown's new street trees

## Context

Chris asked for downtown to look the way it does today, after Main Street was rebuilt in 2024, down to the small details. The rebuild planted new trees in square grates along Main Street's north sidewalk. The map's trees all come from the 2024 lidar survey (`trees.json`), which found none of them: they were too new and small to pick out. And even if it had, the map keeps only the tallest trees a device can draw (30,000 of about 48,000 on a full computer, 8,000 on a light one), which leaves out every tree under about 9.4 m on a full computer and 17.8 m on a light one.

## Decision

- **Placed by hand.** `src/streetTrees.ts` lists where each tree stands along Main, by how far east it is, as read off an aerial photo taken in April 2025: eight between Grand Avenue and Kamiaken Street and eight between Pine Street and Spring Street. Each stands on the north sidewalk 1.1 m behind the curb, following the street as it bends.
- **Young maples.** They're planted with the rest of the trees as storybook maples, 4.4 to 5.4 m tall with a small round crown, each a seeded size and shade so every visitor sees the same. They change with the seasons and sway in the wind like the others, and drive mode treats them like any other tree.
- **Always kept.** Trees placed by hand stay on every device, however many others are left out.
- **Grates.** At the foot of each tree, a square dark iron grate, 1.2 m across, lies flush with the sidewalk, square to the street.
- **Only what the photo shows.** The south sidewalk is in the buildings' shadow in the photo, so its trees (if any) aren't placed, nor is anything the photo doesn't show clearly. The tree species is a guess.

## Consequences

- Main Street's north side is lined with young trees, as it is today.
- A tree planted or removed downtown means changing the list by hand.
- Later pull requests can add the rest of the rebuild's details the same way (the curb bulb-outs and their hatching, the concrete crossing at Pine Street and the planting strips), and the lamp posts and benches once their style is known from photos.
- Tested in `tests/streetTrees.test.ts`: every tree on the north sidewalk, clear of roads and buildings, at least 7 m apart, and kept on every device.
