# 0002: Hand-modelled landmarks

## Context

Every building on the map is a block raised from its OpenStreetMap outline. That reads well for most of the town, but well-known buildings (Bryan Hall's clock tower first) should be recognisable. The settled plan is to model landmarks by hand in Blender, one at a time, without slowing the map on phones or breaking tapping.

## Decision

- Each landmark is a Blender model (`assets/landmarks/*.blend`) exported as Meshopt-compressed glTF (`public/models/landmarks/*.glb`): 1 unit = 1 m, origin at ground level at the outline's centre, a few flat colours, about 5,000 triangles at most.
- `src/landmarks.ts` lists the landmarks by their OpenStreetMap name and position. `buildBuildings` leaves out their blocks. Some names are shared by several buildings ("Building B" in different apartment complexes), so a landmark replaces the building with its name whose outline centre is within 1 m of its position.
- Once the map is showing, `src/landmarkModels.ts` is downloaded. It loads the models, seats each on the lowest ground under its outline, and appends its triangles to the shared buildings mesh as that building, coloured by material.
- Every model file gets a row in `assets/LICENSES.csv`.

## Consequences

- The town stays a single draw call. Tapping and highlighting a landmark need no new code: to `picking.ts` and `hud.ts` it is just another building.
- Bridges come in every length and width, so they are not one model each: `tools/blender/bridges.py` makes six parts (road and footbridge railings, road and plank decks, an end block and a pier; 11 KB), and `src/bridges.ts` repeats and stretches them along each of the 68 bridges in OpenStreetMap, as one mesh. Footbridges get a deck for the first time (paths are painted on the ground). Walkers, traffic, the live buses and their route lines now go over the decks instead of dipping into the creek bed below, since the lidar ground under a bridge is the creek bed.
- The model loader (about 21 KB compressed) and the models load after the first view, so the map doesn't appear any later.
- Models are drawn with the map's own flat shading and lighting, so they match the generated town. Textures and per-material effects aren't available, which suits the model-town style.
- The same way of working now makes the other models too: the drive-mode cars, the street things, the five trees, the live buses and the bus stops. The bus (`tools/blender/bus.py`, 402 triangles, 18 KB) is a generic 35-foot low-floor city bus, the kind Pullman Transit runs, with doors on the kerb side. Its body is painted in each route's colour on the map and it keeps the arrow on its roof. It has no logos or names, to stay clearly unofficial. Until it downloads, or if it can't, the old box bus shows.
- Each bus stop is a sign on a pole (`tools/blender/stops.py`, 34 triangles): a square panel with a white bus on it, still blue, or amber when a service alert names the stop. Nobody publishes which Pullman stops have shelters, so the twelve stops the most buses call at in the timetable (85 or more, mostly on campus and at the Transfer Station) get a glass shelter with a bench (144 triangles). It stands on the kerb side, to the right of the buses' direction of travel and a little behind the sign, open towards the road (`src/transit/shelters.ts`). Both models are 12 KB together; until they download, or if they can't, the old round signs show.
- A landmark only shows if its name and outline in the map data still match. If OpenStreetMap renames it or redraws its outline, the plain block returns until the table is updated.
- Most downtown buildings have no name in OpenStreetMap, so a landmark may leave out its name: it then replaces the unnamed building centred at its x and z. Such a landmark falls back to the plain block if that building is redrawn, just as a named one does.
- The people out walking, and the passengers waiting in drive mode, are five walkers in mid-stride (`tools/blender/people.py`, about 250 triangles each, 28 KB for all five): different skin tones and hair, two with backpacks, one in a beanie. Their tops are painted in each walker's own colour on the map, like the traffic cars' bodies, so 220 walkers still take only five draw calls.
