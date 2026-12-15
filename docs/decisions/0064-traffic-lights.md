# 0064: Traffic lights

## Context

OpenStreetMap marks 25 of Pullman's junctions as signalled, along Grand Avenue, Main Street, Stadium Way, Bishop Boulevard, Terre View and the Moscow highway. The map drew none of them. The streets had painted crossings and stop lines, but no lights. Chris asked for the small details around town to match the real Pullman. He chose black signal heads.

## Decision

- **Where, from OpenStreetMap.** `tools/fetch-map.mjs` stores every `highway=traffic_signals` node as `signals` in `map.json`, a flat list of points.
- **One pole per way in.** `src/trafficLights.ts` finds the streets that meet each signal. At each junction there is one way in per direction of travel, and each way in gets a grey metal pole with a mast arm. The pole stands:
  - on the far side of the junction;
  - on the right of the traffic coming in;
  - 1.6 m behind the curb.
  The arm reaches back over that traffic's lanes. A black head, with a backplate and hoods over its three lenses, hangs from the arm's end and faces the oncoming cars.
- **Clear ground.** A pole that would land in another street or inside a building steps further past the junction and further back from the curb until it is clear. If it can't find room, it is left out. Two signals mapped at one junction share their poles. The result is 86 poles, with at least three at every junction.
- **The lights take turns.** The ways along the first street are one group and the ways across it are the other. Each group shows green for 20 s, amber for 4 s, then red, with a 2 s all-red pause before the other group goes. Each junction starts at its own point in the cycle, so the town's lights don't all change together. The lit lens is bright and unaffected by the scene's lighting, so it reads by day and at night.
- **Built in code.** Poles, arms, heads and lenses are each one instanced mesh, about 270 triangles a pole and 23,000 in all. Each frame only recolours the lenses whose light changed.
- **Solid in drive mode.** The poles join the street furniture the car bumps into.

## Consequences

- Every signalled junction in town has lights where a driver expects them, changing like real ones.
- The traffic cars don't stop for red lights yet. That would come in its own change to the traffic.
- The timing is typical, not the city's real timing for each junction. Turn arrows, walk signals and span-wire signals aren't drawn.
- A junction signalled in OpenStreetMap after the last `fetch-map` appears on the next one.
