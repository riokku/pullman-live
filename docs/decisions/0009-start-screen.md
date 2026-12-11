# 0009: A start screen with two ways in

## Context

The page had grown into two things at once: a practical live bus map, and a driving game reached by a 🚗 Drive button on the map. Chris asked for a start screen offering two paths, so the features stay separate.

## Decision

Chris's choices:

- **Two ways in: Live map and Driving game.** "Live map" has everything there was apart from driving: buses, arrivals, the trip planner, shops, search and the tour.
- **Fully separate.** The map no longer has a Drive button, and Menu / Options on a game controller no longer starts driving from the map. The driving game hides the map's own marks: shop pins, route lines, trip-planner lines, saved-stop stars and arrival tags. The buses, bus stop signs, shelters and street names stay, since they're really there. A **☰ Menu** button on the map, and **Stop driving** (or Esc) in the game, go back to the start screen.
- **Shown on every visit.** Shared links skip it: a stop, bus, route, place, building or the tour opens the map, and `#drive` opens the game.

How it works (`src/startScreen.ts`):

- The start screen is the loading screen. Its two choices work straight away, so someone can pick while the town loads. The choice is kept, and they go in as soon as the town is ready.
- Once loaded, the town shows blurred behind the choices, rather than plain blue.
- The map's keyboard shortcuts do nothing while the start screen is up.
- On the start screen, Menu / Options on a controller starts the driving game.

## Consequences

- One more tap for everyone before they get anywhere, unless they come from a shared link. The upside is that people who only want the bus map never meet the game, and the reverse.
- The game and the map share one page and one 3D town, so switching is instant, with nothing to load again (see `0003-driving-game-groundwork.md`).
- This replaces the 🚗 Drive button described in 0003.
