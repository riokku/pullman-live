# Pullman Live

An unofficial, live 3D map of Pullman, Washington. Pullman Transit's buses move
around the town in real time, over the real hills, streets and buildings. Tap a
shop to see its hours (and a warning when it closes within the hour), the bus stops a short walk away and its Google Maps page, tap a bus stop to see the
routes that stop there (tap one to see the whole route) and the next buses and how many stops away each one is (tap one that's already on the road to go to it; the buses on their way are labelled on the map, the whole day's timetable is a tap away, and so are the stops across the street), or tap a bus to see whether it's running on time, its next
stops and when it reaches each, and a link to its whole route (follow it, and the banner at the top keeps saying whether it's on time, and tells you when its run ends).

Runs in any modern browser, on phones and computers. Built with Three.js.

Also: a trip planner, search (shops, buildings, stops and bus routes, showing which shops are open, when each stop's next bus comes and, after Near me, how far a walk each is), "open now" filters, nearby stops (with when to leave to catch the next bus; once Near me has found you, every stop's card says how long the walk is and when to leave too, and shop and building cards say how far a walk they are), a guided tour,
share links (including a link to the bus you're on, so someone can watch your ride; the browser tab is named after what's open, too), "My stops" (save the stops you use, kept on your device, and marked with a gold star on the map and in each route's list of stops, and listed first in the arrivals list), last-bus times on every stop (and, once they've stopped, when the first bus comes), live next-bus times down each route's stop list, real day and night with the sun in the right place, seasons and
snow, holiday decorations by date (in December, string lights that glow after dark, snowmen and a big lit tree downtown; preview with `?holiday=december`; in drive mode snowmen burst into snow and the tree rocks when you bump it), the South Fork of the Palouse River, its creeks and ponds drawn to match photos of them (murky grey-green water drifting downstream, willow brush along the banks that changes with the seasons, basalt boulders along the downtown Riverwalk, ice in snowy weather; see `docs/decisions/0006-waterways.md`), curbs along town streets with sidewalks where they really are and gravel shoulders on country roads, plus the fences, walls, retaining walls and hedges in the map data (see `docs/decisions/0007-curbs-sidewalks-walls.md`), street names, made-up traffic and people for atmosphere (busy downtown, on campus and round the shops, quieter on the streets of houses; see `docs/decisions/0005-busy-and-quiet-areas.md`), route buttons that dim when a route isn't running (and open a card listing the route's buses out now, with where each is and whether it's late), keyboard
controls, a plain arrivals list for screen readers, live weather (rain, snow,
fog and clouds from Pullman's airport weather station), and it can be installed
as an app that opens without a connection.

![Pullman Live, looking over downtown toward the WSU campus](docs/screenshots/overview.jpg)

## Using the map

- **Start screen:** every visit opens on a start screen with two ways in, kept apart: **🚌 Live map** (buses, arrivals, trip planning, shops and places) and **🚗 Driving game**. You can pick while the town is still loading. **☰ Menu** on the map, or stopping the game, goes back to it. Shared links (a stop, bus, route, place or the tour) skip it and open the map, and `#drive` opens the game. See `docs/decisions/0009-start-screen.md`.
- **Mouse or finger:** drag to move, scroll or pinch to zoom, right-drag or two fingers to turn. With a mouse, point at a shop or stop to see whether it's open or when the next bus comes.
- **Keyboard:** arrow keys or W A S D move, + and − zoom, Q and E turn, R and F tilt,
  `/` searches, L opens the arrivals list, M opens My stops, P plans a trip, N finds the stops near you, B switches the bus route lines on or off, Esc closes a card (or, with no card open, stops following a bus) and ? shows all the keys.
- **Bus alerts:** tap the 🔔 next to a bus on a stop's card and the map tells you when it's 5 minutes away, with a banner and, if you allow it, a notification. It works while Pullman Live stays open (it can be in the background). One alert at a time; tap the bell again to cancel.
- **Driving:** pick **🚗 Driving game** on the start screen (or open it with `#drive` on the end of the address) to drive a car around town: W A S D or arrow keys, Space to drift (or Brake while steering, on phones), Esc or Stop driving to go back to the start screen. While you drive, the live map's own marks (shop pins, route lines, saved stops) are hidden; the buses still drive about. An Xbox or PlayStation controller works too: left stick or D-pad to steer, right trigger (RT / R2) to go, left trigger (LT / L2) to brake and reverse, B / ○ to drift (or brake while steering), Y / △ for free drive, LB / L1 for the next car, Menu / Options to start the driving game from the start screen or drive again, View / Create to stop, and it rumbles on crashes and hard landings. The car bumps off buildings, big trees and buses (or slides along them, grinding and throwing sparks, if it only grazes them), shoves other cars out of the way (they spin, sit a moment, honk and drive on), and smashes through small trees, garden fences, mailboxes, wheelie bins, street signs and traffic cones. Take a sharp hill crest fast and the car flies, then lands with a thump. Before your first passenger, and between rounds, pick a car (or press 1–4): a taxi, a quick hatchback, a heavy pickup, or a slow tractor that flattens almost anything. Each car keeps its own best score. Traffic stops for you, pulls over when you come at it fast, and honks. On hills the traffic and the buses lean with the road, and garden fences follow the slope. The traffic's wheels roll as it drives. The cars give way to each other too, queueing behind slower cars and taking turns where streets cross, but now and then a driver isn't looking and bumps into another car. The traffic brakes like real drivers: each takes a moment to notice you (some quicker than others), slows steadily rather than stopping on the spot, and pulls away gently, and its brake lights glow red while it slows or waits, by day as well as after dark. The wheels roll on the road as drawn, each finding the ground under it; the front ones steer, the back ones lock in a drift and the body rocks on them in turns and under braking. Each car has its own engine sound (the tractor putt-putts); the wind rushes and the view widens as you speed up, drifts trail tyre smoke, and grass and hard landings kick up dust. After dark your headlights light the road ahead, and the brake lights glow red. Each car has its own grip and brakes: steer too hard at speed and it runs wide with a squeal, its front tyres scuffing the road and smoking a little, so brake for fast corners or drift round them; the hatchback grips and stops best and the tractor least. The road follows the weather: snow makes it slippery (half the grip, slower to stop, and the car slides wide in turns), and rain takes a little grip and throws up spray. Hard crashes dent and crumple the car where they hit, crack its windows and throw off bits, and a battered car smokes; it's just for looks, and each round starts with a fresh car. Follow the arrow to a yellow beam to pick up a passenger, then take them where they ask (a green beam): pull up slowly to stop. A clock starts with your first passenger; each drop-off pays a fare, a tip for being quick, and more time. Passengers under an orange beam are in a hurry and pay a rush bonus if you get them there in time. Passengers chat in a speech bubble (a student late for a midterm, a Palouse farmer, a lifelong Coug and others) about your driving and Pullman, and people out walking shout if you whizz past them or say hello if you roll by. Press **🌳 Free drive** (shown with the car buttons) to cruise with no clock and no passengers, with a tally of things smashed, your best jump and your top speed; **🚕 Take fares** goes back to the passenger game. When the clock runs out, press Drive again; your best round is remembered on that device. It has sound, made in the browser; mute it with the 🔊 button or M. It's the groundwork for a driving game (see `docs/decisions/0003-driving-game-groundwork.md`).
- **Driving:** pick **🚗 Driving game** on the start screen (or open it with `#drive` on the end of the address) to drive a car around town: W A S D or arrow keys, Space to drift (or Brake while steering, on phones), Esc or Stop driving to go back to the start screen. While you drive, the live map's own marks (shop pins, route lines, saved stops) are hidden; the buses still drive about. An Xbox or PlayStation controller works too: left stick or D-pad to steer, right trigger (RT / R2) to go, left trigger (LT / L2) to brake and reverse, B / ○ to drift (or brake while steering), Y / △ to switch game (fares, free drive, time trial), LB / L1 for the next car, Menu / Options to start the driving game from the start screen or drive again, View / Create to stop, and it rumbles on crashes and hard landings. The car bumps off buildings, big trees and buses (or slides along them, grinding and throwing sparks, if it only grazes them), shoves other cars out of the way (they spin, sit a moment, honk and drive on), and smashes through small trees, garden fences, mailboxes, wheelie bins, street signs and traffic cones. Take a sharp hill crest fast and the car flies, then lands with a thump. Before your first passenger, and between rounds, pick a car (or press 1–4): a taxi, a quick hatchback, a heavy pickup, or a slow tractor that flattens almost anything. Each car keeps its own best score. Traffic stops for you, pulls over when you come at it fast, and honks. On hills the traffic and the buses lean with the road, and garden fences follow the slope. The traffic's wheels roll as it drives. The cars give way to each other too, queueing behind slower cars and taking turns where streets cross, but now and then a driver isn't looking and bumps into another car. Near you, now and then a driver wanders in their lane, drifting towards the middle of the road (wheels over the centre line) or the kerb, then steering back, so watch them when you overtake. The wheels roll on the road as drawn, each finding the ground under it; the front ones steer, the back ones lock in a drift and the body rocks on them in turns and under braking. Each car has its own engine sound (the tractor putt-putts); the wind rushes and the view widens as you speed up, drifts trail tyre smoke, and grass and hard landings kick up dust. After dark your headlights light the road ahead, and the brake lights glow red. Each car has its own grip and brakes: steer too hard at speed and it runs wide with a squeal, its front tyres scuffing the road and smoking a little, so brake for fast corners or drift round them; the hatchback grips and stops best and the tractor least. The road follows the weather: snow makes it slippery (half the grip, slower to stop, and the car slides wide in turns), and rain takes a little grip and throws up spray. Hard crashes dent and crumple the car where they hit, crack its windows and throw off bits, and a battered car smokes; it's just for looks, and each round starts with a fresh car. Follow the arrow to a yellow beam to pick up a passenger, then take them where they ask (a green beam): pull up slowly to stop. A clock starts with your first passenger; each drop-off pays a fare, a tip for being quick, and more time. Passengers under an orange beam are in a hurry and pay a rush bonus if you get them there in time. Passengers chat in a speech bubble (a student late for a midterm, a Palouse farmer, a lifelong Coug and others) about your driving and Pullman, and people out walking shout if you whizz past them or say hello if you roll by. Press **🌳 Free drive** (shown with the car buttons) to cruise with no clock and no passengers, with a tally of things smashed, your best jump and your top speed; **🚕 Take fares** goes back to the passenger game. Press **🏁 Time trial** for one lap of a downtown loop (Main, Pine, McKenzie, High, Paradise and Grand) against the clock: a 3-2-1 countdown on the start line, then through eight gates in order, following the arrow. At each gate you see your time and how far ahead or behind your best you are, and each car keeps its own best lap. When the clock runs out, press Drive again; your best round is remembered on that device. It has sound, made in the browser; mute it with the 🔊 button or M. It's the groundwork for a driving game (see `docs/decisions/0003-driving-game-groundwork.md`).
- **Driving:** pick **🚗 Driving game** on the start screen (or open it with `#drive` on the end of the address) to drive a car around town: W A S D or arrow keys, Space to drift (or Brake while steering, on phones), Esc or Stop driving to go back to the start screen. While you drive, the live map's own marks (shop pins, route lines, saved stops) are hidden; the buses still drive about. An Xbox or PlayStation controller works too: left stick or D-pad to steer, right trigger (RT / R2) to go, left trigger (LT / L2) to brake and reverse, B / ○ to drift (or brake while steering), Y / △ for free drive, LB / L1 for the next car, Menu / Options to start the driving game from the start screen or drive again, View / Create to stop, and it rumbles on crashes and hard landings. The car bumps off buildings, big trees and buses (or slides along them, grinding and throwing sparks, if it only grazes them), shoves other cars out of the way (they spin, sit a moment, honk and drive on), and smashes through small trees, garden fences, mailboxes, wheelie bins, street signs and traffic cones. Take a sharp hill crest fast and the car flies, then lands with a thump. Before your first passenger, and between rounds, pick a car (or press 1–4): a taxi, a quick hatchback, a heavy pickup, or a slow tractor that flattens almost anything. Each car keeps its own best score. Traffic stops for you, pulls over when you come at it fast, and honks. On hills the traffic and the buses lean with the road, and garden fences follow the slope. The traffic's wheels roll as it drives. The cars give way to each other too, queueing behind slower cars and taking turns where streets cross, but now and then a driver isn't looking and bumps into another car. Some drivers are in a hurry: they drive quicker and, on a clear straight, pull out round a slower car (or you) and pull back in once past, giving up if something comes the other way. The wheels roll on the road as drawn, each finding the ground under it; the front ones steer, the back ones lock in a drift and the body rocks on them in turns and under braking. Each car has its own engine sound (the tractor putt-putts), and a speed dial in the corner shows its speed, gear and revs; the wind rushes and the view widens as you speed up, drifts trail tyre smoke, and grass and hard landings kick up dust. After dark your headlights light the road ahead, and the brake lights glow red. Each car has its own grip and brakes: steer too hard at speed and it runs wide with a squeal, its front tyres scuffing the road and smoking a little, so brake for fast corners or drift round them; the hatchback grips and stops best and the tractor least. The road follows the weather: snow makes it slippery (half the grip, slower to stop, and the car slides wide in turns), and rain takes a little grip and throws up spray. Hard crashes dent and crumple the car where they hit, crack its windows and throw off bits, and a battered car smokes; it's just for looks, and each round starts with a fresh car. Follow the arrow to a yellow beam to pick up a passenger, then take them where they ask (a green beam): pull up slowly to stop. A clock starts with your first passenger; each drop-off pays a fare, a tip for being quick, and more time. Passengers under an orange beam are in a hurry and pay a rush bonus if you get them there in time. Passengers chat in a speech bubble (a student late for a midterm, a Palouse farmer, a lifelong Coug and others) about your driving and Pullman, and people out walking shout if you whizz past them or say hello if you roll by. Press **🌳 Free drive** (shown with the car buttons) to cruise with no clock and no passengers, with a tally of things smashed, your best jump and your top speed; **🚕 Take fares** goes back to the passenger game. When the clock runs out, press Drive again; your best round is remembered on that device. It has sound, made in the browser; mute it with the 🔊 button or M. It's the groundwork for a driving game (see `docs/decisions/0003-driving-game-groundwork.md`).
- **Driving:** pick **🚗 Driving game** on the start screen (or open it with `#drive` on the end of the address) to drive a car around town: W A S D or arrow keys, Space to drift (or Brake while steering, on phones), Esc or Stop driving to go back to the start screen. While you drive, the live map's own marks (shop pins, route lines, saved stops) are hidden; the buses still drive about. An Xbox or PlayStation controller works too: left stick or D-pad to steer, right trigger (RT / R2) to go, left trigger (LT / L2) to brake and reverse, B / ○ to drift (or brake while steering), Y / △ for free drive, LB / L1 for the next car, Menu / Options to start the driving game from the start screen or drive again, View / Create to stop, and it rumbles on crashes and hard landings. The car bumps off buildings, big trees and buses (or slides along them, grinding and throwing sparks, if it only grazes them), shoves other cars out of the way (they spin, sit a moment, honk and drive on), and smashes through small trees, garden fences, mailboxes, wheelie bins, street signs and traffic cones. Take a sharp hill crest fast and the car flies, then lands with a thump. Before your first passenger, and between rounds, pick a car (or press 1–4): a taxi, a quick hatchback, a heavy pickup, or a slow tractor that flattens almost anything. Each car keeps its own best score. Traffic stops for you, pulls over when you come at it fast, and honks. On hills the traffic and the buses lean with the road, and garden fences follow the slope. The traffic's wheels roll as it drives. The cars give way to each other too, queueing behind slower cars and taking turns where streets cross, but now and then a driver isn't looking and bumps into another car. The wheels roll on the road as drawn, each finding the ground under it; the front ones steer, the back ones lock in a drift and the body rocks on them in turns and under braking. Each car has its own engine sound (the tractor putt-putts); the wind rushes and the view widens as you speed up, drifts trail tyre smoke, and grass and hard landings kick up dust. After dark your headlights light the road ahead, and the brake lights glow red. Each car has its own grip and brakes: steer too hard at speed and it runs wide with a squeal, its front tyres scuffing the road and smoking a little, so brake for fast corners or drift round them; the hatchback grips and stops best and the tractor least. The heavy pickup and tractor take a moment to swing into a turn and to settle out of it; the hatchback turns the instant you steer. The road follows the weather: snow makes it slippery (half the grip, slower to stop, and the car slides wide in turns), and rain takes a little grip and throws up spray. Hard crashes dent and crumple the car where they hit, crack its windows and throw off bits, and a battered car smokes; it's just for looks, and each round starts with a fresh car. Follow the arrow to a yellow beam to pick up a passenger, then take them where they ask (a green beam): pull up slowly to stop. A clock starts with your first passenger; each drop-off pays a fare, a tip for being quick, and more time. Passengers under an orange beam are in a hurry and pay a rush bonus if you get them there in time. Passengers chat in a speech bubble (a student late for a midterm, a Palouse farmer, a lifelong Coug and others) about your driving and Pullman, and people out walking shout if you whizz past them or say hello if you roll by. Press **🌳 Free drive** (shown with the car buttons) to cruise with no clock and no passengers, with a tally of things smashed, your best jump and your top speed; **🚕 Take fares** goes back to the passenger game. When the clock runs out, press Drive again; your best round is remembered on that device. It has sound, made in the browser; mute it with the 🔊 button or M. It's the groundwork for a driving game (see `docs/decisions/0003-driving-game-groundwork.md`).
- **Route lines:** the **Route lines** button at the start of the route buttons hides the coloured bus route lines (or press B). Buses and stops stay, and tapping a route's button still shows that one route's line. The map remembers the choice on that device.
- **Screen readers:** the first control on the page skips to a list of every stop and its next buses.
- **Install:** "Install app" in Chrome or Edge, or "Add to Home Screen" on a phone. After one
  visit the map also opens offline, with buses following the timetable (`public/sw.js`).
- **Look:** a storybook version of Pullman: golden light, a painted sky with a warm haze at the horizon, and soft brush strokes on the buildings, trees, traffic and people. New models follow the [storybook style guide](docs/storybook-style.md) (see `docs/decisions/0010-storybook-look.md`).

## Where the data comes from

| What | Source | Licence |
| --- | --- | --- |
| Hills and valleys | USGS 3DEP 1 m lidar elevation, project WA_6County_A24 (flown 2024) | Public domain (US Government) |
| Streets, buildings, parks, shops | © OpenStreetMap contributors | ODbL 1.0, credit shown on the map |
| Bus routes, stops and timetable | Pullman Transit's published GTFS feed (GMV Syncromatics) | Public feed; we're confirming terms with the city |
| Live bus positions | Pullman Transit's GTFS Realtime feed (GMV Syncromatics) | As above |
| Weather | National Weather Service observations at the Pullman–Moscow airport (station KPUW), via api.weather.gov | Public domain (US Government) |
| Trees | Found in the USGS 3DEP lidar point cloud, project WA_6County_A24 (flown 2024): each tree where its top was measured, at its measured height and crown width | Public domain (US Government) |
| Tree models (maple, poplar, cottonwood, spruce and ponderosa pine; each tree's kind picked from where it stands) | Modelled for this project in Blender; source in `assets/trees/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| People models (five walkers with different skin tones, hair and clothes; each walker's top in their own colour) | Modelled for this project in Blender; source in `assets/people/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Bus stop models (a stop sign, and a glass shelter at the dozen busiest stops) | Modelled for this project in Blender; source in `assets/stops/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Bus model (a generic low-floor city bus, painted in each route's colour; no transit logos) | Modelled for this project in Blender; source in `assets/buses/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Bridge parts (railings, decks, end blocks and piers, laid along every bridge in the map data) | Modelled for this project in Blender; source in `assets/bridges/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Landmark models (Bryan Hall, Martin Stadium) | Modelled for this project in Blender; sources in `assets/landmarks/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Drive mode car models (taxi, hatchback, pickup and tractor) | Modelled for this project in Blender; sources in `assets/cars/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Drive mode street things (fence, mailbox, wheelie bin, street sign and cone) | Modelled for this project in Blender; source in `assets/street/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| Car models (the four drive-mode cars; the made-up traffic uses the taxi without its sign, the hatchback and the pickup) | Modelled for this project in Blender; sources in `assets/cars/`, listed in `assets/LICENSES.csv` | CC0 1.0 |

The map is unofficial and isn't affiliated with the City of Pullman, Pullman
Transit or Washington State University.

## Running it on your computer

You need Node.js 22 or newer and pnpm.

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173. While developing, the dev server passes the
live bus positions through at `/api/vehicles`, live arrival predictions at
`/api/tripupdates` and service alerts at `/api/alerts`, the same paths the
deployed site uses.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the map locally with live buses |
| `pnpm test` | Runs the tests (bus feed decoding, timetable, store hours, terrain packing) |
| `pnpm typecheck` | Checks the TypeScript in the map and the web server |
| `pnpm build` | Builds the finished site into `dist/` |
| `pnpm serve` | Builds, then runs the real web server (Cloudflare Worker) locally |
| `pnpm deploy` | Builds and publishes to Cloudflare (needs a Cloudflare login) |
| `pnpm fetch-data` | Re-downloads all map data (see below) |

## Updating the map data

The data files in `public/data/` are committed, so the site never depends on
those services being up. To refresh them:

- `pnpm fetch-terrain`: hills, from the USGS lidar scan (downloads a 283 MB tile once into `tools/.cache/`).
- `pnpm fetch-trees`: trees, from the same lidar survey's raw laser points (downloads 77 tiles, about 2.6 GB, once into `tools/.cache/lidar-points/`; run it after `fetch-map`, as it leaves out buildings and roads). Add `--picture=x,z,metres` to draw a square of the map as `tools/.cache/trees-check.png` for checking by eye.
- `pnpm fetch-map`: streets, buildings and shops from OpenStreetMap (cached in `tools/.cache/osm/`; delete that folder to get fresh data).
- `pnpm fetch-transit`: bus routes, stops and timetable. Re-run when Pullman Transit changes its schedule (e.g. each semester).

The area the map covers is set in `tools/area.mjs` and `src/area.ts`.

Every Monday a GitHub Action (`.github/workflows/refresh-data.yml`) re-runs
`fetch-map` and `fetch-transit`. If anything changed, it opens a pull request
with a plain summary (new places, changed opening hours, a new timetable and so
on) for someone to check and merge. It can also be started by hand from the
Actions tab. For this to work, the repository setting "Allow GitHub Actions to
create and approve pull requests" (Settings → Actions → General) must be on.

## How it fits together

```
src/            The map (runs in the browser)
  terrain.ts      Ground mesh from the height grid
  ground.ts       Painted ground: fields, parks, river banks, sidewalks, shoulders, soft shadows
  water.ts        The river, creeks and ponds, the willow brush on their banks and the Riverwalk's boulders
  roads.ts        Streets (ribbons.ts lays them on the ground, clear of its folds)
  bridgeApproaches.ts  Builds the ground back up at each end of a bridge, so streets run level onto it (see docs/decisions/0008-smooth-roads-and-bridge-ends.md)
  curbs.ts        Curbs, and which side of each street has a sidewalk
  walls.ts        Fences, walls, retaining walls and hedges
  lines.ts, extrude.ts   Helpers for things laid along a line (offsets, nearby lookups, swept shapes)
  buildings.ts    Buildings, with pitched roofs on houses
  storybook.ts    The painted finish on buildings, trees, traffic and people (see docs/decisions/0010-storybook-look.md)
  landmarks.ts    Which buildings use a hand-made model instead of a block
  landmarkModels.ts  Loads those models after the map appears and adds them to the buildings
  trees.ts        Trees (treeKinds.ts picks each one's kind, treeModels.ts loads the models)
  places.ts       Shop and restaurant pins
  transit/        Bus routes, stops, live buses, timetable
  hud.ts          Status, route buttons, info cards, arrivals list
  picking.ts      What's under the mouse or finger
  plan/           Trip planner
  search.ts, searchBox.ts, placeFilter.ts   Search and the "open now" and category chips
  locate.ts, nearby.ts   "Near me" (location stays on the device)
  share.ts, tour.ts      Share links and the guided tour
  dayNight.ts, sun.ts, sunShadows.ts, seasons.ts, timeControl.ts   Sun, night, seasons and the time slider
  holidays.ts     Holiday decorations by date (December: lights, snowmen and a big tree downtown)
  streetNames.ts  Street name labels
  ambient.ts, details.ts   Made-up cars, people and birds
  keyboardMap.ts  Keyboard controls
  startScreen.ts  The start screen: Live map or Driving game
  myStops.ts      "My stops": saved stops, kept in this browser only
  busAlertWatcher.ts, transit/busAlert.ts   "Tell me when it's close" bus alerts
  weather.ts, weatherEffects.ts   Live weather: reading it, and rain, snow, fog and clouds on the map
  drive/          Drive mode (groundwork for the driving game): car rules, which streets are drivable, the chase camera
worker/         The web server (Cloudflare Worker): serves the site and passes the live bus feeds and weather through
tools/          Scripts that download and prepare the map data
public/data/    The prepared map data
public/models/  Landmark and car models the map loads (glTF, Meshopt-compressed)
public/icons/   App icons; public/manifest.webmanifest and public/sw.js make it installable
assets/         Editable sources for those models (Blender files) and their licences
tests/          Tests
docs/decisions/ Short records of major decisions
```

## Landmarks

Most buildings are plain blocks raised from their OpenStreetMap outline. Landmarks
are modelled by hand in Blender, one at a time (Bryan Hall is the first):

1. Run `node tools/landmark-footprint.mjs "<name>"` for the building's centre (the
   `x` and `z` for the table), outline and the ground under it (`--grid 6` prints a
   height grid to build a ground guide in Blender). If several buildings share the
   name ("Building B"), it lists them; add `--at <x>,<z>` to pick one. For a building
   with no name in the map data (most of downtown), run it with only `--at <x>,<z>`.
   Model it in Blender: 1 unit = 1 m, origin at ground level at the centre of the
   building's OpenStreetMap outline, +X east, +Y north, Z up, about 5,000 triangles
   at most, a few flat colours. Let the base reach about 1.5 m below the origin.
   At night the map draws lit windows on every wall; end a material's name in
   `_windowless` (for example `water_tower_tank_windowless`) for surfaces that
   have none, such as tanks and smokestacks.
2. Save the `.blend` in `assets/landmarks/` and export glTF binary (Y up) to
   `public/models/landmarks/`, then compress it:
   `npx @gltf-transform/cli meshopt in.glb out.glb`.
3. Add a row for each file to `assets/LICENSES.csv`.
4. Add the building to `LANDMARKS` in `src/landmarks.ts` (its name must match the map
   data, and `x` and `z` must be its centre: that tells apart buildings that share a
   name). For a building with no name, leave `name` out and say what it is in `note`.
   Its block disappears and the model takes its place, tappable as before.

Each `.blend` in `assets/landmarks/` includes the script that built it (Text Editor,
for example `bryan_hall_build.py`).

## Publishing

Every push to `main` is checked (types, tests, build) and then published to
Cloudflare Workers by `.github/workflows/ci.yml`. Publishing needs two
repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Until
they're set, the check still runs and publishing is skipped.

On Cloudflare's free plan, the map's own files are served free. Each viewer asks
for bus positions every 10 seconds (and stops while the tab is hidden); the free
plan covers 100,000 of those a day, roughly 280 hours of viewing. Beyond that,
the $5/month Workers plan covers 10 million a day.
