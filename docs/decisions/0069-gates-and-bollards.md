# 0069: Gates, bollards and road barriers

## Context

Chris asked for the fences, guardrails and walls across town to be in place. The map already draws every fence, wall and hedge OpenStreetMap maps (19 fences, 2 retaining walls, 1 hedge). OpenStreetMap maps no guardrails in Pullman. It does mark 30 gates, bollards and other barriers on roads and paths, and the map drew none of them. Chris chose to draw only what is mapped for guardrails, so none are guessed.

## Decision

- **From OpenStreetMap.** `tools/fetch-map.mjs` stores each `barrier` node on a road or path in `roadBarriers`. It records the barrier's kind, where it is, the angle across the way it stands on and that way's width. Where a barrier sits on more than one way, such as a gate where a footpath meets a street, it bars the narrowest one. A gate mapped as a short line across an opening is stored with `l: 1` and the line's length as its width. A `barrier=yes` says nothing about what's there, so it is left out.
- **What each looks like.**
  - Gates on roads, tracks and paths are galvanised farm gates. They have a tube frame with three rails and a diagonal brace, between posts at the way's edges. A gate across a road wider than 4.8 m is a pair, one from each side.
  - The barrier arm is a yellow box with a red-and-white striped arm.
  - Bollards are yellow steel with a white band, or square wooden posts where mapped as wood.
  - The concrete road barrier is the familiar sloped shape, in 3 m lengths.
  - A chain sags between two short yellow posts.
  - The concrete block is a big grey block.
  - Martin Stadium's gates, mapped as lines across its concourse openings, are dark iron railings 2.2 m tall.
- **Open or shut.** Gates on roads stand open, swung back against the road's edge, and the barrier arm is raised, so traffic and drive mode can pass. The stadium's gates are shut, as they are outside game days.
- **Solid in drive mode.** The car bumps off posts, bollards, open gates, barriers and chains. The lidar-survey bushes keep clear of them.

## Consequences

- 30 gates, bollards and barriers now stand where they are mapped.
- Whether each gate is really open isn't mapped. Drawing road gates open keeps the streets passable, even where a real gate is shut or locked.
- A bollard mapped as one point is drawn as one bollard, even where there may be a row.
- Guardrails will appear only once someone maps them in OpenStreetMap, on the next `fetch-map`.
