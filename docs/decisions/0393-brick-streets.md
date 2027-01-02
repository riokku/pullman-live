# 0393: The last brick streets, in brick

## Context

Aerial photos show red brick, not asphalt, on one block of Palouse Street and the block of Maple Street round the corner. According to [Wikipedia](https://en.wikipedia.org/wiki/Star_Route_and_Palouse_Street_Brick_Road) they're the last brick streets in the city, paved in 1913 and listed on the National Register of Historic Places in 2014. OpenStreetMap doesn't say what these streets are made of, so they were drawn as asphalt.

## Decision

- `src/brickStreets.ts` says how far the bricks run along each street, measured on the photo. The street is laid in two pieces, brick and asphalt, meeting in a straight line.
- The bricks are painted by the same code as the asphalt (`roads.ts`), which knows a brick street by its red colour. Winter salt, snow and tyre tracks lie on them as on any street.
- They're drawn bigger than real ones, so they read as bricks from a car.
- A sign on the corner opens a card with their story. Places can now have a few words `about` them, and the link then says **Read more**.

## Consequences

- The sign is ours, not OpenStreetMap's. It comes after the map's own places, so shared links still work.
- The corners at Kamiaken Street and Maiden Lane stay asphalt, as in the photo.
