# 0370: Something in the shop windows downtown

## Context

Chris asked for Main Street's best-known buildings to be finished by hand, without repeating the work of another session that's modelling buildings. Every downtown building already had its own model, with its real sign. What was still bare was the glass: every shop window was the same empty teal.

## Decision

- **Each shop's own things are painted behind its glass:** flowers at Neill's, books at Brused Books, a bicycle at B & L, trophies at Northwest Engraving, and so on. Who's where comes from the map's own list of shops and the signs on the models.
- **Where we don't know, we don't guess.** Those windows get a blind and some plants.
- **The models aren't touched.** `tools/shop-windows.mjs` measures the glass in them, doors left out, and writes `src/shopPanes.json`. The pictures are drawn in code (`src/shopDisplays.ts`) and hung just in front of the glass, following the way it leans, behind the window frames and the names lettered on it.
- **One sheet and one draw call** for all of them, half the size across on phones.
- **They light up after dark** with the rest of the town's windows.

## Consequences

- If one of these models is made again, a test fails until `node tools/shop-windows.mjs` is run.
- The things in the windows are made up: the kind of shop is real, the display isn't.
- A shop that changes hands needs its line in `src/shopWindows.ts` changed.
- Glass beside a door is often too narrow for a display, and stays plain. So do the Audian block, the Plasma Center, Mang's and Muse on Main for now.
