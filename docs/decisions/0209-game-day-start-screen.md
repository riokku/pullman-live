# 0209: Game day on the start screen

## Context

Chris asked for the home page to feel more like Pullman and WSU, keeping its storybook style. Of three mockups (game day, the Palouse, campus at sunset) Chris chose game day, without the lanterns on the two houses and without the bronze cougar statue it first had.

## Decision

- **Background:** game night at the stadium, with a crimson sky, fireworks, floodlights, a full crowd and a scoreboard reading "GO COUGS!" between the two houses.
- **Pieces:** a crimson title sign with a string of crimson and gray pennants, crimson shingle roofs, gray timber and stone, and the cougar-painted bus on the map's house. The sign keeps its lanterns; the houses have none.
- **Words:** "An unofficial 3D Pullman. Where to, Cougs?"
- **No real logos or lettering.** The stadium is captured from our own map, then the Cougar head, sponsor names and "Washington State" are painted over, and the scoreboard uses our own lettering. Crimson and gray and "Go Cougs" are town colours and a town greeting, and the page still says it's unofficial.
- Only the start screen changes. Cards and menus inside the map keep the everyday look (decision 0182).

## Consequences

- The background is `src/ui/stadium.webp`, painted by `tools/menu-art/stadium.html` over `stadium-scene.webp`. That capture needs retaking if the stadium's model changes a lot.
- The house pieces are the `home-` pictures and `bunting.webp`, drawn by `tools/menu-art/`.
- The picture shown when the link is shared uses the same stadium, sign, pennants and bus (`tools/menu-art/share.html`). The app icon has the same bus on a plainer drawing of the stadium, with a dimmed crowd and a rim of light round the bus so it stays clear when it's tiny.
- The offline helper now fetches the app icons fresh when online, because their file names don't change when the pictures do.
- `night.webp` is gone. `title.webp` and `bus.webp` aren't shown anywhere any more.
- It's always game night, whatever the season or the real time of day.
