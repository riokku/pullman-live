# 0192: The sun's shadows are drawn only when they change

## Context

On computers the sun's shadows were drawn afresh for every picture: about 22 of the 91 milliseconds a picture
took on the development laptop, the biggest single cost found. This went on at night and from high above too,
when no real shadows show. Yet almost nothing that casts a shadow moves. The live buses, the made-up traffic,
the people and the birds cast none, and the trees' swaying isn't in their shadows (decision 0020). Only the
driving game's car and the things it knocks over move.

## Decision

- The last shadows are kept, and drawn again only when (`src/shadowRedraw.ts`):
  - the middle of the view has moved 5% of the camera's distance (8 to 40 m);
  - the sun has moved 0.02 degrees;
  - something that casts a shadow has come, gone, moved or changed shape. Each frame a number is worked out
    from every caster, which covers models arriving, the seasons and far shapes swapping;
  - the trees are bare and the camera has turned 6 degrees or moved 50 m, because bare branches cast shadows
    only in and near the view;
  - two seconds have passed, in case of a change nothing else noticed.
- In the driving game they are drawn every frame, so the car's shadow never lags.
- When no real shadows show (night, or zoomed far out) they aren't drawn at all.
- The shadow area moves in whole dots of the shadow map as the sun sees them. Before, it was rounded along
  the map's east and south, which didn't line up, so edges could crawl as the view moved.
- In winter the far leafy trees' crowns, which cast no shadow, are no longer sent to be drawn into them.

Considered and left out: drawing every second or third frame (still costly, and makes the car's shadow
stutter), and separate shadows for still and moving things (the ground's shader would read two maps, only to
help the driving game).

## Consequences

- With a still view, one picture every two seconds pays for the shadows. While the view moves, several a second do.
- The driving game gains only from the winter trees.
- The far edge of the real shadows, about 400 m from the middle of the view, moves in small steps, not smoothly.
- Anything new that casts a shadow and moves makes the shadows be drawn every frame while it's on the map.
- Phones have no sun shadows, so nothing changes there.
- Timed on the development laptop: a picture that keeps its shadows takes 54 to 78 ms, against 72 to 98 ms when they are drawn again (summer and winter, hill and street). Kept and freshly drawn pictures were identical.
