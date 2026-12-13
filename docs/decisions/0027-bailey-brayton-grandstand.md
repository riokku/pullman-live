# 0027: The grandstand at Bailey-Brayton Field, built in code

## Context

After the landmark batches, one building in the map was still a plain block: the grandstand at Bailey-Brayton Field, WSU's baseball field. OpenStreetMap tags it `stadium` with a height of 25 m, so it stood as a tall red wall round home plate. The aerial photo shows what it really is: a low concrete grandstand that curves round home plate, with the diamond to the north, rows of seats stepping up to a back wall, and a roof over the middle rows.

## Decision

The outbuilding kit (`src/outbuildingKit.ts`) builds it as a **grandstand** from its real outline:

- Grandstands are found by the middle of their outline in `GRANDSTANDS`, each with the point on the field it faces (checked by eye, like the shop fronts in decision 0024). Only buildings tagged `stadium` are checked.
- The outline's side nearer the field is the front and its far side the back. Twelve rows step up between them: a low front wall, then for each row a step, a concrete walkway and a row of seats. The rows are crimson and grey in turn, WSU's colours.
- A tall back wall has a crimson band along its top. In the middle third, a press box with lit glass stands on the top rows, under a dark shade roof on cream posts with a cream edge.
- It is painted with tiles of the shared sheet, with the painted light in the vertex colours, like the other kits.

## Consequences

- No building in the map is left as a plain block.
- The grandstand is about 9 m high to its back wall and about 12 m to its roof, not 25 m, so the field behind it shows from the street.
- Another grandstand is one more row in `GRANDSTANDS`. Martin Stadium and Beasley Coliseum keep their hand-made models.
