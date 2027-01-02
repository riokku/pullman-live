import * as THREE from 'three';
import type { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import type { Terrain } from '../terrain';
import { bump, DRIFT_SPEED, easeSteer, glide, mph, scrubbing, stepCar, type CarInput, type CarState, MOST_SPIN, slideAt, spinFromKnock } from './car';
import { grounded, stepAir, type Air } from './air';
import type { Pull } from './loadStack';
import { FAST, Plough } from './plough';
import { BLADE_AHEAD, BLADE_WIDE, PloughPicture } from './ploughPicture';
import { SkidMarks } from './skidMarks';
import { Puffs } from './puffs';
import { blinkLit, Headlights, nextSignal, NO_SIGNAL, standInLamps, type LampSpots, type TurnSignal } from './headlights';
import { DRY, surfaceTip, type Surface } from './roadSurface';
import { beingWashed, FILTHY, Grime, WORTH_WASHING } from './grime';
import { GrimePaint } from './grimePaint';
import type { CarWash } from './carWash';
import { pushOutOfCircle, vehicleCircles, type BuildingIndex, type Circle, type Push } from './obstacles';
import { crashInto, honkLoudness, type ReactiveTraffic, type VehicleCircle } from './traffic';
import type { RoadIndex } from './roads';
import { seededRandom } from '../random';
import { SLOW_ENOUGH, STOP_RADIUS, Shift, type Spot } from './passengers';
import { distanceWords, PassengerMarkers } from './passengerMarkers';
import { clockWords, LOW_TIME, Round } from './round';
import { DriveSound, ENGINES, gearAt, planeNote } from './sound';
import { SpeedDial } from './speedDial';
import { BestScore, bestKeyFor } from './best';
import { BestLap, DOWNTOWN, gapWords, lapWords, TimeTrial, type TrialEvent } from './timeTrial';
import { TrialGates } from './trialGates';
import { BestRun, BusRun, CLEAR_WAY, lateWords, onBusRoute, timeOfDay, type BusRoute, type RunEvent } from './busRun';
import { BusStopMarks } from './busStops';
import { cheesePile, TruckLoad } from './truckLoad';
import { furniturePile } from './furniture';
import { producePile } from './produce';
import { LoadStack } from './loadStack';
import { Queue, type WaitingCar } from './queue';
import { SchoolBell } from './schoolBell';
import { Spirit } from './spirit';
import { CarFlags } from './carFlags';
import { QueueCars } from './queueCars';
import { BestErrand, ERRANDS, ErrandRun, stars, wayThere, type Errand, type ErrandEvent, type Scene } from './errands';
import { GLINTS_WITHIN, LENTILS, Scrapbook, type GoldenLentil } from './goldenLentils';
import { LentilGlints } from './lentilGlints';
import { Daring, type DaringEvent, FEAT_WORDS, worth } from './daring';
import { DaringSign } from './daringSign';
import { JumpBook, pushOffRamp, rampAt, type JumpRamp } from './jumpRamps';
import { JumpRampPicture } from './jumpRampPicture';
import { ScrapbookPages } from './scrapbookPages';
import type { SandwichBoards } from '../sandwichBoards';
import { StickerAlbum, STICKERS } from './stickers';
import { besideCar, BODY, keepOut, REACHES_CAR, STOPPED, walk, type Walker } from './onFoot';
import type { Strollers } from './strollers';
import { lastHero, rememberHero, type HeroKind } from '../invasion/heroes';
import type { MapRoad } from '../data';
import type { ShapeLine } from '../transit/track';
import { keptAfter, meet, PROPS } from './smashables';
import { BUS, carOf, CARS, type CarInfo, type CarKind } from './cars';
import { carParts, carShape, type CarParts } from './carShapes';
import { CAR_MODELS, loadCarModel } from './carModels';
import { DriftPops, exhaustRate, SpeedStreaks, tailpipe } from './exhaust';
import { Riders } from './riders';
import type { Seats } from '../carKit';
import { carFinish } from '../trafficCars';
import { lightAfterDark } from '../transit/busLights';
import { SIGN } from '../transit/busModel';
import { routeSign, wearWrap, type Painting } from '../transit/busWrap';
import { roadTopsOf, type RoadTops } from './roadTops';
import { settleOnWheels, STILL_WHEELS, takeWheels, turnWheels, type Contact, type Wheel, type WheelTurn } from './wheels';
import { CarDamage, smokiness, type Hurt } from './damage';
import { AT_REST, BOB, curbCrossings, JELLY, kick, limit, MOST_BOB, ROCK, squashFromKnock, squashScale, stepSpring, type Spring } from './springs';
import { Debris } from './debris';
import type { Scenery, Thing } from './scenery';
import type { FestiveThings } from '../holidays';
import { BUMPED, Chatter, HELLOS, GREET_EVERY, HONKED, JUMPED_CLEAR, SHOUT_EVERY, streetShout, type Moment } from './chatter';
import type { Startle } from './dodge';
import { paintIcons, setIconText } from '../icons';
import { SpeechBubble } from './speechBubble';
import { FreeDriveTally } from './freeDrive';
import { lagBehind, lookAfter, settled, swingAfter, trailing } from './chaseCamera';
import { connectedPads, PadReader, type PadState } from './gamepad';
import type { FurnitureIndex } from './streetFurniture';

/** The bus's brake pedal is this share of its full braking (Space): gentle enough for people standing up. */
const BUS_BRAKE = 0.53;
/** How fast a lawn sprinkler cleans the car, next to the car wash. */
const RINSE = 0.4;
/** The arrow floats this much higher over the bus than over a car (metres). */
const ARROW_OVER_BUS = 1.6;
/** ...and this much higher over a load of cheese or furniture. */
const ARROW_OVER_LOAD = 1.1;
/** An errand's line on the road. */
const ERRAND_LINE = '#f0b43c';
/** What drivers stuck behind a tractor say. */
const BEHIND_A_TRACTOR = [
  'Any day now!', 'I have a class at nine!', 'My ice cream is melting!', 'Can you scoot over a bit?', 'I could walk faster than this!',
  'Nice tractor. Nice SLOW tractor.', 'I\'ve counted every lentil in that field!', 'Are we in a parade?',
];
/** This many people wait at the end of an errand. */
const WAITERS = 4;
/** Standing on a hill pulls a load back by gravity's share of the slope (m/s²), measured over this far each way (metres). */
const GRAVITY = 9.8;
const SLOPE_OVER = 1.5;
/** The chase camera sits this far behind the car and this high above it. */
const CAMERA_BACK = 13;
const CAMERA_UP = 5.5;
/** The camera looks past buildings from this high above the car's base (just over its roof)... */
const SIGHT_HEIGHT = 2.2;
/** ...and stops this far short of a wall in the way. */
const WALL_GAP = 0.8;
/** The car's body for bumping into things: two circles, front and back. */
const KEYS: Record<string, keyof Held> = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'handbrake',
};
/** Number keys 1 to 4 pick a car, in the picker's order. */
const CAR_KEYS: Record<string, CarKind> = Object.fromEntries(CARS.map((c, i) => [`Digit${i + 1}`, c.kind]));
/** Moving faster than this (m/s, about 4 mph), you've pulled away and the menu folds. */
const PULLED_AWAY = 2;
/** Where the last car you picked is remembered, in this browser only. */
const CAR_CHOICE_KEY = 'pullman-live:drive-car';
/** Holding brake while steering above this speed (m/s, about 18 mph) drifts too, so phones can drift with their four buttons. */
const BRAKE_DRIFT_SPEED = 8;
/** Tyre marks are left while the car slides more than this (radians)... */
const MARKS_FROM = 0.15;
/** ...from the back wheels, this far behind the middle and either side of it (metres), on a car whose wheels are not found. */
const REAR_AXLE = 1.4;
const WHEEL_TRACK = 0.8;
/** The front axle of a car with no wheels found, this far ahead of its middle (metres). */
const FRONT_AXLE = 1.4;
/** Flying higher than this over the ground (metres), the car sails over fences, bins and small trees. */
const CLEARS = 1;
/** Landings after at least this long in the air (seconds) get a thump and a shake... */
const NOTICEABLE_AIR = 0.25;
/** ...and after this long, a "big air" message. */
const BIG_AIR = 0.6;
/** At full speed the view widens by this much (degrees), for a sense of speed... */
const SPEED_FOV = 9;
/** ...reached at this speed (m/s, about 60 mph), whichever car you're in. */
const FOV_FULL = 27;
/** Tyre smoke puffs per second at a full slide... */
const SMOKE_RATE = 40;
/** ...and from the front tyres when running wide past their grip, fully. */
const SCRUB_SMOKE_RATE = 10;
/** The front tyres' scuffs when running wide are lighter than a drift's marks. */
const SCRUB_MARKS = 0.35;
/** Running wide, the body leans this much further out of the turn (radians), fully. */
const SCRUB_LEAN = 0.025;
/** ...dust puffs per second, kicked up when driving fast off the road... */
const DUST_RATE = 24;
/** ...from this speed (m/s, about 9 mph)... */
const DUST_FROM = 4;
/** ...in this colour. */
const DUST = '#d8ccae';
/** On a wet or snowy road the wheels throw up spray above this speed (m/s)... */
const SPRAY_FROM = 6;
/** ...this many a second at most... */
const SPRAY_RATE = 55;
/** ...of water or snow. */
const WATER_SPRAY = '#e6eef3';
const SNOW_SPRAY = '#f6f8fb';
const NIGHT_SPRAY = new THREE.Color('#3a4250');
/** Spray leaves the wheels at this share of the car's speed (counting the puffs' own 0.2), so it trails close behind. */
const CARRIED = 3.2;
/** The body leans out of a turn and dips its nose under braking: radians per m/s² of sideways or forward pull... */
const LEAN = 0.004;
const DIP = 0.0035;
/** ...at most this far... */
const MOST_LEAN = 0.07;
const MOST_DIP = 0.055;
/** ...and settles this quickly (per second). */
const SETTLE = 9;
/** Landing a jump pushes the body down on its springs this fast (m/s), plus this much more for the hardest landing... */
const LANDING_BOB = [0.6, 1.8] as const;
/** ...and squashes it flat like a cartoon this hard (how fast the squash starts, per second), for the hardest landing. */
const LANDING_SQUASH = 7;
/** A knock at least this hard (0 to 1) squashes the body like a cartoon... */
const SQUASHES_FROM = 0.15;
/** ...this hard (how fast the squash starts, per second) for a full-strength knock. */
const KNOCK_SQUASH = 9;
/** A knock on the nose tips the car forward onto it (and one on the tail tips it back) this fast (radians per second), fully. */
const KNOCK_TIP = 0.8;
/** Wheels crossing a road's edge faster than this (m/s) hop the body... */
const HOPS_FROM = 2;
/** ...up this fast (m/s) at speed... */
const CURB_HOP = 1.4;
/** ...tipping that end of the car up this fast (radians per second)... */
const CURB_TIP = 0.9;
/** ...fully from this speed (m/s, about 22 mph). */
const FULL_HOP = 10;
/** Where a car with no wheels found sits on the ground: four corners, a little in from a car's (metres; left and front are +). */
const STAND_IN_CONTACTS: Contact[] = [
  { x: 0.9, z: 1.5, front: true }, { x: -0.9, z: 1.5, front: true },
  { x: 0.9, z: -1.5, front: false }, { x: -0.9, z: -1.5, front: false },
];
/** In a jump the wheels hang this far (metres) below where they sit on the ground. */
const WHEEL_DROOP = 0.1;
/** Scraping along a wall faster than this (m/s) throws sparks and grinds. */
const SCRAPES_FROM = 3;
/** The brakes squeal above this speed (m/s, about 18 mph). */
const BRAKE_SQUEAL_FROM = 8;
/** Sparks a second at a fast scrape. */
const SPARK_RATE = 60;
const SPARKS = ['#ffe08a', '#ffb347', '#ff8a2a'];
/** Knocking something over is a smaller knock for the car than hitting a wall: this share of its shake. */
const SMASH_KNOCK = 0.7;
/** A battered car's bonnet smokes this many puffs a second, a little to a lot (see `smokiness`). */
const BONNET_SMOKE = [3, 10] as const;
/** Bonnet smoke goes from pale grey to dark as the car gets more battered. */
const LIGHT_SMOKE = new THREE.Color('#d6d6d6');
/** Exhaust: pale wisps from a car's tailpipe, darker chugs from the tractor's stack. */
const EXHAUST = new THREE.Color('#e4e4e4');
const TRACTOR_EXHAUST = new THREE.Color('#5c5c5c');
/** A backfire's flame: a hot core and an orange edge. */
const POP_FLAME = ['#ffd45a', '#ff8a1e'] as const;
const POP_SMOKE = '#6a6a6a';
const DARK_SMOKE = new THREE.Color('#3b3b3b');
/** Bits that fly off in a knock: chips of paint, dark trim and glass. */
const TRIM = '#2b2b2b';
const GLASS = '#cfe3ee';
/** A passenger says something about a jump that kept the car in the air at least this long (seconds). */
const JUMP_TALK = 0.4;
/** ...a crash at least this hard (0 to 1, see `damage.ts`)... */
const CRASH_TALK = 0.15;
/** ...grinding along a wall at least this much... */
const SCRAPE_TALK = 0.3;
/** ...a drift this sideways (radians) held this long (seconds)... */
const DRIFT_TALK = [0.5, 0.8] as const;
/** ...going this share of the car's top speed for this long... */
const FAST_TALK = [0.9, 2.5] as const;
/** ...or crawling slower than this (m/s) for this long, while not at their stop. */
const SLOW_TALK = [1.5, 7] as const;
/** Bumping into someone out walking is a soft knock (0 to 1: the thump, the camera's shake and the controller's rumble). */
const PERSON_BUMP = 0.24;
/** Speech bubbles sit this high over the car's base and over a walker's feet (metres). */
const BUBBLE_OVER_CAR = 2.6;
const BUBBLE_OVER_WALKER = 2.3;
/** Each car's horn: how high it sounds (the taxi's is 1). The hatchback beeps, the tractor honks low. */
const HORN_PITCH: Record<CarKind, number> = { taxi: 1, hatchback: 1.22, pickup: 0.84, tractor: 0.68, bus: 0.6 };
/** The horn sounds at most this often (seconds), so holding the key doesn't drone. */
const HORN_EVERY = 0.3;
/** People out walking within this far (metres) hear the horn and say something. */
const HORN_HEARD_WITHIN = 16;
/** People out walking further than this (metres) don't notice you. */
const NOTICED_WITHIN = 9;
/** You overhear groups of friends chatting while you drive slower than this (m/s, about 18 mph). */
const OVERHEAR_SPEED = 8;
/** Snowmen burst into this many lumps of snow... */
const SNOW_LUMPS = 14;
/** ...and the car keeps this share of its speed. */
const KEPT_AFTER_SNOWMAN = 0.93;
/** ...and this share after knocking over a shop's sandwich board. */
const KEPT_AFTER_BOARD = 0.96;
const SNOW = '#f4f7fb';
/** What the hint line says once you drive with a controller. */
/** The games to play: taking fares against the clock, errands, free drive, a timed run round a loop, or driving a bus on its route. */
/** Other trees' leaves in a heap. */
const LEAF_MIX = ['#d9712c', '#e8c547', '#b8873a'];
/** See `fallenLeaves.ts`. */
interface LeafHeaps { at(x: number, z: number, half: number): number[]; burst(i: number): { x: number; y: number; z: number; colour: string }; putBack(): void }

type Game = 'fares' | 'errands' | 'free' | 'trial' | 'bus';
const GAMES: Game[] = ['fares', 'errands', 'free', 'trial', 'bus'];
/** Each game's button, shown while you're playing one of the others. */
const GAME_BUTTONS: Record<Game, { words: string; title: string }> = {
  fares: { words: '🚕 Take fares', title: 'Pick up passengers against the clock' },
  errands: { words: '📦 Errands', title: 'Short jobs around Pullman, each with something to look after on the way' },
  free: { words: '🌳 Free drive', title: 'No clock, no passengers: just cruise, smash and hunt for golden lentils' },
  trial: { words: '🏁 Time trial', title: `One lap of the ${DOWNTOWN.name.toLowerCase()} against the clock, through the gates in order` },
  bus: { words: '🚌 Drive a bus', title: 'Drive a real bus route: stop at every stop, on time and smoothly' },
};
/** The camera stays close behind you on foot (metres). */
const CAMERA_ON_FOOT = { back: 5.4, up: 2.5 };
/** On a phone held upright it stands back, so your feet clear the buttons. */
const CAMERA_ON_FOOT_UPRIGHT = { back: 7.4, up: 2.9 };
/** Further from your car than this (metres), you can have it brought to you. */
const CAR_FAR_OFF = 40;
/** Jumping this high (metres), you clear a fence. */
const HOPS_OVER = 0.7;
/** A wave lasts this long (seconds). */
const WAVES_FOR = 1.6;
const LENTIL_GOLD = new THREE.Color('#ffc145');
const PAD_HINT = '🎮 Stick or D-pad steer · RT/R2 go · LT/L2 brake · B/○ drift · X/□ horn · Y/△ next game · LB/L1 car · View/Create stop';
/** Pulling the brake trigger past this, while steering past this, at speed, drifts (as Brake + steer does on the keyboard). */
const PAD_BRAKE_DRIFT = 0.5;
const PAD_STEER_DRIFT = 0.3;
/** How much of a jump's height the chase camera rises with. */
const CAMERA_RISES = 0.35;
/** The chase camera looks this share of the way from the car's nose to where it's actually going in a drift. */
const CAMERA_FOLLOWS_SLIDE = 0.5;
/** The chase camera closes the gap to its spot this fast (share per second), so it hangs back a little at speed. */
const CAMERA_CATCHES_UP = 5;

interface Held { gas: boolean; brake: boolean; left: boolean; right: boolean; handbrake: boolean }

/**
 * Drive mode: the first piece of the driving game. You get a car on the
 * nearest street, drive it around Pullman with the keyboard (or on-screen
 * pedals on a phone), and a chase camera follows. Map controls are switched
 * off while you drive and handed back, looking at the car, when you stop.
 */
export class DriveMode {
  active = false;
  /** The car being driven: where it is, its heading (0 = +z) and speed (m/s). */
  get driving(): CarState | undefined { return this.active ? this.car : undefined; }

  /** You, as the deer see you: your car, or you on foot. Null when you're just looking at the map. */
  get threat(): { x: number; z: number; speed: number; onFoot: boolean } | null { return this.active ? { ...this.here, onFoot: !!this.walker } : null; }
  onStop?: () => void;
  /** Real places passengers wait at and want to go to (set before driving starts). */
  places: Spot[] = [];
  /** Other cars and buses near a spot, as circles to bump into. */
  traffic?: (x: number, z: number, within: number) => VehicleCircle[];
  /** Where the crop duster's flying, or null while it's put away. */
  plane: () => { x: number; y: number; z: number } | null = () => null;
  private planeAway = Infinity;
  /** The holiday decorations, while they're up: snowmen to smash and a big tree to bump off (see `holidays.ts`). */
  festive?: () => FestiveThings | null;
  /** Fall's heaps of leaves along the streets, to drive through. */
  leafHeaps: LeafHeaps | null = null;
  /** The chalk boards outside downtown's shops, to knock over. */
  sandwichBoards: Pick<SandwichBoards, 'at' | 'knock'> | null = null;
  /** The school buses on their rounds: what one says of how you drove by it, if anything (see `schoolRoutes.ts`). */
  schoolBuses: { says(car: { x: number; z: number; heading: number; speed: number }): string | null } | null = null;
  /** The lawn sprinklers, which rinse a dirty car a little (see `sprinklers.ts`). */
  sprinklers: { wets(x: number, z: number): boolean } | null = null;
  /** Downtown's bolted-down lamp posts, benches, bike racks and bins, to bump off (see `streetFurniture.ts`). */
  furniture?: FurnitureIndex;
  /** The made-up traffic, if there is any yet: it reacts to you, gets shoved and honks. */
  reactive?: () => ReactiveTraffic | null;
  /** Half the drawing height in device pixels, so the car's lamps stay the right size. */
  set lightScale(value: number) {
    this.lights.scale.value = value;
  }

  /** How dark it is: 0 by day, 1 at full night (set each frame). The headlights come on after dusk. */
  night = 0;
  /** What the weather has done to the road (set each frame): snow and rain make it slippery. */
  surface: Surface = DRY;
  private readonly lights = new Headlights();
  /** How far the car's nose and tail reach from its middle (metres), for placing its lamps. */
  private ends = { front: 2.2, back: 2.2 };
  /** Where the car's lamps are, for their glow: the model's own, or at the stand-in's nose and tail. */
  private lamps: LampSpots = standInLamps(2.2, 2.2);
  /** When a bus may next honk at you (on the drive's clock). */
  private busHonkAfter = 0;
  /** Trees and garden fences: small ones get knocked over, big trees are bumped off. */
  scenery?: Scenery;
  private car: CarState = { x: 0, z: 0, heading: 0, speed: 0 };
  private readonly held: Held = { gas: false, brake: false, left: false, right: false, handbrake: false };
  private readonly skids = new SkidMarks();
  /** Lighter scuffs from the front tyres while the car runs wide. */
  private readonly scuffs = new SkidMarks(SCRUB_MARKS, 'drive-scuff-marks');
  private readonly puffs = new Puffs();
  /** Water or snow thrown up by the wheels, and smoke from a battered bonnet: see-through mist. */
  private readonly spray = new Puffs({ mist: true });
  private readonly sprayTint = new THREE.Color();
  /** Dents, cracked windows and wear: just for fun, and put right each round. */
  private readonly damage = new CarDamage();
  /** The car's paint (vertex colours), and its glass, see-through so the people inside show. */
  private readonly paint: THREE.MeshLambertMaterial;
  private readonly glass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false });
  /** The driver at the wheel and whoever's riding with you (see `riders.ts`). */
  private readonly riders: Riders;
  /** How many passengers have got in, so each new one looks different; and the one riding now. */
  private passengersCarried = 0;
  private ridingNow: unknown = null;
  /** Bits thrown off the car in a hard knock. */
  private readonly debris = new Debris();
  private smokeDue = 0;
  /** Exhaust puffs owed (see `puffExhaust`), when the drift pops, and the wind streaks at full speed. */
  private exhaustDue = 0;
  private readonly pops = new DriftPops();
  private readonly streaks = new SpeedStreaks();
  private readonly tailpipeAt = new THREE.Vector3();
  /** How far the steering is turned (-1 to 1): it eases towards the keys rather than jumping. */
  private steerNow = 0;
  /** The turn signal going, and whether it was lit last frame (for the relay's tick). */
  private signal: TurnSignal = NO_SIGNAL;
  private signalLit = false;
  /** The horn can sound again from this time on the clock. */
  private hornAfter = 0;
  /** The body's lean out of a turn and its nose dip under braking (radians), for the feel of weight. */
  private lean = 0;
  private dip = 0;
  /** How fast the lean and the nose dip are swinging (radians per second): they're on springs, so the car rocks back past level when you stop. */
  private leanSpeed = 0;
  private dipSpeed = 0;
  /** The body bobbing up and down on its springs (metres above where it sits), and its cartoon squash (see `springs.ts`). */
  private bob: Spring = AT_REST;
  private squash: { side: Spring; tall: Spring; long: Spring } = { side: AT_REST, tall: AT_REST, long: AT_REST };
  /** Whether the front and back wheels were on the street last frame, to hop the body as they cross its edge (null in the air). */
  private wasOnRoad: { front: boolean; back: boolean } | null = null;
  /** How hard the car is scraping along a wall this frame (0 to 1), and where. */
  private scraping = 0;
  private readonly scrapeAt = { x: 0, z: 0, nx: 0, nz: 0 };
  private sparksDue = 0;
  /** Sparks from scraping along walls. */
  private readonly sparks = new Debris({ glow: true });
  private readonly smokeTint = new THREE.Color();
  private readonly onCar = new THREE.Vector3();
  /** Puffs owed but not yet made (they come a whole one at a time). */
  private puffsDue = 0;
  private snowDue = 0;
  /** The camera's usual view angle, put back when driving stops. */
  private usualFov = 45;
  /** Where the back wheels were last frame, while leaving tyre marks. */
  private wheels: [number, number, number, number] | null = null;
  /** Where the front wheels were last frame, while they scuff the road running wide. */
  private fronts: [number, number, number, number] | null = null;
  private readonly mesh: THREE.Mesh;
  /**
   * The wheels sit in their own group, which follows the ground but not the body's lean and nose
   * dip, so the body rocks on its wheels (see `wheels.ts`).
   */
  private readonly wheelRig = new THREE.Group();
  private wheelParts: { wheel: Wheel; mesh: THREE.Mesh }[] = [];
  private wheelTurn: WheelTurn = STILL_WHEELS;
  /** The streets as drawn (set by the map), and the top of them for the wheels, worked out the first time someone drives. */
  drawnRoads: THREE.Object3D | null = null;
  private roadTops: RoadTops | null = null;
  /** Where the back wheels are on the car you're in: how far behind its middle, and how far either side. Tyre marks and smoke come from there. */
  private backWheels = { axle: REAR_AXLE, track: WHEEL_TRACK };
  /** The same for the front wheels (how far ahead of its middle): running wide, they scuff the road. */
  private frontWheels = { axle: FRONT_AXLE, track: WHEEL_TRACK };
  /** How far the wheels hang below the body (metres): they drop a little in a jump and settle back on landing. */
  private droop = 0;
  /** Where the wheels touch the ground, and how far each one's spring is stretched (+) or squashed (-) to reach it. */
  private contacts: Contact[] = STAND_IN_CONTACTS;
  private springs: number[] = [];
  private readonly panel: HTMLElement;
  private readonly pad: HTMLElement;
  private readonly speedo: HTMLElement;
  /** The speed dial in the corner, with the gear and a rev counter. */
  private readonly dial = new SpeedDial();
  private readonly hint: HTMLElement;
  /** Game controllers (see `gamepad.ts`), and what the one in use says this frame. */
  private readonly pads = new PadReader();
  private padNow: PadState | null = null;
  private usingPad = false;
  private readonly job: HTMLElement;
  private readonly markers: PassengerMarkers;
  private shift: Shift | null = null;
  private round = new Round();
  private readonly clockShown: HTMLElement;
  private readonly cashShown: HTMLElement;
  private readonly again: HTMLButtonElement;
  private readonly sound = new DriveSound();
  /** The car you picked: how it drives, how big it is and how hard it smashes. */
  private carInfo: CarInfo = carOf(readChoice());
  private bestScore = new BestScore(undefined, bestKeyFor(this.carInfo.kind));
  private readonly carButtons: HTMLElement;
  private readonly muteButton: HTMLButtonElement;
  private readonly menuButton: HTMLButtonElement;
  private menuOpen = false;
  /** The menu is open to start with, and folds away by itself the first time you pull away. */
  private foldsAway = false;
  /** The whole seconds left when we last ticked, for the last few seconds' ticks. */
  private lastTick = Infinity;
  /** The rush-bonus seconds left last frame, to notice when they run out. */
  private rushLeft = 0;
  /** A message shown for a few seconds after a drop-off, and when it goes. */
  private news = '';
  private newsUntil = 0;
  private clock = 0;
  private readonly look = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();
  /** The camera trailing round behind the car, and which way it looks, catching up after it turns. */
  private cameraSwing = settled(0);
  private cameraLook = settled(0);
  private readonly sightFrom = new THREE.Vector3();
  /** A little camera shake after a bump, fading out. */
  private shake = 0;
  /** Whether the car you're in is drawn with its model (true) or its stand-in shape. */
  private modelShown = false;
  /** Whoever's riding with you, and what they say (see `chatter.ts`). */
  private readonly chatter = new Chatter();
  private readonly riderBubble = new SpeechBubble('rider');
  private readonly streetBubble = new SpeechBubble('street');
  /** Over whoever's talking in a group of friends you drive slowly past, and which line it was, so each is shown once. */
  private readonly groupBubble = new SpeechBubble('street');
  private talker = -1;
  private heardLine = -1;
  /** Where the person out walking who last called out is (index into the people spots), or -1. */
  private caller = -1;
  private shoutedAt = -Infinity;
  private greetedAt = -Infinity;
  /** How long (seconds) the car's been drifting, flat out, and crawling with a passenger. */
  private driftFor = 0;
  private fastFor = 0;
  private slowFor = 0;
  /**
   * Which game: taking fares against the clock, free drive (no clock and no passengers, just
   * cruising and smashing: see `freeDrive.ts`), or a timed run round a loop (see `timeTrial.ts`).
   */
  private game: Game = 'fares';
  private tally = new FreeDriveTally();
  /** The buttons for the other games. */
  private readonly modeButtons: HTMLButtonElement[];
  /** The bus route to drive (set before driving starts), or none if the timetable hasn't got it. */
  busRoute: BusRoute | null = null;
  /** The painting the bus you drive wears, once it's painted (see `busWrap.ts`), and the material and sign made from it. */
  busPainting: Promise<Painting> | null = null;
  /** Called with the bus's material once it's made, so it can catch the lamplight. */
  onNewPaint: ((paint: THREE.MeshLambertMaterial) => void) | null = null;
  private busPaint: THREE.MeshLambertMaterial | null = null;
  /** How dirty the car is, how that looks, the car wash, and how dirty it was when it went in. */
  readonly grime = new Grime();
  private readonly grimePaint = new GrimePaint();
  carWashes: readonly CarWash[] = [];
  private dirtyGoingIn = 0;
  private busSign: THREE.Object3D | null = null;
  /** The bus trip under way, if that's the game, with the best score so far and the marks on the road. */
  private run: BusRun | null = null;
  private bestRun: BestRun | null = null;
  private stopMarks: BusStopMarks | null = null;
  private runResult = '';
  /** Every street on the map (set before driving starts), to find an errand's way by, and the ways found so far. */
  streets: readonly MapRoad[] = [];
  private readonly ways = new Map<Errand, ShapeLine | null>();
  /** The errand under way, if that's the game, with the best score so far, its load and the marks on the road. */
  private errand: ErrandRun | null = null;
  private bestErrand: BestErrand | null = null;
  private load: TruckLoad | null = null;
  private queueCars: QueueCars | null = null;
  private waved = 0;
  /** The driver behind the tractor who's grumbling, and what they said. */
  private grumbler: { car: WaitingCar; line: string } | null = null;
  private errandMarks: BusStopMarks | null = null;
  /** The flags on a taxi full of fans. */
  private flags: CarFlags | null = null;
  /** The snow day's blade and cleared street, made the first time it's played. */
  private plough: PloughPicture | null = null;
  private scened: Scene | null = null;
  /** Called when an errand wants the town a certain way, and with null when it's done with it. */
  onScene: ((scene: Scene | null) => void) | null = null;
  /** The errand picked in the menu, and what's been built for each one so far. */
  private errandPicked: Errand = ERRANDS[0];
  private readonly errandSets = new Map<Errand, { load: TruckLoad | null; queue: QueueCars | null; marks: BusStopMarks }>();
  private readonly errandButtons: HTMLElement;
  private errandResult = '';
  /** The golden lentils hidden around town, which ones you've found, and the book their stories go in. */
  private readonly scrapbook = new Scrapbook();
  private readonly glints = new LentilGlints((x, z) => this.standingAt(x, z));
  /** Close calls, slides and jumps in a row, and the sign that counts them. */
  private daring = new Daring();
  private readonly daringSign = new DaringSign();
  /** Free drive's hay-bale jumps (built on your first drive), your best off each, and the one you're flying off. */
  private ramps: JumpRampPicture | null = null;
  private readonly jumps = new JumpBook();
  private readonly album = new StickerAlbum(this.scrapbook, this.jumps, () => this.busRoute);
  private readonly pages = new ScrapbookPages(this.scrapbook, this.album);
  private flyingOff: JumpRamp | null = null;
  private onRamp: JumpRamp | null = null;
  private readonly bookButton: HTMLButtonElement;
  /** You, when you're out of the car (free drive only), how high the ground under you is, who you're being and when you'll have finished waving. */
  private walker: Walker | null = null;
  private footing = 0;
  private walkingAs: HeroKind = lastHero();
  private wavingUntil = 0;
  /** The Cook and the Farmer, once they've downloaded, and whether they're on their way. */
  private strollers: Strollers | null = null;
  private gettingOut = false;
  private readonly doorButton: HTMLButtonElement;
  private readonly heroButtons: HTMLElement;
  /** The hardest knock the vehicle took this frame (0 to 1): bus passengers feel it. */
  private knocked = 0;
  /** The timed run under way, if that's the game, with this car's best lap and the gates on the road. */
  private trial: TimeTrial | null = null;
  private bestLap: BestLap | null = null;
  private gates: TrialGates | null = null;
  /** What the last timed run came to, shown once it's over. */
  private trialResult = '';
  /** How high the car sat last frame (it starts up on a bridge if it starts on one). */
  private height = Infinity;
  /** How high the car is, and whether it's flying off a jump. */
  private air: Air = grounded(0);
  /** The car's nose-up tilt while flying (radians). */
  private pitch = 0;
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly controls: MapControls,
    private readonly terrain: Terrain,
    private readonly roads: RoadIndex,
    private readonly buildings: BuildingIndex,
  ) {
    const paint = this.paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    // Brush strokes that move with the car, like the traffic's.
    carFinish(paint);
    this.grimePaint.on(paint);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), [paint, this.glass]);
    this.mesh.add(this.damage.cracks);
    this.riders = new Riders(paint);
    this.mesh.add(this.riders.group);
    this.mesh.name = 'drive-car';
    this.mesh.castShadow = true;
    this.wheelRig.name = 'drive-car-wheels';
    this.useShape(carShape(this.carInfo.kind));

    this.panel = document.createElement('div');
    this.panel.className = 'drive-panel';
    this.panel.hidden = true;
    this.panel.innerHTML = `
      <div class="drive-readout">
        <div class="drive-speed" aria-live="off"><span>0</span> mph</div>
        <div class="drive-clock" title="Time left: it starts when your first passenger gets in">⏱ <span>2:00</span></div>
        <div class="drive-cash"></div>
        <button type="button" class="drive-toggle" aria-controls="drive-menu"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path class="bars" d="M3 4.6q7-.8 14 0M3 10.2q7 .7 14-.2M3 15.6q7-.6 14 .1"/><path class="cross" d="M4.5 4.5 15.5 15.5M15.5 4.5 4.5 15.5"/></svg></button>
      </div>
      <div class="drive-job" aria-live="polite"></div>
      <button type="button" class="drive-again" hidden>Drive again</button>
      <button type="button" class="drive-mode drive-door" hidden></button>
      <div class="drive-menu" id="drive-menu">
      <div class="drive-cars" role="group" aria-label="Pick a car">${CARS.map((c, i) =>
        `<button type="button" data-car="${c.kind}" title="${c.name}: ${c.about} (key ${i + 1})"><span aria-hidden="true">${c.emoji}</span>${c.name}</button>`).join('')}</div>
      <div class="drive-cars drive-errands" role="group" aria-label="Which errand" hidden>${ERRANDS.map((e) =>
        `<button type="button" data-errand="${e.id}" title="${e.brief}"><span aria-hidden="true">${e.emoji}</span>${e.name}</button>`).join('')}</div>
      <div class="drive-cars drive-heroes" role="group" aria-label="Who's out walking" hidden>
        <button type="button" data-hero="cook" title="Quick on their feet"><span aria-hidden="true">🧑‍🍳</span>The Cook</button>
        <button type="button" data-hero="farmer" title="Slow, strong and sturdy"><span aria-hidden="true">🧑‍🌾</span>The Farmer</button></div>
      <div class="drive-modes">${'<button type="button" class="drive-mode"></button>'.repeat(GAMES.length - 1)}</div>
      <div class="drive-ends"><button type="button" class="drive-stop">Stop driving</button><button type="button" class="drive-mode drive-book" title="Your stickers and best scores, and the golden lentils you've found"></button><button type="button" class="drive-mute"></button></div>
      <div class="drive-hint">W A S D or arrow keys · <span></span> · <span>H to honk</span> · M for sound · Q for this menu · Esc to stop</div>
      </div>`;
    paintIcons(this.panel);
    // On touch screens: pedals and steering along the bottom (kept outside the panel so they can sit there).
    this.pad = document.createElement('div');
    this.pad.className = 'drive-pad';
    this.pad.hidden = true;
    this.pad.setAttribute('aria-hidden', 'true');
    this.pad.innerHTML = `
      <button type="button" data-key="left">◀</button><button type="button" data-key="right">▶</button>
      <button type="button" data-key="brake">Brake</button><button type="button" data-key="gas">Go</button>
      <button type="button" class="drive-honk">Honk</button>`;
    const honk = this.pad.querySelector<HTMLButtonElement>('.drive-honk')!;
    honk.addEventListener('pointerdown', (e) => { e.preventDefault(); this.sound.wake(); this.honkHorn(); });
    document.body.append(this.panel, this.pad, this.dial.el);
    this.speedo = this.panel.querySelector('.drive-speed span')!;
    this.job = this.panel.querySelector('.drive-job')!;
    this.clockShown = this.panel.querySelector('.drive-clock')!;
    this.cashShown = this.panel.querySelector('.drive-cash')!;
    this.again = this.panel.querySelector('.drive-again')!;
    this.again.addEventListener('click', () => this.newRound());
    this.bookButton = this.panel.querySelector('.drive-book')!;
    this.bookButton.addEventListener('click', () => { this.releaseAll(); this.sound.engine(0, 0); this.sound.screech(0); this.sound.hearPlane(null); this.pages.show(); });
    this.pages.onClose = () => this.showBook();
    this.showBook();
    this.modeButtons = [...this.panel.querySelectorAll<HTMLButtonElement>('.drive-modes .drive-mode')];
    for (const button of this.modeButtons) button.addEventListener('click', () => this.play(button.dataset.game as Game));
    this.carButtons = this.panel.querySelector('.drive-cars')!;
    for (const button of this.carButtons.querySelectorAll<HTMLButtonElement>('button')) {
      button.addEventListener('click', () => this.pickCar(button.dataset.car as CarKind));
    }
    this.errandButtons = this.panel.querySelector('.drive-errands')!;
    for (const button of this.errandButtons.querySelectorAll<HTMLButtonElement>('button')) {
      button.addEventListener('click', () => this.pickErrand(button.dataset.errand!));
    }
    this.doorButton = this.panel.querySelector('.drive-door')!;
    this.doorButton.addEventListener('click', () => this.useDoor());
    this.heroButtons = this.panel.querySelector('.drive-heroes')!;
    for (const button of this.heroButtons.querySelectorAll<HTMLButtonElement>('button')) {
      button.addEventListener('click', () => this.walkAs(button.dataset.hero as HeroKind));
    }
    this.hint = this.panel.querySelector('.drive-hint')!;
    this.showCarButtons();
    this.menuButton = this.panel.querySelector('.drive-toggle')!;
    this.menuButton.addEventListener('click', () => this.showMenu(!this.menuOpen));
    this.muteButton = this.panel.querySelector('.drive-mute')!;
    addEventListener('gamepadconnected', () => {
      if (!this.active) return;
      this.news = '🎮 Controller ready: RT/R2 to go, LT/L2 to brake, B/○ to drift';
      this.newsUntil = this.clock + 5;
    });
    this.muteButton.addEventListener('click', () => this.toggleSound());
    this.showMute();
    // Browsers only allow sound after a tap or key press.
    this.panel.addEventListener('pointerdown', () => this.sound.wake());
    this.markers = new PassengerMarkers(terrain, (x, z) => this.standingAt(x, z));
    this.panel.querySelector('.drive-stop')!.addEventListener('click', () => this.stop());
    for (const pad of this.pad.querySelectorAll<HTMLButtonElement>('[data-key]')) {
      const key = pad.dataset.key as keyof Held;
      // On foot, the brake is for jumping.
      const set = (down: boolean) => (e: PointerEvent) => { e.preventDefault(); this.held[key === 'brake' && this.walker ? 'handbrake' : key] = down; if (down) this.sound.wake(); };
      pad.addEventListener('pointerdown', set(true));
      for (const up of ['pointerup', 'pointercancel', 'pointerleave'] as const) pad.addEventListener(up, set(false));
    }

    // Capture keys before the map's own shortcuts see them, but only while driving.
    addEventListener('keydown', (e) => this.key(e, true), { capture: true });
    addEventListener('keyup', (e) => this.key(e, false), { capture: true });
    addEventListener('blur', () => this.releaseAll());
  }

  /** The headlights' beam lights the whole scene, so every surface's shader is different with it there: see `main.ts`, which adds it early for a link straight into the game. Once it's there it stays, dark. */
  addBeam(): void { this.scene.add(this.lights.beam, this.lights.beam.target); }

  /** Puts a car on the street nearest the middle of the view, facing along it. */
  start(): boolean {
    if (this.active) return true;
    const spot = this.roads.nearestRoad(this.controls.target.x, this.controls.target.z, 2000);
    if (!spot) return false;
    this.car = { x: spot.x, z: spot.z, heading: spot.heading, speed: 0 };
    this.height = Infinity;
    const asphalt = this.drawnRoads?.getObjectByName('asphalt');
    if (!this.roadTops && asphalt instanceof THREE.Mesh) this.roadTops = roadTopsOf(asphalt.geometry);
    this.air = grounded(0);
    this.settleSprings();
    this.ramps ??= new JumpRampPicture((x, z) => this.standingAt(x, z));
    this.active = true;
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.scene.add(this.mesh, this.wheelRig, this.markers.group, this.skids.mesh, this.scuffs.mesh, this.puffs.mesh, this.spray.mesh, this.debris.mesh, this.sparks.mesh, this.lights.lamps, this.streaks.mesh, this.glints.group, this.ramps.group);
    this.addBeam();
    this.usualFov = this.camera.fov;
    this.showModel(this.carInfo.kind);
    this.sound.useCar(this.carInfo.kind, this.carInfo.handling.topSpeed);
    this.dial.useCar(mph(this.carInfo.handling.topSpeed));
    if (this.scenery) this.scene.add(this.scenery.group);
    this.newRound();
    this.sound.start();
    this.showMenu(true);
    this.foldsAway = true;
    this.panel.hidden = this.pad.hidden = this.dial.el.hidden = false;
    // (The bus route has come by now, so a trip driven another day counts too.)
    this.album.fresh();
    this.showBook();
    document.body.classList.add('driving');
    this.placeCar();
    // Start the camera right behind the car rather than swooping in from the map view.
    this.chase();
    return true;
  }

  stop(): void {
    if (!this.active) return;
    this.backInCar();
    this.active = false;
    this.releaseAll();
    this.scene.remove(this.mesh, this.wheelRig, this.markers.group, this.skids.mesh, this.scuffs.mesh, this.puffs.mesh, this.spray.mesh, this.debris.mesh, this.sparks.mesh, this.lights.lamps, this.streaks.mesh, this.glints.group);
    if (this.ramps) this.scene.remove(this.ramps.group);
    this.daring = new Daring();
    this.daringSign.hide();
    this.streaks.clear();
    this.pops.reset();
    this.lights.off();
    if (this.gates) this.scene.remove(this.gates.group);
    if (this.stopMarks) this.scene.remove(this.stopMarks.group);
    this.packUpErrand();
    this.setScene(null);
    this.pages.close();
    this.pages.hush();
    this.skids.clear();
    this.scuffs.clear();
    this.puffs.clear();
    this.spray.clear();
    this.debris.clear();
    this.sparks.clear();
    this.sound.scrape(0);
    this.quiet();
    this.steerNow = this.lean = this.dip = this.droop = 0;
    this.riders.settle();
    this.signal = NO_SIGNAL;
    this.signalLit = false;
    this.settleSprings();
    this.wheelTurn = STILL_WHEELS;
    this.camera.fov = this.usualFov;
    this.camera.updateProjectionMatrix();
    this.wheels = this.fronts = null;
    this.sound.screech(0);
    this.reactive?.()?.watch(null);
    if (this.scenery) {
      this.scene.remove(this.scenery.group);
      this.scenery.putEverythingBack();
    }
    this.festive?.()?.putBack();
    this.leafHeaps?.putBack();
    this.sound.stop();
    this.panel.hidden = this.pad.hidden = this.dial.el.hidden = true;
    document.body.classList.remove('driving');
    this.controls.target.copy(this.mesh.position);
    this.controls.enabled = true;
    this.controls.update();
    this.onStop?.();
  }

  /** A fresh round: new passengers waiting, the clock back to full and no money yet. */
  private newRound(): void {
    this.backInCar();
    this.shift = this.places.length && this.game === 'fares' ? new Shift(this.places, seededRandom(Date.now())) : null;
    this.startTrial();
    this.startRun();
    this.startErrand();
    this.tally = new FreeDriveTally();
    this.daring = new Daring();
    this.daringSign.hide();
    this.round = new Round();
    this.damage.repair();
    this.quiet();
    this.smokeDue = 0;
    this.news = '';
    this.again.hidden = true;
    this.again.textContent = 'Drive again';
    this.again.classList.remove('is-restart');
    this.lastTick = Infinity;
    const tips: string[] = [this.carWords()];
    const road = surfaceTip(this.surface);
    if (road) tips.push(road);
    // Touch screens have no space bar: tell them how to drift.
    if (this.game !== 'bus' && this.game !== 'errands' && matchMedia('(pointer: coarse)').matches) tips.push('💨 Hold Brake while steering to drift');
    if (tips.length) {
      this.news = tips.join(' · ');
      this.newsUntil = this.clock + 5;
    }
    this.shift?.fill(this.car.x, this.car.z);
    this.markers.show(this.shift?.waiting ?? [], null, this.shift?.hurried);
    if (this.game !== 'fares') this.markers.point(this.mesh.position, this.camera.position, null, this.clock);
    this.showScore();
    this.showCarButtons();
  }

  /** Switches to another game (taking fares, free drive or a timed run), starting afresh. */
  private play(game: Game): void {
    // Another errand is still the errands game.
    if ((game === this.game && game !== 'errands') || !this.canChangeGame()) return;
    this.game = game;
    // The bus game comes with its bus and an errand with its own car; the others go back to the car you picked.
    const car = game === 'bus' ? BUS : game === 'errands' ? carOf(this.errandPicked.car) : carOf(readChoice());
    if (this.carInfo !== car) this.useCar(car);
    this.quiet();
    this.newRound();
  }

  /**
   * For a timed run: the car back on the start line, facing the way round, the gates up and the
   * countdown going. Otherwise the gates come down.
   */
  private startTrial(): void {
    if (this.game !== 'trial') {
      this.trial = this.bestLap = null;
      if (this.gates) this.gates.group.visible = false;
      return;
    }
    this.trial = new TimeTrial(DOWNTOWN);
    this.bestLap = new BestLap(DOWNTOWN, this.carInfo.kind);
    this.trialResult = '';
    this.gates ??= new TrialGates(DOWNTOWN, (x, z) => this.groundAt(x, z));
    if (!this.gates.group.parent) this.scene.add(this.gates.group);
    this.gates.group.visible = true;
    this.gates.show(0);
    this.putCarAt(DOWNTOWN.start);
  }

  /** For a bus trip: the bus waiting at its first stop, with the route and the next stop marked. */
  private startRun(): void {
    this.markers.raise = this.game === 'bus' ? ARROW_OVER_BUS : 0;
    if (this.game !== 'bus' || !this.busRoute) {
      this.run = this.bestRun = null;
      if (this.stopMarks) this.stopMarks.group.visible = false;
      return;
    }
    this.run = new BusRun(this.busRoute, seededRandom(Date.now()));
    this.bestRun = new BestRun(this.busRoute);
    this.runResult = '';
    this.stopMarks ??= new BusStopMarks(this.busRoute, this.terrain, (x, z) => this.standingAt(x, z));
    if (!this.stopMarks.group.parent) this.scene.add(this.stopMarks.group);
    this.stopMarks.group.visible = true;
    this.stopMarks.show(this.run.target, this.run.waiting[this.run.next]);
    this.putCarAt(this.busRoute.stops[0]);
  }

  /** For an errand: the vehicle waiting with its load on, the way there drawn on the road and people waiting at the other end. */
  private startErrand(): void {
    this.packUpErrand();
    const errand = this.errandPicked, way = this.game === 'errands' ? this.wayFor(errand) : null;
    this.setScene((way && errand.scene) || null);
    if (!way) {
      this.errand = this.bestErrand = null;
      return;
    }
    const run = this.errand = new ErrandRun(errand, way);
    this.bestErrand = new BestErrand(errand);
    this.errandResult = '';
    this.markers.raise = ARROW_OVER_LOAD;
    let set = this.errandSets.get(errand);
    if (!set) {
      // The student rides in the car: nothing to draw but the way there.
      const queue = run.care instanceof Queue ? new QueueCars(way, (x, z) => this.groundAt(x, z)) : null;
      const load = !(run.care instanceof LoadStack) ? null : new TruckLoad(errand.id === 'move-in' ? furniturePile() : errand.id === 'market' ? producePile() : cheesePile(errand.full));
      set = { load, queue, marks: new BusStopMarks({ line: way, colour: ERRAND_LINE }, this.terrain, (x, z) => this.standingAt(x, z)) };
      this.errandSets.set(errand, set);
    }
    this.load = set.load;
    this.queueCars = set.queue;
    this.errandMarks = set.marks;
    this.waved = 0;
    this.scene.add(this.errandMarks.group);
    if (this.load) this.scene.add(this.load.group);
    if (this.queueCars) this.scene.add(this.queueCars.group);
    this.errandMarks.show({ ...run.end, waitX: errand.crowd.x, waitZ: errand.crowd.z }, WAITERS);
    this.load?.reset();
    if (run.care instanceof Plough) {
      this.plough ??= new PloughPicture((x, z) => this.groundAt(x, z));
      this.plough.reset();
      this.scene.add(this.plough.group);
    }
    if (run.care instanceof Spirit) this.scene.add((this.flags ??= new CarFlags()).group);
    this.putCarAt(run.start);
  }

  /** Takes an errand's load, cars and marks off the map. */
  private packUpErrand(): void {
    for (const part of [this.load, this.queueCars, this.errandMarks]) if (part) this.scene.remove(part.group);
    this.load = this.queueCars = this.errandMarks = null;
    if (this.plough) this.scene.remove(this.plough.group);
    if (this.flags) this.scene.remove(this.flags.group);
  }

  /** Makes the town the way an errand wants it, or puts the real day back. */
  private setScene(scene: Scene | null): void {
    if (scene === this.scened) return;
    this.scened = scene;
    this.onScene?.(scene);
  }

  private wayFor(errand: Errand): ShapeLine | null {
    if (this.streets.length === 0) return null;
    let way = this.ways.get(errand);
    if (way === undefined) this.ways.set(errand, way = wayThere(this.streets, errand));
    return way;
  }

  /** Stands the car at a spot, facing `heading`, with the camera behind it. */
  private putCarAt({ x, z, heading }: { x: number; z: number; heading: number }): void {
    this.car = { x, z, heading, speed: 0 };
    this.height = Infinity;
    this.air = grounded(0);
    this.settleSprings();
    this.wheels = null;
    this.steerNow = 0;
    if (this.active) {
      this.placeCar();
      this.chase();
    }
  }

  /** Called every frame while driving, in place of the map controls. */
  update(dt: number): void {
    if (!this.active) return;
    if (this.pages.open) {
      // The town waits while you read. Any button on a controller shuts the book.
      if (this.pads.read(connectedPads())?.actions.length) this.pages.close();
      return;
    }
    const pad = this.padNow = this.readPad();
    if (!this.active) return;
    if (this.walker) { this.goOnFoot(this.walker, dt, pad); return; }
    // Keys win when both are in use; otherwise the controller drives.
    const keySteer = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
    const wanted = keySteer !== 0 ? keySteer : pad?.steer ?? 0;
    // Brake and steer together at speed: a drift, as if pulling the handbrake.
    const brakeHeld = this.held.brake || (pad?.pedal ?? 0) < -PAD_BRAKE_DRIFT;
    const brakeDrift = brakeHeld && Math.abs(wanted) > PAD_STEER_DRIFT && this.car.speed > BRAKE_DRIFT_SPEED;
    const handbrake = this.held.handbrake || brakeDrift || !!pad?.drift;
    const drifts = handbrake && !this.run && this.car.speed > DRIFT_SPEED;
    const steer = this.steerNow = easeSteer(this.steerNow, wanted, dt, this.car.speed, this.carInfo.handling, drifts);
    const keyPedal = (this.held.gas ? 1 : 0) - (this.held.brake ? 1 : 0);
    const pedal = keyPedal !== 0 ? keyPedal : pad?.pedal ?? 0;
    // On the start line, the car waits for the countdown.
    const waiting = !!this.trial && this.trial.countdown > 0;
    const setsOff = this.run ?? this.errand;
    if (setsOff && !setsOff.started && pedal > 0) this.pullAway(setsOff);
    const input: CarInput = waiting ? { pedal: 0, steer } : this.run ? this.busInput(this.run, pedal, steer, this.held.handbrake || !!pad?.drift) : {
      pedal: brakeDrift ? Math.max(0, pedal) : pedal,
      steer,
      handbrake,
    };
    const was = this.car;
    this.knocked = 0;
    // In the air the pedals do nothing and steering only twists the car.
    const onRoad = this.roads.onRoad(this.car.x, this.car.z) || (!!this.run && onBusRoute(this.run.route, this.car.x, this.car.z));
    const next = this.air.flying ? glide(this.car, steer, dt) : stepCar(this.car, input, dt, onRoad, this.carInfo.handling, this.surface.grip);
    const turned = Math.atan2(Math.sin(next.heading - was.heading), Math.cos(next.heading - was.heading));
    const pull = dt > 0 ? { side: (turned * next.speed) / dt, along: (next.speed - was.speed) / dt } : { side: 0, along: 0 };
    const moves = dt > 0 ? {
      slowing: (Math.abs(was.speed) - Math.abs(next.speed)) / dt,
      cornering: Math.abs(Math.sin(next.heading - was.heading) * next.speed) / dt,
    } : { slowing: 0, cornering: 0 };
    this.leanInto(next, dt);
    this.riders.update(steer, next.speed, dt);
    this.carryPassenger();
    // The edge of the map is a wall.
    const t = this.terrain;
    const x = THREE.MathUtils.clamp(next.x, t.minX + 20, t.maxX - 20);
    const z = THREE.MathUtils.clamp(next.z, t.minZ + 20, t.maxZ - 20);
    this.car = this.bumpIntoThings({ ...next, x, z, speed: x !== next.x || z !== next.z ? 0 : next.speed });
    this.hearTraffic();
    this.hearPlane(dt);
    this.beDaring(dt);
    this.shake = Math.max(0, this.shake - dt * 3);
    this.scenery?.update(dt, this.car.x, this.car.z);
    this.fly(dt);
    this.hopCurbs();
    this.bounce(dt);
    this.wheelTurn = turnWheels(this.wheelTurn, {
      speed: this.car.speed, steer, pedal: input.pedal, flying: this.air.flying, grip: this.surface.grip,
      locked: !!input.handbrake && this.car.speed > DRIFT_SPEED,
    }, this.wheelRadius(true), this.wheelRadius(false), dt);
    // In a jump the wheels drop to the end of their springs; on landing they settle back.
    this.droop += ((this.air.flying ? WHEEL_DROOP : 0) - this.droop) * (1 - Math.exp(-dt * (this.air.flying ? 6 : 14)));
    this.placeCar();
    this.scrapeAlong(dt);
    this.chat(dt);
    // The turn signal blinks as you steer round a corner (not in a drift), with the relay's tick.
    const drifting = !!input.handbrake || Math.abs(this.car.drift ?? 0) > 0.2;
    this.signal = nextSignal(this.signal, steer, this.car.speed, drifting, dt);
    const lit = this.signal.side !== 0 && blinkLit(this.clock);
    if (lit !== this.signalLit) { if (this.signal.side !== 0 || this.signalLit) this.sound.signalTick(lit); this.signalLit = lit; }
    // The brake lights glow while braking (not once you're backing up), the reversing lamps while backing up.
    const reversing = this.car.speed < -0.3;
    this.lights.update(this.mesh, this.lamps, this.car.x, this.height, this.car.z, this.car.heading, this.ends.front, this.night,
      (input.pedal < 0 && !reversing) || !!input.handbrake, (gx, gz) => this.groundAt(gx, gz), reversing, this.signal, lit);
    this.leaveTyreMarks();
    this.kickUpPuffs(dt, onRoad);
    this.getDirty(dt, onRoad);
    this.smokeFromBonnet(dt);
    this.puffExhaust(dt, input.pedal);
    this.popOutOfDrifts(dt);
    this.streaks.update(this.car.x, this.height, this.car.z, this.car.heading, this.car.speed, this.carInfo.handling.topSpeed, dt);
    this.puffs.update(dt);
    this.spray.update(dt);
    this.debris.update(dt, (gx, gz) => this.groundAt(gx, gz));
    this.sparks.update(dt, (gx, gz) => this.groundAt(gx, gz));
    this.damage.dimCracks(this.night);
    this.widenView(dt);
    // The rest of the map (detail, traffic, shadows) centres on the view's target, so keep it on the car.
    this.controls.target.copy(this.mesh.position);
    this.chase(dt);
    this.speedo.textContent = String(mph(this.car.speed));
    if (this.foldsAway && Math.abs(this.car.speed) > PULLED_AWAY) this.showMenu(false);
    this.dial.update(this.car.speed, gearAt(this.car.speed, ENGINES[this.carInfo.kind], this.carInfo.handling.topSpeed));
    this.sound.engine(this.car.speed, input.pedal);
    // Tyres hardly squeal on snow, and less on a wet road.
    const squeal = this.surface.snowy ? 0.2 : 1 - 0.4 * this.surface.wet;
    const sliding = this.car.speed > DRIFT_SPEED ? Math.min(1, Math.abs(this.car.drift ?? 0) / 0.6) : 0;
    // Stamping on the brakes at speed makes the tyres squeal a little too.
    const braking = input.pedal < 0 && this.car.speed > BRAKE_SQUEAL_FROM ? 0.3 * Math.min(1, (this.car.speed - BRAKE_SQUEAL_FROM) / 12) : 0;
    // Running wide in a fast corner, past the tyres' grip, they squeal too.
    const pushing = 0.6 * Math.min(1, (this.car.pushing ?? 0) * 2);
    this.sound.screech(this.air.flying ? 0 : Math.max(sliding, braking, pushing) * squeal);
    this.sound.hiss(this.air.flying ? 0 : beingWashed(this.car.x, this.car.z) ? 1 : this.surface.wet * Math.min(1, Math.abs(this.car.speed) / 20));
    this.clock += dt;
    if (this.round.tick(dt)) this.timeUp();
    this.tickLastSeconds();
    this.lookForLentils(dt);
    if (this.game === 'free') this.freeDrive();
    else if (this.game === 'trial') this.runTrial(dt, was.x, was.z);
    else if (this.game === 'bus') this.runBus(dt, moves);
    else if (this.game === 'errands') this.runErrand(dt, { ...pull, knock: this.knocked });
    else if (!this.round.over) this.runShift();
    this.showDoor();
    this.showScore();
  }

  /** Where you are: in the car, or on foot. */
  private get here(): { x: number; z: number; heading: number; speed: number; drift?: number } { return this.walker ?? this.car; }

  /** Gets you out of the car, or into it; if it's far off, has it brought to the nearest street first. */
  private useDoor(): void {
    if (!this.active || this.game !== 'free') return;
    if (this.walker) {
      if (this.nearCar(this.walker)) { this.backInCar(); this.sound.door(); } else if (this.farFromCar(this.walker)) this.callCar(this.walker);
    } else if (this.canGetOut()) void this.getOut();
  }

  private canGetOut(): boolean { return this.game === 'free' && !this.air.flying && Math.abs(this.car.speed) < STOPPED; }

  private nearCar({ x, z }: Walker): boolean {
    return Math.hypot(x - this.car.x, z - this.car.z) < REACHES_CAR || this.parked().some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1.6);
  }

  /** The car you got out of, as circles to walk round. */
  private parked(): Circle[] { return vehicleCircles(this.car.x, this.car.z, this.car.heading, this.ends.front + this.ends.back, 2); }

  private farFromCar({ x, z }: Walker): boolean { return Math.hypot(x - this.car.x, z - this.car.z) > CAR_FAR_OFF; }

  private async getOut(): Promise<void> {
    if (this.gettingOut) return;
    this.gettingOut = true;
    if (!this.strollers) { this.news = '🚶 Getting out…'; this.newsUntil = this.clock + 10; }
    try {
      this.strollers ??= await (await import('./strollers')).Strollers.load();
    } catch (err) {
      console.error('Nobody could get out', err);
      this.news = 'Sorry, the car door is stuck. Check your connection and try again';
      this.newsUntil = this.clock + 4;
      return;
    } finally {
      this.gettingOut = false;
    }
    // (It took a moment to download: you may have driven off.)
    if (!this.active || !this.canGetOut() || this.walker) return;
    const walker = besideCar(this.car, { width: 1, length: Math.max(this.ends.front, this.ends.back) }, (x, z) => !!this.solidAt(x, z));
    if (!walker) {
      this.news = 'No room to open the door here';
      this.newsUntil = this.clock + 3;
      return;
    }
    this.car = { ...this.car, speed: 0 };
    this.walker = walker;
    this.footing = this.height;
    this.releaseAll();
    this.lights.off();
    this.sound.engineOff();
    this.sound.door();
    this.strollers.show(this.walkingAs);
    this.strollers.update(0, this.clock, walker, this.footing, false);
    this.scene.add(this.strollers.group);
    this.camera.fov = this.usualFov;
    this.camera.updateProjectionMatrix();
    this.news = matchMedia('(pointer: coarse)').matches ? 'Hold Go to run and steer to turn. Get back in when you\'re by the car' : 'W A S D or arrow keys to run · Space to jump · H to wave · F by the car to get in';
    this.newsUntil = this.clock + 5;
    this.chase();
    this.showOnFoot();
  }

  /** Puts you back at the wheel. */
  private backInCar(): void {
    if (!this.walker) return;
    this.walker = null;
    this.releaseAll();
    if (this.strollers) this.scene.remove(this.strollers.group);
    this.placeCar();
    this.chase();
    this.showOnFoot();
  }

  /** Has the car brought round to the street nearest you. */
  private callCar(walker: Walker): void {
    const kerb = this.roads.nearestRoad(walker.x, walker.z, 400);
    if (!kerb) return;
    // Not on top of you.
    const away = Math.hypot(kerb.x - walker.x, kerb.z - walker.z) < 4 ? 6 : 0;
    this.car = { x: kerb.x + Math.sin(kerb.heading) * away, z: kerb.z + Math.cos(kerb.heading) * away, heading: kerb.heading, speed: 0 };
    this.height = Infinity;
    this.wheels = this.fronts = null;
    this.placeCar();
    this.sound.honk(HORN_PITCH[this.carInfo.kind], 0.7, false);
    this.news = `${this.carInfo.emoji} Your car's waiting on the street`;
    this.newsUntil = this.clock + 4;
  }

  private walkAs(kind: HeroKind): void {
    this.walkingAs = kind;
    rememberHero(kind);
    this.strollers?.show(kind);
    this.showOnFoot();
  }

  /** A frame on foot, in place of the car's. */
  private goOnFoot(was: Walker, dt: number, pad: PadState | null): void {
    const { held } = this, strollers = this.strollers!;
    const turn = (held.right ? 1 : 0) - (held.left ? 1 : 0), ahead = (held.gas ? 1 : 0) - (held.brake ? 1 : 0);
    const next = walk(was, { turn: turn || (pad?.steer ?? 0), ahead: ahead || (pad?.pedal ?? 0), jump: held.handbrake || !!pad?.drift }, dt, strollers.run);
    const t = this.terrain;
    next.x = THREE.MathUtils.clamp(next.x, t.minX + 20, t.maxX - 20);
    next.z = THREE.MathUtils.clamp(next.z, t.minZ + 20, t.maxZ - 20);
    const cars = [...this.traffic?.(next.x, next.z, 20) ?? [], ...this.parked()];
    const walker = this.walker = keepOut(next, cars, (x, z) => this.solidAt(x, z, next.up));
    // (Not a step up on to a bridge overhead, nor off one.)
    this.footing = this.roadTops?.at(walker.x, walker.z, this.footing) ?? this.roads.bridgeDeckAt(walker.x, walker.z, this.footing) ?? this.terrain.heightAt(walker.x, walker.z);
    this.footing += this.rampRise(walker.x, walker.z);
    if (was.up > 0 && walker.up === 0) this.sound.bump(0.12);
    strollers.update(dt, this.clock, walker, this.footing, this.clock < this.wavingUntil);
    this.clock += dt;
    this.hearTraffic();
    this.hearPlane(dt);
    this.chat(dt);
    this.scenery?.update(dt, walker.x, walker.z);
    this.shake = Math.max(0, this.shake - dt * 3);
    this.puffs.update(dt);
    this.spray.update(dt);
    this.debris.update(dt, (gx, gz) => this.groundAt(gx, gz));
    this.sparks.update(dt, (gx, gz) => this.groundAt(gx, gz));
    this.controls.target.set(walker.x, this.footing, walker.z);
    this.chase(dt);
    this.speedo.textContent = String(mph(walker.speed));
    if (this.foldsAway && Math.abs(walker.speed) > PULLED_AWAY) this.showMenu(false);
    this.lookForLentils(dt);
    this.freeDrive();
    this.showDoor();
  }

  /** Walls, posts, trees and fences: how to step back out of whatever's at (x, z). High enough `up`, you're over the fences. */
  private solidAt(x: number, z: number, up = 0): Push | null {
    const push = this.buildings.push(x, z, BODY) ?? this.furniture?.push(x, z, BODY)
      ?? (this.game === 'free' ? pushOffRamp(x, z, BODY, this.walker ?? this.car) : null);
    if (push) return push;
    for (const thing of this.scenery?.near(x, z) ?? []) {
      const met = thing.big || up < HOPS_OVER ? meet(x, z, BODY, 0, thing) : null;
      if (met && met !== 'smash') return met;
    }
    const tree = this.festive?.()?.tree;
    return tree ? pushOutOfCircle(x, z, BODY, tree) : null;
  }

  /** The door button: Get out when you've stopped in free drive, Get in by the car, or have the car brought when it's far away. */
  private showDoor(): void {
    const { walker } = this, near = !!walker && this.nearCar(walker);
    const words = near ? `${this.carInfo.emoji} Get in` : walker ? `${this.carInfo.emoji} Call your car` : '🚶 Get out and walk';
    const shown = walker ? near || this.farFromCar(walker) : this.canGetOut();
    if (this.doorButton.hidden === shown) this.doorButton.hidden = !shown;
    if (shown && this.doorButton.dataset.words !== words) {
      this.doorButton.dataset.words = words;
      setIconText(this.doorButton, words);
      this.doorButton.title = `${words.replace(/^\S+ /, '')} (F)`;
    }
  }

  /** What the menu and the touch buttons offer, in the car or on foot. */
  private showOnFoot(): void {
    const onFoot = !!this.walker;
    this.pad.querySelector('[data-key="brake"]')!.textContent = onFoot ? 'Jump' : 'Brake';
    this.pad.querySelector('.drive-honk')!.textContent = onFoot ? 'Wave' : 'Honk';
    this.heroButtons.hidden = !onFoot;
    for (const button of this.heroButtons.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.hero === this.walkingAs));
    this.dial.el.hidden = onFoot || !this.active;
    this.showCarButtons();
    this.showDoor();
  }

  /** Reads the controller (if there is one) and acts on its one-off buttons. */
  private readPad(): PadState | null {
    const pad = this.pads.read(connectedPads());
    if (!pad) return null;
    if (!this.usingPad && (pad.steer !== 0 || pad.pedal !== 0 || pad.drift || pad.actions.length)) {
      this.usingPad = true;
      setIconText(this.hint, PAD_HINT);
    }
    for (const action of pad.actions) {
      if (action === 'stop') { this.stop(); return null; }
      if (action === 'start' && !this.again.hidden) this.newRound();
      // Y cycles through the games, like the buttons: never mid-ride or mid-run.
      if (action === 'freeDrive') { const games = this.games(); this.play(games[(games.indexOf(this.game) + 1) % games.length]); }
      if (action === 'sound') this.toggleSound();
      if (action === 'horn') this.honkHorn();
      if (action === 'door') this.useDoor();
      if (action === 'nextCar' && this.canPickCar()) {
        const at = CARS.findIndex((c) => c.kind === this.carInfo.kind);
        this.pickCar(CARS[(at + 1) % CARS.length].kind);
      }
    }
    return pad;
  }

  /** A shake of the controller in your hands (if it can), `strength` 0 to 1. */
  private rumble(strength: number, ms = 120): void {
    if (!this.padNow || strength <= 0.05) return;
    const actuator = connectedPads()?.[this.padNow.index]?.vibrationActuator;
    actuator?.playEffect?.('dual-rumble', {
      duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.6),
    }).catch(() => { /* this controller can't rumble: fine */ });
  }

  /** Free drive: keeps the tally of your top speed and shows it (or a tip, while one's up). */
  private freeDrive(): void {
    if (!this.walker) this.tally.speed(this.car.speed);
    const glinting = this.scrapbook.near(this.here.x, this.here.z, GLINTS_WITHIN);
    const ramp = this.jumps.near(this.here.x, this.here.z);
    setIconText(this.job, this.clock < this.newsUntil ? this.news : glinting ? '🟡 Something golden is glinting close by…' : ramp ? `🛫 A hay-bale jump close by: ${ramp.name}. Look for the red flags` : this.walker ? '🚶 Out for a walk' : this.tally.words());
  }

  /** Turns the golden lentils, and picks one up when you drive up to it. */
  private lookForLentils(dt: number): void {
    this.glints.update(this.clock, this.here.x, this.here.z, this.scrapbook);
    this.ramps!.group.visible = this.game === 'free';
    this.ramps!.update(this.here.x, this.here.z);
    this.pages.update(dt);
    const lentil = this.scrapbook.pickUp(this.here.x, this.here.z);
    if (lentil) this.foundLentil(lentil);
  }

  /** A burst of gold and a new page: the story straight away in free drive, and saved for later when you're busy with another game. */
  private foundLentil(lentil: GoldenLentil): void {
    const y = this.standingAt(lentil.x, lentil.z) + 1.3;
    for (let i = 0; i < 24; i++) {
      const way = (i / 24) * Math.PI * 2, out = 2 + (i % 4);
      this.debris.add({ x: lentil.x, y, z: lentil.z, vx: Math.sin(way) * out, vy: 4 + (i % 5), vz: Math.cos(way) * out, size: 0.16, life: 1.6, colour: LENTIL_GOLD });
    }
    if (this.scrapbook.full) this.sound.newBest(); else this.sound.dropOff();
    this.rumble(0.4);
    if (this.game === 'free') this.pages.tell(lentil);
    else {
      this.news = `🟡 A golden lentil! Its story is in your scrapbook (${this.scrapbook.found} of ${LENTILS.length})`;
      this.newsUntil = this.clock + 4;
    }
    this.giveStickers();
  }

  /** Call when you've done something: a sticker for it, if it's earned one. */
  private giveStickers(): void {
    this.pages.award(this.album.fresh());
    this.showBook();
  }

  /** How full the scrapbook is, on its button. */
  private showBook(): void {
    setIconText(this.bookButton, `📚 Scrapbook ${this.scrapbook.found + this.album.count}/${LENTILS.length + STICKERS.length}`);
  }

  /** A timed run: the countdown, each gate and the finish, the arrow to the next gate and what the panel says. */
  private runTrial(dt: number, x0: number, z0: number): void {
    const trial = this.trial;
    if (!trial) return;
    const event = trial.update(dt, x0, z0, this.car.x, this.car.z);
    if (event) this.trialEvent(trial, event);
    const target = trial.target;
    this.markers.point(this.mesh.position, this.camera.position, target ? { name: 'gate', x: target.x, z: target.z } : null, this.clock);
    setIconText(this.job, this.trialWords(trial));
  }

  private trialEvent(trial: TimeTrial, event: TrialEvent): void {
    const gates = trial.course.gates.length;
    if (event.kind === 'count') this.sound.tick();
    if (event.kind === 'go') {
      this.sound.pickUp();
      this.news = '🏁 Go!';
      this.newsUntil = this.clock + 1.2;
      this.again.textContent = '↺ Restart';
      this.again.classList.add('is-restart');
      this.again.hidden = false;
      this.showCarButtons();
    }
    if (event.kind === 'gate') {
      this.sound.dropOff();
      const gap = this.bestLap?.gap(event.index, event.time) ?? null;
      this.news = `🏁 Gate ${event.index + 1} of ${gates} · ${lapWords(event.time)}${gap === null ? '' : ` · ${gapWords(gap)} on your best`}`;
      this.newsUntil = this.clock + 2.5;
      this.gates?.show(trial.next);
    }
    if (event.kind === 'finish') {
      const before = this.bestLap?.time ?? null;
      const newBest = !!this.bestLap?.record(trial.splits);
      this.giveStickers();
      const gap = before === null ? '' : ` (${gapWords(event.time - before)})`;
      const best = newBest ? ` · 🏆 New best!${gap}` : before === null ? '' : ` · Best: ${lapWords(before)}${gap}`;
      this.trialResult = `🏁 ${DOWNTOWN.name}: ${lapWords(event.time)}${best}`;
      this.gates?.show(null);
      this.again.textContent = 'Drive again';
      this.again.classList.remove('is-restart');
      this.showCarButtons();
      if (newBest) this.sound.newBest();
      else this.sound.timeUp();
    }
  }

  private trialWords(trial: TimeTrial): string {
    if (trial.finished) return this.trialResult;
    if (trial.countdown > 0) {
      const best = this.bestLap?.time ?? null;
      return `🏁 ${DOWNTOWN.name} · ${Math.ceil(trial.countdown)}…${best === null ? '' : ` · 🏆 Best lap: ${lapWords(best)}`}`;
    }
    if (this.clock < this.newsUntil) return this.news;
    const gate = trial.target!;
    const away = distanceWords(Math.hypot(gate.x - this.car.x, gate.z - this.car.z));
    const gates = trial.course.gates.length;
    if (trial.next === gates - 1) return `🏁 To the finish: follow the arrow · ${away}`;
    return `🏁 Gate ${trial.next + 1} of ${gates}: follow the arrow · ${away}`;
  }

  /** The bus's pedals: still while its doors are open, a gentle brake, and Space for an emergency stop (it never drifts). */
  private busInput(run: BusRun, pedal: number, steer: number, emergency: boolean): CarInput {
    if (!run.started || run.held) return { pedal: 0, steer };
    if (emergency) return { pedal: this.car.speed > 0.3 ? -1 : 0, steer };
    return { pedal: pedal < 0 && this.car.speed > 0.3 ? pedal * BUS_BRAKE : pedal, steer };
  }

  /** The bus leaves its first stop, or you set off on an errand: the clock starts, and you can restart but not change game. */
  private pullAway(run: BusRun | ErrandRun): void {
    run.started = true;
    this.sound.pickUp();
    this.newsUntil = this.clock;
    this.again.textContent = '↺ Restart';
    this.again.classList.add('is-restart');
    this.again.hidden = false;
    this.showCarButtons();
  }

  /** A bus trip: its stops, how smooth the ride is, the arrow along the route and what the panel says. */
  private runBus(dt: number, moves: { slowing: number; cornering: number }): void {
    const run = this.run;
    if (!run) return;
    const { x, z, heading, speed } = this.car;
    const event = run.update(dt, { x, z, heading, speed, ...moves, knock: this.knocked });
    if (event) this.busEvent(run, event);
    const lead = run.held ? null : run.lead;
    this.markers.point(this.mesh.position, this.camera.position, lead ? { name: 'route', ...lead } : null, this.clock);
    setIconText(this.job, this.busWords(run));
  }

  private busEvent(run: BusRun, event: RunEvent): void {
    const tell = (words: string, seconds: number) => { this.news = words; this.newsUntil = this.clock + seconds; };
    if (event.kind === 'jolt') {
      const why = { braking: 'Brake sooner', corner: 'Slower round the corners', knock: 'Ouch' }[event.why];
      tell(`😠 ${why}! The passengers felt that`, 2);
    }
    if (event.kind === 'arrived') {
      this.car = { ...this.car, speed: 0 };
      this.sound.dropOff();
      tell(`🚏 ${event.stop.name}: ${event.on} on, ${event.off} off · ${lateWords(event.late)} · +${event.points} points`, run.doors + 0.5);
      this.stopMarks?.show(null, 0);
    }
    if (event.kind === 'missed') tell(`🚏 You drove past ${event.stop.name}: no points for that one`, 3);
    if (event.kind === 'doors-closed') this.sound.pickUp();
    if (event.kind === 'doors-closed' || event.kind === 'missed') this.stopMarks?.show(run.target, run.waiting[run.next]);
    if (event.kind === 'finished') {
      this.car = { ...this.car, speed: 0 };
      const before = this.bestRun?.best ?? null;
      const newBest = !!this.bestRun?.record(event.score);
      this.giveStickers();
      const best = newBest ? ' · 🏆 New best!' : before === null ? '' : ` · Best: ${before}`;
      this.runResult = `🎉 End of the line! ${event.score} out of ${run.most} · ${lateWords(event.late)}${best}`;
      this.stopMarks?.show(null, 0);
      this.again.textContent = 'Drive again';
      this.again.classList.remove('is-restart');
      this.showCarButtons();
      if (newBest) this.sound.newBest();
      else this.sound.timeUp();
    }
  }

  private busWords(run: BusRun): string {
    const stop = run.target;
    if (!stop) return this.runResult;
    if (!run.started) {
      const best = this.bestRun?.best ?? null;
      return `🚌 ${run.route.name}: press go to pull away. Brake early, corner gently${best === null ? '' : ` · 🏆 Best: ${best} out of ${run.most}`}`;
    }
    if (this.clock < this.newsUntil) return this.news;
    const close = Math.hypot(stop.x - this.car.x, stop.z - this.car.z) < STOP_RADIUS * 3;
    if (close) return `🚏 ${stop.name}: stop in the yellow light`;
    return `🚏 ${stop.name} · due ${timeOfDay(stop.due)} · ${distanceWords(run.toGo)}`;
  }

  /** An errand: the load and how it's riding, the arrow along the way and what the panel says. */
  private runErrand(dt: number, pull: Pull): void {
    const run = this.errand;
    if (!run) { setIconText(this.job, ''); return; }
    const event = run.update(dt, this.car, run.errand.hilly ? { ...pull, along: pull.along + GRAVITY * this.slopeAhead() } : pull);
    if (event) this.errandEvent(run, event);
    if (run.care instanceof LoadStack) this.load?.update(dt, this.mesh, run.care, (x, z) => this.groundAt(x, z));
    if (run.care instanceof Queue) this.runQueue(dt, run.care);
    if (run.care instanceof Spirit) this.flags?.update(dt, this.mesh, this.car.speed);
    if (run.care instanceof Plough) this.runPlough(dt, run.care, run.started && !run.finished);
    if ((run.care instanceof SchoolBell || run.care instanceof Spirit) && run.started && !run.finished) this.passengerSays(run.care.remark());
    const lead = run.lead;
    this.markers.point(this.mesh.position, this.camera.position, lead ? { name: 'way', ...lead } : null, this.clock);
    setIconText(this.job, this.errandWords(run));
  }

  /** The blade on the truck, the street cleared behind it, and snow rolling off its right end: much more of it when you're going too fast. */
  private runPlough(dt: number, plough: Plough, under: boolean): void {
    const { heading, speed } = this.car;
    const working = under && plough.working && !this.air.flying;
    this.plough!.update(dt, this.mesh, heading, working);
    if (!under || speed < 1 || this.air.flying) return;
    const flying = speed > FAST, fx = Math.sin(heading), fz = Math.cos(heading);
    this.snowDue = Math.min(3, this.snowDue + dt * (flying ? 34 : 14) * Math.min(1, speed / 8));
    for (; this.snowDue >= 1; this.snowDue--) {
      const out = (Math.random() * 0.5 + 0.5) * BLADE_WIDE * 0.55, up = flying ? 3.2 : 1.1;
      this.spray.add({
        x: this.mesh.position.x + fx * BLADE_AHEAD - fz * out, y: this.mesh.position.y + 0.45, z: this.mesh.position.z + fz * BLADE_AHEAD + fx * out,
        vx: fx * speed * 0.7 - fz * (flying ? 6 : 2.6), vy: up * (0.6 + 0.8 * Math.random()), vz: fz * speed * 0.7 + fx * (flying ? 6 : 2.6),
        size: flying ? 1.9 : 0.95, life: flying ? 1.1 : 0.6, colour: '#f4f7fd',
      });
    }
  }

  /** The cars behind the tractor, and a wave from whoever you let by. */
  private runQueue(dt: number, queue: Queue): void {
    this.queueCars?.update(this.errand?.finished ? 0 : dt, queue);
    if (queue.waved > this.waved && !this.errand?.finished) {
      const behind = queue.waiting.length;
      this.news = `👋 Thanks! ${behind ? `${behind} still behind you` : 'The road\'s clear behind you'}`;
      this.newsUntil = this.clock + 2;
      this.sound.pickUp();
    }
    this.waved = queue.waved;
  }

  private passengerSays(line: string | null): void {
    if (!line) return;
    this.riderBubble.say(this.errandPicked.face, line, this.clock, this.mesh.position.x, this.mesh.position.y + BUBBLE_OVER_CAR, this.mesh.position.z);
    this.sound.babble(line.split(/\s+/).length, 1.25);
  }

  /** Whoever ran out of patience leans on the horn; the car right behind you, which you can see, speaks for the line. */
  private honkBehind(queue: Queue): void {
    const car = queue.waiting[0], at = car && this.queueCars?.place(car);
    if (!car || !at) return;
    this.sound.honk(0.9 + ((queue.honked ?? car).id % 4) * 0.12, honkLoudness(Math.hypot(at.x - this.car.x, at.z - this.car.z)), true);
    const line = BEHIND_A_TRACTOR[(queue.left + car.id) % BEHIND_A_TRACTOR.length];
    this.caller = -1;
    this.grumbler = { car, line };
    this.streetBubble.say('😠', line, this.clock, at.x, this.groundAt(at.x, at.z) + BUBBLE_OVER_WALKER, at.z);
  }

  /** How steeply the ground climbs the way the vehicle is facing (0.1 is 10%). */
  private slopeAhead(): number {
    const { x, z, heading } = this.car, dx = Math.sin(heading) * SLOPE_OVER, dz = Math.cos(heading) * SLOPE_OVER;
    return (this.groundAt(x + dx, z + dz) - this.groundAt(x - dx, z - dz)) / (2 * SLOPE_OVER);
  }

  /** Another errand from the menu: a fresh go at it, in its own vehicle. */
  private pickErrand(id: string): void {
    const errand = ERRANDS.find((e) => e.id === id);
    if (!errand || !this.canChangeGame()) return;
    this.errandPicked = errand;
    this.play('errands');
  }

  private errandEvent(run: ErrandRun, event: ErrandEvent): void {
    if (event.kind === 'lost') {
      const { speed, heading } = this.car;
      if (run.care instanceof LoadStack) {
        this.load?.drop(this.mesh, run.care, Math.sin(heading) * speed, Math.cos(heading) * speed);
        this.sound.clatter();
      }
      if (run.care instanceof Queue) this.honkBehind(run.care);
      if (!(run.care instanceof SchoolBell)) this.rumble(0.25, 90);
      else if (event.left === run.errand.full - 1) this.sound.bells();
      this.news = `${run.errand.emoji} ${run.errand.lost(event.left)}`;
      this.newsUntil = this.clock + 2.5;
      return;
    }
    const before = this.bestErrand?.best ?? null;
    const newBest = !!this.bestErrand?.record(event.score);
    this.giveStickers();
    const best = newBest ? ' · 🏆 New best!' : before === null ? '' : ` · Best: ${before}`;
    this.errandResult = `${stars(event.score, run.most)} ${run.errand.result?.(event.left) ?? `${run.errand.things(event.left)} delivered`}${event.quick ? ` · +${event.quick} for being quick` : ''} · ${event.score} points${best}`;
    const { x, z } = run.errand.crowd;
    const line = run.errand.thanks(event.left);
    // The thank-you has the street's ear: no passer-by talks over it.
    this.caller = -1;
    this.greetedAt = this.shoutedAt = this.clock;
    this.streetBubble.say(run.errand.face, line, this.clock, x, this.standingAt(x, z) + BUBBLE_OVER_WALKER, z);
    this.sound.babble(line.split(/\s+/).length, 1.2, 0.06);
    this.again.textContent = 'Drive again';
    this.again.classList.remove('is-restart');
    this.showCarButtons();
    // Just in time: the bell goes as they run in.
    if (run.care instanceof SchoolBell && !run.care.rung) this.sound.bells();
    else if (newBest) this.sound.newBest();
    else this.sound.dropOff();
  }

  private errandWords(run: ErrandRun): string {
    if (run.finished) return this.errandResult;
    if (!run.started) {
      const best = this.bestErrand?.best ?? null;
      return `${run.errand.emoji} ${run.errand.brief}${best === null ? '' : ` · 🏆 Best: ${best}`}`;
    }
    if (this.clock < this.newsUntil) return this.news;
    if (run.toGo < STOP_RADIUS * 3) return `${run.errand.emoji} ${run.errand.to.name}: pull up in the yellow light`;
    if (run.care.wobble > 0.7) return `${run.errand.emoji} ${run.errand.careful}`;
    return `${run.errand.emoji} To ${run.errand.to.name} · ${distanceWords(run.toGo)}`;
  }

  /** Picks up and drops off passengers, and keeps the beams, arrow and message up to date. */
  private runShift(): void {
    const shift = this.shift;
    if (!shift) { setIconText(this.job, ''); return; }
    const { x, z, speed } = this.car;
    const before = shift.waiting.length;
    if (!shift.riding && before === 0) shift.fill(x, z);
    const event = shift.update(x, z, speed);
    if (event?.kind === 'picked-up') {
      this.round.pickedUp(event.from, event.to, event.hurry);
      this.showCarButtons();
      this.sound.pickUp();
      this.chatter.board();
      this.slowFor = 0;
      this.react(event.hurry ? 'hurry' : 'hello', event.to.name);
    }
    if (event?.kind === 'dropped-off') {
      const pay = this.round.droppedOff(event.from, event.at);
      if (pay) {
        this.react(pay.tip || pay.rush ? 'thanks' : 'late');
        this.sound.dropOff();
        const tip = pay.tip ? ` + $${pay.tip} tip` : '';
        const rush = pay.rush ? ` + $${pay.rush} rush bonus` : '';
        this.news = `🎉 ${event.at.name}: $${pay.fare} fare${tip}${rush} · +${clockWords(pay.bonus)}`;
        this.newsUntil = this.clock + 4;
      }
    }
    if (event?.kind === 'dropped-off') this.chatter.leave();
    if (event || shift.waiting.length !== before) this.markers.show(shift.waiting, shift.riding?.to ?? null, shift.hurried);
    this.missedRush();
    const target = shift.target(x, z);
    this.markers.point(this.mesh.position, this.camera.position, target, this.clock, !!target && shift.hurried.has(target));
    setIconText(this.job, this.jobWords(target));
  }

  /** The clock has run out: the passengers go, and you can drive again or keep cruising. */
  private timeUp(): void {
    const { delivered, earned } = this.round;
    const before = this.bestScore.best;
    const newBest = this.bestScore.record({ earned, delivered });
    this.giveStickers();
    this.shift = null;
    this.chatter.leave();
    this.markers.show([], null);
    this.markers.point(this.mesh.position, this.camera.position, null, this.clock);
    const score = delivered ? `⏰ Time's up! ${passengers(delivered)}, $${earned} earned` : "⏰ Time's up!";
    const best = newBest ? ' · 🏆 New best!' : before ? ` · Best: $${before.earned}` : '';
    setIconText(this.job, score + best);
    this.again.textContent = 'Drive again';
    this.again.hidden = false;
    this.showCarButtons();
    if (newBest) this.sound.newBest();
    else this.sound.timeUp();
  }

  /** A tick for each of the last five seconds on the clock. */
  private tickLastSeconds(): void {
    const { started, over, timeLeft } = this.round;
    const whole = Math.ceil(timeLeft);
    if (started && !over && whole <= 5 && whole < this.lastTick) this.sound.tick();
    this.lastTick = whole;
  }

  /** Opens the board to show the cars, games, sound and Stop, or folds it down to a strip. */
  private showMenu(open: boolean): void {
    this.menuOpen = open;
    this.foldsAway = false;
    this.panel.classList.toggle('is-open', open);
    this.menuButton.setAttribute('aria-expanded', String(open));
    const words = open ? 'Hide the menu' : 'Show the menu';
    this.menuButton.setAttribute('aria-label', words);
    this.menuButton.title = `${words} (Q)`;
  }

  private toggleSound(): void {
    this.sound.setMuted(!this.sound.muted);
    this.sound.wake();
    this.showMute();
  }

  private showMute(): void {
    const muted = this.sound.muted;
    setIconText(this.muteButton, muted ? '🔇' : '🔊');
    this.muteButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound');
    this.muteButton.title = muted ? 'Turn sound on (M)' : 'Mute sound (M)';
  }

  private showScore(): void {
    const { timeLeft, earned, started } = this.round;
    // Free drive has no clock; a timed run's clock counts up, and there's no money in either. The bus earns points.
    const noClock = this.game === 'free', run = this.run, errand = this.errand;
    const bell = errand?.care instanceof SchoolBell ? errand.care : null;
    // Racing the bell, the clock counts down to it, and there's nothing to lose until it rings.
    const noCash = this.game === 'free' || this.game === 'trial' || (!!bell && !bell.rung);
    if (this.clockShown.hidden !== noClock) this.clockShown.hidden = noClock;
    if (this.cashShown.hidden !== noCash) this.cashShown.hidden = noCash;
    const trial = this.trial;
    this.clockShown.querySelector('span')!.textContent = trial ? lapWords(trial.time) : bell ? clockWords(Math.max(0, bell.toRing)) : errand ? clockWords(Math.floor(errand.time)) : run ? timeOfDay(run.clock) : clockWords(timeLeft);
    this.clockShown.classList.toggle('is-low', bell ? bell.toRing <= LOW_TIME : !trial && started && timeLeft <= LOW_TIME);
    this.clockShown.classList.toggle('is-waiting', trial ? !trial.running : errand ? !errand.started || errand.finished : run ? !run.started || run.finished : !started);
    setIconText(this.cashShown, errand ? `${errand.errand.counts ?? errand.errand.emoji} ${errand.care.left}` : run ? `★ ${run.score}` : `$${earned}`);
    this.cashShown.title = errand ? errand.errand.things(errand.care.left) : run ? `Points, out of ${run.most}` : 'Fares and tips';
  }

  /** Says so, once, when a passenger in a hurry has waited too long for the rush bonus. */
  private missedRush(): void {
    const left = this.round.hurryLeft;
    if (this.rushLeft > 0 && left === 0) {
      this.news = '⌛ Too late for the rush bonus, but they still pay the fare';
      this.newsUntil = this.clock + 3;
    }
    this.rushLeft = left ?? 0;
  }

  private jobWords(target: Spot | null): string {
    const shift = this.shift!;
    if (this.clock < this.newsUntil) return this.news;
    if (!target) return 'No passengers around here: try driving into town';
    const away = Math.hypot(target.x - this.car.x, target.z - this.car.z);
    const tooFast = away < STOP_RADIUS * 3 && Math.abs(this.car.speed) > SLOW_ENOUGH;
    if (shift.riding) {
      if (tooFast) return `Slow down to drop off at ${target.name}`;
      const rush = this.round.hurryLeft;
      if (rush) return `⚡ ${clockWords(rush)} to ${target.name} for a rush bonus · ${distanceWords(away)}`;
      return `🧳 To ${target.name} · ${distanceWords(away)}`;
    }
    if (tooFast) return 'Slow down to pick them up';
    if (shift.hurried.has(target)) return `⚡ A passenger in a hurry: follow the arrow · ${distanceWords(away)}`;
    return `🙋 Find a passenger: follow the arrow · ${distanceWords(away)}`;
  }

  /** Daring driving counts with a passenger aboard, who tips for it, and in free drive, for fun. */
  private get daringCounts(): boolean { return this.game === 'free' ? !this.walker : this.game === 'fares' && !!this.shift?.riding && !this.round.over; }

  private beDaring(dt: number): void {
    if (this.daringCounts) for (const event of this.daring.update(dt, { car: this.car, flying: this.air.flying, knock: this.knocked, traffic: this.traffic?.(this.car.x, this.car.z, 16) ?? [] })) this.showDaring(event);
    // (Dropped off mid-run: what you've done still counts. Not once time's up.)
    else if (this.daring.chain) { if (this.round.over) this.daringSign.hide(); else this.showDaring({ kind: 'banked', chain: this.daring.chain, points: worth(this.daring.chain) }); this.daring = new Daring(); }
    this.daringSign.update(dt, this.daring.timeLeft);
  }

  private showDaring(event: DaringEvent): void {
    const fares = this.game === 'fares';
    if (event.kind === 'feat') {
      this.daringSign.show(FEAT_WORDS[event.feat], event.chain, fares ? `$${worth(event.chain)}` : '');
      this.sound.daring(event.chain);
    } else if (event.kind === 'spoilt') {
      if (event.chain > 1) this.daringSign.end('Oops!', 'You lost it');
      else this.daringSign.hide();
    } else {
      this.tally.daring(event.chain);
      if (fares) this.round.tipped(event.points);
      if (fares) this.daringSign.end(`+$${event.points} tip`, event.chain > 1 ? `${event.chain} in a row` : '');
      else if (event.chain > 1) this.daringSign.end(`${event.chain} in a row!`, '');
      else this.daringSign.hide();
    }
  }

  /** The crop duster droning over, as loud as it's near. */
  private hearPlane(dt: number): void {
    const plane = this.plane(), { x, z } = this.here, away = plane ? Math.hypot(plane.x - x, plane.y - this.groundAt(x, z), plane.z - z) : Infinity;
    const closing = dt > 0 && Number.isFinite(away) && Number.isFinite(this.planeAway) ? (this.planeAway - away) / dt : 0;
    this.planeAway = away;
    this.sound.hearPlane(plane ? planeNote(away, closing) : null);
  }

  /** Tells the traffic where you are, so it reacts, and plays its honks. */
  private hearTraffic(): void {
    const traffic = this.reactive?.();
    if (!traffic) return;
    // On foot you're never fast enough for people to leap out of your way. Off the street, the traffic minds your parked car instead.
    const { walker } = this;
    traffic.watch(walker && this.roads.onRoad(walker.x, walker.z) ? { ...walker, speed: Math.min(walker.speed, 1) } : this.car);
    for (const honk of traffic.takeHonks()) {
      this.sound.honk(honk.pitch, honkLoudness(Math.hypot(honk.x - this.here.x, honk.z - this.here.z)), honk.long);
    }
    for (const startle of traffic.takeStartles?.() ?? []) this.startled(startle);
  }

  /**
   * Someone out walking jumped clear of the car (they shout at you, now and then) or got a cartoon
   * bump from it (a soft thump, and they always have something to say as they get up).
   */
  private startled(startle: Startle): void {
    const bumped = startle.kind === 'bump';
    if (bumped) {
      this.knocked = Math.max(this.knocked, PERSON_BUMP);
      this.sound.bump(PERSON_BUMP);
      this.shake = Math.max(this.shake, PERSON_BUMP);
      this.rumble(PERSON_BUMP, 80);
    } else if (this.clock - this.shoutedAt < SHOUT_EVERY) {
      return;
    }
    const lines = bumped ? BUMPED : JUMPED_CLEAR;
    const line = lines[Math.floor(Math.random() * lines.length) % lines.length];
    this.shoutedAt = this.clock;
    this.caller = startle.who;
    this.streetBubble.say(bumped ? '😵' : '😠', line, this.clock, startle.x, startle.y + BUBBLE_OVER_WALKER, startle.z);
    this.sound.babble(line.split(/\s+/).length, 1.15, 0.06);
  }

  /**
   * Keeps the car out of buildings, big trees, street furniture, other cars and buses: moves it
   * back to just touching, then bounces it off (see `bump`). It never gets
   * stuck. Small trees and fences driven into fast enough get knocked over.
   * Made-up traffic gets shoved instead (see `traffic.ts`); buses honk.
   */
  private bumpIntoThings(car: CarState): CarState {
    // Flying high enough, the car sails over low things.
    const low = !this.air.flying || this.air.y - this.groundAt(car.x, car.z) < CLEARS;
    if (low) car = this.knockBoards(this.smashSnowmen(this.smashThrough(car)));
    if (low) this.scatterLeaves(car);
    const bigTree = this.festive?.()?.tree ?? null;
    let hitBigTree = false;
    const traffic = [...this.traffic?.(car.x, car.z, 30) ?? [], ...this.queueCars?.near(car.x, car.z, 30) ?? []];
    const { bodyRadius, strength } = this.carInfo;
    let hit: Push | null = null;
    let tree: Thing | null = null;
    let hitX = 0, hitZ = 0, hitAlong = 0;
    this.scraping = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const along of this.bodyCircles()) {
        const cx = car.x + Math.sin(car.heading) * along, cz = car.z + Math.cos(car.heading) * along;
        let push = this.buildings.push(cx, cz, bodyRadius);
        let vehicle: VehicleCircle | null = null;
        for (const other of traffic) {
          if (push) break;
          push = pushOutOfCircle(cx, cz, bodyRadius, other);
          if (push) vehicle = other;
        }
        if (!push && bigTree) {
          push = pushOutOfCircle(cx, cz, bodyRadius, bigTree);
          if (push) hitBigTree = true;
        }
        if (!push && !this.air.flying && this.game === 'free') push = pushOffRamp(cx, cz, bodyRadius, car);
        if (!push && low && this.furniture && !(this.run && onBusRoute(this.run.route, cx, cz, CLEAR_WAY))) push = this.furniture.push(cx, cz, bodyRadius);
        for (const thing of push || !low ? [] : this.scenery?.near(cx, cz) ?? []) {
          const met = meet(cx, cz, bodyRadius, car.speed, thing, strength);
          if (met && met !== 'smash') { push = met; tree = thing; break; }
        }
        if (!push) continue;
        car = { ...car, x: car.x + push.dx, z: car.z + push.dz };
        if (vehicle?.car !== undefined) car = this.shove(car, push, vehicle, vehicle.car, along);
        else {
          hit = push;
          hitAlong = along;
          hitX = cx - push.nx * bodyRadius;
          hitZ = cz - push.nz * bodyRadius;
          if (vehicle) this.honkFromBus(vehicle);
        }
      }
    }
    if (!hit) return car;
    const bounced = bump(car, hit.nx, hit.nz);
    // Caught off the middle (clipping a corner), the car spins round as well.
    const spin = THREE.MathUtils.clamp((car.spin ?? 0) + spinFromKnock(car.heading, hit.nx, hit.nz, car.speed - bounced.speed, hitAlong), -MOST_SPIN, MOST_SPIN);
    const after: CarState = spin === 0 ? bounced : { ...bounced, spin };
    const jolt = Math.min(1, Math.abs(car.speed - after.speed) / 12);
    this.shake = Math.max(this.shake, jolt);
    this.sound.bump(jolt);
    this.hurt(hit.nx, hit.nz, car.heading, jolt);
    this.squashBy(hit.nx, hit.nz, car.heading, jolt);
    if (tree) this.scenery?.sway(tree, Math.sin(car.heading) * Math.sign(car.speed), Math.cos(car.heading) * Math.sign(car.speed), jolt);
    if (hitBigTree) this.festive?.()?.rockTree(hit.nx, hit.nz, jolt);
    // Sliding on along a wall (or a bus), not bounced back off it: it grinds and throws sparks.
    if (!tree && !hitBigTree && Math.sign(after.speed) === Math.sign(car.speed) && Math.abs(after.speed) > SCRAPES_FROM) {
      this.scraping = Math.min(1, Math.abs(after.speed) / 20);
      Object.assign(this.scrapeAt, { x: hitX, z: hitZ, nx: hit.nx, nz: hit.nz });
    }
    return after;
  }

  /** The circles the vehicle bumps into things with: how far in front of its middle each is. */
  private bodyCircles(): number[] {
    const { bodyOffset, bodyBetween = [] } = this.carInfo;
    return [bodyOffset, -bodyOffset, ...bodyBetween];
  }

  /**
   * You hit a made-up traffic car: it's shoved and spun, and so are you, the way the crash pushes
   * you (a heavier car loses less and is pushed less), sliding aside and, caught off your middle
   * (`along` metres in front of it), spinning.
   */
  private shove(car: CarState, push: Push, vehicle: VehicleCircle, which: number, along: number): CarState {
    const crash = crashInto(car, this.carInfo.weight, push.nx, push.nz, vehicle.mx, vehicle.mz);
    if (crash.vx === 0 && crash.vz === 0) return car;
    this.reactive?.()?.shove(which, crash);
    const jolt = Math.min(1, Math.abs(car.speed - crash.speed) / 12);
    this.shake = Math.max(this.shake, jolt);
    this.sound.bump(jolt);
    this.hurt(push.nx, push.nz, car.heading, jolt, 'bumpCar');
    this.squashBy(push.nx, push.nz, car.heading, jolt);
    if (!crash.you) return { ...car, speed: crash.speed };
    const spin = THREE.MathUtils.clamp((car.spin ?? 0) + spinFromKnock(car.heading, push.nx, push.nz, crash.you.lost, along), -MOST_SPIN, MOST_SPIN);
    const slid = slideAt(car, crash.you.vx, crash.you.vz);
    return spin === 0 ? slid : { ...slid, spin };
  }

  /** Buses don't budge, but they let you know about it. */
  private honkFromBus(bus: VehicleCircle): void {
    if (this.clock < this.busHonkAfter) return;
    this.busHonkAfter = this.clock + 4;
    this.sound.honk(0.62, honkLoudness(Math.hypot(bus.mx - this.car.x, bus.mz - this.car.z)), true);
  }

  /** Knocks over the small trees and street things the car is driving into fast enough, taking a little speed off for each. */
  private smashThrough(car: CarState): CarState {
    const scenery = this.scenery;
    if (!scenery) return car;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const { bodyRadius, strength } = this.carInfo;
    for (const along of this.bodyCircles()) {
      const cx = car.x + fx * along, cz = car.z + fz * along;
      for (const thing of scenery.near(cx, cz)) {
        if (meet(cx, cz, bodyRadius, car.speed, thing, strength) !== 'smash') continue;
        scenery.knock(thing, car.x, car.z, fx, fz, car.speed);
        car = { ...car, speed: car.speed * keptAfter(thing, strength) };
        this.shake = Math.max(this.shake, thing.kind === 'tree' ? 0.5 : PROPS[thing.prop].shake);
        this.sound.smash(thing.kind === 'tree' ? 'tree' : thing.prop);
        this.tally.smash();
        const away = Math.hypot(cx - thing.x, cz - thing.z) || 1;
        this.hurt((cx - thing.x) / away, (cz - thing.z) / away, car.heading, (thing.kind === 'tree' ? 0.5 : PROPS[thing.prop].shake) * SMASH_KNOCK, 'smash');
      }
    }
    return car;
  }

  /** Snowmen the car runs into burst into lumps of snow and a puff of powder; the car barely slows. */
  private smashSnowmen(car: CarState): CarState {
    const festive = this.festive?.();
    if (!festive) return car;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const { bodyRadius } = this.carInfo;
    for (const along of this.bodyCircles()) {
      for (const i of festive.snowmenAt(car.x + fx * along, car.z + fz * along, bodyRadius)) {
        festive.knockSnowman(i);
        this.burstOfSnow(festive.snowman(i), car);
        car = { ...car, speed: car.speed * KEPT_AFTER_SNOWMAN };
        this.shake = Math.max(this.shake, 0.15);
        this.sound.smash('snowman');
        this.rumble(0.25, 80);
        this.tally.smash();
        this.react('smash');
      }
    }
    return car;
  }

  /** Sandwich boards go over with a clatter; the car hardly slows. */
  private knockBoards(car: CarState): CarState {
    if (!this.sandwichBoards || Math.abs(car.speed) < 1) return car;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    for (const along of this.bodyCircles()) {
      for (const i of this.sandwichBoards.at(car.x + fx * along, car.z + fz * along, this.carInfo.bodyRadius)) {
        this.sandwichBoards.knock(i, fx, fz, car.speed);
        car = { ...car, speed: car.speed * KEPT_AFTER_BOARD };
        this.shake = Math.max(this.shake, 0.15);
        this.sound.smash('fence');
        this.rumble(0.25, 80);
        this.tally.smash();
        this.react('smash');
      }
    }
    return car;
  }

  /** Heaps of leaves burst up round the car; it doesn't slow at all. */
  private scatterLeaves(car: CarState): void {
    if (!this.leafHeaps || Math.abs(car.speed) < 2) return;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    for (const along of this.bodyCircles()) {
      for (const i of this.leafHeaps.at(car.x + fx * along, car.z + fz * along, this.carInfo.bodyRadius)) {
        const at = this.leafHeaps.burst(i);
        for (let n = 0; n < 38; n++) {
          const side = (Math.random() - 0.5) * 7, on = car.speed * (0.1 + 0.7 * Math.random());
          this.debris.add({
            x: at.x + (Math.random() - 0.5), y: at.y + 0.2 + Math.random() * 0.5, z: at.z + (Math.random() - 0.5),
            vx: fx * on + fz * side, vy: 4 + Math.random() * 5, vz: fz * on - fx * side,
            size: 0.17 + Math.random() * 0.15, life: 1.6 + Math.random(), colour: n % 3 ? at.colour : LEAF_MIX[n % LEAF_MIX.length],
          });
        }
        this.sound.smash('leaves');
        this.tally.smash();
      }
    }
  }

  /** Lumps of snow flung forward and up, and a puff of powder where the snowman stood. */
  private burstOfSnow(at: { x: number; y: number; z: number }, car: CarState): void {
    // Flung ahead of the car (faster than it's going) and out to both sides, so you see it go.
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const carX = fx * car.speed * 1.15, carZ = fz * car.speed * 1.15;
    for (let i = 0; i < SNOW_LUMPS; i++) {
      const side = (Math.random() - 0.5) * 9;
      this.debris.add({
        x: at.x, y: at.y + 0.4 + Math.random() * 1.2, z: at.z,
        vx: carX + fz * side + (Math.random() - 0.5) * 2, vy: 2.5 + Math.random() * 4, vz: carZ - fx * side + (Math.random() - 0.5) * 2,
        size: 0.25 + Math.random() * 0.3, life: 2 + Math.random(), colour: SNOW,
      });
    }
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.spray.add({
        x: at.x, y: at.y + 0.5 + Math.random(), z: at.z,
        vx: carX * 0.6 + Math.sin(angle) * 2, vy: 0.6 + Math.random() * 0.6, vz: carZ * 0.6 + Math.cos(angle) * 2,
        size: 1.6 + Math.random() * 0.8, life: 1.2, colour: this.sprayColour(true),
      });
    }
  }

  /** Takes off over crests, flies and lands (see `air.ts`), with a thump, a shake and a little lost speed on landing. */
  private fly(dt: number): void {
    const { x, z, heading, speed } = this.car;
    // Jumps follow the shape of the land, at the height of the road surface where the car is, so
    // rolling off the edge of a road's strip (which floats a little above the land) is never a take-off.
    const lift = this.groundAt(x, z) - this.landAt(x, z), ramp = this.rampUnder(x, z);
    // Too slow to jump, a car still drops off the end of a ramp rather than straight to the ground.
    if (!ramp && this.onRamp && !this.air.flying) {
      this.air = { y: this.height, vy: 0, flying: true, airtime: 0 };
      this.flyingOff = this.onRamp;
    }
    const step = stepAir(this.air, x, z, Math.sin(heading), Math.cos(heading), speed, dt, (gx, gz) => this.landAt(gx, gz) + lift);
    this.air = step.air;
    if (step.launched) this.flyingOff = ramp;
    this.onRamp = step.air.flying ? null : ramp;
    const landed = step.landed;
    if (!landed || landed.airtime < NOTICEABLE_AIR) return;
    const strength = Math.min(1, landed.impact / 9);
    this.knocked = Math.max(this.knocked, strength);
    this.rumble(0.3 + strength * 0.6, 150);
    this.shake = Math.max(this.shake, 0.25 + strength * 0.5);
    this.sound.bump(0.3 + strength * 0.7);
    this.car = { ...this.car, speed: this.car.speed * (1 - 0.15 * strength) };
    this.bob = kick(this.bob, -(LANDING_BOB[0] + LANDING_BOB[1] * strength));
    this.squash.tall = kick(this.squash.tall, LANDING_SQUASH * strength);
    this.landingDust(strength);
    this.tally.jump(landed.airtime);
    if (landed.airtime >= JUMP_TALK) this.react('jump');
    if (landed.airtime >= BIG_AIR && this.daringCounts) this.showDaring(this.daring.landed());
    if (this.landedOff(landed.airtime)) return;
    if (landed.airtime >= BIG_AIR && this.clock >= this.newsUntil) {
      this.news = `🛫 Big air! ${landed.airtime.toFixed(1)} s`;
      this.newsUntil = this.clock + 2;
    }
  }

  /** Down again after a hay-bale jump: says how it went. */
  private landedOff(airtime: number): boolean {
    const words = this.flyingOff && this.jumps.landed(this.flyingOff, airtime);
    this.flyingOff = null;
    if (!words) return false;
    this.giveStickers();
    this.news = words;
    this.newsUntil = this.clock + 4;
    this.sound.dropOff();
    return true;
  }

  /** The hay-bale jump whose planks are here: only in free drive, as other games' streets are kept clear. */
  private rampUnder(x: number, z: number): JumpRamp | null { return this.game === 'free' ? rampAt(x, z)?.ramp ?? null : null; }
  private rampRise(x: number, z: number): number { return this.game === 'free' ? rampAt(x, z)?.rise ?? 0 : 0; }

  /** The ground under the car: a bridge deck if it's driving over one, otherwise the land. */
  /** The height of whatever the car drives on here: the top of the road as drawn (which floats a little above the land), or the land itself. */
  private groundAt(x: number, z: number): number {
    const road = this.roadTops?.at(x, z, this.height);
    return road == null ? this.landAt(x, z) : road + this.rampRise(x, z);
  }

  /** Where somebody waiting for you stands: on top of the road as it's drawn, if there's one. */
  private standingAt(x: number, z: number): number {
    const land = this.terrain.heightAt(x, z);
    return this.roadTops?.at(x, z, land + 1) ?? land;
  }

  /** The land here, or the slope of a bridge deck, without the road's strip on top. */
  private landAt(x: number, z: number): number {
    return (this.roads.bridgeDeckAt(x, z, this.height) ?? this.terrain.heightAt(x, z)) + this.rampRise(x, z);
  }

  /** Sits the car on the ground, tilted to follow the slope under it (or in the air, tilted the way it's flying). */
  /** Where damage shows on the car you're in: on its model once that's showing, else on its stand-in. */
  private parts(): CarParts {
    return this.modelShown ? CAR_MODELS[this.carInfo.kind].parts : carParts(this.carInfo.kind);
  }

  /**
   * Swaps the stand-in shape for the car's model once it is ready, if you're still in
   * that car. Only the picture changes: bumping still uses the car's two circles. Any dents so far
   * carry over, pressed into the model at the next knock.
   */
  private showModel(kind: CarKind): void {
    if (this.modelShown) return;
    Promise.all([loadCarModel(kind), kind === 'bus' ? this.paintBus() : null]).then(([model]) => {
      if (!model) return;
      if (this.carInfo.kind !== kind || this.modelShown) { model.dispose(); return; }
      this.modelShown = true;
      this.useShape(model);
    }).catch((err: unknown) => console.error('The car model could not load; keeping the simple shape', err));
  }

  /** Makes the bus's material, in the town buses' cougar painting with its windows lit after dark, and its route's sign. */
  private async paintBus(): Promise<void> {
    if (this.busPaint) return;
    if (!this.busPainting) throw new Error('No painting for the bus');
    const painting = await this.busPainting;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    // (The latest change is painted first: the picture, then the brush strokes over it.)
    lightAfterDark(material);
    carFinish(material);
    wearWrap(material, painting, true, true);
    this.onNewPaint?.(material);
    this.busPaint = material;
    // The sign is made for a bus facing north: turned round, as this one faces +z.
    this.busSign = new THREE.Group().add(routeSign(this.busRoute?.name.replace(/ Route$/, '') ?? 'Pullman', SIGN));
    this.busSign.rotation.y = Math.PI;
    this.mesh.add(this.busSign);
  }

  /**
   * Shows the car as `shape` (its stand-in or its model): measures how far its nose and
   * tail reach, finds its lamps, and lifts its wheels out so they can roll and steer.
   */
  private useShape(shape: THREE.BufferGeometry): void {
    shape.computeBoundingBox();
    const box = shape.boundingBox!;
    this.ends = { front: box.max.z, back: -box.min.z };
    const { body, wheels } = takeWheels(shape);
    if (body !== shape) shape.dispose();
    this.mesh.geometry.dispose();
    this.mesh.geometry = body;
    const painted = !!body.getAttribute('film') && this.busPaint;
    this.mesh.material = [painted || this.paint, this.glass];
    if (this.busSign) this.busSign.visible = !!painted;
    // The glass comes last in the model: drawn with the see-through material.
    const glassFrom = glassStart(body);
    body.clearGroups();
    body.addGroup(0, glassFrom, 0);
    if (glassFrom < body.getAttribute('position').count) body.addGroup(glassFrom, Infinity, 1);
    this.riders.seat((body.userData.seats as Seats | undefined) ?? null);
    this.lamps = (body.userData.lamps as LampSpots | undefined) ?? standInLamps(this.ends.front, this.ends.back);
    for (const { mesh } of this.wheelParts) { mesh.geometry.dispose(); this.wheelRig.remove(mesh); }
    this.wheelParts = wheels.map((wheel) => {
      const mesh = new THREE.Mesh(wheel.geometry, this.paint);
      mesh.name = wheel.front ? 'front-wheel' : 'back-wheel';
      mesh.castShadow = true;
      mesh.rotation.order = 'YXZ';
      this.wheelRig.add(mesh);
      return { wheel, mesh };
    });
    this.contacts = wheels.length === 0 ? STAND_IN_CONTACTS : wheels.map((w) => ({ x: w.x, z: w.z, front: w.front }));
    this.springs = [];
    const back = wheels.filter((w) => !w.front);
    this.backWheels = back.length === 0 ? { axle: REAR_AXLE, track: WHEEL_TRACK } : {
      axle: -back.reduce((sum, w) => sum + w.z, 0) / back.length,
      track: back.reduce((sum, w) => sum + Math.abs(w.x), 0) / back.length,
    };
    const front = wheels.filter((w) => w.front);
    this.frontWheels = front.length === 0 ? { axle: FRONT_AXLE, track: WHEEL_TRACK } : {
      axle: front.reduce((sum, w) => sum + w.z, 0) / front.length,
      track: front.reduce((sum, w) => sum + Math.abs(w.x), 0) / front.length,
    };
    this.damage.use(body, this.parts());
  }

  /** The radius of the front or back wheels (metres), for how fast they roll. */
  private wheelRadius(front: boolean): number {
    return this.wheelParts.find((p) => p.wheel.front === front)?.wheel.radius ?? 0.4;
  }

  /** Rolls and steers each wheel, hanging it `droop` below where it sits on the ground. */
  private placeWheels(): void {
    const { front, back, steer } = this.wheelTurn;
    for (const [i, { wheel, mesh }] of this.wheelParts.entries()) {
      mesh.position.set(wheel.x, wheel.y + (this.springs[i] ?? 0) - this.droop, wheel.z);
      mesh.rotation.set(wheel.front ? front : back, wheel.front ? steer : 0, 0);
    }
  }

  private placeCar(): void {
    const { x, z, heading } = this.car;
    if (this.air.flying) {
      // Nose up on the way up, down on the way down.
      const tilt = THREE.MathUtils.clamp(-Math.atan2(this.air.vy, Math.max(5, Math.abs(this.car.speed))), -0.5, 0.5);
      this.pitch += (tilt - this.pitch) * 0.2;
      this.height = this.air.y;
      this.mesh.position.set(x, this.height, z);
      this.euler.set(this.pitch, heading, 0);
      this.mesh.rotation.copy(this.euler);
      this.squashBody();
      this.wheelRig.position.copy(this.mesh.position);
      this.wheelRig.rotation.copy(this.euler);
      this.springs = [];
      this.placeWheels();
      return;
    }
    // Each wheel sits on the road (or grass) under it.
    const settled = settleOnWheels((gx, gz) => this.groundAt(gx, gz), x, z, heading, this.contacts);
    this.height = settled.height;
    this.pitch = settled.pitch;
    this.springs = settled.springs;
    this.mesh.position.set(x, this.height, z);
    const roll = settled.roll;
    // The wheels follow the ground; the body leans and dips on top of them.
    this.wheelRig.position.copy(this.mesh.position);
    this.wheelRig.rotation.set(this.pitch, heading, roll, 'YXZ');
    this.euler.set(this.pitch + this.dip, heading, roll + this.lean);
    this.mesh.rotation.copy(this.euler);
    // The body bobs on its springs above the wheels.
    this.mesh.position.y += this.bob.pos;
    this.squashBody();
    this.placeWheels();
  }

  /**
   * While the car slides, the back wheels leave dark marks on the ground; while it runs wide
   * past its grip, the front wheels leave lighter scuffs.
   */
  private leaveTyreMarks(): void {
    const { drift = 0, speed } = this.car;
    const sliding = Math.abs(drift) >= MARKS_FROM && speed >= DRIFT_SPEED && !this.air.flying;
    this.wheels = sliding ? this.markFrom(this.backWheels, -1, this.wheels, this.skids) : null;
    const scuffing = scrubbing(this.car) > 0 && !sliding && !this.air.flying;
    this.fronts = scuffing ? this.markFrom(this.frontWheels, 1, this.fronts, this.scuffs) : null;
  }

  /**
   * Lays a strip of mark from where a pair of wheels (`ahead` 1 for the front, -1 for the back)
   * was to where it is now, every 40 cm. Returns where the wheels are counted from next time.
   */
  private markFrom(pair: { axle: number; track: number }, ahead: number, was: [number, number, number, number] | null, marks: SkidMarks): [number, number, number, number] {
    const { x, z, heading } = this.car;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const { axle, track } = pair;
    const ax = x + fx * axle * ahead, az = z + fz * axle * ahead;
    const now: [number, number, number, number] = [ax + fz * track, az - fx * track, ax - fz * track, az + fx * track];
    if (was && Math.hypot(now[0] - was[0], now[1] - was[1]) < 0.4) return was;
    if (was) {
      for (const i of [0, 2]) marks.add(was[i], was[i + 1], now[i], now[i + 1], this.groundAt((was[i] + now[i]) / 2, (was[i + 1] + now[i + 1]) / 2));
    }
    return now;
  }

  /** Tyre smoke from the back wheels in a drift, and dust when driving fast off the road. */
  private kickUpPuffs(dt: number, onRoad: boolean): void {
    if (this.air.flying) return;
    const { x, z, heading, drift = 0, speed } = this.car;
    const fast = Math.abs(speed);
    const smoke = fast > DRIFT_SPEED && Math.abs(drift) >= MARKS_FROM ? Math.min(1, Math.abs(drift) / 0.6) : 0;
    // Running wide, the front tyres smoke a little (less than a drift does).
    const scrub = smoke > 0 ? 0 : scrubbing(this.car) * SCRUB_SMOKE_RATE / SMOKE_RATE;
    const { wet, snowy } = this.surface;
    // Dry grass throws up dust; in rain or snow everything throws up spray instead.
    const dust = !onRoad && !snowy && wet === 0 && fast > DUST_FROM ? Math.min(1, fast / 12) : 0;
    const spray = fast > SPRAY_FROM ? (snowy ? 0.6 : wet) * Math.min(1, fast / 20) : 0;
    // Never a burst of catch-up puffs after a slow frame.
    this.puffsDue = Math.min(4, this.puffsDue + ((smoke + scrub) * SMOKE_RATE + dust * DUST_RATE + spray * SPRAY_RATE) * dt);
    if (this.puffsDue < 1) return;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const { axle, track } = this.backWheels;
    const bx = x - fx * axle, bz = z - fz * axle;
    const front = this.frontWheels;
    const fwx = x + fx * front.axle, fwz = z + fz * front.axle;
    // Puffs are flung a little along the way the car is moving, then hang in the air behind it.
    const moving = heading - drift;
    const mx = Math.sin(moving) * speed * 0.2, mz = Math.cos(moving) * speed * 0.2;
    for (; this.puffsDue >= 1; this.puffsDue--) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const pick = Math.random() * (smoke + scrub + dust + spray);
      // Smoke from scrubbing comes off the front tyres; everything else off the back ones.
      const fromFront = pick >= smoke && pick < smoke + scrub;
      const wx = fromFront ? fwx + fz * front.track * side : bx + fz * track * side;
      const wz = fromFront ? fwz - fx * front.track * side : bz - fx * track * side;
      const y = this.groundAt(wx, wz);
      if (pick >= smoke + scrub + dust) {
        // Spray: low, quick, thrown up behind the wheel, gone in half a second.
        this.spray.add({
          x: wx + (Math.random() - 0.5) * 0.3, y: y + 0.2, z: wz + (Math.random() - 0.5) * 0.3,
          // Carried along behind the car for a moment, so it trails as a plume rather than flying straight past the camera.
          vx: mx * CARRIED + (Math.random() - 0.5) * 1.4, vy: 1.1 + Math.random() * 0.9, vz: mz * CARRIED + (Math.random() - 0.5) * 1.4,
          size: 0.75 + Math.random() * 0.5, life: 0.6, colour: this.sprayColour(snowy),
        });
        continue;
      }
      // Scrubbing on grass kicks up dust rather than tyre smoke.
      const isSmoke = pick < smoke || (fromFront && onRoad);
      // Sliding on snow or a wet road throws up spray, smaller and quicker than tyre smoke.
      const slush = isSmoke && (snowy || wet > 0);
      // The front tyres' scrubbing is a light wisp next to a drift's billowing smoke.
      const shrink = fromFront ? 0.55 : 1;
      (slush ? this.spray : this.puffs).add({
        x: wx + (Math.random() - 0.5) * 0.4, y: y + 0.3, z: wz + (Math.random() - 0.5) * 0.4,
        vx: mx + (Math.random() - 0.5) * 1.5, vy: 0.5 + Math.random() * 0.6, vz: mz + (Math.random() - 0.5) * 1.5,
        size: shrink * (slush ? 0.8 + Math.random() * 0.4 : isSmoke ? 1.2 + Math.random() * 0.6 : 0.7 + Math.random() * 0.5),
        life: shrink * (slush ? 0.6 : isSmoke ? 1 : 0.75),
        colour: !isSmoke ? DUST : slush ? this.sprayColour(snowy) : '#ececec',
      });
    }
  }

  /** The fields and the weather make the car dirty, and the car wash cleans it. */
  private getDirty(dt: number, onRoad: boolean): void {
    const { x, z, speed } = this.car, washing = !this.air.flying && beingWashed(x, z);
    if (washing) {
      this.dirtyGoingIn = Math.max(this.dirtyGoingIn, this.grime.amount);
      if (this.grime.wash(dt) && this.dirtyGoingIn >= WORTH_WASHING) {
        this.tellNews(this.dirtyGoingIn >= FILTHY ? '★ Squeaky clean! There was a car under there after all' : '★ Squeaky clean!');
        this.sound.pickUp();
      }
    } else if (!this.air.flying && this.grime.amount > 0 && this.sprinklers?.wets(x, z)) {
      // A rinse, slower than the car wash.
      this.dirtyGoingIn = Math.max(this.dirtyGoingIn, this.grime.amount);
      if (this.grime.wash(dt * RINSE) && this.dirtyGoingIn >= WORTH_WASHING) this.tellNews('★ Rinsed clean by somebody’s sprinkler!');
    } else {
      this.dirtyGoingIn = 0;
      if (!this.air.flying && this.grime.drive(dt, speed, onRoad, this.surface)) this.tellNews('🚗 Your car is filthy! RPM Express Wash and Sunset Mart, both off Bishop Boulevard, have a car wash');
    }
    const said = this.air.flying ? null : this.schoolBuses?.says(this.car);
    if (said) this.tellNews(said);
    this.grimePaint.show(this.grime);
    for (const wash of this.carWashes) wash.update(dt, this.car, washing ? (puff) => this.spray.add(puff) : null);
  }

  /** Something worth saying in free drive, at the top of the screen for a few seconds. */
  private tellNews(words: string): void {
    if (this.game !== 'free') return;
    this.news = words;
    this.newsUntil = this.clock + 5;
  }

  /** The body leans out of turns and dips its nose under braking (squats a little pulling away), settling smoothly. */
  private leanInto(next: CarState, dt: number): void {
    if (dt <= 0) return;
    if (this.air.flying) {
      this.lean *= Math.exp(-SETTLE * dt);
      this.dip *= Math.exp(-SETTLE * dt);
      this.leanSpeed = this.dipSpeed = 0;
      return;
    }
    const turning = Math.atan2(Math.sin(next.heading - this.car.heading), Math.cos(next.heading - this.car.heading)) / dt;
    const pulling = (next.speed - this.car.speed) / dt;
    // Running wide past its grip, the body leans a little further out of the turn, the tyres
    // squashed at their limit.
    const overLimit = Math.sign(turning) * scrubbing(next) * SCRUB_LEAN;
    const lean = THREE.MathUtils.clamp(turning * next.speed * LEAN + overLimit, -MOST_LEAN, MOST_LEAN);
    const dip = THREE.MathUtils.clamp(-pulling * Math.sign(next.speed || 1) * DIP, -MOST_DIP, MOST_DIP);
    // On springs: the body swings towards its lean and dip and a little past, so it rocks
    // forward and back again when you pull up, and side to side coming out of a turn.
    const leaning = stepSpring({ pos: this.lean, vel: this.leanSpeed }, lean, ROCK, dt);
    const dipping = stepSpring({ pos: this.dip, vel: this.dipSpeed }, dip, ROCK, dt);
    ({ pos: this.lean, vel: this.leanSpeed } = limit(leaning, MOST_LEAN * 1.5));
    ({ pos: this.dip, vel: this.dipSpeed } = limit(dipping, MOST_DIP * 1.5));
  }

  /** Swings the body's bob and cartoon squash back towards rest, wobbling as they go. */
  private bounce(dt: number): void {
    this.bob = limit(stepSpring(this.bob, 0, BOB, dt), MOST_BOB);
    const { side, tall, long } = this.squash;
    this.squash = { side: stepSpring(side, 0, JELLY, dt), tall: stepSpring(tall, 0, JELLY, dt), long: stepSpring(long, 0, JELLY, dt) };
  }

  /** A hard knock squashes the body like a cartoon, along the way it was hit; softer scrapes don't. */
  private squashBy(nx: number, nz: number, heading: number, jolt: number): void {
    if (jolt < SQUASHES_FROM) return;
    const strength = Math.min(1, (jolt - SQUASHES_FROM) / (1 - SQUASHES_FROM) + 0.2);
    const { side, long } = squashFromKnock(nx, nz, heading, strength);
    this.squash.side = kick(this.squash.side, side * KNOCK_SQUASH);
    this.squash.long = kick(this.squash.long, long * KNOCK_SQUASH);
    // A knock pushing the car backwards is on its nose: it rocks forward onto it (positive dip is nose down).
    const onNose = nx * Math.sin(heading) + nz * Math.cos(heading) < 0;
    this.dipSpeed += (onNose ? 1 : -1) * long * KNOCK_TIP;
  }

  /** Shows the cartoon squash: the body flattened one way and bulging out the others, from its middle at ground level. */
  private squashBody(): void {
    const s = squashScale({ side: this.squash.side.pos, tall: this.squash.tall.pos, long: this.squash.long.pos });
    this.mesh.scale.set(s.x, s.y, s.z);
  }

  /** As the front or back wheels cross a road's edge, that end of the car hops, with a little thump. */
  private hopCurbs(): void {
    const { x, z, heading, speed } = this.car;
    if (this.air.flying) { this.wasOnRoad = null; return; }
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const now = {
      front: this.roads.onRoad(x + fx * this.frontWheels.axle, z + fz * this.frontWheels.axle),
      back: this.roads.onRoad(x - fx * this.backWheels.axle, z - fz * this.backWheels.axle),
    };
    const was = this.wasOnRoad;
    this.wasOnRoad = now;
    if (!was || Math.abs(speed) < HOPS_FROM) return;
    const crossed = curbCrossings(was, now);
    const size = Math.min(1, Math.abs(speed) / FULL_HOP);
    for (const end of ['front', 'back'] as const) {
      if (!crossed[end]) continue;
      this.bob = kick(this.bob, CURB_HOP * size);
      // Nose up as the front wheels go over, tail up as the back ones follow (positive dip is nose down).
      this.dipSpeed += (end === 'front' ? -1 : 1) * CURB_TIP * size;
      this.sound.bump(0.12 + 0.18 * size);
      this.shake = Math.max(this.shake, 0.06 * size);
    }
  }

  /** Puts the body's springs at rest, for a fresh start. */
  private settleSprings(): void {
    this.leanSpeed = this.dipSpeed = 0;
    this.bob = AT_REST;
    this.squash = { side: AT_REST, tall: AT_REST, long: AT_REST };
    this.wasOnRoad = null;
  }

  /** Grinding along a wall: a scrape you can hear, and sparks where the car touches it. */
  private scrapeAlong(dt: number): void {
    this.sound.scrape(this.scraping);
    if (this.scraping === 0) { this.sparksDue = 0; return; }
    if (this.scraping >= SCRAPE_TALK) this.react('scrape');
    // A burst the moment it touches, then a steady stream while it keeps grinding.
    this.sparksDue = Math.min(6, Math.max(this.sparksDue, this.sparksDue === 0 ? 3 + 3 * this.scraping : 0) + SPARK_RATE * this.scraping * dt);
    const { x, z, nx, nz } = this.scrapeAt;
    const y = this.groundAt(x, z) + 0.45;
    // Flung back along the wall (the opposite way to the car), out from it and up.
    const back = -this.car.speed * 0.35;
    const fx = Math.sin(this.car.heading) * back, fz = Math.cos(this.car.heading) * back;
    for (; this.sparksDue >= 1; this.sparksDue--) {
      const out = 1 + Math.random() * 2;
      this.sparks.add({
        x, y: y + Math.random() * 0.3, z,
        vx: fx + nx * out + (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 2.5, vz: fz + nz * out + (Math.random() - 0.5) * 2,
        size: 0.16 + Math.random() * 0.1, life: 0.3 + Math.random() * 0.25,
        colour: SPARKS[Math.floor(Math.random() * SPARKS.length)],
      });
    }
  }

  /** Spray is drawn unlit, so it's dimmed by night rather than glowing. */
  private sprayColour(snowy: boolean): THREE.Color {
    return this.sprayTint.set(snowy ? SNOW_SPRAY : WATER_SPRAY).lerp(NIGHT_SPRAY, this.night * 0.75);
  }

  /**
   * A knock dents the car where it landed (just for fun: see `damage.ts`),
   * with a crunch, a few bits flying off, maybe a cracked window, and a word
   * the first time the car starts to smoke.
   */
  /** The passenger says something about `moment` (if they've anything to say just now), in a bubble with a mumble. */
  private react(moment: Moment, to?: string): void {
    const rider = this.chatter.rider;
    const line = this.chatter.say(moment, this.clock, to ?? this.shift?.riding?.to.name);
    if (!rider || !line) return;
    this.riderBubble.say(rider.emoji, line, this.clock, this.mesh.position.x, this.mesh.position.y + BUBBLE_OVER_CAR, this.mesh.position.z);
    this.sound.babble(line.split(/\s+/).length, rider.pitch);
  }

  /** Talk that comes from how you're driving, people out walking calling out, and keeping the bubbles over who's talking. */
  private chat(dt: number): void {
    const { speed, drift = 0 } = this.car;
    const top = this.carInfo.handling.topSpeed;
    this.driftFor = Math.abs(drift) > DRIFT_TALK[0] && speed > DRIFT_SPEED && !this.air.flying ? this.driftFor + dt : 0;
    if (this.driftFor > DRIFT_TALK[1]) this.react('drift');
    this.fastFor = speed > FAST_TALK[0] * top ? this.fastFor + dt : 0;
    if (this.fastFor > FAST_TALK[1]) this.react('fast');
    const to = this.shift?.riding?.to;
    const atStop = !!to && Math.hypot(to.x - this.car.x, to.z - this.car.z) < STOP_RADIUS * 3;
    this.slowFor = to && !atStop && Math.abs(speed) < SLOW_TALK[0] ? this.slowFor + dt : 0;
    if (this.slowFor > SLOW_TALK[1]) { this.react('slow'); this.slowFor = 0; }
    this.callOut();
    this.riderBubble.update(this.clock, this.camera, this.mesh.position.x, this.mesh.position.y + BUBBLE_OVER_CAR, this.mesh.position.z);
    const people = this.reactive?.()?.peopleSpots;
    const o = this.caller * 5;
    if (people && this.caller >= 0 && people[o + 4] > 0) this.streetBubble.update(this.clock, this.camera, people[o], people[o + 1] + BUBBLE_OVER_WALKER, people[o + 2]);
    else {
      const { grumbler } = this, at = grumbler && grumbler.line === this.streetBubble.line ? this.queueCars?.place(grumbler.car) : null;
      if (at) this.streetBubble.update(this.clock, this.camera, at.x, this.groundAt(at.x, at.z) + BUBBLE_OVER_WALKER, at.z);
      else this.streetBubble.update(this.clock, this.camera);
    }
    this.overhear(people);
  }

  /** Drive slowly past a group of friends and you overhear what they're saying (see `groupLife.ts`). */
  private overhear(people: Float32Array | undefined): void {
    const heard = this.reactive?.()?.overheard?.(this.here.x, this.here.z);
    if (people && heard && heard.id !== this.heardLine && (this.walker || Math.abs(this.car.speed) < OVERHEAR_SPEED)) {
      this.heardLine = heard.id;
      this.talker = heard.who;
      const o = heard.who * 5;
      this.groupBubble.say(heard.emoji, heard.line, this.clock, people[o], people[o + 1] + BUBBLE_OVER_WALKER, people[o + 2]);
      this.sound.babble(heard.line.split(/\s+/).length, 1.05, 0.04);
    }
    const o = this.talker * 5;
    if (people && this.talker >= 0 && people[o + 4] > 0) this.groupBubble.update(this.clock, this.camera, people[o], people[o + 1] + BUBBLE_OVER_WALKER, people[o + 2]);
    else this.groupBubble.update(this.clock, this.camera);
  }

  /** Someone out walking near the car shouts if you whizz past, or says hello if you roll by slowly. */
  private callOut(): void {
    const people = this.reactive?.()?.peopleSpots;
    if (!people) return;
    const canShout = this.clock - this.shoutedAt >= SHOUT_EVERY;
    const canGreet = this.clock - this.greetedAt >= GREET_EVERY && this.clock - this.shoutedAt >= SHOUT_EVERY;
    if (!canShout && !canGreet) return;
    let nearest = -1, away = NOTICED_WITHIN;
    for (let i = 0; i * 5 < people.length; i++) {
      if (people[i * 5 + 4] <= 0) continue;
      const d = Math.hypot(people[i * 5] - this.here.x, people[i * 5 + 2] - this.here.z);
      if (d < away) { away = d; nearest = i; }
    }
    if (nearest < 0) return;
    const shout = this.walker ? streetShout(away, 0) && this.hello() : streetShout(away, this.car.speed);
    if (!shout || (shout.near ? !canShout : !canGreet)) return;
    if (shout.near) this.shoutedAt = this.clock;
    else this.greetedAt = this.clock;
    this.caller = nearest;
    const o = nearest * 5;
    this.streetBubble.say(shout.near ? '😠' : '👋', shout.line, this.clock, people[o], people[o + 1] + BUBBLE_OVER_WALKER, people[o + 2]);
    this.sound.babble(shout.line.split(/\s+/).length, shout.near ? 1.1 : 1.0, 0.06);
  }

  /** What someone says to the Cook or the Farmer. */
  private hello(): { line: string; near: false } {
    const lines = HELLOS[this.walkingAs];
    return { line: lines[Math.floor(Math.random() * lines.length) % lines.length], near: false };
  }

  /** Shows whoever's riding in the car (each new passenger a different walker), or nobody. */
  private carryPassenger(): void {
    const errand = this.errand, late = (errand?.care instanceof SchoolBell || errand?.care instanceof Spirit) && !errand.finished;
    const riding = this.shift?.riding ?? (late ? errand : null);
    if (riding && riding !== this.ridingNow) this.passengersCarried++;
    this.ridingNow = riding;
    this.riders.carry(riding ? this.passengersCarried : null);
  }

  /**
   * Honks the horn (each car has its own), and someone out walking close by says something
   * about it, now and then.
   */
  private honkHorn(): void {
    if (this.clock < this.hornAfter) return;
    this.hornAfter = this.clock + HORN_EVERY;
    if (this.errand?.started && !this.errand.finished && this.errand.care instanceof Spirit) this.errand.care.honk();
    // On foot it's a wave, and they wave back.
    if (this.walker) { this.wavingUntil = this.clock + WAVES_FOR; this.shoutedAt = -Infinity; } else this.sound.honk(HORN_PITCH[this.carInfo.kind], 1, false);
    const people = this.reactive?.()?.peopleSpots;
    if (!people || this.clock - this.shoutedAt < SHOUT_EVERY) return;
    let nearest = -1, away = HORN_HEARD_WITHIN;
    for (let i = 0; i * 5 < people.length; i++) {
      if (people[i * 5 + 4] <= 0) continue;
      const d = Math.hypot(people[i * 5] - this.here.x, people[i * 5 + 2] - this.here.z);
      if (d < away) { away = d; nearest = i; }
    }
    if (nearest < 0) return;
    const line = this.walker ? this.hello().line : HONKED[Math.floor(Math.random() * HONKED.length) % HONKED.length];
    this.shoutedAt = this.clock;
    this.caller = nearest;
    const o = nearest * 5;
    this.streetBubble.say(this.walker ? '👋' : '🙉', line, this.clock, people[o], people[o + 1] + BUBBLE_OVER_WALKER, people[o + 2]);
    this.sound.babble(line.split(/\s+/).length, 1.1, 0.06);
  }

  /** Nobody's talking: the passenger's gone and the bubbles are down. */
  private quiet(): void {
    this.chatter.leave();
    this.riderBubble.hide();
    this.streetBubble.hide();
    this.groupBubble.hide();
    this.caller = -1;
    this.talker = -1;
    this.driftFor = this.fastFor = this.slowFor = 0;
  }

  private hurt(nx: number, nz: number, heading: number, jolt: number, about: Moment = 'crash'): void {
    this.knocked = Math.max(this.knocked, jolt);
    this.rumble(jolt, 90 + 160 * jolt);
    const hurt = this.damage.knock(nx, nz, heading, jolt, this.carInfo.weight);
    // The passenger has something to say about it (a first puff of smoke above all).
    if (hurt?.smoking) this.react('smoke');
    else if (about !== 'crash' || (hurt && hurt.hard >= CRASH_TALK)) this.react(about);
    if (!hurt) return;
    this.sound.crumple(hurt.hard);
    if (hurt.cracked) this.sound.glass();
    this.throwBits(hurt);
    if (hurt.smoking) {
      this.news = `💨 Your ${this.carInfo.name.toLowerCase()} is smoking! It's fixed up each new round`;
      this.newsUntil = this.clock + 3;
    }
  }

  /** Chips of paint, trim and glass thrown off where a knock landed, more for a harder knock. */
  private throwBits(hurt: Hurt): void {
    this.mesh.updateMatrixWorld();
    const at = this.mesh.localToWorld(this.onCar.set(hurt.x, hurt.y, hurt.z));
    // Out from the middle of the car, carried along with it.
    const outX = at.x - this.mesh.position.x, outZ = at.z - this.mesh.position.z;
    const out = Math.hypot(outX, outZ) || 1;
    const carX = Math.sin(this.car.heading) * this.car.speed * 0.5, carZ = Math.cos(this.car.heading) * this.car.speed * 0.5;
    const count = 4 + Math.round(hurt.hard * 9) + (hurt.cracked ? 5 : 0);
    const paint = this.parts().paint;
    for (let i = 0; i < count; i++) {
      const glass = hurt.cracked && i >= count - 5;
      const flung = 1.5 + Math.random() * 2.5;
      this.debris.add({
        x: at.x, y: at.y + 0.2, z: at.z,
        vx: carX + (outX / out) * flung + (Math.random() - 0.5) * 3,
        vy: 3 + Math.random() * 4,
        vz: carZ + (outZ / out) * flung + (Math.random() - 0.5) * 3,
        size: glass ? 0.14 + Math.random() * 0.1 : 0.18 + Math.random() * 0.16,
        life: 2.5 + Math.random(),
        colour: glass ? GLASS : Math.random() < 0.7 ? paint : TRIM,
      });
    }
  }

  /** A battered car smokes from under its bonnet: a few pale wisps at first, thick and dark once it's a wreck. */
  private smokeFromBonnet(dt: number): void {
    const smoke = smokiness(this.damage.wear);
    if (smoke === 0) return;
    // Never a burst of catch-up puffs after a slow frame.
    this.smokeDue = Math.min(3, this.smokeDue + (BONNET_SMOKE[0] + (BONNET_SMOKE[1] - BONNET_SMOKE[0]) * smoke) * dt);
    if (this.smokeDue < 1) return;
    this.mesh.updateMatrixWorld();
    const [bx, by, bz] = this.parts().bonnet;
    const at = this.mesh.localToWorld(this.onCar.set(bx, by, bz));
    // Drawn see-through and unlit, like the spray, so it reads as smoke and is dimmed by night rather than glowing.
    const colour = this.smokeTint.copy(LIGHT_SMOKE).lerp(DARK_SMOKE, smoke).lerp(NIGHT_SPRAY, this.night * 0.5);
    for (; this.smokeDue >= 1; this.smokeDue--) {
      this.spray.add({
        x: at.x + (Math.random() - 0.5) * 0.4, y: at.y + 0.05, z: at.z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 0.5, vy: 2.6 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.5,
        size: 0.45 + 0.4 * smoke + Math.random() * 0.25, life: 1.1 + 0.4 * smoke, colour,
      });
    }
  }

  /** Where the exhaust comes out, in the world, as the car sits this frame. */
  private exhaustSpot(): THREE.Vector3 {
    this.mesh.updateMatrixWorld();
    return this.mesh.localToWorld(this.tailpipeAt.set(...tailpipe(this.carInfo.kind, this.ends.back)));
  }

  /** Little puffs from the tailpipe as you pull away (a trickle ticking over); the tractor chugs dark puffs from its stack. */
  private puffExhaust(dt: number, pedal: number): void {
    if (this.air.flying) return;
    const tractor = this.carInfo.kind === 'tractor';
    // Never a burst of catch-up puffs after a slow frame.
    this.exhaustDue = Math.min(2, this.exhaustDue + exhaustRate(pedal, this.car.speed, this.carInfo.handling.topSpeed, tractor) * dt);
    if (this.exhaustDue < 1) return;
    const at = this.exhaustSpot();
    const fx = Math.sin(this.car.heading), fz = Math.cos(this.car.heading);
    // Drawn see-through and unlit, like the bonnet smoke, and dimmed by night.
    const colour = this.smokeTint.copy(tractor ? TRACTOR_EXHAUST : EXHAUST).lerp(NIGHT_SPRAY, this.night * 0.5);
    for (; this.exhaustDue >= 1; this.exhaustDue--) {
      // Blown back out of the pipe (up, out of the tractor's stack), carried a little with the car.
      const out = tractor ? 0.3 : 1.6;
      this.spray.add({
        x: at.x + (Math.random() - 0.5) * 0.1, y: at.y, z: at.z + (Math.random() - 0.5) * 0.1,
        vx: fx * (this.car.speed * 0.5 - out) + (Math.random() - 0.5) * 0.4,
        vy: (tractor ? 2.2 : 0.35) + Math.random() * 0.4,
        vz: fz * (this.car.speed * 0.5 - out) + (Math.random() - 0.5) * 0.4,
        size: (tractor ? 0.5 : 0.32) + Math.random() * 0.18, life: tractor ? 1.1 : 0.8, colour,
      });
    }
  }

  /** A fiery pop from the exhaust now and then through a big drift, and two as you straighten out of it. */
  private popOutOfDrifts(dt: number): void {
    const pops = this.air.flying ? 0 : this.pops.update(this.car.drift ?? 0, this.car.speed, dt);
    if (pops === 0) return;
    const at = this.exhaustSpot();
    const fx = Math.sin(this.car.heading), fz = Math.cos(this.car.heading);
    const back = this.carInfo.kind === 'tractor' ? 0 : 1;
    for (let pop = 0; pop < pops; pop++) {
      this.sound.backfire(1, pop * 0.14);
      for (let i = 0; i < 5; i++) {
        // A quick burst of flame out of the pipe (unlit, so it glows), then a dark puff.
        this.spray.add({
          x: at.x - fx * back * 0.25 * i, y: at.y + 0.05 * i, z: at.z - fz * back * 0.25 * i,
          vx: -fx * back * 5 + (Math.random() - 0.5), vy: 0.6 + (1 - back) * 3, vz: -fz * back * 5 + (Math.random() - 0.5),
          size: 0.6 + Math.random() * 0.3 - i * 0.06 + pop * 0.15, life: 0.18 + 0.05 * i, colour: POP_FLAME[i % 2],
        });
      }
      this.puffs.add({
        x: at.x, y: at.y + 0.1, z: at.z,
        vx: -fx * back * 2, vy: 0.8, vz: -fz * back * 2,
        size: 0.7 + Math.random() * 0.3, life: 0.7, colour: POP_SMOKE,
      });
    }
  }

  /** A ring of dust (or spray, in rain and snow) where the car lands a jump, bigger for a harder landing (`strength` 0 to 1). */
  private landingDust(strength: number): void {
    const { x, z } = this.car;
    const ground = this.groundAt(x, z);
    const count = 8 + Math.round(strength * 8);
    // On a wet or snowy road, a splash of spray instead of dust.
    const { wet, snowy } = this.surface;
    const splash = wet > 0 || snowy;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const out = 2.5 + strength * 3 + Math.random();
      (splash ? this.spray : this.puffs).add({
        x: x + Math.sin(angle) * 1.4, y: ground + 0.25, z: z + Math.cos(angle) * 1.4,
        vx: Math.sin(angle) * out, vy: 0.4 + Math.random() * 0.5, vz: Math.cos(angle) * out,
        size: 1.1 + strength + Math.random() * 0.5, life: 0.9, colour: splash ? this.sprayColour(snowy) : DUST,
      });
    }
  }

  /** The view widens a little as the car goes faster, so speed feels like speed. */
  private widenView(dt: number): void {
    const pace = Math.min(1, Math.abs(this.car.speed) / FOV_FULL);
    const wanted = this.usualFov + SPEED_FOV * pace ** 1.5;
    const fov = this.camera.fov + (wanted - this.camera.fov) * (1 - Math.exp(-dt * 3));
    if (Math.abs(fov - this.camera.fov) < 0.01) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Moves the chase camera on by `dt` seconds towards its spot behind the car, trailing round
   * after it in a turn (see `chaseCamera.ts`); with no `dt`, stands it right there.
   */
  private chase(dt?: number): void {
    const { x, z, speed } = this.here, middle = this.walker ? this.footing : this.mesh.position.y;
    // In a drift, look partly along the way the car is sliding, so the view doesn't whip round with the nose.
    const heading = this.here.heading - (this.here.drift ?? 0) * CAMERA_FOLLOWS_SLIDE;
    this.cameraSwing = dt === undefined ? settled(heading) : swingAfter(this.cameraSwing, heading, dt);
    this.cameraLook = dt === undefined ? settled(heading) : lookAfter(this.cameraLook, heading, dt);
    const round = trailing(this.cameraSwing), ahead = trailing(this.cameraLook);
    // Look forwards when reversing too (but not when just bounced back off something).
    const follow = (this.walker && (this.camera.aspect < 1 ? CAMERA_ON_FOOT_UPRIGHT : CAMERA_ON_FOOT)) ?? this.errand?.errand.camera ?? this.carInfo.camera ?? { back: CAMERA_BACK, up: CAMERA_UP };
    const back = !this.walker && speed < -0.5 && this.held.brake ? -follow.back : follow.back;
    const cx = x - Math.sin(round) * back, cz = z - Math.cos(round) * back;
    // In the air the camera only rises part of the way with the car, so you see it leave the ground.
    const ground = this.air.flying ? this.groundAt(x, z) : middle;
    const base = ground + (middle - ground) * CAMERA_RISES;
    const cy = Math.max(base + follow.up, this.terrain.heightAt(cx, cz) + 2);
    const from = this.camera.position, was = this.spot;
    const near = (now: number, before: number, at: number) =>
      dt === undefined ? now : now - lagBehind(before - at, now - before, CAMERA_CATCHES_UP, dt);
    from.set(near(cx, was.x, from.x), near(cy, was.y, from.y), near(cz, was.z, from.z));
    this.spot.set(cx, cy, cz);
    this.keepInSight();
    if (this.shake > 0) {
      const jolt = this.shake * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * jolt;
      this.camera.position.y += (Math.random() - 0.5) * jolt;
    }
    this.look.set(x + Math.sin(ahead) * 6, this.mesh.position.y + 1.2, z + Math.cos(ahead) * 6);
    if (this.walker) this.look.y = middle + (this.camera.aspect < 1 ? 0.5 : 1.1);
    this.camera.lookAt(this.look);
  }

  /**
   * If a building has come between the car and the camera, pulls the camera
   * in to just this side of it, so you never look out from inside a wall. It
   * eases back out on its own once the view is clear.
   */
  private keepInSight(): void {
    const from = this.sightFrom.set(this.here.x, (this.walker ? this.footing : this.mesh.position.y) + SIGHT_HEIGHT, this.here.z);
    const to = this.camera.position;
    const clear = this.buildings.clearSight(from, to, (x, z) => this.terrain.heightAt(x, z));
    if (clear >= 1) return;
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    to.lerpVectors(from, to, Math.max(0, clear - WALL_GAP / length));
  }

  private key(e: KeyboardEvent, down: boolean): void {
    if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
    // With the scrapbook open, Escape shuts it and the other keys belong to the page.
    if (this.pages.open) {
      if (e.key !== 'Escape') return;
      if (down) this.pages.close();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down) this.sound.wake();
    if (e.key === 'Escape') {
      if (down) this.stop();
    } else if (e.code === 'KeyQ') {
      if (down && !e.repeat) this.showMenu(!this.menuOpen);
    } else if (e.code === 'KeyM') {
      if (down && !e.repeat) this.toggleSound();
    } else if (e.code === 'KeyH') {
      if (down) this.honkHorn();
    } else if (e.code === 'KeyF') {
      if (down && !e.repeat) this.useDoor();
    } else if (KEYS[e.code]) {
      this.held[KEYS[e.code]] = down;
    } else if (CAR_KEYS[e.code] && this.canPickCar()) {
      if (down && !e.repeat) this.pickCar(CAR_KEYS[e.code]);
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  /** The games there are: the bus only with a route to drive. */
  private games(): Game[] {
    return GAMES.filter((game) => (game === 'bus' ? !!this.busRoute : game === 'errands' ? !!this.wayFor(this.errandPicked) : true));
  }

  /** You can change car whenever you can change game, but the bus game is always in the bus and an errand in its own car. */
  private canPickCar(): boolean {
    return !this.walker && this.game !== 'bus' && this.game !== 'errands' && this.canChangeGame();
  }

  /**
   * You can change game any time in free drive, before or after a timed run or a bus trip, and
   * otherwise between rounds and before your first passenger gets in.
   */
  private canChangeGame(): boolean {
    if (this.game === 'free') return true;
    if (this.trial) return !this.trial.running;
    if (this.run) return !this.run.started || this.run.finished;
    if (this.errand) return !this.errand.started || this.errand.finished;
    return !this.round.started || this.round.over;
  }

  /** Swaps to another car: its shape, how it drives, and its own best score. */
  private pickCar(kind: CarKind): void {
    if (!this.canPickCar()) return;
    const info = carOf(kind);
    if (info !== this.carInfo) {
      this.useCar(info);
      saveChoice(kind);
      // A timed run starts again on the line in the new car, against its own best.
      if (this.trial) this.newRound();
    }
    this.news = this.carWords();
    this.newsUntil = this.clock + 4;
    this.showCarButtons();
  }

  /** Puts you in another vehicle: its shape, how it drives and sounds, and its own best score. */
  private useCar(info: CarInfo): void {
    const { kind, handling } = info;
    this.carInfo = info;
    this.bestScore = new BestScore(undefined, bestKeyFor(kind));
    this.modelShown = false;
    this.useShape(carShape(kind));
    this.grime.clear(); // (a different car, fresh from the garage)
    this.showModel(kind);
    this.sound.useCar(kind, handling.topSpeed);
    this.dial.useCar(mph(handling.topSpeed));
  }

  /** The car you're in, and its best round so far. */
  private carWords(): string {
    const { emoji, name, about } = this.carInfo;
    if (this.game === 'trial') {
      const lap = this.bestLap?.time ?? null;
      return `${emoji} ${name}: ${about}${lap === null ? '' : ` · 🏆 Best lap: ${lapWords(lap)}`}`;
    }
    const best = this.bestScore.best;
    return `${emoji} ${name}: ${about}${best ? ` · 🏆 Best: $${best.earned}, ${passengers(best.delivered)}` : ''}`;
  }

  /** The car buttons show while you can change car, with yours pressed. */
  private showCarButtons(): void {
    const [space, horn] = this.hint.querySelectorAll('span');
    if (horn) horn.textContent = this.walker ? 'H to wave' : 'H to honk';
    if (space) space.textContent = this.walker ? 'Space to jump' : this.game === 'bus' ? 'Space to stop hard' : 'Space to drift';
    const noCars = !this.canPickCar(), hidden = !this.canChangeGame();
    if (this.carButtons.hidden !== noCars) this.carButtons.hidden = noCars;
    this.errandButtons.hidden = hidden || this.game !== 'errands';
    const modes = this.modeButtons[0].parentElement!;
    if (modes.hidden !== hidden) modes.hidden = hidden;
    const others = this.games().filter((game) => game !== this.game);
    this.modeButtons.forEach((button, i) => {
      const game = others[i];
      button.hidden = !game;
      if (!game) return;
      if (button.dataset.game === game) return;
      button.dataset.game = game;
      setIconText(button, GAME_BUTTONS[game].words);
      button.title = GAME_BUTTONS[game].title;
    });
    for (const button of this.carButtons.querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.car === this.carInfo.kind));
    }
    for (const button of this.errandButtons.querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.errand === this.errandPicked.id));
    }
  }

  private releaseAll(): void {
    this.held.gas = this.held.brake = this.held.left = this.held.right = this.held.handbrake = false;
  }
}

/** The car picked last time, if this browser remembers one. */
function readChoice(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(CAR_CHOICE_KEY);
  } catch {
    return null;
  }
}

function saveChoice(kind: CarKind): void {
  try {
    localStorage.setItem(CAR_CHOICE_KEY, kind);
  } catch {
    // Private browsing or full storage: the choice lasts until the page closes.
  }
}

function passengers(n: number): string {
  return `${n} ${n === 1 ? 'passenger' : 'passengers'}`;
}

/** The first corner of a car's glass (see `flattenCar`), or its corner count if it has none. */
function glassStart(body: THREE.BufferGeometry): number {
  const glass = body.getAttribute('glass');
  const count = body.getAttribute('position').count;
  if (!glass) return count;
  for (let i = 0; i < count; i++) if (glass.getX(i) > 0) return i;
  return count;
}
