# 0204: Drive a bus route

## Context

The driving game had fares, free drive and a time trial. Pullman Live is a map of real buses, so the natural next game is to drive one of their routes.

## Decision

- **One real route to start:** the Campus Route's first trip of the day (7:10 am, 11 stops, 4.1 km), read from the same timetable the map uses, so no route is drawn by hand. If the feed drops that route, the game isn't offered.
- **The clock runs at twice real time**, so a 17-minute trip takes about 8½. Due times are spread by distance between the first stop and the last.
- **10 points a stop, 100 in all:** 5 for the timetable (3 if over a minute late, 1 if over three), and 5 for a smooth ride, less one for each jolt: hard braking, a fast corner or a knock. Being early costs nothing. Driving past a stop scores nothing for it.
- **The rules** are in `src/drive/busRun.ts`, apart from the drawing (`busStops.ts`) and the driving (`driveMode.ts`).
- **The bus** is the map's own storybook bus (decision 0201), in the town buses' cougar painting (decision 0203), with its route on its sign, and no logos. It isn't in the car picker. It is long, so it bumps things with a circle at each end.
- **The way is kept clear:** the feed's line runs along the kerb, right past a few signs and poles. Those don't stop the bus within 1.5 m of the line, and made-up fences and bins aren't put on it.

## Consequences

- Another route needs only its name in `BUS_ROUTE`, and a drive along it to look for anything in the way.
- A new timetable can change the stops, so a best score is kept by route, not by timetable.
- The people at the stops are made up. They appear and disappear; they don't walk to the doors.
- The painting goes on by place: each corner of the driven bus remembers where it was on the undented bus (`wrapAt`), so in a crash the painting dents with the body.
- The driven bus's windows are solid, with the map's painted riders, and light up after dark. Until the painting is ready, a plain crimson stand-in shows.
- Tested in `tests/busRun.test.ts`, including a simulated drive along the real route.
