# 0251: Pioneer Hill's and Military Hill's houses built to their measured shapes

## Context

College Hill's houses have their real roofs (decision 0248). The scripts that measured them weren't in the project, and the houses on the next two hills still had made-up roofs.

## Decision

- **The same method, for both hills**: 1,013 houses and garages on Pioneer Hill and 1,921 on Military Hill, from the 2024 USGS lidar and the April 2025 Esri aerial photo.
- **The scripts are in `tools/house-survey`**, with a README. One command measures a hill, another draws every roof beside the photo for checking, and `corrections.mjs` holds what was put right by hand. The browser still never calls USGS or Esri.
- **The roofs are in `src/houseRoofs/`**, one file for each hill.
- **Garage doors fit the real walls.** On a measured house, a traced driveway's garage door stops under the real eaves, and a low front roof over it is a garage, not an open porch.

## Where each thing comes from

| Thing | Source |
| --- | --- |
| Roof shape, ridge, heights, dormers, chimneys | Lidar |
| 741 roof parts, mostly under trees, and 163 small bits of outline with no roof seen | Guesses, from the parts beside them |
| 42 houses with only a roof colour | The kit's own shape: trees hide them, they are newer than the survey, or their outline is bent or round |
| Roof colour | Aerial photo, warmed a little; about 20 set by eye. Dark roofs came out blue in part of the photo, so that cast is taken out |
| Three houses below Lawson Gardens | A photo on Wikimedia Commons from 2003, so their paint may have changed. Which house is the off-white one is a likely match, not a certain one |
| Every other wall, trim and door colour, all windows and front doors, and which low roofs are open porches | Guesses, by the kit's rules |

## Checked against photos

Every roof was looked at from above beside the aerial photo. The only free street-level photo found that was clear enough to use is the Lawson Gardens one. There, ours still lacks the big red deck, the white fence, the arched windows, the bay windows and the skylights, and shows stone where the lower floors have siding.

## Consequences

- Outlines are OpenStreetMap's, and some are 3 to 4 m out. Houses stand on them, so they are out by as much.
- Eleven outlines on Military Hill have no house in the photo: nine in the mobile home park near -650, -430, and two in a field near -855, -730. They are left as they were.
- The roof files add about 120 KB to the compressed download, and the houses 195,000 more triangles (1.58 to 1.77 million for all buildings). Building them takes too varying a time on this computer to show a difference.
- `tests/houseSurvey.test.ts` checks that every line finds its house, that roofs are sensible, and that traced garages keep their doors.
