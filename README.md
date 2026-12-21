# Pullman Live

An unofficial, live 3D map of Pullman, Washington. Pullman Transit's buses move
around the town in real time, over the real hills, streets and buildings. Tap a
shop to see its hours (and a warning when it closes within the hour), the bus stops a short walk away and its Google Maps page, tap a bus stop to see the
routes that stop there (tap one to see the whole route) and the next buses and how many stops away each one is (tap one that's already on the road to go to it; the buses on their way are labelled on the map, the whole day's timetable is a tap away, and so are the stops across the street), or tap a bus to see whether it's running on time, its next
stops and when it reaches each, and a link to its whole route (follow it, and the banner at the top keeps saying whether it's on time, and tells you when its run ends).

Runs in any modern browser, on phones and computers. Built with Three.js.

Also: a trip planner, search (shops, buildings, stops and bus routes, showing which shops are open, when each stop's next bus comes and, after Near me, how far a walk each is), "open now" filters, nearby stops (with when to leave to catch the next bus; once Near me has found you, every stop's card says how long the walk is and when to leave too, and shop and building cards say how far a walk they are), a guided tour,
share links (including a link to the bus you're on, so someone can watch your ride; the browser tab is named after what's open, too), "My stops" (save the stops you use, kept on your device, and marked with a gold star on the map and in each route's list of stops, and listed first in the arrivals list), last-bus times on every stop (and, once they've stopped, when the first bus comes), live next-bus times down each route's stop list, real day and night with the sun in the right place, seasons and
snow, holiday decorations by date (in December, string lights that glow after dark, snowmen and a big lit tree downtown; preview with `?holiday=december`; in drive mode snowmen burst into snow and the tree rocks when you bump it), the South Fork of the Palouse River, its creeks and ponds drawn to match photos of them (murky grey-green water drifting downstream, willow brush along the banks that changes with the seasons, basalt boulders along the downtown Riverwalk, ice in snowy weather; see `docs/decisions/0006-waterways.md`), curbs along town streets with sidewalks where they really are and gravel shoulders on country roads, plus the fences, walls, retaining walls and hedges in the map data (see `docs/decisions/0007-curbs-sidewalks-walls.md`), street names, made-up traffic and people for atmosphere (busy downtown, on campus and round the shops, quieter on the streets of houses; see `docs/decisions/0005-busy-and-quiet-areas.md`), little circles of friends standing and chatting on the lawns (turning to whoever's talking, talking with their hands, laughing together) and pairs throwing a frisbee across the grass (see `docs/decisions/0034-people-out-together.md`), route buttons that dim when a route isn't running (and open a card listing the route's buses out now, with where each is and whether it's late), keyboard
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
- **Driving:** pick **🚗 Driving game** on the start screen (or open it with `#drive` on the end of the address) to drive a car around town: W A S D or arrow keys, Space to drift (or Brake while steering, on phones), H to honk, Esc or Stop driving to go back to the start screen.
  While you drive, the live map's own marks (shop pins, route lines, saved stops) are hidden; the buses still drive about.
  An Xbox or PlayStation controller works too: left stick or D-pad to steer, right trigger (RT / R2) to go, left trigger (LT / L2) to brake and reverse, B / ○ to drift (or brake while steering), X / □ to honk, Y / △ to switch game (fares, free drive, time trial), LB / L1 for the next car, Menu / Options to start the driving game from the start screen or drive again, View / Create to stop, and it rumbles on crashes and hard landings.
  The car bumps off buildings, big trees, buses, the street-light poles, the playgrounds' play equipment (see `docs/decisions/0054-car-bumps-playgrounds-and-poles.md`) and downtown's lamp posts, benches and bike racks (or slides along them, grinding and throwing sparks, if it only grazes them), shoves other cars out of the way (they spin, sit a moment, honk and drive on), and smashes through small trees, garden fences, mailboxes, wheelie bins, street signs and traffic cones, and downtown's litter bins when it hits them at about 7 mph or more (see `docs/decisions/0053-litter-bins-tip-over.md`).
  Clip a corner (of a building, a wall or another car) and your car spins round, sliding on the way it was going and leaving tyre marks until the tyres grip again (longer on snow); hit a traffic car and you're knocked aside as well as slowed, less in a heavier car (see `spinFromKnock` and `slideAt` in `src/drive/car.ts`).
  Take a sharp hill crest fast and the car flies, then lands with a thump.
  Before your first passenger, and between rounds, pick a car (or press 1–4): a taxi, a quick hatchback, a heavy pickup, or a slow tractor that flattens almost anything.
  Each car keeps its own best score.
  Traffic stops for you, pulls over when you come at it fast on a line that would hit it (oncoming cars in their own lane carry on as normal while you keep to yours), and honks.
  On hills the traffic and the buses lean with the road, and garden fences follow the slope.
  The traffic's wheels roll as it drives.
  The cars give way to each other too, queueing behind slower cars and taking turns where streets cross, but now and then a driver isn't looking and bumps into another car.
  The traffic brakes like real drivers: each takes a moment to notice you (some quicker than others), slows steadily rather than stopping on the spot, and pulls away gently, and its brake lights glow red while it slows or waits, by day as well as after dark.
  Little puffs come out of the exhaust as you pull away (the tractor chugs dark puffs from its stack), the exhaust pops with a flash of flame through a big drift and as you straighten out of it, and faint white wind streaks rush past when you're flat out (not with reduced motion turned on).
  It rounds corners on a smooth curve in its lane, slows down for a sharp turn and pulls away after it, and blinks its turn signal (amber, front and back) as it turns at a junction (see `docs/decisions/0032-traffic-rounds-corners.md`).
  Near you, now and then a driver wanders in their lane, drifting towards the middle of the road (wheels over the centre line) or the kerb, then steering back, so watch them when you overtake.
  Some drivers are in a hurry: they drive quicker and, on a clear straight, pull out round a slower car (or you) and pull back in once past, giving up if something comes the other way.
  The wheels roll on the road as drawn, each finding the ground under it; the front ones steer, the back ones lock in a drift and the body rocks on them in turns and under braking.
  Each car has its own engine sound (the tractor putt-putts), and a speed dial in the corner shows its speed, gear and revs; a soft rush of wind builds and the view widens as you speed up, drifts trail tyre smoke, and grass and hard landings kick up dust.
  After dark your headlights light the road ahead, and the brake lights glow red.
  White reversing lights come on when you back up, the amber turn signals blink (with a soft tick) as you steer round a corner, and each car has its own horn (the hatchback beeps, the tractor honks low); people walking close by say something when you honk at them.
  Each car has its own grip and brakes: steer too hard at speed and it runs wide with a squeal, its front tyres scuffing the road and smoking a little, so brake for fast corners or drift round them; the hatchback grips and stops best and the tractor least.
  A little storybook driver sits at the wheel and turns it as you steer, leaning out of fast corners, and each passenger you pick up rides in the back (beside the driver in the pickup), seen through the cars' see-through glass.
  The heavy pickup and tractor take a moment to swing into a turn and to settle out of it; the hatchback turns the instant you steer.
  The road follows the weather: snow makes it slippery (half the grip, slower to stop, and the car slides wide in turns), and rain takes a little grip and throws up spray.
  Hard crashes dent and crumple the car where they hit, crack its windows and throw off bits, and a battered car smokes; it's just for looks, and each round starts with a fresh car.
  The car is springy, like a cartoon: a hard crash squashes it flat along the way it hit, tips it onto its nose and wobbles it back into shape; a big landing squashes it down onto its wheels; it bobs on its springs and rocks back past level when you pull up; and its front and then back wheels hop as they go over a curb, with a little thump (see `src/drive/springs.ts`). It's just for looks: it doesn't change how the car drives.
  Follow the arrow to a yellow beam to pick up a passenger, then take them where they ask (a green beam): pull up slowly to stop.
  A clock starts with your first passenger; each drop-off pays a fare, a tip for being quick, and more time.
  Passengers under an orange beam are in a hurry and pay a rush bonus if you get them there in time.
  Passengers chat in a speech bubble (a student late for a midterm, a Palouse farmer, a lifelong Coug and others) about your driving and Pullman, and people out walking shout if you whizz past them or say hello if you roll by.
  People in the car's way jump clear with a hop, then stamp their feet at you and walk back to their path; come at them too fast and they get a big cartoon bump instead (flung high and far, the faster you're going the further, turning a backflip in the air, a bounce as they land, a moment lying flat, then up again, dizzy, with a stamp), and nobody is ever hurt (see `docs/decisions/0033-people-jump-clear-of-the-car.md`).
  Drive slowly past friends chatting in a circle on the grass and you overhear them in a speech bubble (students in a college town, talking about finals, 8ams, the walk up to campus and game day), and frisbee throwers call to each other (see `docs/decisions/0034-people-out-together.md`).
  Press **🌳 Free drive** (shown with the car buttons) to cruise with no clock and no passengers, with a tally of things smashed, your best jump and your top speed; **🚕 Take fares** goes back to the passenger game.
  Press **🏁 Time trial** for one lap of a downtown loop (Main, Pine, McKenzie, High, Paradise and Grand) against the clock: a 3-2-1 countdown on the start line, then through eight gates in order, following the arrow.
  At each gate you see your time and how far ahead or behind your best you are, and each car keeps its own best lap.
  When the clock runs out, press Drive again; your best round is remembered on that device.
  It has sound, made in the browser; mute it with the 🔊 button or M. It's the groundwork for a driving game (see `docs/decisions/0003-driving-game-groundwork.md`).
- **Route lines:** the **Route lines** button at the start of the route buttons hides the coloured bus route lines (or press B). Buses and stops stay, and tapping a route's button still shows that one route's line. The map remembers the choice on that device.
- **Screen readers:** the first control on the page skips to a list of every stop and its next buses.
- **Install:** "Install app" in Chrome or Edge, or "Add to Home Screen" on a phone. After one
  visit the map also opens offline, with buses following the timetable (`public/sw.js`).
- **Look:** a storybook version of Pullman: golden light, a painted sky with a warm haze at the horizon, and soft brush strokes on the buildings, trees, traffic and people. New models follow the [storybook style guide](docs/storybook-style.md) (see `docs/decisions/0010-storybook-look.md`).
  The houses on Pioneer Hill (east of Grand Avenue, south of Main Street, up to Bishop Boulevard) Sunnyside Hill (west of Grand Avenue, south of West Main Street and Old Wawawai Road), College Hill (between downtown and the WSU campus, Greek houses included) Military Hill (north of Davis Way, west of North Grand Avenue) West Pullman (the newer streets on the west side of town, either side of Davis Way and Old Wawawai Road) the houses north of College Hill (Valley Road, Upper and Lower Drive, and Skyview Drive off Terre View) and the homes beyond Bishop Boulevard (Johnson Road, Bleasner Drive and Old Moscow Road) are storybook houses built by the map from their real outlines: painted siding and shingle roofs, deep eaves, framed windows that light up at night, a front door facing the street, and shutters or a chimney on some (see `docs/decisions/0012-storybook-houses-built-in-code.md`).
  Each house's front door has a concrete step up to it, two on sloping ground, and a narrow concrete walk runs from the step straight out to the curb wherever no tree, bush or building is in the way, or to the driveway where it meets one (see `docs/decisions/0051-front-walks.md`).
  A driveway runs from the street up beside most of them, past the end of the front wall and along the side of the house, or up to the front wall where there's no room beside it; it keeps off the trees and bushes the lidar survey found (see `docs/decisions/0048-driveways.md`).
  Most driveways are pale concrete and some are dark asphalt, and off the country roads most are gravel (see `docs/decisions/0055-driveway-surfaces.md`).
  Where a driveway runs up to the front wall and the wall has room, it meets a cream garage door with a row of little windows across the top (see `docs/decisions/0056-garage-doors.md`).
  The apartment buildings all over town are built the same way, with a row of framed windows on each floor, a painted band between floors and entry doors along the street side, walkways along the upper floors there with outside stairs up to them, and little balconies on the other walls (see `docs/decisions/0013-storybook-apartments-built-in-code.md`).
  Trees have full, clumpy crowns of rounded leaf masses, lighter on top and cooler underneath, on trunks that flare into roots; drooping skirts for the spruces and tufted tops for the ponderosa pines (see `docs/decisions/0014-storybook-trees.md`).
  The grass is painted too: broad lighter and darker patches, brush strokes (finer up close), little clusters of clover and, in spring and summer, drifts of tiny white daisies and yellow buttercups (see `docs/decisions/0059-painted-grass.md`).
  The wheat fields and the countryside around the map are painted like the Palouse: strips where the drill and combine passed, following the contours around the hills, each field a little riper or greener than the next and some lying fallow as tilled brown soil with furrows and clods, green in spring, gold in summer and pale stubble after harvest (see `docs/decisions/0063-wheat-fields.md`).
  Past the map's edge the countryside rolls away in soft wheat hills, made up from a seeded pattern because the lidar survey stops at the edge; they grow out of the edge's own ground, the roads that run out there follow them, and far away they sink under the haze (see `docs/decisions/0071-rolling-countryside.md`).
  The river, creeks and ponds are painted with brush strokes along the flow and dabs of sky, and the willow brush on their banks grows in rounded clumps, lit on top and cool underneath (see `docs/decisions/0016-painted-water-and-bank-brush.md`).
  The streets are painted asphalt, with their real markings from OpenStreetMap: double yellow centre lines and lane lines on the main roads, turning lanes, crosswalks and stop lines (see `docs/decisions/0015-painted-streets.md`).
  Each painted street's lines were checked against aerial photos: white fog lines along the highways and country roads, bike lane lines on Bishop Boulevard, Grimes Way and Cougar Way, a dashed yellow line on the quieter collectors and no lines at all where the real street has none (see `docs/decisions/0038-surveyed-road-paint.md`).
  The complexes' unlabelled buildings are built the same way, their carports are open metal roofs on posts, and the self-storage yards are rows of roll-up doors (see `docs/decisions/0017-complex-outbuildings.md`).
  WSU's farms have white steel barns and rows of glass greenhouses, sheds and garages are little steel sheds, and houses out in the country are storybook houses too (see `docs/decisions/0018-farm-buildings-and-greenhouses.md`).
  The grandstand at Bailey-Brayton Field curves round home plate in rows of crimson and grey seats, with a press box and a shade roof over the middle (see `docs/decisions/0027-bailey-brayton-grandstand.md`).
  Shops, offices, schools, the hospital and the dormitories without a hand-made model have flat roofs behind a painted cornice, rows of windows, and shop windows under an awning on the street side (see `docs/decisions/0019-storybook-shops-and-offices.md`).
  Each shop with a name has a painted name board over its awning, lettered in raised, slightly tipsy letters that glow warm after dark, one board for each shop in a row; and a shop faces the street of its address, or its parking lot where it was checked by eye (see `docs/decisions/0024-shop-signs.md`).
  The hundred or so buildings OpenStreetMap leaves unlabelled were checked by eye and built as what they really are: country houses, townhouse rows, barns, sheds, small shops and offices, and the round water tank (see `docs/decisions/0021-surveyed-unlabelled-buildings.md`).
  The trees sway in Pullman's real wind, reported by the weather station at the Pullman–Moscow airport, and stand still when the device asks for reduced motion (see `docs/decisions/0020-trees-sway-in-real-wind.md`).
  In winter the maples, poplars and cottonwoods are bare: real branches, shaped for each kind, growing out of the trunk in one piece and in its bark colour, with snow along their tops when it snows, that cast lacy shadows close up and fade into a purple-grey haze far off (see `docs/decisions/0129-bare-branches-in-winter.md`, `docs/decisions/0131-joined-bare-trees.md` and `docs/decisions/0132-cohesive-bare-trees.md`).
  In winter the spruces and ponderosa pines turn a deeper, cooler green, and when it snows the snow settles on top of each tier of boughs, thinning out to green tips, with dark undersides (see `docs/decisions/0133-winter-evergreens.md`).
  In winter the grass goes dormant, a patchy mix of straw, olive and surviving green, and snowy ground lies in soft drifts with blue hollows, wind ripples and sparkles up close (see `docs/decisions/0134-winter-ground.md`).
  In winter the streets are salted, paler with salt streaks and grit in the gutters; when it snows they are ploughed, with wet tyre tracks, slush between and snow banked along the edges, and the sidewalks are shovelled clear in stretches instead of one flat white (see `docs/decisions/0135-winter-streets.md`).
  Main Street's north sidewalk is lined with the young trees planted when downtown was rebuilt in 2024, each in a square iron grate, placed by hand where an aerial photo shows them (see `docs/decisions/0035-downtown-street-trees.md`).
  Downtown Main's sidewalks run from the curb to the shopfronts in pale concrete scored into squares, with a band of red brick along the curb and brick stripes across to the shops, as since the 2024 rebuild (see `docs/decisions/0037-downtown-sidewalks.md`).
  The streets crossing Main (Grand Avenue, Kamiaken Street and Pine Street) have plain concrete sidewalks of the same pale scored squares for a block each way, from the curb to the shopfronts (see `docs/decisions/0045-side-street-sidewalks.md`).
  At its corners with Kamiaken Street, Pine Street and Grand Avenue, the curb juts out across the parking lane in bulb-outs: red brick inside a concrete curb, a planting bed of low shrubs, and white stripes painted on the street beside them (see `docs/decisions/0039-downtown-bulb-outs.md`).
  Along both sidewalks, dark benches with black iron ends and wooden slats stand with their backs to the shopfronts, facing the street (see `docs/decisions/0040-downtown-benches.md`).
  Pine Street Plaza is paved in light concrete from Main to the creek, and a band of the same concrete runs right across Main where the plaza meets Pine Street (see `docs/decisions/0041-pine-street-plaza.md`).
  South of Main just east of Grand Avenue, the plaza out to the end of High Street is paved in the same light concrete, its squares laid on the diagonal (see `docs/decisions/0046-high-street-plaza.md`).
  East of Pine, a long planted strip runs out in the north parking lane with stripes at its nose, and raised beds of shrubs line the south curb (see `docs/decisions/0042-planting-strips.md`).
  Beside every other bench, a pair of black hoop bike racks stands out from the shop wall, most with a bike locked to them (see `docs/decisions/0043-bike-racks.md`).
  Between them, on both sidewalks, stand downtown's black lamp posts: a fluted foot, a frosted globe that glows warm at night, a navy "Downtown Pullman" or teal "dine shop enjoy" banner, and two hanging baskets of red, white and pink flowers in summer (see `docs/decisions/0036-downtown-lamp-posts.md`).
  Beside every other lamp post stands a tall black litter bin of upright slats under a domed lid (see `docs/decisions/0044-litter-bins.md`).
  Around town, the sidewalks are concrete slabs behind the curbs and along the mapped sidewalk paths, no longer painted onto the ground (see `docs/decisions/0050-neighbourhood-sidewalks.md`).
  The paths and trails (the Bill Chipman Palouse Trail, Koppel Farm, the Riverwalk, the campus walks and the park paths) are crisp strips laid over the ground instead of blurry pale bands: speckled grey asphalt, pale concrete slabs, gravel or brown dirt, as OpenStreetMap says, with gravel and dirt worn paler down the middle and the grass growing over their ragged edges (see `docs/decisions/0060-trails.md`).
  The sports fields show what they're for, crisp at any distance: soccer and football fields with mown stripes and their white lines, baseball diamonds with a clay infield, green tennis and blue pickleball courts with their lines, lined asphalt basketball courts, sand volleyball courts and a red running track with lanes, as OpenStreetMap says (see `docs/decisions/0061-sports-fields.md`).
  Parking lots are crisp dark asphalt (or gravel or concrete, as OpenStreetMap says) with white space lines along both sides of every aisle, wherever a whole space fits (see `docs/decisions/0062-parking-lots.md`).
  The town's 30 playgrounds, in the parks and school yards, have wood chips inside a low timber edging, with a play tower and slide, a swing set and a mix of climbing frames, see-saws and spring riders, different from the playgrounds nearby, where the lidar survey found their equipment (see `docs/decisions/0049-playgrounds.md` and `docs/decisions/0057-more-playground-pieces.md`).
  The town's seven outdoor swimming pools sit level in pale concrete decks, ringed by a stone edge, their turquoise water rippling with light and the two lap pools at the park lined with lanes. Outside summer they wear dark green-grey covers, which snow settles on (see `docs/decisions/0065-swimming-pools.md`).
  The town's four mapped fountains stand in stone basins, a jet rising from a bowl on a pedestal and spilling over into the pool below; in winter the water's off and the basins stand empty (see `docs/decisions/0077-fountains.md`).
  The picnic tables OpenStreetMap maps stand where they are, wooden ones with their benches joined on and a green metal one, lined up with the nearest path, and its two fire pits are rings of stones round ash and charred logs (see `docs/decisions/0078-picnic-tables-and-fire-pits.md`).
  The two mapped dog runs have packed-dirt ground, a low chain-link fence with a gate on the side nearest a path, and a green bag station inside; the 14 benches mapped around town face the nearest path, backless where the map says so (see `docs/decisions/0080-dog-parks-and-benches.md`).
  All the water mirrors the sky: looking across the river, creeks, ponds and pools you see the sky's colour in them (pink at dusk, grey under cloud, dark at night), broken up by soft ripples that drift downstream, with sparkles where they catch the sun (see `docs/decisions/0066-water-mirrors-the-sky.md`).
  The town's 80 fire hydrants stand where OpenStreetMap maps them, yellow (as the mapped ones are), and so do its post boxes: the Postal Service's blue ones and a FedEx and a UPS drop box, each stepped clear of the street and facing it, and solid in drive mode (see `docs/decisions/0067-fire-hydrants-and-post-boxes.md`).
  A red stop sign stands at each stop line OpenStreetMap maps, on the right of the lane into the junction and facing the traffic, with green street-name blades crossed on top of its post naming the two streets (see `docs/decisions/0072-stop-signs.md`).
  The old railway branch lines still in the ground run through town as they do: a bed of ballast and weathered sleepers with weeds coming through, two rusty rails, and the rails running across the streets they cross (see `docs/decisions/0073-old-railway-track.md`).
  The dead-end courts end in a round bulb of asphalt where OpenStreetMap marks a turning circle, with the curb and sidewalk carrying on round it, and the mini roundabouts have a small raised concrete island in the middle (see `docs/decisions/0074-turning-circles.md`).
  Across town, mostly on campus, rows of the same black hoops stand where OpenStreetMap maps a bike rack, two bikes to a hoop as many as it says the rack takes, along the nearest wall or path, with bikes locked to some (see `docs/decisions/0075-bike-racks-across-town.md`).
  The outdoor steps OpenStreetMap maps, most of them on campus's hillsides, are flights of pale concrete stairs stepping up the ground 16 cm at a time, with landings where it levels off, and dark metal handrails on both sides where OpenStreetMap says they have them (see `docs/decisions/0076-outdoor-stairs.md`).
  Martin Stadium is built to its true shape from photos: the horseshoe of stands with a cross aisle and tunnel portals, the glass press box under a white canopy lined with floodlights, the grey tower with the Cougar head, the video board over the east end, and a crimson-and-green field with its yard lines, end zones and WSU's Cougar head at midfield, in WSU's own colours (see `docs/decisions/0081-martin-stadium-remade.md`).
  Valhalla Bar & Grill, on NE Colorado Street at C Street, is matched to street-level notes: two storeys of white board-and-batten with a red-brown brick east end and a tall metal exhaust duct, glass garage doors under a deep grey-tan fascia band with dark red stripes, VALHALLA on a cream panel with BAR & GRILL beneath, a balcony with a ring-decorated black railing, and a mesh-fenced patio with bar stools and a COCKTAILS panel (decision 0150).
  Beasley Coliseum is built to its true shape from photos too: the long eight-sided hall with its tall band of brown metal panels over a pale concrete base, glass doors onto the stepped south plaza and at the footbridge, the BEASLEY COLISEUM sign by Stadium Way, and on its flat white roof the huge crimson Cougar head and GO COUGS seen from the air (see `docs/decisions/0082-beasley-coliseum-remade.md`).
  Bohler Gym is built to its true height and shape from the lidar survey and old photos: the 1929 brick hall with its stone base, cornice, attic windows and Cougar medallions, the balcony over the south entrance, the low gable roof between dark flat strips, the west wing, and the newer north additions with ribbon windows and a fan-shaped hall behind a curved glass wall (see `docs/decisions/0083-bohler-gym-remade.md`).
  Hollingbery Field House is built to its true height and shape from the lidar survey and photos: the long brick hall under one big gable roof with a strip of skylights along the ridge, brick piers and two tiers of tall narrow windows down both long sides over a pale base, and at each end a brick gable rising above the roof with stone coping, corner piers, a tall group of pointed windows and the doors under a pointed arch (see `docs/decisions/0084-hollingbery-field-house-remade.md`).
  The WSECU building on SE Brelsford Drive, by Bishop Boulevard, is built to its true shape and matched to street-level notes: a long single-storey building in three parts, tan lap siding over a stacked stone base, a flat roof with a plain white edge, paired windows under brown metal awnings, a green WSECU sign facing Brelsford Drive, and the glass entry under a brown metal porch on stone pillars (decision 0146).
  The Football Operations Building is built to its true height and shape from the lidar survey and photos: brick piers and glass along the bottom, cream panels with pairs of windows facing the field, the brick tower at the north-east corner with WSU's white Cougar head, tall brick piers and grey panels under a deep roof cap on the west side, the glass north front with its canopy, and the tall dark grey strip along the roof (see `docs/decisions/0085-football-operations-building-remade.md`).
  The Compton Union Building (the CUB) is built to its true shape and heights from the lidar survey and photos: it steps down the hill from two floors on Terrell Mall to five over the practice fields, in orange-red brick with long ribbon windows, with the cream stone Terrell Mall front and entrances, the cream east block, sunshades and a plant room and mast on its tall block, and the glass bridge to its stair tower (see `docs/decisions/0086-compton-union-building-remade.md`).
  Bryan Hall is built to its true shape and height from the lidar survey and photos: red-orange brick with groups of tall white-framed windows between brick piers, square-headed below and round-headed above, a low green-grey hipped roof on cream brackets, the clock tower in the middle of the west side with a white clock on each face (lit at night), its cream cornice and corner balls, and the gabled cream canopies over its doors (see `docs/decisions/0087-bryan-hall-remade.md`).
  The building on South Grand Avenue that holds Thai Ginger Restaurant & Bar is built to its true shape: warm tan stucco walls with a terracotta band round pale flat roofs, a lower wing in its northern corner, THAI GINGER in big gold letters on a red board facing Grand Avenue, lit at night, and glass doors under red awnings on both long sides (decision 0151).
  Holland Library is built to its true shape and height from the lidar survey and photos: bands of wide windows between cream piers along its long sides, brick ends and a deep brick band along the top, the brick blocks and raised strips on its roof, and the low granite entrance with its glass doors along the south side (see `docs/decisions/0088-holland-library-remade.md`).
  Sunshine North Laundromat on North Grand Avenue is built to its true shape and matched to street-level notes: a long, low building with red-brown brick ends, six tall panes and a glass door along its front under a pale grey panel band, SUNSHINE NORTH, LAUNDROMAT and OPEN 24 HRS in black letters on the glass, a shallow gable roof with deep eaves, a maroon fascia and red beam ends, and concrete planters along the front walk; it's open 24 hours, so every window glows at night (decision 0138).
  Murrow Hall is built to its true shape and height from the lidar survey and photos: the 1898 brick hall with a round tower at each end of its east front under cone roofs, tall white-framed windows over a raised basement, grey stone bands and a deep white cornice, a low grey hipped roof, the centre block with round-headed windows and steps up to its doors, the wing to Jackson Hall and the glass greenhouse against its south end (decision 0089).
  Thompson Hall, the campus's oldest building, is built to its true shape and height from the lidar survey and photos: orange-red brick on a grey stone basement, three steep stone-capped gables on its west front between a round turret with a tall spire and a shorter one under a low cap, a steep grey hipped roof with tall chimneys, and the east block with its arched doorway up a flight of steps (decision 0090).
  Stevens Hall, WSU's oldest residence hall, is built to its true shape and height from the lidar survey and photos: three blocks in a row with dark red brick lower floors, grey shingles on the top floor and in its many steep gables, white-framed windows, steep grey roofs, a long two-storey porch on stone piers along its west side, a stone arcade at its south-west corner and a white portico on its north front (decision 0091).
  Troy Hall is built to its true shape and height from the lidar survey and photos: its old U of red-brown brick walls on a cream stone basement, with a cream band, cornice and a parapet that rises in low curves, tall white-framed windows between brick piers, the 2017 glass wing in a grey frame on its north side, and the big grey louvered housing on its flat roof (decision 0092).
  The Kimbrough Music Building is built to its true shape and heights from the lidar survey and photos: a low brick west wing whose roofs step up with the ground, with the building's name in dark letters, a tall concert hall block with a cream top band, a big cream drum beside the front door, a grey canopy hung from a mast over the entrance, and a saw-toothed north block (decision 0093).
  Schweitzer Engineering Hall, opened in 2026, is built to its true shape from WSU's photos: two storeys of red-orange brick with tall windows over dark grey panels, a two-storey box of tinted glass at its north-east corner over the glass front door, and the hall's name in white letters (decision 0094).
  The PACCAR Environmental Technology Building is built to its true shape and height from the lidar survey and photos: a five-storey laboratory block of dark red brick with tall strip windows, white panels between the floors, a big window wall facing Grimes Way, a white penthouse and two exhaust stacks; a glass box over the front door on wooden posts, with a wooden ceiling lit by small lamps; a tall white metal wing with a glass room hung out over its corner; a white box with tall narrow windows; and a long low wing running south into the grassy bank (decision 0095).
  The Spark: Academic Innovation Hub is built to its true shape and height from the lidar survey and photos: dark red brick blocks with tall window bays running up through the floors, glass boxes standing out from the walls, a glass lobby at its south-east corner under a deep dark canopy lit from below, and a raised brick box with a band of high windows on its roof (decision 0096).
  The shop building on South Grand Avenue that holds Papa Murphy's and Shin's Asian Market is built to its true shape: cream walls over a red-brown brick foot under a sloping dark teal metal mansard and a white flat roof with its units, two shop fronts with big windows and glass doors on the parking lot, PAPA MURPHY'S on a red board and SHIN'S ASIAN MARKET on a green one over each front and again over Grand Avenue, lit at night, more windows and doors for the market at the south end, and walks along the fronts (decision 0145).
  The Elson S. Floyd Cultural Center is built to its true shape from its outline, the lidar survey and photos: two rounded halls under one swelling copper-coloured roof with long rounded humps along its crest, glued-wood beams fanning out past its wavy eaves, a curved wall of glass facing the street on a dark stone base, dark stacked stone elsewhere, a tall drum of rusted steel panels by a terrace with a fire bowl, and the curved stone wall by the street with WASHINGTON STATE UNIVERSITY and the Cougar shield, lit at night (decision 0097).
  Terrell Library, which lies almost wholly under the ground, is built to its true shape and heights from the lidar survey and photos: a raised plaza on its roof with lawns crossed by paths, the glass cone skylight with its white cap in a paved circle, planters and white lamp posts, the curved wall of dark granite along Glenn Terrell Mall with the glass entrance at its foot and TERRELL LIBRARY in silver letters, lanterns on granite blocks, and tall brick walls where the hill falls away to Martin Stadium (decision 0098).
  Smith Gym is built to its true shape and heights from the lidar survey and photos: the tall brick hall under a long grey-green roof with a band of windows along each side, flat-roofed brick wings on either side, the big south gable with its frieze of little stepped brick arches and a stone diamond, a stone band round the building, white-framed windows, the stone entrance bay with WOMEN'S HEALTH AND PHYSICAL EDUCATION on the sign over the doors and a lamp either side, and the bridge to the doors with its concrete rails (decision 0099).
  The Jordan Schnitzer Museum of Art is built to its true shape and heights from the lidar survey and photos: the gallery, a tall box clad in shiny red and orange glass panels that floats on a dark glass ground floor set back under it, and the lower entrance block clad in dark grey panels, with glass garage-style doors on the plaza, a pale grey frame round the front doors and JORDAN SCHNITZER MUSEUM OF ART | WSU in dark letters standing on its roof edge (decision 0100).
  The Brelsford WSU Visitor Center is built to its true shape and heights from the lidar survey and photos: a low crimson block and a glass hall under one wide roof that slopes gently down to the east, with a tan top, a thin pale edge and a warm wood ceiling on wood posts, and the giant grey WSU letters standing on their paved pad off its west corner (decision 0101).
  The building on South Grand Avenue that holds Old European, the breakfast restaurant, is built to its true shape: cream walls over a stone foot under a sloping red mansard along the sides facing Grand Avenue and the parking lot, a white flat roof, windows along both front sides, the front door on the parking side, and OLD EUROPEAN on boards facing the street and the lot, lit at night (decision 0152).
  Elmina White Honors Hall is built to its true shape and heights from the lidar survey and photos: a cross of red-brick Georgian wings, the tall ones under dark slate roofs with rows of white dormers, the lower west wing under a steep pediment with a white cornice and an arched window, white sash windows over round-headed windows with white fans, two brick chimneys, a louvred lantern where the roofs cross and WSU's crimson ELMINA WHITE HONORS HALL sign by the walk (decision 0102).
  Northside Residence Hall is built to its true shape and heights from the lidar survey and photos: five storeys of dark red-brown brick in a U round a raised courtyard deck with planting beds, columns of windows on light grey panels, a dark metal top floor, two-storey glass lounges at its corners, balconies along its south-east front, the lower Northside Commons at its south tip with a glass ground floor behind concrete columns, and the Northside Commons sign wall by the road (decision 0103).
  The DQ Grill & Chill on South Grand Avenue is built to its true shape: beige walls over a brown stone foot, the kitchen at its north end and a taller dining room with big windows and a red band at its south end, a corner tower with DQ on red boards and GRILL & CHILL over the front (lit after dark), the drive-thru window under a red canopy with a lit menu board by the lane, and a patio with red umbrellas (decision 0143).
  Hulbert Hall is built to its true shape and height from the lidar survey and photos: a six-storey block of brown precast concrete with deep bands round every floor and long ribbons of windows between them, its ground floor set back behind square columns on the south and west sides, a tall plant room on its flat roof, broad steps up beside its west side and the crimson HULBERT HALL sign by its south door (decision 0104).
  Cleveland Hall is built to its true shape and height from the lidar survey and photos: a long cream concrete hall under a deep pale green metal fascia with a warm orange edge, the top floor's windows tucked in under it, deep sun-shade frames with orange rails across the east half of its south front, a tall glass bay with white mullions in its middle, a glass ground floor under a broad canopy, a rounded green plant room on the roof, a low wing to the east and a wing to the north (decision 0105).
  The building that holds Minh's Restaurant on Stadium Way is built to its true shape and matched to street-level notes: a row of shops in cream block with maroon trim, whose floors step down the slope of its parking lot; Minh's at the corner with its white MINH'S RESTAURANT & CAFE board on a canopy of maroon posts, a rounded red awning over the corner window, a black banner in its window and a dark red billboard on the white upper storey, lit at night (decision 0141).
  Goertzen Hall, home of the Murrow College, is built to its true shape and height from the lidar survey and photos: orange-red brick on a pale concrete foot with a cast-stone band and rows of dark-framed windows, three floors of glass between brick piers on its west front beside a brick corner with a tall slot of glass, a glass entrance in the court on its high east side, and three low skylight ridges along its flat roof (decision 0108).
  Heald Hall is built to its true shape and height from the lidar survey and photos: a tall block of tan panels between white fins that rise from the ground to just above its roof, a dark green window in every panel on every floor stepping from side to side up the walls, red brick round the bottom floor where the ground falls away to the west, and a plant room on its flat roof (decision 0106).
  The three Stephenson towers, North, South and East, are built to their true shape and height from the lidar survey and photos: square orange-red brick towers about 36 m tall, with deep brick piers running up every wall and standing above the roof like a crown, a column of windows with grey panels under them between each pair of piers, a grey band over the ground floor with its doors and lamps, and a plant room on each flat roof (decision 0107).
  Orton Hall, the residence tower of 1964, is built to its true shape and height from the lidar survey and photos: a long white slab with a white fin between every column of windows from the ground to the roof, a window over a sloping cream panel on every floor, plain white end walls, a dark column of brown panels up the stack on its west front over the entrance and its ORTON HALL canopy, a stair tower at its south end and a two-tier plant room on its roof (decision 0110).
  WSU Health & Wellness Services, home of Cougar Health Services, is built to its true shape and height from the lidar survey and photos: red brick walls with brick piers between the columns of windows, its two entrances on the east side, each under a grey canopy with a WSU crimson column (NORTH over its doors and SOUTH over the drive, both named in crimson block letters), the lower block on its west side with a small entrance, the low wing to the north-east and the white plant room on its flat roof (decision 0111).
  The Domino's on Northeast Monroe Street is matched to street-level notes: a wedge-shaped shop of grey-taupe concrete block under a green standing-seam metal hip roof with dark green snow guards and a white gutter, DOMINO'S in white on a navy panel over the glass door on Monroe, narrow dark-framed windows, a red NOW HIRING message board at the back corner and lamps at the corners (decision 0153).
  The Fine Arts Center, WSU's concrete arts building of the 1970s, is built to its true shape and height from the lidar survey and photos, set into its hill: board-formed concrete walls with bands of windows under deep concrete hoods, narrow dark red brick bays between concrete piers, concrete stair towers rising above the roof, a taller box over the middle and a raised block at the west end, north-light skylights over the studios, two low wings round open courts on the south side, one of them the old museum's entrance with MUSEUM OF ART and WSU over its glass, the FINE ARTS CENTER sign wall by the walk and the north entrance from the plaza at the top of the hill (decision 0112).
  The Plant Biosciences Building (WSU's 2020 Plant Sciences Building) is built to its true shape and height from the lidar survey and photos: a long four-storey lab in brown-red brick with tall windows in pairs between shallow piers, a brick box at its west end with big windows in threes and dark blue fins across its glass west face, held up over a glass lobby, a glass stair tower beside it, and a lower wing on its north-east side with a plant room and white exhaust stacks on the roof (decision 0109).
  Daggy Hall, home of WSU's theatre and dance, is built to its true shape and heights from the lidar survey, the aerial view and photos: a cluster of orange-red brick blocks stepping up the hillside round the tall, flat-topped stage tower of its theatre, under low hipped and lean-to roofs of dark grey shingles on deep eaves with wooden soffits and rafter ends, with a cream concrete band round the blocks two floors under the eaves, cream concrete piers and tall slots of glass below it, rows of plain dark windows above it, and glass doors on the east and west.
  Wilson-Short Hall is built to its true shape and height from the lidar survey, the aerial view and photos: a U-shaped hall of four floors of red brick over a cream stone base, with tall white-framed sash windows in even rows, a cream band over the ground floor and a cream cornice and parapet round its flat roof, and in its south courtyard broad steps between low brick walls up to a cream porch on four round columns, as in the photo (decision 0117).
  The Paul G. Allen Center for Global Animal Health is built to its true shape and height from the lidar survey and photos: tall blocks of orange-red brick with narrow full-height slits of glass, the main laboratory wing set at an angle and rising to about 24 m, a four-floor brick front block on the north with a glass bay over its entrance and a dark canopy carrying the centre's full name, a glass link where the two meet, the animal disease laboratory's glass box over a set-back glass lobby facing Olympia Avenue, a low brick wing with a grey-panelled upper part, white exhaust stacks and a plant room on the roof, and a crimson ALLEN CENTER sign by the north walk (decision 0115).
  The WSU Public Safety Building, home of the WSU Police, is built to its true shape and height from the lidar survey and photos: red brick walls on a concrete base under a band of grey metal siding, three sloping metal roofs with deep eaves lined in orange wood, a high glass clerestory where the middle roof steps up over the south roof, the lobby's tall glass wall between concrete piers under glulam beams, the PUBLIC SAFETY BUILDING sign on the brick, the radio mast on the roof and the flagpole flying the US flag (decision 0113).
  The building on South Grand Avenue that holds Grocery Outlet and Harbor Freight Tools is built to its true shape: a big tan block store under a dark flat roof dotted with units, a covered arcade with square piers and ceiling lights along its west front on the parking lot, two entry towers over it with GROCERY OUTLET on a green-blue board and HARBOR FREIGHT on a red one, lit at night, glass doors on the south side, and loading docks in the low ground along the east side (decision 0144).
  The Chinook Student Center is built to its true shape and height from the lidar survey, the aerial view and photos: a big flat-roofed block set into the hill, clad in crimson metal panels over a brick base where the ground falls away to the east, a curved crimson spine with glass along its sides running across the roof from corner to corner and rising over the front, a glass front on the plaza under a thin white canopy with a steel trellis and low stone walls, a glass entrance at the low east corner, and WSU's Cougar head in white on its crimson wall facing Stadium Way (decision 0116).
  The BellTower Event Venue, the old stone church on SE Spring Street, is built to its true shape and heights from the lidar survey, the aerial view and a photo: brown-grey rough stone on a dark stone base storey where the ground falls away to the west, a square bell tower with arched belfry windows and a crenellated top at the south-west corner, a smaller crenellated tower beside it, the west wing's steep south gable with its rose window, the long nave crossing it with a gable on its south side, a many-sided bay under its own hipped roof, dark grey shingle roofs with stone copings along the gables, white-framed arched windows, tall stone chimneys and a raised terrace with an iron railing along the nave (decision 0120).
  The Pullman Depot Heritage Center, the old Northern Pacific railway depot on North Grand Avenue, is built to its true shape and heights from the lidar survey, the aerial view and a photo: a long, low building of dark red brick that bends with the old line, under steep red metal roofs with white eaves, its tall middle crossed by two gables and topped by tall brick chimneys, with low red canopies on white brackets along both sides, the hipped freight room at the south end, tall white-framed windows and doors on a grey stone base, and a PULLMAN name board on the north wing's gable.
  Webster Hall, WSU's physical sciences tower and the tallest building on campus, is built to its true shape and height from the lidar survey, the aerial view and photos: a pale concrete tower about 60 m tall, with deep piers up every wall, a band in front of every floor and dark glass between them, solid stair shafts with slots of glass at three corners, roof units, and the raised plaza on its east side with two planters, a low wall, two brown-roofed pavilions against the tower and glass doors onto it (decision 0121).
  Todd Hall, home of WSU's Carson College of Business, is built to its true shape from the lidar survey, the aerial view and a photo of its entrance: red brick with pale cast-stone bands and white-framed windows, the five-storey west block and main range with a raised top floor in the middle, the six-storey east block, the wing north of it, the south-east block under a grey metal roof, the low wing along the lawn, and the entrance with CARSON COLLEGE OF BUSINESS on its cast-stone canopy (decision 0123).
  Paradise Creek Brewery's building on SE Riverview Street, home of its Trailside Taproom, is built to its true shape: a long hall under a red-brown metal gable roof with a lower grey annex at its south-east end, cream board walls with green trim, big glass roll-up doors and a glass front door on the street side under a PARADISE CREEK BREWERY board, TRAILSIDE TAPROOM on its north-west gable, both lit at night, and a patio with picnic tables, orange umbrellas, lamp posts and a low fence (decision 0148).
  The Student Recreation Center, WSU's big red-brick gym on the north-east edge of campus, is built to its true shape from the lidar survey, the aerial view and photos: three gyms and the pool hall side by side under grey metal roofs that step up in a saw-tooth, each step a band of glass, the long east wing under the same kind of roof with a flat-roofed strip along its south side, the main entrance under a white canopy and a glass pavilion at its east end, and the flat-roofed west block with a tall glass corner (decision 0122).
  The College Avenue Steam Plant, the old coal-fired heart of campus beside the railway, is built to its true shape from the lidar survey, the aerial view and a photo from the railway crossing: red-brick boiler halls with tall many-paned windows and pale concrete copings, the tall cream-clad boiler house with stepped end walls, the round tile coal silo on its red steel stand, the tall white chimney and the square brick stack, the lower wing to the south-east and the ranges to the north (decision 0124).
  Vogel Plant Sciences is built to its true shape and height from the lidar survey and photos: a long five-storey lab running north and south, with an orange-red brick ground floor, brick piers up three floors with silver panels and tall strips of glass between them, white ledges at each floor, a silver top floor with tall windows all the way round, a louvred screen and a silver plant room on its roof with four big white cone-topped exhaust stacks, a glass stair tower on its south end and a low entrance on its north-east corner (decision 0114).
  The Coug, the bar on NE Colorado Street at B Street, is built to its true shape and matched to street-level notes: a Tudor-style cottage of red-brown brick with cream half-timbered gables under a steep grey roof, a dormer and a chimney, THE COUG on its glass door, and a raised brick patio with iron railings, high-top tables and brick steps. Insomnia Cookies next door is two storeys of brick on a slate-tile base, with INSOMNIA COOKIES in purple, WARM COOKIES in its window and white-framed windows upstairs. Their lettering glows at night (decision 0149).
  The USDA-ARS Plant Bioscience Research Building, opened in October 2026 where Johnson Hall's main wing stood, is on the map though OpenStreetMap doesn't have it yet: its outline comes from WSU's campus map and the aerial view, and it is four floors of brick with rows of windows, a two-storey glass entrance by Vogel and a cream plant room on the roof (decision 0127).
  Carpenter Hall, the 1909 engineering building on the west side of the campus core, is built to its true shape from the lidar survey and WSU's photo: a big C of four storeys with a pale stone ground storey and red brick above, brick piers between bays of paired windows, a stone band and a deep cornice, the low hipped roof behind it, the shaped parapets of the two end pavilions on the west front, the stone entrance up its steps in the middle, and the one-storey block in the courtyard on the east side (decision 0126).
  The Veterinary Teaching Hospital, the College of Veterinary Medicine's animal hospital, is built to its true shape from the lidar survey, the aerial view and photos of its north front and entrance: a long one-storey hospital of red brick on a pale granite base with concrete copings, the two-storey block in its west half, the covered walk along the north front on brick piers with granite feet, the brick sign wall with the veterinary V and VETERINARY TEACHING HOSPITAL, the glass entrance, loading doors and skylights (decision 0125).
  The statues and sculptures OpenStreetMap maps stand facing the nearest path: Cougar Pride stepping down its rock on a granite pedestal by the stadium, The Caring Call's vet, boy and calf in grey-green bronze, and a spiral of bronze fins on a stone plinth for any other sculpture, solid in drive mode (see `docs/decisions/0079-statues-and-sculptures.md`).
  Low stone retaining walls line the back of the sidewalks wherever the ground climbs steeply right behind them, as on College Hill and Pioneer Hill: stacked grey stone under a pale cap, holding the bank, breaking for driveways, front walks and side streets, and solid in drive mode. OpenStreetMap maps only two, so these are estimated from the lidar ground (see `docs/decisions/0070-retaining-walls.md`).
  The gates, bollards, barrier arm, chains and concrete barriers OpenStreetMap marks on roads and paths stand across the way they're on: farm gates stand open against the road's edge, Martin Stadium's iron gates are shut, and all are solid in drive mode (see `docs/decisions/0069-gates-and-bollards.md`).
  The hills are painted in light and shade: slopes facing the painted sun in the south-west warmer, slopes facing away cooler and bluer, crests paler and hollows a deeper green (see `docs/decisions/0068-painted-hills.md`).
  In drive mode the lamp posts, benches and bike racks are solid: the car bumps off them (see `docs/decisions/0047-solid-street-furniture.md`), and the litter bins tip over if it hits them fast enough. The bushes and hedges are real too, found in the same lidar survey: rounded leaf clumps by the houses, along the hedges and in the scrub on the steep banks, with dark green evergreen domes among them; they flower in spring, go red and yellow in autumn and in winter become a fountain of bare stems and twigs (see `docs/decisions/0023-bushes-from-the-lidar-survey.md` and `docs/decisions/0130-bare-bushes-in-winter.md`).
  The buses are storybook buses too, built in code: a little rounder and shorter than the real ones, with big wheels in dark arches, chunky bumpers, a cream roof like a lid and a cream stripe under the windows, in each route's colour, warm on top and cool underneath (see `docs/decisions/0025-storybook-bus-built-in-code.md`).
  The made-up traffic is storybook cars built the same way: a saloon, a hatchback and a pickup, short and round-shouldered like toys, with big wheels in dark arches, chunky bumpers, round headlamps and teal windows, each car its own colour, and the cars you drive in drive mode are built the same way: a yellow taxi with a lit roof sign and checks down its sides, a teal hatchback, a red pickup and a red tractor with big back wheels under curved mudguards (see `docs/decisions/0026-storybook-cars-built-in-code.md`).
  The people out walking are storybook people built the same way, stocky with big hands and feet, in 36 looks: grown-ups and children, six skin tones, eight hairstyles, T-shirts, hoodies, sweaters, jackets, coats and dresses over jeans, shorts or skirts, and some with a cap or beanie, a backpack or bag, a scarf, glasses or a beard. They really walk: their legs swing from the hips, their knees bend as each foot comes through, their arms swing the other way and they bob a little, each one in their own step, with strides as long as the ground they cover so their feet don't slide (see `docs/decisions/0028-storybook-people-built-in-code.md`).
  The bridges are built in code too: road bridges have a chunky cream parapet with a rounded cap and a post about every 3 m, over a deck with a deep shadow under it, and footbridges have plank decks with dark gaps between the planks, on steel beams, behind green railings with a handrail and a middle rail; under them, stone end blocks laid in courses and eight-sided piers that narrow as they rise (see `docs/decisions/0029-storybook-bridges-built-in-code.md`).
  Campus walkways over a street are raised to clear the traffic: the EME sky bridge over Spokane Street, the Gannon/Goldsworthy and French Administration walkways and Beasley Coliseum's wide plaza bridge over Stadium Way. They run level into the building they serve, ease down to the ground or end in concrete steps, and have pale concrete walks behind steel railings, with piers just off the kerbs (see `docs/decisions/0128-campus-footbridge-overpasses.md`).
  The street lights along the town's streets stand on brown wooden poles just behind the curb, each with a grey arm reaching out over the street and a rounded grey lamp head whose lens glows warm at night, and they keep off the houses' front walks (see `docs/decisions/0052-street-light-poles.md`).
  In the neighbourhoods built since 1975, found by checking the streets against the USGS's 1975 aerial photo map, the poles are slim grey metal ones instead (see `docs/decisions/0058-metal-poles-on-newer-streets.md`).
  At the town's 25 signalled junctions (along Grand Avenue, Main Street, Stadium Way, Bishop Boulevard and the rest), a grey metal pole stands on the far corner for each way in, its arm reaching over the lanes with a black signal head facing the oncoming cars. The lights take turns, green, amber and red, and the poles are solid in drive mode (see `docs/decisions/0064-traffic-lights.md`).
  The bus stops are built in code too: a chunky sign with round corners and a white bus on it, on a pole with a round cap, and at the dozen busiest stops a shelter with a gently arched cream roof and a blue band along its front, glass at the back and ends, a wooden bench and a framed route map (see `docs/decisions/0030-storybook-bus-stops-built-in-code.md`).
  The street things you can smash in drive mode are built in code too: white picket fences with a post at each end and pickets a touch uneven, like a hand-built fence, round-topped mailboxes on chunky wooden posts with a red flag, wheelie bins with an overhanging lid, a handle and wheels, street-name signs with a line of lettering on each green blade, and fat traffic cones with two white bands (see `docs/decisions/0031-storybook-street-things-built-in-code.md`).

## Where the data comes from

| What | Source | Licence |
| --- | --- | --- |
| Hills and valleys | USGS 3DEP 1 m lidar elevation, project WA_6County_A24 (flown 2024) | Public domain (US Government) |
| Streets (with their lanes, one-way streets, crosswalks and stop signs), buildings, parks, shops | © OpenStreetMap contributors | ODbL 1.0, credit shown on the map |
| Bus routes, stops and timetable | Pullman Transit's published GTFS feed (GMV Syncromatics) | Public feed; we're confirming terms with the city |
| Live bus positions | Pullman Transit's GTFS Realtime feed (GMV Syncromatics) | As above |
| Weather | National Weather Service observations at the Pullman–Moscow airport (station KPUW), via api.weather.gov | Public domain (US Government) |
| Trees | Found in the USGS 3DEP lidar point cloud, project WA_6County_A24 (flown 2024): each tree where its top was measured, at its measured height and crown width | Public domain (US Government) |
| Main Street's street trees | Placed by hand where an aerial photo (April 2025) shows them, too new for the lidar survey | Our own placement |
| Downtown lamp posts | Spaced evenly along Main's sidewalks, styled from photos of the street; exact spots approximate | Our own placement |
| Which neighbourhoods are newer (for the metal light poles) | Today's streets checked against the USGS 1975 Pullman 1:24,000 orthophotoquad, an aerial photo map | Public domain (US Government) |
| Bushes and hedges | Found in the same lidar point cloud: low plants the laser partly passed through, at their measured height and width | Public domain (US Government) |
| Tree models (maple, poplar, cottonwood, spruce and ponderosa pine; each tree's kind picked from where it stands) | Modelled for this project in Blender in the storybook style, built by `docs/painting/storybook_trees.py` (see `docs/decisions/0014-storybook-trees.md`); source in `assets/trees/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| People (36 looks for the people out walking) | Built in code for this project, in the storybook style (`src/peopleKit.ts`) | Part of this project's code |
| Bus stops (a stop sign, and a glass shelter at the dozen busiest stops) | Built in code for this project, in the storybook style (`src/transit/stopKit.ts`) | Part of this project's code |
| Bus (a generic low-floor city bus, painted in each route's colour; no transit logos) | Built in code for this project, in the storybook style (`src/transit/busModel.ts`) | Part of this project's code |
| Bridge parts (railings, decks, end blocks, piers and steps, laid along every bridge in the map data) | Built in code for this project, in the storybook style (`src/bridgeKit.ts`) | Part of this project's code |
| Lettering on the shop signs | DejaVu Sans Bold (https://dejavu-fonts.github.io/), cut down to the letters signs use in `src/fonts/` | Bitstream Vera Fonts licence (DejaVu changes public domain), notice in `src/fonts/LICENSE-DejaVu.txt` |
| Landmark models (Bryan Hall, Martin Stadium) | Modelled for this project in Blender; sources in `assets/landmarks/`, listed in `assets/LICENSES.csv` | CC0 1.0 |
| WSU's Cougar head, on Martin Stadium's field, tower and boards, Beasley Coliseum's roof and the Chinook Student Center's wall | Washington State University's own logo (https://brand.wsu.edu/), used for now as Chris asked (`docs/decisions/0081-martin-stadium-remade.md`, `docs/decisions/0082-beasley-coliseum-remade.md`, `docs/decisions/0116-chinook-student-center-remade.md`); the lettering is Montserrat and, for GO COUGS on Beasley's roof, Kaushan Script (both SIL Open Font Licence), baked into the pictures | WSU trademark, not covered by this project's licence |
| Drive mode cars (taxi, hatchback, pickup and tractor) | Built in code for this project, in the storybook style (`src/carKit.ts`) | Part of this project's code |
| Drive mode street things (fence, mailbox, wheelie bin, street sign and cone) | Built in code for this project, in the storybook style (`src/drive/streetKit.ts`) | Part of this project's code |
| Traffic cars (a saloon, a hatchback and a pickup, each car painted its own colour) | Built in code for this project, in the storybook style (`src/carKit.ts`) | Part of this project's code |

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
- `pnpm fetch-trees`: trees and bushes, from the same lidar survey's raw laser points (downloads 77 tiles, about 2.6 GB, once into `tools/.cache/lidar-points/`; run it after `fetch-map`, as it leaves out buildings and roads). Add `--picture=x,z,metres` to draw a square of the map as `tools/.cache/trees-check.png` for checking by eye, and `--bush-stats` to print how tall, wide and see-through the bushes are.
- `pnpm fetch-map`: streets, buildings and shops from OpenStreetMap (cached in `tools/.cache/osm/`; delete that folder to get fresh data).
- `pnpm fetch-street-ages`: which neighbourhoods are newer, by checking today's streets against the USGS's 1975 aerial photo map (downloads a 12 MB photo once into `tools/.cache/`; run it after `fetch-map`). Add `--picture` to draw `tools/.cache/street-ages.png` for checking by eye.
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
  ground.ts       Painted ground: fields, parks, river banks, downtown's sidewalks, shoulders, soft shadows
  water.ts        The river, creeks and ponds, the willow brush on their banks and the Riverwalk's boulders
  roads.ts        Streets, painted asphalt (ribbons.ts lays them on the ground, clear of its folds; roadMarkings.ts paints their lines, crosswalks and stop lines, roadPaint.ts says which lines each street really has)
  overpasses.ts   Raises footbridges that cross a street, with steps down from high ends (see docs/decisions/0128-campus-footbridge-overpasses.md)
  bridgeKit.ts    The storybook bridge parts (railings, decks, end blocks, piers and steps), built in code (see docs/decisions/0029-storybook-bridges-built-in-code.md)
  bridgeApproaches.ts  Builds the ground back up at each end of a bridge, so streets run level onto it (see docs/decisions/0008-smooth-roads-and-bridge-ends.md)
  curbs.ts        Curbs, and which side of each street has a sidewalk
  walls.ts        Fences, walls, retaining walls and hedges
  lines.ts, extrude.ts   Helpers for things laid along a line (offsets, nearby lookups, swept shapes)
  buildings.ts    Buildings, with pitched roofs on houses
  houseKit.ts     Storybook houses (and apartment buildings) built from their real outlines (Pioneer, Sunnyside, College and Military Hills, West Pullman, north of College Hill and beyond Bishop so far; see docs/decisions/0012-storybook-houses-built-in-code.md)
  frontWalks.ts   The houses' front steps, and their walks out to the street
  driveways.ts    The driveways beside the storybook houses, placed by rule
  garageDoors.ts  The garage doors where a driveway runs up to a house's front wall
  outbuildingKit.ts  Carports, canopies, storage units, barns, sheds, greenhouses and the grandstand built in code from their outlines (see docs/decisions/0017-complex-outbuildings.md, 0018 and 0027)
  shopKit.ts      Shops, offices, schools, the hospital and dormitories built in code from their outlines (see docs/decisions/0019-storybook-shops-and-offices.md)
  shopSigns.ts    The shops' name boards and their raised letters (fonts/ holds the letters, made by tools/make-sign-font.mjs; see docs/decisions/0024-shop-signs.md)
  buildingSurvey.ts  What the buildings OpenStreetMap leaves unlabelled really are, checked by eye (see docs/decisions/0021-surveyed-unlabelled-buildings.md)
  storybook.ts    The painted finish on buildings, trees, traffic and people (see docs/decisions/0010-storybook-look.md)
  landmarks.ts    Which buildings use a hand-made model instead of a block
  landmarkModels.ts  Loads those models after the map appears and adds them to the buildings
  paintedAtlas.ts  Hand-painted landmarks: their pictures in one shared atlas, glass and lamps that glow at night
  paintedSheet.ts  The shared painted sheet: seamless tiles (brick, stone, slate...) any model can repeat
  bushes.ts       Bushes and hedges from the lidar survey, coloured by the seasons
  trees.ts        Trees (treeKinds.ts picks each one's kind, treeModels.ts loads the models, treeDetail.ts draws the full shapes near the camera, treeSway.ts sways them in the wind, bareTrees.ts and bareBranches.ts strip the leafy ones in winter)
  streetTrees.ts  Main Street's young street trees and their grates, placed by hand
  lampPosts.ts    Downtown's lamp posts, with their banners and hanging baskets
  streetLightPoles.ts  The street lights everywhere else: where they stand, and their poles, arms and lamp heads
  streetAges.ts   Which neighbourhoods are newer (built since 1975), for the metal light poles
  litterBins.ts   Downtown Main's litter bins, beside the lamp posts
  downtownSidewalks.ts  Downtown Main's brick-banded concrete sidewalks, curb to shopfront
  neighbourhoodSidewalks.ts  The concrete sidewalks around town, behind the curbs and along the mapped sidewalk paths
  wheatFields.ts  The wheat fields, and the same paint on the countryside past the edge of the map
  trails.ts       The paths and trails that aren't sidewalks: asphalt, concrete, gravel or dirt (tools/trails.mjs reads what each is made of)
  outdoorStairs.ts The outdoor steps built as concrete stairs: each flight's steps from the ground under it, and its handrails
  sportsFields.ts The sports fields, courts and tracks, with their surfaces and lines (tools/sportsFields.mjs reads what kind each is; groundPatch.ts lays them on the ground)
  swimmingPools.ts The outdoor swimming pools: their decks, stone edges and painted water, covered outside summer
  fountains.ts     The fountains: stone basins with a bowl on a pedestal, running water, drained in winter
  dogParksAndBenches.ts The dog runs' gates and bag stations (their fences are drawn by walls.ts), and the benches mapped around town
  waterLight.ts   How all the water catches the light: the mirrored sky, ripples and sun sparkle
  hydrantsAndPostBoxes.ts The fire hydrants and post boxes: where each stands, clear of the street, and their shapes
  picnicTablesAndFirePits.ts The picnic tables and fire pits: where each is, and their shapes
  countryside.ts  The rolling hills past the map's edge, and their height for the roads that run out onto them
  stopSigns.ts    The stop signs: where each stands beside its stop line, its post and octagon, and the street-name blades on top
  railTracks.ts   The old railway track: its ballast bed and sleepers, and its rails, across the streets too
  turningCircles.ts The round bulbs at the dead ends: where each goes and how big, the curb and sidewalk round it, and the mini roundabouts' islands
  retainingWalls.ts The stone retaining walls behind the sidewalks where the ground climbs steeply, estimated from the lidar ground
  gatesAndBollards.ts The gates, bollards and barriers on roads and paths, standing across the way they're on
  paintedHills.ts The hills painted in light and shade, with pale crests and deep green hollows
  parkingLots.ts The parking lots and the space lines along their aisles (tools/parking.mjs reads what each lot is made of)
  trafficLights.ts The traffic lights at the signalled junctions: where each pole stands, its pole, arm and head, and the light cycle
  sideStreetSidewalks.ts  The plain concrete sidewalks along the streets crossing downtown Main
  bulbOuts.ts     Downtown Main's bulb-outs at its corners: brick, a planting bed, and stripes beside them
  benches.ts      Downtown Main's benches, their backs to the shopfronts, facing the street
  bikeRacks.ts    Downtown Main's bike racks beside the benches, the rows of hoops OpenStreetMap maps across town, and the bikes locked to them
  pinePlaza.ts    Pine Street Plaza's paving, and its concrete band across Main
  highStreetPlaza.ts  The paved plaza south of Main by Grand Avenue, out to the end of High Street
  plantingStrips.ts  The planting strips on Main east of Pine: a long bulb-out to the north, raised beds to the south
  publicArt.ts    The statues and sculptures: Cougar Pride, The Caring Call, and stand-ins for the others, each facing the nearest path
  playgrounds.ts  The playgrounds' play towers, swings, climbing frames, see-saws and spring riders, and their timber edging
  places.ts       Shop and restaurant pins
  transit/        Bus routes, stops, live buses, timetable (stopKit.ts builds the storybook stop sign and shelter)
  hud.ts          Status, route buttons, info cards, arrivals list
  picking.ts      What's under the mouse or finger
  plan/           Trip planner
  search.ts, searchBox.ts, placeFilter.ts   Search and the "open now" and category chips
  locate.ts, nearby.ts   "Near me" (location stays on the device)
  share.ts, tour.ts      Share links and the guided tour
  dayNight.ts, sun.ts, sunShadows.ts, seasons.ts, timeControl.ts   Sun, night, seasons and the time slider
  holidays.ts     Holiday decorations by date (December: lights, snowmen and a big tree downtown)
  streetNames.ts  Street name labels
  ambient.ts, details.ts   Made-up cars, people and birds (corners.ts: how the cars and people round corners, and the cars slow and signal for them; drive/dodge.ts: how people jump clear of the car you drive, or get a cartoon bump)
  gatherings.ts, groupLife.ts   Friends out together: circles chatting and frisbee pairs
  carKit.ts       The storybook cars (the traffic and the ones you drive), built in code (vehicleKit.ts holds the shapes the cars and the bus share; see docs/decisions/0026-storybook-cars-built-in-code.md)
  peopleKit.ts    The storybook people out walking, built in code, and their walk (see docs/decisions/0028-storybook-people-built-in-code.md)
  keyboardMap.ts  Keyboard controls
  startScreen.ts  The start screen: Live map or Driving game
  myStops.ts      "My stops": saved stops, kept in this browser only
  busAlertWatcher.ts, transit/busAlert.ts   "Tell me when it's close" bus alerts
  weather.ts, weatherEffects.ts   Live weather: reading it, and rain, snow, fog and clouds on the map
  drive/          Drive mode (groundwork for the driving game): car rules, which streets are drivable, the chase camera (streetFurniture.ts: the downtown lamp posts, benches and racks it bumps off; playAndPoles.ts: the street-light poles and play equipment)
worker/         The web server (Cloudflare Worker): serves the site and passes the live bus feeds and weather through
tools/          Scripts that download and prepare the map data
public/data/    The prepared map data
public/models/  Landmark and tree models the map loads (glTF, Meshopt-compressed)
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
   have none, such as tanks and smokestacks. End it in `_lamp` (for example
   `audian_theater_lamp`) for light bulbs and lanterns: they keep their colour by day
   and glow warm at night. End it in `_paint_<tile>` (for example
   `bryan_hall_0_paint_brick`) to paint it with a tile of the shared painted sheet
   (`public/models/painted_sheet.jpg`, decision 0011); its texture positions then
   count tiles and its vertex colours carry the painted light. The scripts in
   `docs/painting/` do this for you.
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
