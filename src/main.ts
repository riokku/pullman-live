import * as THREE from 'three';
import { versioned } from './modelVersions';
import { setSamples } from './softCover';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { toLocal } from './area';
import { buildBuildings } from './buildings';
import { loadJson, type MapData, type MapRoad, type TransitData } from './data';
import { GroundPainter } from './ground';
import { buildDriveways, type Driveway, drivewayPlaces, drivewayStretches, fromSurvey } from './driveways';
import { buildYardGround, buildYardPlants, bushesOffPaving, doorTraced, joinRealWalks, plantsOffDriveways, REAL_YARDS, realDriveways, wallOrDoorAt, withRealPools, yardTraced } from './realYards';
import { buildPlaygrounds, playgroundPieces, playgroundTest } from './playgrounds';
import { buildSwimmingPools, poolTest, poolsOf, setPoolSeason } from './swimmingPools';
import { buildFountains, fountainCircles, fountainsOf, setFountainSeason } from './fountains';
import { buildFrontWalks, frontWalkPlaces, walkStretches } from './frontWalks';
import { lineStretches } from './lines';
import { buildRetainingWalls, clearOfWays, retainingWallRuns, wallCircles } from './retainingWalls';
import { buildGarageDoors, garageCovers, garageDoorPlaces, type GarageDoor } from './garageDoors';
import { PALETTE } from './palette';
import { PlacePins } from './places';
import { type MeasuredRoofs, useMeasuredRoofs } from './houseSurvey';
import { buildRoads } from './roads';
import { roadTopsOf } from './drive/roadTops';
import { buildTrails } from './trails';
import { buildOutdoorStairs } from './outdoorStairs';
import { buildRailTracks } from './railTracks';
import { buildSportsFields } from './sportsFields';
import { buildWheatFields, paintWheat, setWheatSeason } from './wheatFields';
import { buildLotCurbs } from './lotCurbs';
import { buildParkingLots, type SpaceLine, spaceLines } from './parkingLots';
import { SLANTED_ROWS } from './parkingSlants';
import { forgetStreetStrips } from './ribbons';
import { bridgeSpans, buildBridgeLanterns, buildBridges, withRoadBridges } from './bridges';
import { buildBridgePieces, lanternGlass, LANTERN_HEIGHT } from './bridgeKit';
import { bushesOffBridges, hasBalustrade, WALK_KERB, walksOn } from './bridgeWalks';
import { Terrain } from './terrain';
import { levelBridgeApproaches } from './bridgeApproaches';
import { BusLayer } from './transit/buses';
import { plantTrees, reshapeTrees, treeSpots, type TreeData } from './trees';
import { buildTreeGrates, streetTreePlaces, streetTreeSpots } from './streetTrees';
import { buildLampPosts, lampPlaces, ownLamps } from './lampPosts';
import { buildDowntownSidewalks, sidewalkStretches } from './downtownSidewalks';
import { buildSideStreetSidewalks } from './sideStreetSidewalks';
import { buildBulbOuts, bulbOutPlaces } from './bulbOuts';
import { lightBehindCorner, signalBehindCorner, townCorners } from './townCorners';
import { buildSouthBeds, plantingStripPlaces, southBedPlaces } from './plantingStrips';
import { buildPinePlaza } from './pinePlaza';
import { buildHighStreetPlaza } from './highStreetPlaza';
import { benchPlaces, buildBenches } from './benches';
import { buildBikeRacks, hoopPlaces, mappedHoops } from './bikeRacks';
import { binPlaces, buildLitterBins } from './litterBins';
import { treeKind, treeSetting } from './treeKinds';
import { loadTreeModels } from './treeModels';
import { stopsBehindCurbs } from './transit/stopCurbs';
import { buildStopShapes } from './transit/stopKit';
import { loadBusModel } from './transit/busModel';
import { paintWrap } from './transit/busWrap';
import { paintHillsBus } from './transit/busHills';
import { Scenery } from './drive/scenery';
import { placeStreetProps } from './drive/smashables';
import { FurnitureIndex, furnitureCircles } from './drive/streetFurniture';
import { playCircles, poleCircles } from './drive/playAndPoles';
import { Picker } from './picking';
import { Hud, arrivalWords } from './hud';
import { BusFollower } from './follow';
import { PlanLayer } from './plan/planLayer';
import { TripPlanner } from './plan/planner';
import { PlannerUi } from './plan/plannerUi';
import { StreetGraph, WALK_SPEED } from './plan/streets';
import { SearchIndex } from './search';
import { SearchBox } from './searchBox';
import { PlaceFilter } from './placeFilter';
import { Locator } from './locate';
import { NearbyStops, WALK_LIMIT_METRES } from './nearby';
import { walkMinutes } from './transit/catchBus';
import { ShareLinks } from './share';
import { Tour } from './tour';
import { buildStreetLights, DayNight } from './dayNight';
import { DOOR_POOL, FLOOD_POOL, GLOBE_POOL, LampLight, paintLight, STREET_POOL } from './lampLight';
import { inNewerNeighbourhood, type StreetAges } from './streetAges';
import { buildStreetLightPoles, streetLightPlaces, trunksOf } from './streetLightPoles';
import { signalPoles, TrafficLights } from './trafficLights';
import { buildGatesAndBollards, clearOfBarriers } from './gatesAndBollards';
import { buildStopSigns, STOP_SIGN_RADIUS, stopSignSpots } from './stopSigns';
import { lanesOnLots, walkOffLanes } from './lanesOnLots';
import { lanePaving, lotLanes, lotMouths } from './lotLanes';
import { plantCircleIslands } from './circleIslands';
import { bushesOffStreets, treesOffStreets } from './streetTrunks';
import { bulbPlaces, buildMiniIslands, miniRoundabouts } from './turningCircles';
import { artCircles, artSpots, buildPublicArt } from './publicArt';
import { buildPicnicTablesAndFirePits, firePitsOf, picnicCircles, tableSpots } from './picnicTablesAndFirePits';
import { buildHydrantsAndPostBoxes, clearOfStreetThings, HYDRANT_RADIUS, hydrantSpots, POST_BOX_RADIUS, postBoxSpots } from './hydrantsAndPostBoxes';
import { TimeControl } from './timeControl';
import { Seasons, seasonFor } from './seasons';
import { DORMANT, FLOWERS, paintGrass } from './paintedGrass';
import { GrassTufts } from './grassTufts';
import { PavedGround } from './pavedGround';
import { hollowness, paintHills } from './paintedHills';
import { SunShadows } from './sunShadows';
import { buildStreetNames } from './streetNames';
import { AmbientLife } from './ambient';
import { loadPeople } from './peopleKit';
import { clearSpaces, PARKED_LENGTH, PARKED_WIDTH, parkCars, ParkedCars, parkingSpaces } from './parkedCars';
import { carFinish, loadTrafficLooks } from './trafficCars';
import { Birds, DETAIL_TIME } from './details';
import { buildWaterways } from './water';
import { setMirroredBank } from './waterPaint';
import { clearOfCircles, HouseFlowers } from './houseFlowers';
import { HouseTrimLayer } from './houseTrim';
import { buildRailings } from './railings';
import { drawInBlocks } from './buildingBlocks';
import { GroundBlocks } from './groundBlocks';
import { TownTiles } from './townTiles';
import { bushSpots, plantBushes, type BushData } from './bushes';
import { buildCurbs, streetSides } from './curbs';
import { buildCrossingIslands, CROSSING_ISLANDS, inPavedGap } from './crossingIslands';
import { joinStreets } from './streetJoins';
import { buildNeighbourhoodSidewalks, sidewalkLines } from './neighbourhoodSidewalks';
import { buildWalls } from './walls';
import { buildDogParksAndBenches, dogParkAndBenchCircles, dogRuns, inDogPark, parkBenchSpots } from './dogParksAndBenches';
import { pullmanNow } from './transit/schedule';
import { KeyboardMap, MAP_KEYS } from './keyboardMap';
import { WeatherEffects } from './weatherEffects';
import { updateTreeWind } from './treeSway';
import { ChimneySmoke, smokingShare } from './chimneySmoke';
import { fixBuildings } from './buildingFixes';
import { fillSurveyedTags } from './buildingSurvey';
import { buildCampusGrounds, campusCircles, campusGlobes, campusTrees, campusWalks, plantCampus } from './campusGrounds';
import { buildCampusPaving, onCampusPaving, pathsOffPaving } from './campusPaving';
import { addSiteFixes, buildSiteFixes, bushesOffSpaces, campusPlaces, dropFalseTrees, lawnPaint, markEvergreens, plantedIslands, siteAisles, siteCurbLines, SITE_FIXES, siteIslands, treesOffNewRoofs, treesOntoIslands } from './siteFixes';
import { buildBedGrass, plantLotBeds } from './lotBeds';
import { buildParks, clearOfParks, fixParks, levelPonds, parkCircles, parkFloodlights, PARKS, realPieces, trunkClearOfParks } from './parks';
import { busRouteFrom, onBusRoute } from './drive/busRun';
import { DriveMode } from './drive/driveMode';
import { surfaceFor } from './drive/roadSurface';
import { BusAlertWatcher } from './busAlertWatcher';
import { paintIcons } from './icons';
import { RoadIndex } from './drive/roads';
import { BuildingIndex, vehicleCircles } from './drive/obstacles';
import type { VehicleCircle } from './drive/traffic';
import { passengerSpots } from './drive/places';
import { HolidayDecorations, holidayPreview } from './holidays';
import { connectedPads, PadReader } from './drive/gamepad';
import type { FightMode } from './invasion/fightMode';
import { modeForLink, StartScreen } from './startScreen';
import { comeIn, nextFrame, patience } from './comeIn';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/** Phones and tablets get a lighter scene so it stays smooth. */
const isTouchDevice = matchMedia('(pointer: coarse)').matches;
const QUALITY = isTouchDevice
  ? { terrainEvery: 3, texture: 2048, trees: 8000, foliage: 0.5, grass: { reach: 18, across: 20 }, houseTrim: { reach: 80, boards: 9000 }, flowers: { plants: 2500, slices: 1200 }, parkPlants: 0.5, brush: 3000, bushes: 10000, lampMap: 1024, parkedCars: { share: 0.5, close: 30, simple: 110 }, pixelRatio: 1.5, sunShadows: false }
  : { terrainEvery: 2, texture: 4096, trees: 30000, foliage: 1, grass: { reach: 34, across: 24 }, houseTrim: { reach: 110, boards: 16000 }, flowers: { plants: 6000, slices: 3000 }, parkPlants: 1, brush: 14000, bushes: 60000, lampMap: 2048, parkedCars: { share: 1, close: 50, simple: 200 }, pixelRatio: 2, sunShadows: true };

THREE.DefaultLoadingManager.setURLModifier((url) => versioned(url));

// The start screen: shown first (what is loading, then the two ways in), and again whenever someone leaves the map or the game.
const startScreen = new StartScreen(document.getElementById('loading')!);

async function start(): Promise<void> {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  setSamples(renderer.getContext().getParameter(renderer.getContext().SAMPLES) as number);
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY.pixelRatio));
  renderer.setSize(innerWidth, innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.Fog(PALETTE.fog, 1500, 8500);
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 2, 12000);

  const hemisphere = new THREE.HemisphereLight('#c4d6ff', '#a08f5e', 1.7);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight('#ffe3b3', 2.1);
  sun.position.set(-0.45, 1, 0.55).multiplyScalar(1000); // from the south-west, matching the painted shadows
  scene.add(sun);

  startScreen.say('Loading the hills…', 0.02);
  const [terrain, map, transit, treeData, bushData, streetAges, houseRoofs] = await Promise.all([
    Terrain.load(QUALITY.terrainEvery),
    loadJson<MapData>('data/map.json'),
    loadJson<TransitData>('data/transit.json'),
    loadJson<TreeData>('data/trees.json'),
    loadJson<BushData>('data/bushes.json'),
    loadJson<StreetAges>('data/street-ages.json'),
    loadJson<MeasuredRoofs>('data/house-roofs.json'),
  ]);
  useMeasuredRoofs(houseRoofs);
  // Put the buildings that were measured right, before anything reads their outlines.
  fixBuildings(map.buildings);
  // What else has to be downloaded comes in while the town is built.
  const landmarksComing = import('./landmarkModels').then(async (kit) => ({ kit, models: await kit.loadLandmarkModels(map.buildings) }));
  const treesComing = loadTreeModels();
  for (const coming of [landmarksComing, treesComing, loadPeople(), ...(location.hash === '#invasion' ? [import('./invasion/rig').then((rig) => rig.loadCast())] : [])]) coming.catch(() => { /* Dealt with where it's used. */ });
  // Fill in what the unlabelled buildings really are, before anything reads their tags.
  fillSurveyedTags(map.buildings);
  // The parks' walks, ponds and playgrounds put right after current photos.
  fixParks(map);
  // The paved forecourts and lots round the shops that the map leaves out, traced by hand.
  addSiteFixes(map);
  // The surveyed trees that would stand among the parked cars go onto the planted island beside them.
  dropFalseTrees(treeData.trees);
  markEvergreens(treeData.trees);
  treesOntoIslands(treeData.trees, map);
  treesOffNewRoofs(treeData.trees);
  treesOffNewRoofs(bushData.bushes);
  const sides = streetSides(map);
  // The round bulbs at the ends of the dead-end streets OpenStreetMap marks with a turning circle.
  const bulbs = bulbPlaces(map, sides);
  // The driveways traced from photos: the survey's trees and bushes stand beside them.
  const tracedDriveways = realDriveways(REAL_YARDS, map.buildings, map.roads, bulbs);
  const wallOrDoor = wallOrDoorAt(map.buildings, REAL_YARDS, map.roads);
  plantCircleIslands(treeData.trees, bushData.bushes);
  treesOffStreets(treeData.trees, map, sides, bulbs, plantedIslands());
  bushesOffStreets(bushData.bushes, map, sides, bulbs, plantedIslands());
  plantsOffDriveways(treeData.trees, tracedDriveways, wallOrDoor);
  plantsOffDriveways(bushData.bushes, tracedDriveways, wallOrDoor, true);
  bushesOffPaving(bushData.bushes, REAL_YARDS);
  bushesOffSpaces(bushData.bushes, map);
  bushesOffBridges(bushData.bushes, map.roads);
  // The trees on the campus's malls stand where the photos show them, and nothing grows on bare paving.
  const campus = campusPlaces();
  plantCampus(campus, treeData.trees, bushData.bushes, siteIslands());
  // Low shrubs and clumps of grass in the lots' bark beds, where the photos show them.
  const bedGrass = plantLotBeds(SITE_FIXES, bushData, treeData.trees);

  // Build the streets' embankments back up at each end of every bridge, before anything is placed on the ground.
  levelBridgeApproaches(map.roads, terrain);
  levelPonds(map, terrain);

  startScreen.say('Laying out streets and parks…', 0.1);
  await nextFrame();
  const ground = new GroundPainter(terrain, Math.min(QUALITY.texture, renderer.capabilities.maxTextureSize), QUALITY.sunShadows);
  ground.paint(map, sides);

  startScreen.say('Planting trees…', 0.12);
  await nextFrame();
  const setting = treeSetting(map, terrain);
  const groundAt = (x: number, z: number) => terrain.heightAt(x, z);
  // Downtown's young street trees, too new for the survey, planted with the rest: maples, in their grates.
  const streetTrees = streetTreePlaces(map.roads);
  const planted = new Set(streetTreeSpots(streetTrees, groundAt));
  const surveyed = treeSpots(treeData, groundAt).filter((t) => trunkClearOfParks(t.x, t.z));
  const onPlantedIsland = plantedIslands();
  const onCampusMall = campusTrees(campus);
  const alwaysKept = new Set([...planted, ...surveyed.filter((t) => t.spruce || onPlantedIsland(t.x, t.z) || onCampusMall.has(`${t.x},${t.z}`))]);
  const forest = plantTrees([...surveyed, ...planted], (t) => (planted.has(t) ? 'maple' : treeKind(t, setting, t.shade)), ground, QUALITY.trees, alwaysKept);
  scene.add(forest.group, buildTreeGrates(streetTrees, groundAt));
  // Downtown's lamp posts, with their banners and hanging baskets, between the street trees.
  const lampSpots = lampPlaces(map.roads, streetTrees);
  const lamps = buildLampPosts(lampSpots, groundAt);
  scene.add(lamps.group);
  // Downtown's dark benches, their backs to the shopfronts, facing the street.
  const benchSpots = benchPlaces(sidewalkStretches(map.roads, map.buildings), streetTrees, lampSpots);
  const benches = buildBenches(benchSpots, groundAt);
  benches.castShadow = benches.receiveShadow = QUALITY.sunShadows;
  scene.add(benches);
  // Black hoop bike racks beside every other bench, most with a bike locked to them.
  // And the rows of hoops OpenStreetMap maps across town, mostly on campus.
  const hoopSpots = [...hoopPlaces(benchSpots, map.buildings, streetTrees, lampSpots), ...mappedHoops(map)];
  const bikeRacks = buildBikeRacks(hoopSpots, groundAt);
  bikeRacks.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(bikeRacks);
  // Tall black litter bins beside every other lamp post.
  const binSpots = binPlaces(lampSpots, [...streetTrees, ...benchSpots]);
  const litterBins = buildLitterBins(binSpots, groundAt);
  litterBins.castShadow = litterBins.receiveShadow = QUALITY.sunShadows;
  scene.add(litterBins);
  // Everything laid over the ground, so no grass grows through it.
  const paved = new PavedGround(terrain);
  // What covers the whole town is drawn only where it's in view.
  const groundBlocks = new GroundBlocks(), firstLaid: THREE.Object3D[] = [];
  let settled = false;
  const lay = (surface: THREE.Object3D) => {
    scene.add(surface);
    paved.lay(surface);
    if (settled) groundBlocks.add(surface);
    else firstLaid.push(surface);
  };
  // Downtown Main's brick-banded concrete sidewalks, from the curb to the shopfronts.
  const sidewalks = buildDowntownSidewalks(map.roads, map.buildings, groundAt, renderer.capabilities.getMaxAnisotropy());
  sidewalks.receiveShadow = QUALITY.sunShadows;
  lay(sidewalks);
  // And plain concrete sidewalks along the streets crossing Main, for a block each way.
  const sideWalks = buildSideStreetSidewalks(map.roads, map.buildings, groundAt, renderer.capabilities.getMaxAnisotropy());
  sideWalks.receiveShadow = QUALITY.sunShadows;
  lay(sideWalks);
  // The bulb-outs at downtown Main's corners: brick, a planting bed, and stripes on the street beside them.
  // With them, east of Pine, the long planted strip out in the north parking lane.
  const bulbOutSpots = [...bulbOutPlaces(map.roads, map.buildings), ...plantingStripPlaces(map.roads)];
  const bulbOuts = buildBulbOuts(bulbOutSpots, groundAt, renderer.capabilities.getMaxAnisotropy());
  bulbOuts.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; o.castShadow = QUALITY.sunShadows && o.name === 'bulb-out-beds'; });
  lay(bulbOuts);
  // East of Pine, raised planting beds along the south curb.
  const southBeds = buildSouthBeds(southBedPlaces(map.roads), groundAt);
  southBeds.castShadow = southBeds.receiveShadow = QUALITY.sunShadows;
  lay(southBeds);
  // Pine Street Plaza, paved from Main to the creek, and its band of concrete across Main.
  const pinePlaza = buildPinePlaza(map.roads, groundAt, renderer.capabilities.getMaxAnisotropy());
  pinePlaza.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
  lay(pinePlaza);
  // The paved plaza south of Main by Grand Avenue, out to where High Street ends.
  const highStreetPlaza = buildHighStreetPlaza(groundAt, renderer.capabilities.getMaxAnisotropy());
  highStreetPlaza.receiveShadow = QUALITY.sunShadows;
  lay(highStreetPlaza);
  // The street corners' curves, kept off the buildings, trees and everything standing downtown.
  const { corners } = townCorners(map, sides, bulbs, bulbOutSpots, [...trunksOf(treeData.trees), ...streetTrees, ...lampSpots, ...benchSpots, ...hoopSpots, ...binSpots]);
  // The bus stop signs that stand in the street, or right on its edge, go back behind the curb.
  stopsBehindCurbs(transit, map.roads, corners);
  /** Something beside a street, stepped back behind the curb where it would stand on a rounded corner. */
  const behindCorner = <T extends { x: number; z: number }>(spot: T): T => corners.stepBack(spot, 0.75);
  const terrainMesh = terrain.buildMesh(ground.texture(renderer.capabilities.getMaxAnisotropy()));
  const countryside = terrain.buildApron(PALETTE.countryside);
  scene.add(terrainMesh, countryside);
  // The river, creeks and ponds, with willow brush along the banks.
  const water = buildWaterways(map, terrain, QUALITY.brush, QUALITY.foliage);
  lay(water.group);
  // The bushes and hedges the survey found in yards, parks and along the draws.
  // (Not those in a playground, which are its play equipment, or on a swimming pool's deck.)
  const inPlayground = playgroundTest(map.playgrounds ?? []);
  const pools = poolsOf({ pools: withRealPools(map.pools) }, groundAt);
  const fountains = fountainsOf(map, groundAt);
  const fountainSpots = fountainCircles(fountains);
  // The dog runs, fenced with a gate and a bag station, and the benches OpenStreetMap maps around town.
  const runs = dogRuns(map);
  const parkBenches = parkBenchSpots(map);
  const dogParkAndBenchSpots = dogParkAndBenchCircles(parkBenches, runs);
  const dogParksAndBenches = buildDogParksAndBenches(parkBenches, runs, groundAt);
  dogParksAndBenches.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(dogParksAndBenches);
  const onPoolDeck = poolTest(pools);
  const hydrants = hydrantSpots(map).map(behindCorner);
  const picnicTables = tableSpots(map);
  const firePits = firePitsOf(map);
  const picnicSpots = picnicCircles(picnicTables, firePits);
  const postBoxes = postBoxSpots(map).map(behindCorner);
  const art = artSpots(map);
  const artRings = artCircles(art);
  const clearOfArt = (x: number, z: number, r: number) => artRings.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + r);
  const stopSigns = stopSignSpots(map).map(behindCorner);
  const clearOfHydrantsAndBoxes = clearOfStreetThings([...hydrants, ...postBoxes, ...stopSigns, ...hoopSpots]);
  // The gates, bollards and barriers OpenStreetMap marks on roads and paths, across the way they're on.
  const gates = buildGatesAndBollards(map, groundAt);
  const clearOfGates = clearOfBarriers(gates.circles);
  const clearOfParkThings = clearOfParks();
  const bushes = plantBushes(bushSpots(bushData, (x, z) => terrain.heightAt(x, z))
    .filter((b) => !corners.at(b.x, b.z, b.radius * 0.7) && !inPlayground(b.x, b.z) && !onPoolDeck(b.x, b.z, b.radius) && clearOfHydrantsAndBoxes(b.x, b.z, b.radius) && clearOfGates(b.x, b.z, b.radius) && clearOfParkThings(b.x, b.z, b.radius) && !inDogPark(b.x, b.z, map.dogParks ?? []) && [...fountainSpots, ...picnicSpots, ...dogParkAndBenchSpots].every((f) => Math.hypot(f.x - b.x, f.z - b.z) > f.r + b.radius + 0.3) && clearOfArt(b.x, b.z, b.radius)), ground, QUALITY.bushes, QUALITY.foliage);
  // The willow brush by the water gets its leaves near the camera along with the bushes.
  bushes.foliage.cover(water.brush.crowns, water.brushSprays.shape, water.brushSprays.material, true);
  scene.add(bushes.group, bushes.foliage.group);
  // All of them drawn a block at a time, so those out of view are skipped.
  const townTiles = new TownTiles();
  for (const { crowns, trunks, spots } of forest.kinds) for (const mesh of [crowns, trunks]) townTiles.add(mesh, spots);
  for (const { crowns, spots, far } of bushes.kinds) townTiles.add(crowns, spots, far);
  townTiles.add(water.brush.crowns, water.brush.spots, water.brush.far);
  scene.add(townTiles.group);
  const seasons = new Seasons([...forest.kinds, water.brush, ...bushes.kinds], terrainMesh.material as THREE.MeshLambertMaterial, countryside.material as THREE.MeshLambertMaterial);
  seasons.apply(seasonFor(new Date()), false);
  seasons.watch(lamps.setSeason);
  // The countryside past the edge of the map painted as wheat fields, like the mapped ones (built after the first view).
  paintWheat(countryside.material as THREE.MeshLambertMaterial, 'countryside');
  seasons.watch(setWheatSeason);
  // The outdoor pools are covered outside summer.
  seasons.watch(setPoolSeason);
  seasons.watch(setMirroredBank);
  seasons.watch(setFountainSeason);
  // The grass painted with patches, brush strokes, clover and a few flowers (registered after the seasons, so their colours go on top).
  const setGrassFlowers = paintGrass(terrainMesh.material as THREE.MeshLambertMaterial);
  // The hills painted in light and shade, with pale crests and deep green hollows.
  const terrainHeights = terrainMesh.geometry.getAttribute('position');
  terrainMesh.geometry.setAttribute('aHollow', new THREE.BufferAttribute(
    hollowness(Array.from({ length: terrainHeights.count }, (_, i) => terrainHeights.getY(i)), terrain.cols, terrain.rows), 1));
  paintHills(terrainMesh.material as THREE.MeshLambertMaterial);
  seasons.watch((season, snow) => setGrassFlowers(snow ? 0 : FLOWERS[season], DORMANT[season]));
  // The trees' Blender models in place of the simple shapes, once they've downloaded.
  const treesShaped = treesComing.then((models) => {
    reshapeTrees(forest, models, QUALITY.foliage);
    seasons.apply(seasons.season, seasons.snow);
  }).catch((err: unknown) => console.error("The trees' models could not load; keeping the simple shapes", err));

  startScreen.say('Raising buildings…', 0.3);
  await nextFrame();
  // The streets as they're drawn: joined up where one stretch meets the next at an angle.
  // (The lanes and driveways on the lots traced between houses are laid as part of them, further down.)
  const onLots = lotLanes(REAL_YARDS, map.roads, tracedDriveways);
  const joined = joinStreets(map.roads);
  const drawn = joined.map((road, i): MapRoad => (onLots.roads.has(map.roads[i]) ? { ...road, k: 'path' } : road));
  // The lanes across the shops' and campus's lots are laid as part of the lots, too.
  const lotAisles = lanesOnLots(drawn, map.areas);
  const roads = buildRoads({ ...map, roads: drawn }, terrain, bulbs, corners, SITE_FIXES.flatMap((f) => f.concreteDrives ?? []), lotAisles);
  roads.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
  lay(roads);
  // The mini roundabouts' little raised islands.
  const islands = buildMiniIslands(miniRoundabouts(map), (x, z) => terrain.heightAt(x, z) + 0.3);
  if (islands) {
    islands.castShadow = islands.receiveShadow = QUALITY.sunShadows;
    lay(islands);
  }
  // And the raised concrete ones where people wait half way over.
  const roadTops = roadTopsOf((roads.getObjectByName('asphalt') as THREE.Mesh).geometry);
  const streetTop = (x: number, z: number) => roadTops.at(x, z, terrain.heightAt(x, z) + 1) ?? terrain.heightAt(x, z);
  const crossingIslands = buildCrossingIslands(CROSSING_ISLANDS, (x, z) => roadTops.at(x, z) ?? terrain.heightAt(x, z), renderer.capabilities.getMaxAnisotropy());
  crossingIslands.traverse((o) => { o.castShadow = o.receiveShadow = QUALITY.sunShadows; });
  lay(crossingIslands);
  // Curbs where streets have sidewalks, and the walls, fences and hedges on the map.
  const curbs = buildCurbs({ roads: drawn }, terrain, sides, bulbs, inPavedGap, { corners, streetTop });
  const walls = buildWalls({ barriers: [...(map.barriers ?? []), ...runs.map((run) => run.fence)] }, terrain);
  forgetStreetStrips();
  curbs.receiveShadow = QUALITY.sunShadows;
  walls.traverse((o) => { o.castShadow = o.receiveShadow = QUALITY.sunShadows && o.name !== 'fence-mesh'; });
  scene.add(curbs, walls);
  // The sidewalks around town, as concrete slabs behind the curbs and along the mapped sidewalk paths.
  const townSidewalks = buildNeighbourhoodSidewalks(sidewalkLines(drawn, sides, bulbs, corners).flatMap(({ p, w }) => walkOffLanes(p, lotAisles.covers).map((piece) => ({ p: piece, w }))), terrain, renderer.capabilities.getMaxAnisotropy());
  townSidewalks.receiveShadow = QUALITY.sunShadows;
  lay(townSidewalks);
  // The storybook bridge parts (see `bridgeKit.ts`) laid along every bridge.
  const bridges = bridgeSpans(map, (x, z) => terrain.heightAt(x, z));
  const bridgeMesh = buildBridges(bridges, buildBridgePieces(), (x, z) => terrain.heightAt(x, z));
  bridgeMesh.castShadow = bridgeMesh.receiveShadow = QUALITY.sunShadows;
  const lanterns = buildBridgeLanterns(bridges, lanternGlass(), LANTERN_HEIGHT);
  scene.add(bridgeMesh, lanterns.mesh);
  const buildings = buildBuildings(map.buildings, terrain, map.roads, map.places, tracedDriveways);
  scene.add(buildings.mesh);

  // Real day and night: the sun follows Pullman's clock, and windows and street lights glow after dark.
  // Each street light on its pole, with an arm out over the street (the trees' trunks, the buildings and the houses' front walks kept clear).
  const ownLights = ownLamps(lamps);
  // The Kamiaken Street bridge has lanterns on its pillars instead of the usual light.
  const onMain = ownLights.covers;
  ownLights.covers = (road, x) => hasBalustrade(road) || onMain(road, x);
  ownLights.glows = [...ownLights.glows, ...lanterns.glows, ...campusGlobes(campus, groundAt)];
  // (None on or right beside the campus's malls: their own lamps are traced from photos.)
  const onMall = onCampusPaving(campusWalks(campus));
  const lightSpots = streetLightPlaces(map, ownLights, [...trunksOf(treeData.trees), ...streetTrees], buildings.frontDoors, tracedDriveways.flatMap(drivewayStretches), bulbs)
    .map((light) => lightBehindCorner(light, corners))
    .filter(({ x, z }) => ![[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => onMall(x + dx, z + dz)));
  // Slim metal poles in the neighbourhoods built since 1975; wooden utility poles in the older ones.
  const lightPoles = buildStreetLightPoles(lightSpots, groundAt, (x, z) => (inNewerNeighbourhood(streetAges, x, z) ? 'metal' : 'wood'));
  lightPoles.group.children.forEach((mesh) => { mesh.castShadow &&= QUALITY.sunShadows; mesh.receiveShadow = QUALITY.sunShadows; });
  scene.add(lightPoles.group);
  // Drawn a block at a time too, the poles in a simpler shape far off.
  for (const { mesh, spots, far } of lightPoles.pieces) townTiles.add(mesh, spots, far);
  // The traffic lights at the signalled junctions: a pole and mast arm over each way in, the lights taking turns.
  const trafficLights = new TrafficLights(signalPoles(map).map((pole) => signalBehindCorner(pole, corners)), groundAt);
  trafficLights.group.children.forEach((mesh) => { mesh.castShadow &&= QUALITY.sunShadows; mesh.receiveShadow = QUALITY.sunShadows; });
  scene.add(trafficLights.group);
  // The fire hydrants and post boxes OpenStreetMap maps, each stepped clear of the street.
  const hydrantsAndBoxes = buildHydrantsAndPostBoxes(hydrants, postBoxes, groundAt);
  hydrantsAndBoxes.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(hydrantsAndBoxes);
  // The statues and sculptures OpenStreetMap maps, each on its plinth facing the nearest path.
  const publicArt = buildPublicArt(art, groundAt);
  publicArt.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(publicArt);
  // The picnic tables and fire pits OpenStreetMap maps.
  const picnic = buildPicnicTablesAndFirePits(picnicTables, firePits, groundAt);
  picnic.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(picnic);
  // The stop signs, at the right of each lane into a junction OpenStreetMap marks, with their street-name blades.
  const stopSignGroup = buildStopSigns(stopSigns, groundAt);
  stopSignGroup.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
  scene.add(stopSignGroup);
  if (gates.mesh) {
    gates.mesh.castShadow = gates.mesh.receiveShadow = QUALITY.sunShadows;
    scene.add(gates.mesh);
  }
  const floodlights = parkFloodlights();
  const streetLights = buildStreetLights(lightSpots, terrain, ownLights, floodlights);
  scene.add(streetLights);
  const dayNight = new DayNight(scene, hemisphere, sun, streetLights);
  // After dark the street lights, downtown's lamp posts and the front doors cast warm pools of light.
  const lampLight = new LampLight(paintLight([
    ...lightSpots.map(({ x, z }) => ({ x, z, ...STREET_POOL })),
    ...ownLights.glows.map(({ x, z }) => ({ x, z, ...GLOBE_POOL })),
    ...floodlights.map(({ field }) => ({ ...field, ...FLOOD_POOL })),
    ...buildings.frontDoors.map((d) => ({ x: d.x + d.nx, z: d.z + d.nz, ...DOOR_POOL })),
  ], terrain, QUALITY.lampMap, groundAt), terrain);
  dayNight.addWindows(buildings.mesh.material as THREE.MeshLambertMaterial);
  // Pullman's real weather: grey skies, fog, and rain or snow falling where you're looking.
  const weather = new WeatherEffects(dayNight, isTouchDevice ? 3500 : 9000);
  scene.add(weather.points);
  // Smoke from the houses' chimneys in the cold months.
  const smoke = new ChimneySmoke(buildings.chimneys);
  scene.add(smoke.points);
  const timeControl = new TimeControl(dayNight, seasons, weather);
  weather.start();
  // Real sun shadows near the middle of the view (computers only, to keep phones smooth).
  const sunShadows = ground.shadowCanvas
    ? new SunShadows(renderer, sun, scene, terrainMesh.material as THREE.MeshLambertMaterial, ground.shadowCanvas)
    : null;
  if (sunShadows) {
    buildings.mesh.castShadow = buildings.mesh.receiveShadow = true;
    terrainMesh.receiveShadow = true;
    forest.group.traverse((o) => { o.castShadow = true; });
    water.group.traverse((o) => { o.castShadow = o.name !== 'water'; o.receiveShadow = true; });
    bushes.group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    bushes.foliage.group.traverse((o) => { o.receiveShadow = true; });
  }
  // The grass on the parking lots' islands, painted like the ground's.
  const islandLawn = lawnPaint(terrainMesh.material as THREE.MeshLambertMaterial);
  // Solid window frames, doors and boards on the houses near the camera.
  const houseTrim = new HouseTrimLayer(buildings.trims, groundAt, QUALITY.houseTrim);
  houseTrim.mesh.castShadow = houseTrim.mesh.receiveShadow = QUALITY.sunShadows;
  scene.add(houseTrim.mesh);
  const railings = buildRailings(buildings.railings);
  railings.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
  scene.add(railings);
  // Flower beds along the houses' front walls, and flowers in their window boxes.
  const flowers = new HouseFlowers(houseTrim, groundAt, QUALITY.flowers);
  flowers.group.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
  scene.add(flowers.group);
  seasons.watch((season, snow) => flowers.setSeason(season, snow));
  let garages: GarageDoor[] = [];
  // Tufts of grass on the lawns near the camera (after everything painted on the ground, which they share).
  const grass = new GrassTufts(terrain, terrainMesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, paved, (x, z) => ground.groundAt(x, z) === 'wood', QUALITY.grass);
  grass.mesh.receiveShadow = QUALITY.sunShadows;
  seasons.watch((_season, snow) => { grass.buried = snow; });
  scene.add(grass.mesh);
  document.body.append(timeControl.root);
  const lightScale = (streetLights.material as THREE.ShaderMaterial).uniforms.uScale;
  lightScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 2;
  weather.pixelScale = smoke.pixelScale = lightScale.value;

  // The rest of the town, a piece at a time so the loading screen can show how it's going. Nobody's let
  // in until it's all there (decision 0270).
  const pieces: (() => void | Promise<void>)[] = [];
  let streetNames: THREE.Mesh | null = null;
  let ambient: AmbientLife | null = null;
  /** The parking spaces' lines, once worked out: the parked cars stand between them. */
  let paintedSpaces: SpaceLine[] = [];
  let parkedCars: ParkedCars | null = null;
  let birds: Birds | null = null;
  let holidays: HolidayDecorations | null = null;
  /** Each landmark model's roof-edge height by building, once the models have loaded. */
  let landmarkRoofs: Map<number, number> | null = null;
  /** Where the driveways are, once placed: the front walks join them. */
  let drivewaySpots: Driveway[] = [];
  pieces.push(
    () => {
      // The buses' wheels on the streets as they're drawn, a little above the land.
      const asphalt = roads.getObjectByName('asphalt');
      if (asphalt instanceof THREE.Mesh) buses.rideOn(roadTopsOf(asphalt.geometry));
    },
    () => {
      // The wheat fields, with their strips following the hillsides.
      const wheat = buildWheatFields(map, terrain, (watcher) => seasons.watch(watcher));
      wheat.receiveShadow = QUALITY.sunShadows;
      scene.add(wheat);
      groundBlocks.add(wheat);
    },
    () => {
      // The paths and trails, laid as crisp strips of asphalt, concrete, gravel or dirt.
      // (Not over the campus's own paving, which is laid in its true shapes below.)
      const paths = { ...map, roads: pathsOffPaving(map.roads, onCampusPaving(campusWalks(campus))) };
      const beside = paths.roads.flatMap((road) => (road.k === 'path' && !road.b && !road.st ? walkOffLanes(road.p, lotAisles.covers, road.w / 2).map((p) => ({ ...road, p })) : [road]));
      const trails = buildTrails({ roads: beside }, terrain, renderer.capabilities.getMaxAnisotropy());
      trails.receiveShadow = QUALITY.sunShadows;
      lay(trails);
      // The outdoor steps, built as concrete stairs stepping up the ground, with handrails where mapped.
      const stairs = buildOutdoorStairs(paths, (x, z) => terrain.heightAt(x, z));
      stairs.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
      lay(stairs);
    },
    () => {
      // WSU's malls, plazas and walks: brick, pavers, stone and concrete, with their steps, seat walls, lamps and benches.
      const paving = buildCampusPaving(campusWalks(campus, groundAt), terrain);
      paving.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
      lay(paving);
      const grounds = buildCampusGrounds(campus, groundAt);
      grounds.traverse((o) => { o.castShadow &&= QUALITY.sunShadows; o.receiveShadow &&= QUALITY.sunShadows; });
      lay(grounds);
    },
    () => {
      // The old railway track still in the ground: ballast and sleepers, and rails across the streets.
      const tracks = buildRailTracks(map, terrain, renderer.capabilities.getMaxAnisotropy());
      tracks.traverse((o) => (o.receiveShadow = QUALITY.sunShadows));
      lay(tracks);
    },
    () => {
      // The sports fields, with their turf, courts, clay, sand or track and their lines.
      const fields = buildSportsFields(map, terrain, seasons.groundUniforms);
      fields.receiveShadow = QUALITY.sunShadows;
      lay(fields);
    },
    () => {
      // The parking lots, with white lines for the spaces along their aisles.
      paintedSpaces = spaceLines(map, siteAisles(), siteIslands(), SLANTED_ROWS);
      const lots = buildParkingLots(map, terrain, renderer.capabilities.getMaxAnisotropy(), paintedSpaces, lotAisles.paving);
      lots.add(buildLotCurbs(map, terrain, siteCurbLines()));
      lots.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
      lay(lots);
      // The curbed islands in the shops' lots and the curbs along their edges, traced by hand.
      const siteFixes = buildSiteFixes(groundAt, undefined, terrain, islandLawn);
      siteFixes.traverse((o) => { o.receiveShadow = QUALITY.sunShadows; });
      lay(siteFixes);
      const clumps = buildBedGrass(bedGrass, groundAt);
      scene.add(clumps.group);
      seasons.watch(clumps.setSeason);
    },
    () => {
      // The driveways and yards traced from photos, and beside each other storybook house a driveway kept off the trees and bushes the survey found.
      const places = [...tracedDriveways, ...drivewayPlaces(map.buildings, map.roads, [...fromSurvey(treeData.trees), ...streetTrees], fromSurvey(bushData.bushes), sides, { ways: tracedDriveways, traced: yardTraced(REAL_YARDS) })];
      drivewaySpots = places;
      const yardGround = buildYardGround(terrain, REAL_YARDS, [...lanePaving(onLots), ...lotMouths(REAL_YARDS, map.roads, bulbs)]);
      yardGround.receiveShadow = QUALITY.sunShadows;
      lay(yardGround);
      const yardPlants = buildYardPlants(groundAt);
      yardPlants.traverse((o) => { o.castShadow = o.receiveShadow = QUALITY.sunShadows; });
      scene.add(yardPlants);
      const driveways = buildDriveways(places.filter((d) => !onLots.driveways.has(d)), terrain, renderer.capabilities.getMaxAnisotropy());
      driveways.receiveShadow = QUALITY.sunShadows;
      lay(driveways);
      // A garage door where a driveway runs straight up to a wide front wall.
      garages = garageDoorPlaces(places, buildings.frontDoors, groundAt);
      const garageDoors = buildGarageDoors(garages);
      houseTrim.makeRoomFor(garages);
      garageDoors.receiveShadow = QUALITY.sunShadows;
      scene.add(garageDoors);
      groundBlocks.add(garageDoors);
    },
    () => {
      // Play towers with slides, swing sets and spring riders in the parks' and schools' playgrounds.
      const surveyed = (n: readonly number[]) => Array.from({ length: Math.floor(n.length / 5) }, (_, i) => ({ x: n[i * 5], z: n[i * 5 + 1], radius: n[i * 5 + 3] }));
      const pieces = realPieces(playgroundPieces(map.playgrounds ?? [], [...surveyed(treeData.trees), ...streetTrees], surveyed(bushData.bushes), map.roads, map.buildings), map.playgrounds ?? []);
      const playgrounds = buildPlaygrounds(pieces, map.playgrounds ?? [], groundAt);
      // In drive mode the car bumps off the equipment.
      drive.furniture?.add(playCircles(pieces));
      playgrounds.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
      scene.add(playgrounds);
    },
    // The parks' own paving, beds, hedges and structures, a park at a time: Reaney Park's bandstand, Lawson Gardens' pool and roses, and so on.
    ...PARKS.map((park) => () => {
      const { laid, standing, setSeason } = buildParks(map, terrain, fromSurvey(treeData.trees), QUALITY.parkPlants, [park]);
      for (const part of [laid, standing]) part.traverse((o) => (o.receiveShadow = QUALITY.sunShadows));
      standing.traverse((o) => (o.castShadow = QUALITY.sunShadows && !(o instanceof THREE.InstancedMesh) && o.name !== 'park-basin-water'));
      drive.furniture?.add(parkCircles([park]));
      lay(laid);
      scene.add(standing);
      seasons.watch(setSeason);
    }),
    () => {
      // The outdoor swimming pools: water in a concrete deck, covered outside summer.
      const swimmingPools = buildSwimmingPools(pools, terrain, groundAt, renderer.capabilities.getMaxAnisotropy());
      swimmingPools.traverse((o) => (o.castShadow &&= QUALITY.sunShadows, o.receiveShadow &&= QUALITY.sunShadows));
      lay(swimmingPools);
      // The fountains: a stone basin with a bowl on a pedestal, the water turned off in winter.
      const fountainGroup = buildFountains(fountains, groundAt);
      fountainGroup.traverse((o) => (o.castShadow &&= QUALITY.sunShadows, o.receiveShadow &&= QUALITY.sunShadows));
      lay(fountainGroup);
    },
    async () => {
      // Cars and people out and about (just for life; not real data, not clickable).
      await loadPeople().catch((err: unknown) => console.error('The townspeople could not load; drawing plain figures', err));
      ambient = new AmbientLife(map, terrain, isTouchDevice);
      ambient.lightScale = lightScale.value;
      scene.add(ambient.group);
      // Then the car models in place of the simple boxes, once they've downloaded.
      const life = ambient;
      // Cars and people cross the bridges on their decks.
      life.useBridges(bridges);
      await loadTrafficLooks().then((looks) => life.dressCars(looks))
        .catch((err: unknown) => console.error('The traffic car models could not load; keeping the simple shapes', err));
    },
    async () => {
      // Cars standing in the parking lots (decoration, like the traffic), as full as the aerial photos show, solid to drive into.
      const looks = await loadTrafficLooks();
      const clear = clearSpaces([
        ...fromSurvey(treeData.trees).map(({ x, z }) => ({ x, z, r: 0.5 })),
        ...fromSurvey(bushData.bushes).map((b) => ({ x: b.x, z: b.z, r: b.radius * 0.8 })),
        ...streetTrees.map(({ x, z }) => ({ x, z, r: 0.5 })),
        ...lightSpots.map(({ x, z }) => ({ x, z, r: 0.3 })),
        ...(drive.places ?? []).map(({ x, z }) => ({ x, z, r: 2.5 })),
      ], siteIslands(), map.roads);
      const unbuilt = (x: number, z: number) => driveBuildings.tallestAt(x, z) === 0 && !drive.furniture?.push(x, z, PARKED_WIDTH / 2);
      const cars = parkCars(parkingSpaces(paintedSpaces),
        (x, z, inX, inZ) => clear(x, z, inX, inZ) && [-1.3, 0, 1.3].every((d) => unbuilt(x + inX * d, z + inZ * d)), QUALITY.parkedCars.share);
      parkedCars = new ParkedCars(cars, groundAt, looks, QUALITY.parkedCars, carFinish);
      lampLight.shineOn(parkedCars.group);
      scene.add(parkedCars.group);
      drive.furniture?.add(cars.flatMap((c) => vehicleCircles(c.x, c.z, c.heading, PARKED_LENGTH, PARKED_WIDTH)));
      if (import.meta.env.DEV) Object.assign((window as unknown as { pullman: object }).pullman, { parkedCars, cars });
    },
    () => {
      // Birds circling overhead by day.
      birds = new Birds(terrain);
      scene.add(birds.mesh);
      if (import.meta.env.DEV) Object.assign((window as unknown as { pullman: object }).pullman, { birds });
    },
    () => {
      // A front step at each storybook house's door, and a walk from it out to the street where there's a clear run,
      // or to the driveway where it meets one (placed first, then built).
      const surveyTrees = Array.from({ length: Math.floor(treeData.trees.length / 5) }, (_, i) => ({ x: treeData.trees[i * 5], z: treeData.trees[i * 5 + 1] }));
      const surveyBushes = Array.from({ length: Math.floor(bushData.bushes.length / 5) }, (_, i) => ({ x: bushData.bushes[i * 5], z: bushData.bushes[i * 5 + 1], radius: bushData.bushes[i * 5 + 3] }));
      const traced = doorTraced(REAL_YARDS, map.buildings);
      const doors = buildings.frontDoors.filter((d) => !garages.some((g) => garageCovers(g, d)));
      const ruled = frontWalkPlaces(doors, map.buildings, map.roads, [...surveyTrees, ...streetTrees], surveyBushes, drivewaySpots, traced);
      const { walks, others } = joinRealWalks(ruled, REAL_YARDS, map.roads, bulbs, traced, groundAt);
      pieces.unshift(() => lay(buildFrontWalks(walks, terrain, renderer.capabilities.getMaxAnisotropy(), others)));
      // Low stone retaining walls behind the sidewalks where the ground rises steeply, broken for the driveways and front walks.
      const clear = clearOfWays([
        ...drivewaySpots.flatMap(drivewayStretches),
        ...walks.flatMap(walkStretches),
        ...others.flatMap((w) => lineStretches(w.p, w.w)),
      ]);
      const wallRuns = retainingWallRuns(map, sides, terrain, (x, z) => clear(x, z) && !corners.at(x, z, 2.6) && driveBuildings.tallestAt(x, z) === 0);
      drive.furniture?.add(wallCircles(wallRuns));
      pieces.unshift(() => {
        const retainingWalls = buildRetainingWalls(wallRuns, renderer.capabilities.getMaxAnisotropy());
        retainingWalls.traverse((o) => (o.castShadow = o.receiveShadow = QUALITY.sunShadows));
        scene.add(retainingWalls);
      });
    },
    () => {
      // Holiday touches by Pullman's date (December lights, snowmen and a big tree), or as previewed with ?holiday=.
      holidays = new HolidayDecorations(map.buildings, map.roads, terrain,
        (x, z) => !driveRoads.onRoad(x, z) && driveBuildings.tallestAt(x, z) === 0, lightScale, holidayPreview(location.search));
      scene.add(holidays.group);
      // If the landmark models are already in, their roofs get lights too (else they follow when the models arrive).
      if (landmarkRoofs) holidays.lightLandmarks(landmarkRoofs, buildings.mesh);
      const festive = holidays;
      drive.festive = () => festive;
      if (import.meta.env.DEV) Object.assign((window as unknown as { pullman: object }).pullman, { holidays });
    },
  );

  const places = new PlacePins(map.places, terrain);
  scene.add(places.mesh);

  // Buses and their route lines go over the road bridges on the deck.
  const buses = new BusLayer(transit, withRoadBridges(terrain, bridges));
  scene.add(buses.group);

  // Start looking over downtown toward the WSU campus.
  const controls = new MapControls(camera, renderer.domElement);
  const look = toLocal(46.7305, -117.1735);
  controls.target.set(look.x, terrain.heightAt(look.x, look.z), look.z);
  camera.position.set(look.x - 650, controls.target.y + 620, look.z + 980);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  controls.minDistance = 25;
  controls.maxDistance = 4500;
  controls.maxPolarAngle = 1.32;
  controls.zoomToCursor = true;
  controls.update();

  const hud = new Hud(map, buses, places, buildings, terrain, scene);
  buses.onStatus = (status) => hud.showStatus(status);
  hud.showRoutes();
  // Routes start and stop through the day: keep the dimmed chips right.
  window.setInterval(() => hud.markRunningRoutes(), 60_000);
  new Picker(renderer.domElement, camera, { places, buses, buildings, map }, hud);
  buses.start();
  // The storybook bus stop signs, and shelters at the busiest stops.
  buses.useStopModels(buildStopShapes());
  // The storybook bus in its two designs, in place of the simple shapes, once they're painted.
  const busPaint = isTouchDevice ? 1024 : 2048;
  const cougarPainting = paintWrap(busPaint);
  const busesPainted = Promise.all([loadBusModel('cougar'), loadBusModel('hills'), cougarPainting])
    .then(([cougar, hills, wrap]) => buses.useModel({ cougar: { ...cougar, wrap }, hills: { ...hills, wrap: paintHillsBus(busPaint) } }))
    .catch((err: unknown) => console.error("The bus model could not load; keeping the simple shapes", err));

  const follower = new BusFollower(controls, camera, (object) => buses.isOnMap(object));
  const followPill = document.getElementById('follow-pill') as HTMLButtonElement;
  hud.onFollow = (part) => {
    const bus = buses.busObjectOf(part);
    if (bus) follower.start(bus);
  };
  hud.onUnfollow = () => follower.stop();
  // "Tell me when it's close": a bell on each bus coming to a stop.
  const busAlerts = new BusAlertWatcher(buses);
  hud.busAlerts = busAlerts;
  busAlerts.onChange = () => hud.refreshOpenCard();
  hud.onEscapeWithNoCard = () => stopFollowing();
  hud.isFollowing = (bus) => follower.following === bus;
  // While following, the pill names the bus and its next stop, kept current.
  let followTimer = 0;
  let predictionsTimer = 0;
  /** The followed bus's route, remembered so the pill can still name it once the bus has gone. */
  let followedRoute: string | undefined;
  const fillFollowPill = (title: HTMLElement, line: string, label: string) => {
    const stop = document.createElement('span');
    stop.className = 'follow-next';
    stop.textContent = line;
    const close = document.createElement('span');
    close.className = 'follow-stop';
    close.setAttribute('aria-hidden', 'true');
    close.textContent = '×';
    followPill.replaceChildren(title, stop, close);
    followPill.setAttribute('aria-label', `${title.textContent}. ${line}. ${label}.`);
  };
  const showFollowPill = (object: THREE.Object3D) => {
    const route = buses.busFor(object)?.route?.name;
    followedRoute = route;
    const next = buses.nextStops(object, 1)[0];
    const title = document.createElement('span');
    title.className = 'follow-title';
    title.textContent = route ? `Following the ${route} bus` : 'Following the bus';
    // Whether it's on time, from the live prediction, when there is one.
    const running = hud.runningOf(object);
    if (running) {
      const tag = document.createElement('span');
      tag.className = running === 'On time' ? 'follow-running is-on-time' : 'follow-running is-off-time';
      tag.textContent = running;
      title.append(' · ', tag);
    }
    const line = next
      ? `Next stop: ${transit.stops[next.stopIndex].name}${arrivalWords(next.arrival) === 'now' ? ', arriving now' : ` ${arrivalWords(next.arrival)}`}`
      : 'Finishing its run';
    fillFollowPill(title, line, 'Stop following');
  };
  /** Stops following, and dismisses the "finished its run" note if it's showing. */
  const stopFollowing = () => {
    follower.stop();
    clearTimeout(goneTimer);
    followPill.hidden = true;
  };
  // When the bus finishes its run and leaves the map, say so for a few seconds rather than just vanishing.
  let goneTimer = 0;
  const showBusGone = () => {
    const title = document.createElement('span');
    title.className = 'follow-title';
    title.textContent = followedRoute ? `The ${followedRoute} bus finished its run` : 'The bus finished its run';
    fillFollowPill(title, 'Stopped following', 'Dismiss');
    followPill.hidden = false;
    goneTimer = window.setTimeout(() => { followPill.hidden = true; }, 8_000);
  };
  follower.onChange = (object, busGone) => {
    hud.followChanged();
    clearInterval(followTimer);
    clearInterval(predictionsTimer);
    clearTimeout(goneTimer);
    followPill.hidden = !object;
    if (!object) {
      if (busGone) showBusGone();
      return;
    }
    showFollowPill(object);
    followTimer = window.setInterval(() => showFollowPill(object), 5_000);
    const refresh = () => void buses.predictions.refresh().then(() => showFollowPill(object));
    refresh();
    predictionsTimer = window.setInterval(refresh, 30_000);
  };
  followPill.addEventListener('click', () => stopFollowing());
  const streets = new StreetGraph(map.roads);
  const planLayer = new PlanLayer(transit, terrain);
  scene.add(planLayer.group);
  const searchIndex = new SearchIndex(map, transit);
  const planner = new PlannerUi(
    { showPanel: (root, onClose) => hud.showPanel(root, onClose), flyTo: (x, z, distance) => hud.onFlyTo?.(x, z, distance) },
    new TripPlanner(transit, buses.schedule, streets), planLayer, searchIndex, transit, buses.predictions,
  );
  const searchBox = new SearchBox(searchIndex);
  const placeFilter = new PlaceFilter(places);
  document.querySelector('.top-actions')!.prepend(searchBox.root, placeFilter.root);
  // Under each result: whether a shop is open now, or when a stop's next bus comes.
  // And, once Near me has found you, how far a walk each one is.
  searchBox.walkMinutesTo = (result) => {
    if (result.kind === 'route') return null;
    const seconds = hud.walkFromYou?.(result.x, result.z) ?? null;
    return seconds === null ? null : walkMinutes(seconds);
  };
  searchBox.statusOf = (result) => (result.kind === 'place' || result.kind === 'stop' ? hud.statusOf(result.kind, result.index) : null);
  searchBox.onChoose = (result) => {
    // A bus route: highlight it, as if its chip at the bottom had been tapped.
    if (result.kind === 'route') {
      if (result.routeId) hud.focusRoute(result.routeId);
      return;
    }
    // Open the card first, so the glide can aim around it.
    hud.open({ kind: result.kind, index: result.index });
    hud.onFlyTo?.(result.x, result.z, result.kind === 'building' ? 300 : 220);
  };
  hud.onDirections = (to) => planner.open({ to });
  document.getElementById('plan-button')!.addEventListener('click', () => planner.open());

  // Share links: the address bar follows the open card, and opening a link opens that card.
  const links = new ShareLinks(map, transit);
  hud.links = links;
  // The browser tab names what's open too: "Gesa Field · Pullman Live".
  const appTitle = document.title;
  hud.onLink = (hash) => {
    const url = hash ?? location.pathname + location.search;
    if ((hash ?? '') !== location.hash) history.replaceState(null, '', url);
    const shared = hash ? links.parse(hash) : null;
    document.title = shared ? `${links.titleFor(shared)} · ${appTitle}` : appTitle;
  };
  const tour = new Tour({
    showPanel: (root, onClose) => hud.showPanel(root, onClose),
    // Aim right at the landmark, so the slow circling keeps it in the middle of the view.
    flyTo: (x, z, distance) => follower.flyTo(x, terrain.heightAt(x, z), z, distance),
    orbit: (on) => { controls.autoRotate = on; controls.autoRotateSpeed = 0.35; },
    onLink: (hash) => hud.onLink?.(hash),
  }, map, transit);
  // Dragging the map during the tour stops the slow circling, so it doesn't fight you.
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  document.getElementById('tour-button')!.addEventListener('click', () => tour.start());

  // Keyboard: move the map with keys, plus a list of every stop's arrivals for screen readers.
  const openArrivals = () => hud.openArrivalsList();
  const openMyStops = () => hud.openMyStops();
  const mapShortcuts: Record<string, () => void> = {
    l: openArrivals,
    L: openArrivals,
    m: openMyStops,
    M: openMyStops,
    p: () => planner.open(),
    P: () => planner.open(),
    // The same as tapping Near me (it asks for your location the first time).
    n: () => nearButton.click(),
    N: () => nearButton.click(),
    b: () => hud.toggleRouteLines(),
    B: () => hud.toggleRouteLines(),
    '?': () => hud.openKeyboardHelp(MAP_KEYS),
  };
  // The map's keys do nothing while the start screen is up.
  for (const [key, action] of Object.entries(mapShortcuts)) mapShortcuts[key] = () => { if (!startScreen.open) action(); };
  const keyboard = new KeyboardMap(controls, camera, () => tour.running || startScreen.open, mapShortcuts);
  keyboard.onMove = () => follower.stop();
  document.getElementById('skip-arrivals')!.addEventListener('click', openArrivals);
  document.getElementById('list-button')!.addEventListener('click', openArrivals);
  // "My stops" shows up once a stop has been saved.
  const myStopsButton = document.getElementById('my-stops-button') as HTMLButtonElement;
  paintIcons(myStopsButton);
  const showMyStopsButton = () => {
    myStopsButton.hidden = hud.myStops.saved.length === 0;
    const ids = new Set(hud.myStops.saved);
    buses.markSavedStops(new Set(transit.stops.flatMap((s, i) => (ids.has(s.id) ? [i] : []))));
  };
  hud.myStops.onChange = showMyStopsButton;
  showMyStopsButton();
  myStopsButton.addEventListener('click', openMyStops);
  // Drive mode, the driving game: opened from the start screen or the #drive link.
  const driveRoads = new RoadIndex(map.roads, (x, z) => terrain.heightAt(x, z), (x, z) => !!corners.at(x, z), (road) => {
    const { left, right } = walksOn(road, map.roads);
    return Math.max(left, right);
  }, 0.29 + WALK_KERB);
  const driveBuildings = new BuildingIndex(map.buildings);
  // Where a flower bed can go: clear of the trees, bushes, buildings and swimming pools' decks.
  const roomForFlowers = clearOfCircles([
    ...[...fromSurvey(treeData.trees), ...streetTrees].map(({ x, z }) => ({ x, z, r: 0.6 })),
    ...fromSurvey(bushData.bushes).map((b) => ({ x: b.x, z: b.z, r: b.radius * 0.8 })),
  ], (x, z) => driveBuildings.tallestAt(x, z) === 0 && !onPoolDeck(x, z));
  const drive = new DriveMode(scene, camera, controls, terrain, driveRoads, driveBuildings);
  drive.drawnRoads = roads;
  drive.lightScale = lightScale.value;
  drive.places = passengerSpots(map, driveRoads, driveBuildings);
  drive.busRoute = busRouteFrom(transit);
  // The bus you drive wears the same painting as the town's.
  drive.busPainting = cougarPainting;
  drive.onNewPaint = (paint) => lampLight.shineOnPaint(paint);
  drive.furniture = new FurnitureIndex(furnitureCircles(lampSpots, benchSpots, hoopSpots));
  // The street-light poles are solid too (and the playgrounds' equipment, added once it's placed).
  drive.furniture.add(poleCircles(lightSpots));
  drive.furniture.add(trafficLights.poles.map((p) => ({ x: p.x, z: p.z, r: 0.22 })));
  drive.furniture.add([...hydrants.map(({ x, z }) => ({ x, z, r: HYDRANT_RADIUS })), ...postBoxes.map(({ x, z }) => ({ x, z, r: POST_BOX_RADIUS }))]);
  drive.furniture.add(gates.circles);
  drive.furniture.add(fountainSpots);
  drive.furniture.add(campusCircles(campus));
  drive.furniture.add(dogParkAndBenchSpots);
  drive.furniture.add(artRings);
  drive.furniture.add(picnicSpots);
  drive.furniture.add(stopSigns.map(({ x, z }) => ({ x, z, r: STOP_SIGN_RADIUS })));
  // Trees, made-up street things (fences, mailboxes, bins, signs, cones) and downtown's litter bins to knock over,
  // placed the first time someone drives. While driving, drive mode draws the litter bins in place of the map's own.
  let scenery: Scenery | null = null;
  const sceneryForDriving = () => {
    scenery ??= new Scenery(forest, placeStreetProps(
      map.roads,
      (x, z) => !driveRoads.onRoad(x, z) && driveBuildings.tallestAt(x, z) === 0 && !(drive.busRoute && onBusRoute(drive.busRoute, x, z)),
      (x, z, nx, nz) => [6, 10, 15, 20].some((d) => driveBuildings.tallestAt(x + nx * d, z + nz * d) > 0),
    ).concat(binSpots.map(({ x, z, heading }) => ({ kind: 'litterBin' as const, x, z, heading, shade: 0 }))), (x, z) => terrain.heightAt(x, z));
    return scenery;
  };
  // The made-up traffic and the buses are things to bump into too.
  const busFacing = new THREE.Vector3();
  drive.traffic = (x, z, within) => {
    const near: VehicleCircle[] = [];
    const cars = ambient?.carSpots;
    if (cars) {
      for (let i = 0; i < cars.length; i += 5) {
        const mx = cars[i], mz = cars[i + 2];
        if (cars[i + 4] > 0.5 && Math.hypot(mx - x, mz - z) < within) {
          for (const c of vehicleCircles(mx, mz, cars[i + 3], 4.4, 1.8)) near.push({ ...c, mx, mz, car: i / 5 });
        }
      }
    }
    for (const bus of buses.busObjects) {
      const mx = bus.position.x, mz = bus.position.z;
      if (Math.hypot(mx - x, mz - z) > within) continue;
      bus.getWorldDirection(busFacing);
      for (const c of vehicleCircles(mx, mz, Math.atan2(busFacing.x, busFacing.z), 11, 2.6)) near.push({ ...c, mx, mz });
    }
    return near;
  };
  drive.reactive = () => ambient;
  /** What the weather has done to the road: snow and rain make it slippery. */
  const roadNow = () => surfaceFor(weather.look.precipitation, weather.look.intensity, seasons.snow);
  // The driving game and the live map are kept apart: the game hides the map's own marks
  // (shop pins, route lines, saved stars, arrival tags), and the map has no way into the game
  // but the start screen.
  const showMapMarks = (shown: boolean) => {
    places.mesh.visible = shown;
    planLayer.group.visible = shown;
    buses.showMapMarks(shown);
    // Drive mode draws the litter bins itself, so they can be knocked over.
    litterBins.visible = shown;
  };
  const startDriving = () => goIn('Starting the car…', () => {
    showMapMarks(false);
    drive.scenery = sceneryForDriving();
    drive.surface = roadNow();
    if (drive.start()) return true;
    showMapMarks(true);
    startScreen.show();
    return false;
  });
  // The fight being tried out (docs/combat-plan.md): only by its own link, and only downloaded then.
  let fight: FightMode | null = null;
  /** Whether all of the town is there: on a very poor connection you're let in before the last of it is. */
  let allHere = false;
  const hiddenForFight = () => [buses.group, ambient?.group, holidays?.group, birds?.mesh, grass.mesh, streetNames];
  const setFightScene = (on: boolean) => {
    for (const layer of hiddenForFight()) if (layer) layer.visible = !on;
    showMapMarks(!on);
    litterBins.visible = true;
    // A golden afternoon at harvest time, whatever it's like outside.
    timeControl.stage(on ? { time: new Date('2026-08-21T22:15:00Z'), season: 'summer', weather: 'clear' } : null);
    sunShadows?.closeUp(on ? 40 : null);
  };
  const startFighting = () => goIn('Setting up Main Street…', async () => {
    // Closing a card tidies the address too.
    history.replaceState(null, '', '#invasion');
    try {
      const { FightMode } = await import('./invasion/fightMode');
      const trunks = new FurnitureIndex([...streetTrees.map(({ x, z }) => ({ x, z, r: 0.3 })), ...binSpots.map(({ x, z }) => ({ x, z, r: 0.35 }))]);
      fight ??= await FightMode.load({
        scene, camera, controls, canvas: renderer.domElement, ground: streetTop, phone: isTouchDevice, renderer,
        sight: (from, to) => driveBuildings.clearSight(from, to, (x, z) => terrain.heightAt(x, z)),
        readyFor: (from) => groundBlocks.update(from),
        settled: () => allHere,
        sharpness: (share) => renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY.pixelRatio) * share),
        walls: (x, z, r) => {
          const front = driveBuildings.push(x, z, r), post = front ? null : drive.furniture?.push(x, z, r) ?? trunks.push(x, z, r);
          return front ?? (post && { ...post, on: 'post' as const });
        },
      });
    } catch (err) {
      console.error('The fight could not load', err);
      startScreen.show('Sorry, the fight could not load. Please refresh the page to try again.');
      return false;
    }
    if (location.hash !== '#invasion') {
      // Gone somewhere else meanwhile: another link shows itself.
      if (!modeForLink(location.hash)) startScreen.show();
      return false;
    }
    if (import.meta.env.DEV) Object.assign((window as unknown as { pullman: object }).pullman, { fight });
    fight.onStop = () => {
      if (location.hash === '#invasion') history.replaceState(null, '', location.pathname + location.search);
      setFightScene(false);
      if (!leavingForLink) startScreen.show();
    };
    setFightScene(true);
    fight.start();
    await fight.getReady();
    return true;
  }, () => fight?.uncovered());
  startScreen.onChoose = (mode) => {
    if (mode === 'drive') void startDriving();
    else startScreen.hide();
  };
  const backToStart = () => {
    follower.stop();
    hud.close();
    startScreen.show();
  };
  document.getElementById('home-button')!.addEventListener('click', backToStart);
  // On the start screen, Menu / Options on a game controller starts the driving game (in drive mode, the controller drives: see gamepad.ts).
  const startPad = new PadReader();
  // Leaving for a link (say, someone opens a shared stop mid-game) goes to that link, not the start screen.
  let leavingForLink = false;
  drive.onStop = () => {
    if (location.hash === '#drive') history.replaceState(null, '', location.pathname + location.search);
    showMapMarks(true);
    if (!leavingForLink) startScreen.show();
  };
  const openLink = () => {
    if (location.hash === '#invasion') {
      leavingForLink = true;
      drive.stop();
      leavingForLink = false;
      void startFighting();
      return;
    }
    if (location.hash === '#drive') {
      leavingForLink = true;
      fight?.stop();
      leavingForLink = false;
      void startDriving();
      return;
    }
    leavingForLink = true;
    drive.stop();
    fight?.stop();
    leavingForLink = false;
    if (modeForLink(location.hash)) startScreen.hide();
    const shared = links.parse(location.hash);
    if (!shared) return;
    if (shared.kind === 'tour') { tour.start(); return; }
    if (shared.kind === 'route') {
      hud.focusRoute(shared.id);
      return;
    }
    if (shared.kind === 'bus') {
      followSharedBus(shared.trip);
      return;
    }
    const spot = links.spotOf(shared);
    hud.open(shared);
    hud.onFlyTo?.(spot.x, spot.z, shared.kind === 'building' ? 300 : 220);
  };
  // A shared bus: wait for the buses to be placed, then open its card and follow it. If that
  // ride is over (or hasn't started), show its route instead, with the buses out now.
  let sharedBusTimer = 0;
  const followSharedBus = (trip: number) => {
    clearInterval(sharedBusTimer);
    let tries = 0;
    const look = () => {
      const bus = buses.busObjectForTrip(trip);
      if (bus) {
        clearInterval(sharedBusTimer);
        hud.open({ kind: 'bus', object: bus });
        follower.start(bus);
      } else if (++tries >= 15) {
        clearInterval(sharedBusTimer);
        hud.openRoute(transit.trips[trip].route);
      }
    };
    sharedBusTimer = window.setInterval(look, 1000);
    look();
  };
  // (Until the town has loaded there's nowhere to go: the link's looked at then.)
  addEventListener('hashchange', () => { if (startScreen.loaded) openLink(); });

  // "Near me": only asks for your location when tapped, and keeps it on this device.
  const locator = new Locator(terrain);
  scene.add(locator.group);
  // Stop cards say how far they are from you once Near me has found you (worked out on this device).
  let walkTree: { from: { x: number; z: number }; tree: ReturnType<StreetGraph['walkFrom']> } | null = null;
  hud.walkFromYou = (x, z) => {
    const here = locator.here;
    if (!here) return null;
    if (walkTree?.from !== here) walkTree = { from: here, tree: streets.walkFrom(here.x, here.z, WALK_LIMIT_METRES) };
    const metres = Math.hypot(x - here.x, z - here.z) > WALK_LIMIT_METRES ? Infinity : walkTree.tree.metresTo(x, z);
    return Number.isFinite(metres) ? metres / WALK_SPEED : null;
  };
  const nearby = new NearbyStops({
    showPanel: (root, onClose) => hud.showPanel(root, onClose),
    openStop: (index) => {
      const stop = transit.stops[index];
      hud.open({ kind: 'stop', index });
      hud.onFlyTo?.(stop.x, stop.z, 200);
    },
  }, buses, streets);
  planner.extraChoices = () => (locator.here ? [{ label: 'My location', ...locator.here }] : []);
  const nearButton = document.getElementById('near-button') as HTMLButtonElement;
  nearButton.addEventListener('click', async () => {
    nearButton.disabled = true;
    nearButton.textContent = 'Finding you…';
    const found = await locator.locate();
    nearButton.disabled = false;
    nearButton.textContent = 'Near me';
    if (!found.ok) {
      nearby.message('Location not available', found.reason === 'denied'
        ? 'Location is turned off for this site. You can allow it in your browser settings, then tap Near me again.'
        : 'Your device couldn\'t find where you are just now. Try again in a moment.');
    } else if (!found.inTown) {
      nearby.message('You\'re outside the map', 'This map only covers Pullman. Once you\'re in town, Near me will show the closest bus stops.');
    } else {
      nearby.open(found.x, found.z);
      hud.onFlyTo?.(found.x, found.z, 420);
    }
  });
  hud.onFlyTo = (x, z, distance) => {
    // The card covers part of the screen, so aim a little off the spot to keep it in the clear part:
    // on phones the card is along the bottom (aim toward the camera), on computers down the right (aim right).
    const dx = camera.position.x - controls.target.x, dz = camera.position.z - controls.target.z;
    const length = Math.hypot(dx, dz) || 1;
    const away = distance ?? 220;
    if (matchMedia('(max-width: 640px)').matches) {
      x += (dx / length) * away * 0.4;
      z += (dz / length) * away * 0.4;
    } else if (!document.getElementById('card')!.hidden) {
      x += (dz / length) * away * 0.22;
      z -= (dx / length) * away * 0.22;
    }
    follower.flyTo(x, terrain.heightAt(x, z), z, distance);
  };

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    lightScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 2;
    weather.pixelScale = smoke.pixelScale = lightScale.value;
    if (ambient) ambient.lightScale = lightScale.value;
    drive.lightScale = lightScale.value;
    if (streetNames) (streetNames.material as THREE.ShaderMaterial).uniforms.uPixel.value = 2 / innerHeight;
  });

  const timer = new THREE.Timer();
  timer.connect(document);
  const offset = new THREE.Vector3();
  // Everything for the first view is in place, with all its numbers.
  for (const piece of [terrainMesh, countryside, curbs, walls, bridgeMesh, ...firstLaid]) groundBlocks.add(piece);
  settled = true;
  /** Draws the town as it is this moment, and moves everything on. */
  const frame = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    trafficLights.update(performance.now() / 1000);
    buses.update(dt, camera);
    if (drive.active) {
      drive.night = dayNight.night;
      drive.surface = roadNow();
      drive.update(dt);
    } else if (fight?.active) {
      fight.update(dt);
      // Things that finish loading during a fight stay out of it too.
      for (const layer of hiddenForFight()) if (layer) layer.visible = false;
    } else {
      keyboard.update(dt);
      follower.beforeControls(dt);
      controls.update();
      follower.afterControls();
      keepCameraInTown(controls, camera, terrain, offset);
    }
    forest.detail?.update(camera);
    townTiles.update(camera.position);
    groundBlocks.update(camera);
    parkedCars?.update(camera.position);
    bushes.foliage.update(camera.position);
    if (!fight?.active) grass.update(camera.position);
    houseTrim.update(camera.position);
    flowers.update();
    places.update(camera);
    planLayer.update(camera);
    locator.update(camera);
    weather.update(dt, controls.target, camera.position.distanceTo(controls.target));
    updateTreeWind(dt, weather.look);
    sunShadows?.update(dt, controls.target, camera, dayNight, drive.active || !!fight?.active);
    DETAIL_TIME.value += dt;
    const viewDistance = camera.position.distanceTo(controls.target);
    const hour = pullmanNow(dayNight.time).seconds / 3600;
    smoke.update(dt, viewDistance, smokingShare(seasons.season, seasons.snow, hour), weather.look);
    // The street's cleared for a fight: no traffic, passers-by or birds.
    if (!fight?.active) {
      ambient?.update(dt, hour, controls.target, viewDistance, dayNight.night);
      birds?.update(dt, controls.target, viewDistance, 1 - dayNight.night);
      holidays?.update(dayNight.time, dayNight.night, dt);
    }
    renderer.render(scene, camera);
  };

  if (import.meta.env.DEV) {
    // Lets automated screenshots move the camera while developing.
    Object.assign(window, { pullman: { camera, controls, terrain, toLocal, scene, dayNight, timeControl, seasons, sun, renderer, sunShadows, weather, drive, water, smoke, grass, paved, townTiles, groundBlocks, forest, houseTrim, flowers, buses } });
  }
  // Buses come and go: each one that joins the map catches the lamplight too.
  buses.onNewBus = (bus) => lampLight.shineOn(bus);

  // Everything that arrives rather than being built here: each is dealt with as it comes, however late.
  const arriving = Promise.all([
    treesShaped.then(() => lampLight.shineOn(forest.group)),
    busesPainted,
    buildStreetNames(map, terrain).then((names) => { streetNames = names; scene.add(names); }).catch((err: unknown) => console.error('The street names could not be painted', err)),
    landmarksComing
      .then(({ kit, models }) => kit.addLandmarks(buildings, map.buildings, terrain, models))
      .then((roofs) => { landmarkRoofs = roofs; holidays?.lightLandmarks(roofs, buildings.mesh); })
      .catch((err: unknown) => {
        console.error('Landmarks could not load', err);
        // Makes tapping buildings quick (the landmarks do it for themselves).
        buildings.mesh.geometry.computeBoundsTree();
      })
      .then(() => {
        places.standOnRoofs(buildings.mesh);
        // The buildings' shapes are settled now: from here on, draw only the blocks of them in view.
        scene.add(drawInBlocks(buildings));
      }),
  ]).then(() => { allHere = true; });

  // The graphics card can be getting on with what's there so far, meanwhile.
  lampLight.shineOn(scene);
  const goingTo = modeForLink(location.hash);
  if (goingTo === 'drive') drive.addBeam();
  renderer.compile(scene, camera);
  if (goingTo === 'fight') {
    // The fight also paints the town onto its backdrop, and painting onto a picture takes shaders of its own.
    const picture = new THREE.WebGLRenderTarget(1, 1);
    renderer.setRenderTarget(picture);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    picture.dispose();
  }

  const many = pieces.length;
  startScreen.say('Paving paths and parking lots…', 0.55);
  await nextFrame();
  while (pieces.length) {
    try { await patience(pieces.shift()!()); } catch (err) { console.error('Part of the town could not be built', err); }
    startScreen.say(pieces.length > many / 2 ? 'Paving paths and parking lots…' : 'Filling the parks and yards…', 0.55 + 0.25 * Math.max(0, 1 - pieces.length / many));
    await nextFrame();
  }
  startScreen.say('Adding the finishing touches…', 0.8);
  await nextFrame();
  await patience(arriving);
  // The flower beds are planned once everything on the ground is in place and marked, and no grass grows before then either.
  while (!paved.work(AT_ONCE)) await nextFrame();
  while (!flowers.planned) { flowers.plan(AT_ONCE, roomForFlowers, paved, garages); await nextFrame(); }
  lampLight.shineOn(scene);

  // From here on the town is drawn every frame, except while something is being got ready behind the
  // loading screen. (Nor behind the start screen, which hides it: that keeps the buttons quick.)
  let held = true;
  renderer.setAnimationLoop(() => {
    if (held) return;
    if (!startScreen.open) frame();
    else if (startPad.read(connectedPads())?.actions.includes('start')) startScreen.choose('drive');
  });
  /** Gets the graphics card ready for what's in the scene (off the main thread on most browsers), then draws it a few times: the first times are the slow ones. */
  const warmUp = async () => {
    // (Not for ever: if the graphics card gives up part way, it never says it's done.)
    await patience(renderer.compileAsync(scene, camera).catch(() => undefined));
    for (let i = 0; i < WARM_FRAMES; i++) { frame(); await nextFrame(); }
  };
  /** Goes into a game: the loading screen stays up until it can really be played. `prepare` gives false if there's no going in after all. */
  const goIn = (words: string, prepare: () => unknown, uncovered?: () => void) => comeIn(startScreen, words, async () => {
    follower.stop();
    hud.close();
    held = true;
    try {
      if ((await prepare()) === false) return false;
      await warmUp();
      return drive.active || !!fight?.active;
    } finally { held = false; }
  }, uncovered);

  startScreen.say('Almost there…', 0.9);
  await nextFrame();
  // (The games warm up for themselves: they light the town differently.)
  if (goingTo !== 'drive' && goingTo !== 'fight') await warmUp();
  held = false;
  // A shared link (or #drive) goes straight where it points; otherwise the start screen offers the way in.
  startScreen.ready(!modeForLink(location.hash));
  if (modeForLink(location.hash)) openLink();
  void arriving.then(() => keepForOffline(true));
}

/** How long to build for between looks at the loading screen (milliseconds), and how many times to draw behind it before it lifts. */
const AT_ONCE = 60, WARM_FRAMES = 4;

/** Keeps the view over the map and the camera above the ground. */
function keepCameraInTown(controls: MapControls, camera: THREE.PerspectiveCamera, terrain: Terrain, offset: THREE.Vector3): void {
  const t = controls.target;
  const x = THREE.MathUtils.clamp(t.x, terrain.minX + 50, terrain.maxX - 50);
  const z = THREE.MathUtils.clamp(t.z, terrain.minZ + 50, terrain.maxZ - 50);
  const y = terrain.heightAt(x, z);
  offset.set(x - t.x, y - t.y, z - t.z);
  if (offset.lengthSq() > 1e-6) {
    // Follow the hills smoothly, so panning feels like gliding over the town.
    offset.y *= 0.2;
    t.add(offset);
    camera.position.add(offset);
  }
  const floor = terrain.heightAt(camera.position.x, camera.position.z) + 6;
  if (camera.position.y < floor) camera.position.y = floor;
}

/** Hands the offline helper the list of files this visit has loaded, so they're there next time without a connection. */
function keepForOffline(finished: boolean): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.ready.then((registration) => {
    const used = performance.getEntriesByType('resource').map((entry) => entry.name);
    registration.active?.postMessage({ store: ['/', ...used], finished });
  });
}

// Browsers only list a page's first 250 files unless asked for more, and the town has over 400.
performance.setResourceTimingBufferSize(2000);

start().catch((err: unknown) => {
  console.error(err);
  startScreen.say('Sorry, the map could not load. Please refresh to try again.');
  document.getElementById('loading')!.classList.add('failed');
});

// Lets the map be installed as an app and open without a connection (see public/sw.js).
// Only on the real site: while developing, stored copies would hide changes.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      // Once now, in case the visit is short, and again when the town has finished loading (see start).
      .then(() => keepForOffline(false))
      .catch((err: unknown) => console.warn('Offline support is unavailable', err));
  });
}
