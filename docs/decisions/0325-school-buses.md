# 0325: School buses

## Context

Chris asked for more town life by season. The schools stood empty all day, and yellow buses are the surest sign of a school morning.

## Decision

`src/schoolRun.ts` holds the rules and `src/schoolRunPicture.ts` draws it. On school days two buses wait in the drop-off loop of each of three elementary schools: Jefferson, Kamiak and Sunnyside. Children with school bags are at their doors, with a teacher, a crossing guard and a family nearby.

- **When:** from 25 minutes before the first bell, and from five minutes before the last one until 20 minutes after. The bells are Jefferson's, from its family handbook for 2026-27: 8:20 (8:50 on Mondays) to 2:50. All three schools use them.
- **Which days:** weekdays from September to mid-June, but for Thanksgiving and the winter break. Other days off aren't in it.
- **Where:** on the schools' own driveways, as mapped in OpenStreetMap.
- **On any day:** `?school=on` in the address shows the morning, `?school=home` the afternoon.

The buses stand still. Traffic's cars are all drawn and bumped into at one length, so a bus driving among them would mean reworking how they pass and queue.

## Consequences

- Franklin Elementary has none, as the map data doesn't say which building it is. Lincoln Middle has none because the district says grades 6 to 8 in town ride Pullman Transit.
- The number of buses, and the people, are made up. The buses carry no district name or number.
- Kamiak's and Sunnyside's bells, and the days off, are guesses to correct when Chris knows better.
