# 0387: Hotel McCoy and its murals

## Context

Two buildings round a parking lot on SE Paradise Street were drawn as pink wooden houses. They're Hotel McCoy, a motel from 1959 once called the Manor Lodge and then the State Inn. Local artists, several of them from WSU, have painted large murals on it.

## Decision

- `docs/painting/hotel_mccoy.py` draws both buildings. Their outlines, heights and the sloping patio roof are measured from the 2024 lidar survey, and the solar panels are in the aerial photo.
- Photos in [WSU's news](https://news.wsu.edu/news/2021/11/30/wsu-artists-paint-the-town-in-array-of-colors/) show dark block walls set with raised squares, black steel, and the murals. They were looked at, not copied into the map.
- **The murals are our own simplified paintings,** as in decision 0237. They keep the subjects and colours: flowers and a butterfly on black, bold shapes, a girl in a rainy forest, and the words "Be Amable". They aren't the artists' drawings.
- The hotel's name is on the larger of its two models.

## Consequences

- WSU's article puts the flowers on the north wall and the forest on the west. Where the other two are is a guess, and a fifth mural isn't shown.
- The door colours, walkways, stairs and signs are a guess. The sign's "Rest! Relax! Refresh!" is from the hotel's history of its old sign.
- The moon deck, fire pits, chairs and telescope are in guests' reviews. Putting them under the sloping roof between the buildings is a guess.
