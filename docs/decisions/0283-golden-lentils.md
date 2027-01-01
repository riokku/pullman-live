# 0283: Golden lentils and the scrapbook

## Context

Chris wanted the game to be detailed, fun and genuine to Pullman, and chose golden lentils as the things to find.

## Decision

- **Twelve golden lentils** hide around town, off the road but where any car can reach them (a test drives out from each one). Driving up to one picks it up and fills a page of the scrapbook.
- **Each page is a true story** about the spot. The empty pages give a hint.
- **They're there in every game.** The story pops up in free drive; in the others it's saved for later, so it doesn't cover the road. The town stops while the scrapbook is open.
- **Kept in this browser only.** Once the book is full, you can hide them all again.

## Where the facts come from

Wikipedia, and WSU's own [timeline](https://timeline.wsu.edu/) and [magazine](https://magazine.wsu.edu/), read in December 2026.

| Page | Source |
| --- | --- |
| Three Forks | Wikipedia, *Pullman, Washington* |
| Railroad depot | WSU magazine (search "Pullman depot") |
| Lentil festival | Wikipedia, *National Lentil Festival* and *Pullman, Washington*; Lentil Lane is on OpenStreetMap |
| Stevens Hall | WSU magazine, *Memories of Stevens Hall* |
| Bryan Hall | Wikipedia, *Bryan Hall (Washington State University)* |
| Edward R. Murrow | WSU timeline, 1954 and 1973 |
| Nature Boy | WSU timeline, 1949 |
| Stadium | WSU timeline, 1936 and 1970 |
| Bronze cougar | WSU timeline, 1919, 1927 and 2008 |
| Cougar Gold | WSU timeline, 1944 |
| Orville Vogel | Wikipedia, *Orville Vogel*; WSU timeline, 1976 |
| Hills | Wikipedia, *Palouse* and *Pullman, Washington* |

## Consequences

- A new lentil is one more entry in `src/drive/goldenLentils.ts`, with its source added here. Nothing goes in without one.
- Some facts can change, such as how much cheese the Creamery makes, and need a look now and then.
