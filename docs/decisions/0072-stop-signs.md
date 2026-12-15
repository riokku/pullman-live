# 0072: Stop signs and street-name blades

## Context

OpenStreetMap maps 75 stop signs in Pullman. The map painted a white stop line on the road at each one, but no sign stood there. Combing the town block by block for small details, this was the most noticeable thing missing at street level.

## Decision

- **Where the stop line is.** Each sign uses the same reckoning as its stop line: the street it's on, the junction it's nearer, and the lane heading into it. That logic now lives in one place, `stopApproach` in `src/roadMarkings.ts`.
- **On the right, facing the traffic.** Traffic keeps right, so the sign stands just past the right-hand edge of the lane into the junction, 0.75 m beyond the street's edge and just short of the stop line, its face towards the oncoming traffic. Where that spot is on another street, it steps back up to 4 m. A sign that would stand in a street or a building is left out (5 of the 75).
- **The sign.** A square grey post about 3 m tall, and a red octagon about 0.8 m across at 2 m, with a white rim and STOP in white, in the same typeface as the shop signs. Its back is plain grey.
- **Street-name blades.** On top of the post, as on many American stop signs, two green blades cross: one along the street the sign is on, one along the street it meets, each with its name in white, the way the map's labels write it ("NE Oak St"). A blade whose street has no name, or a name too long for a blade (over 20 letters), is left off.
- **Solid in drive mode.** The car bumps off the posts, and the lidar-survey bushes keep clear of them.

## Consequences

- 70 stop signs now stand at the town's mapped stop-controlled junctions.
- Junctions with a stop sign that OpenStreetMap doesn't map still have neither sign nor line. When one is added to OpenStreetMap, it appears after the next `fetch-map`.
- Where a street keeps its name across a junction, the cross blade names the other street there.
