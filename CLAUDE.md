# Pullman Live

An unofficial live 3D map of Pullman, Washington: real hills, streets and buildings, Pullman Transit buses moving in real time, and tappable shops, stops and landmarks. Runs in the browser on phones and computers.

## Working with Chris

- Chris is the product owner and doesn't write code. Explain changes in plain language, without jargon.
- Keep pull requests small and focused on one visible change. Show before and after screenshots for visual changes.
- Every PR description ends with **How to test**: numbered steps Chris can follow in a browser.
- Don't ask Chris to run terminal commands unless nothing else works. If you must, give the exact command and say what it does.
- If a product question comes up that isn't answered below, ask Chris. Don't guess.
- Record major technical decisions in `docs/decisions/NNNN-title.md`: context, decision and consequences, in under a page.

## Settled decisions

| Area | Decision |
| --- | --- |
| Look | Storybook: an illustrated, hand-painted version of the real town, warm and golden, not photorealistic. New and remade models follow `docs/storybook-style.md` (decision 0010) |
| Accuracy | Layout and hills as accurate as possible: USGS lidar for terrain, OpenStreetMap for streets and buildings, Pullman Transit's own feeds for buses |
| Area | Every Pullman Transit bus route (downtown, WSU campus and the surrounding neighbourhoods); grows from there |
| Devices | Phones from day one (touch: drag, pinch, rotate) and computers |
| Stores | Card with name, type, hours, address, phone, plus a link that opens the store on Google Maps. No Google APIs or embedded Google content (cost, and Google's terms bar their data on non-Google maps) |
| Purpose | Free now; room to earn later (e.g. featured local shops) |
| Branding | Its own name, clearly unofficial; no City of Pullman, Pullman Transit or WSU logos. Exceptions Chris chose: WSU's Cougar head on the WSU buildings that really have it, and on game day gear: the fans', the team's and the band's (decision 0289) |
| Landmarks | Generated from map data first; hand-modelled in Blender later, one family at a time |
| Cars | Only buses are live. Any other traffic is decoration (simulated), added later |

## Tech

- TypeScript (strict), Three.js (`WebGLRenderer`), Vite, plain DOM for the overlay UI. Vitest for tests.
- Hosting: one Cloudflare Worker (`worker/index.ts`) serves `dist/` and proxies the live feed at `/api/vehicles` with a 5 s cache.
- Map data is prepared ahead of time by `tools/*.mjs` into `public/data/` and committed. The browser never calls OpenStreetMap or USGS.
- Shared coordinates: 1 unit = 1 m, x = east, z = south, y = height above the lowest point in the area. `src/area.ts` and `tools/area.mjs` must match.
- Heights come from `Terrain.heightAt`, which matches the ground mesh's triangles exactly: anything placed on the ground must use it.
- Randomness (trees, colours) uses the seeded generator in `src/random.ts`, so every visitor sees the same town.

## Conventions

- Name things for what they mean on the map (`plantTrees`, `nextArrivals`), keep functions small.
- No `any` without a comment explaining why.
- Write tests for data decoding, the timetable and anything with rules.
- Credit every data source on the map and in README.md. OpenStreetMap's ODbL requires the visible credit.
- Keep README.md current. In its long bullets (Look, Driving), give each feature its own line, indented under the bullet: Markdown joins them into one paragraph, and PRs that change different features then don't conflict.
