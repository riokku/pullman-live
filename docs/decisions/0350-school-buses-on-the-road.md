# 0350: School buses on the road

## Context

The yellow buses only stood at the schools (decision 0325). Chris asked for them to drive round town. Traffic's cars are all drawn, queued and bumped into at one length, and wander with no destination, so a 10.6 m bus with a round to keep couldn't be one of them.

## Decision

`src/schoolRoutes.ts` holds the rules and `src/schoolRoutesPicture.ts` draws them. Six buses, two for each of Jefferson, Kamiak and Sunnyside, each follow a loop of real streets of one to two and a half miles.

- **When:** school days only, for the hour before the buses wait at the schools, and the hour after they've left.
- **The way:** the same street finder as the driving jobs, between places picked so no bus turns round in the road. Corners are rounded off, and both axles keep to the lane.
- **Stops:** amber lamps, then red, with the stop sign swung out. Three children get on, or off to the grown-up meeting them.
- **Traffic:** the cars treat a bus as three cars in a row, and stop both ways for its red lamps. A bus waits for what's in front of it, and edges past a made-up car after ten seconds, so two can't block each other for good.
- **You:** passing the red lamps gets a telling off, and waiting gets a wave. Neither changes a score.
- **On any day:** `?school=driving` in the address.

## Consequences

- The routes, stops and number of buses are made up: the district's own aren't used. The buses carry no district name or number.
- Traffic doesn't see a bus's red lamps from round a corner.
- Made-up cars can't push a bus, and nor can you: like the transit buses, it's solid.
