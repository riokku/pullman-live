# 0380: RPM Express Wash, a tunnel you can drive through

## Context

RPM Express Wash, by Starbucks on Brelsford Drive, was a brown box with no windows, doors or lot. The game has dirty cars and one small car wash (decision 0316), and that record hoped for more of them.

## Decision

- **The building** is drawn by `docs/painting/rpm_express_wash.py`. Measured from the 2024 lidar survey: the walls, the roof that rises to the back, the porch over the way in, the vacuums' rail and its ten arms, the two roofs where you pay and the low sign. Its red roofs and hoses are in the aerial photo, and so are the lot, the lane and the islands (`src/sites/rpm-express-wash.ts`).
- **The tunnel is real to drive.** `src/drive/grime.ts` now has two washes, and `BuildingIndex` takes ways through a building, so the walls stay solid. `src/drive/carWash.ts` fits it with four arches, brushes, curtains, blowers and foam in three colors.
- **Its ceiling is 5.2 m,** higher than it would be, because the camera rides behind the car.
- The map's lift gate moves to the lane past the first booth.

## Consequences

- The windows, checkers, sign, lettering and everything inside are a guess. A street photo would let us correct them.
- You go in at the east end, as the lane leads you, but driving through the other way cleans a car too.
- The next car wash only needs its middle, direction and size in `grime.ts`.
