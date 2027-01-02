import * as THREE from 'three';
import type { MapControls } from 'three/addons/controls/MapControls.js';
import { loadPeople } from '../peopleKit';
import { seededRandom } from '../random';
import { Backdrop } from './backdrop';
import { BossPicture } from './bossPicture';
import { type Bales, buildBales } from './bales';
import { buildLid, SoupPicture } from './cookGear';
import { type BitKind, FightEffects, type Ground } from './effects';
import { Dusk } from './dusk';
import { buildFestival, type Festival } from './festival';
import { type BossEvent, CANNONBALL, CLOCK, DRIFT, Fight, type FightEvent, type Foe, type CrowdKind, FLOP, type FoeKind, FOES, CHARGE, VAT, type Hero, type HeroKind, HAY, HEROES, KITCHEN, MOST_ON_PHONES, PEA, POWER, RINGS, RIPPLE, RUNAWAYS, ROLL_LENGTH, ROLY, SNAP, type Thing, THUMP, topUnder, type Toss, type Walls, WHEAT, wheatHalf, WHIRL, type Wish } from './fight';
import { FightCamera, type Sight } from './fightCamera';
import { countDown, FightControls } from './fightControls';
import { FightSound } from './fightSound';
import { farmerPose } from './farmerPoses';
import { foeLook } from './foeLooks';
import { LandingMarks, PeaPicture, RipplePicture, WhirlPicture } from './harvestEffects';
import { HeroPicker } from './heroPicker';
import { KitchenPicture } from './kitchenPicture';
import { blend, clamp, cookPose, mix, type Pose, smooth, towelShown } from './poses';
import { NearbyOnly } from './nearby';
import { Neighbours, TREATS } from './neighbours';
import { furnish, type Place, type PlaceKind, PLACES, spotIn } from './places';
import { Props } from './props';
import { RunawayPicture } from './runawayPicture';
import { ClockPicture } from './clockPicture';
import { VatPicture } from './vatPicture';
import { clockTime, recordWin } from './wins';
import { fightSticker, STICKERS } from '../drive/stickers';
import { stickerPicture } from '../drive/scrapbookPages';
import { type Figure, loadCast, Rig } from './rig';
import { buildStandingWheat } from './standingWheat';
import { WheatPicture } from './wheatPicture';

/** How the camera starts: behind the hero, so far down and so far off. From there it's the player's (see fightCamera.ts). */
const VIEW = { down: 0.4, off: 9, downOnPhones: 0.5, offOnPhones: 12, angle: 50, angleOnPhones: 56 };
/** The moment of stillness as a blow lands (seconds): only what's heavy gets one you notice. */
const STILL = { light: 0.022, heavy: 0.07, hurt: 0.08, last: 0.12 } as const;
/** The rules run in steps this long at most, so a slow computer plays the same fight. */
const STEP = 1 / 60;
/** How long the last burst of a wave is slowed down for. */
const SLOW_FOR = 0.55;

/** How dark it gets for each spell (0 to 1), and how long after it's cast (seconds). */
const DARK = { cook: 0.75, cookFor: 1.7, farmer: 0.45, farmerFor: 1.5 } as const;

/** The first wave waits this long at most for the town to arrive, and this long at least while you read the controls (seconds). */
const LONGEST_WAIT = 12, READING = 4;
/** Nothing further than this from the middle of the street is drawn (metres): it's painted on a backdrop there, seen from this high up, with so many dots along each side. */
const NEARBY = 75, EYE = 4, DOTS = 2048, DOTS_ON_PHONES = 1024;

/** What a fight needs from the map. */
export interface FightPlace { scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: MapControls; canvas: HTMLCanvasElement; ground: Ground; walls: Walls; phone: boolean; renderer: THREE.WebGLRenderer; /** How much of a line of sight is clear of buildings. */ sight: Sight; /** Gets the town ready to be drawn from somewhere else. */ readyFor: (camera: THREE.Camera) => void; /** Whether the town has finished arriving. */ settled: () => boolean; }

/** Everything put up for one place, and taken down again for another. */
interface Stage { place: Place; group: THREE.Group; festival: Festival | null; bales: Bales; props: Props; runaway: RunawayPicture | null; clock: ClockPicture | null; vat: VatPicture | null }
/** A character out on the street, easing from pose to pose. */
interface Body { name: string; rig: Rig; pose: Pose; shade: THREE.Mesh; act: string }

export class FightMode {
  active = false;
  onStop: (() => void) | null = null;
  fight!: Fight;
  readonly controls: FightControls;
  readonly view = new FightCamera();
  private readonly backdrop: Backdrop;
  /** Frames since the start, and whether the backdrop has been painted with all of the town there. */
  private frames = 0;
  private painted = false;
  private waited = 0;
  private readonly warnings: HTMLElement;
  private readonly group = new THREE.Group();
  private readonly effects: FightEffects;
  private readonly sound = new FightSound();
  private readonly random = seededRandom(20261224);
  /** Whoever you could be, and whether you're still choosing. */
  private readonly heroes: Record<HeroKind, Body>;
  private readonly picker = new HeroPicker();
  private choosing = false;
  private kind: HeroKind = 'cook';
  private readonly bodies = new Map<number, Body>();
  /** Foes waiting to be used again. */
  private readonly spare: Record<CrowdKind, Body[]> = { roly: [], snap: [], drift: [] };
  private readonly peas: PeaPicture;
  private readonly marks: LandingMarks;
  private readonly ripple: RipplePicture;
  private readonly twister: WhirlPicture;
  private readonly kitchen: KitchenPicture;
  private readonly wheat: WheatPicture;
  private readonly boss: BossPicture;
  /** How much of Old Palouse is left, along the top. */
  private readonly bossBar: HTMLElement;
  /** Which of his steps was heard last. */
  private bossSteps = 0;
  private readonly dusk: Dusk;
  /** Whether the spell was ready a moment ago. */
  private hadMagic = true;
  private readonly towel: THREE.Mesh;
  private readonly lid: THREE.Mesh;
  private readonly lidShade: THREE.Mesh;
  private readonly soup: SoupPicture;
  private readonly moves: HTMLElement;
  private readonly neighbours: Neighbours;
  private readonly daze: THREE.InstancedMesh;
  private stage: Stage;
  private readonly shadeShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly shadePaint: THREE.MeshBasicMaterial;
  private readonly bossShade: THREE.Mesh;
  private readonly board: HTMLElement;
  private readonly words: HTMLElement;
  private readonly banner: HTMLElement;
  private time = 0;
  private strides = 0;
  /** How far the camera's in or out: 1 as usual, back a little for a crowd, close for the winner. */
  private zoom = 1;
  /** How far the hero has turned to face you for the cheer (0 to 1). */
  private bow = 0;
  private still = 0;
  private slow = 0;
  private shake = 0;
  private usual = { fov: 45, near: 2, far: 9000 };
  private nearby: NearbyOnly;
  private thinTimer = 0;
  private readonly look = new THREE.Vector3();
  private readonly lead = new THREE.Vector3();
  private readonly sway = { x: 0, z: 0, vx: 0, vz: 0, at: new THREE.Vector3() };
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly place: FightPlace, private readonly cast: Map<string, Figure>) {
    this.group.name = 'fight';
    const { arena } = PLACES[this.picker.place];
    this.nearby = new NearbyOnly(place.scene, arena.x, arena.z, NEARBY);
    this.backdrop = new Backdrop(arena.x, place.ground(arena.x, arena.z) + EYE, arena.z, NEARBY, place.phone ? DOTS_ON_PHONES : DOTS);
    this.shadePaint = new THREE.MeshBasicMaterial({ map: softDot(), color: '#1c1430', transparent: true, opacity: 0.5, depthWrite: false });
    this.effects = new FightEffects(place.ground, this.random, this.surface);
    this.heroes = { cook: this.body('cook'), farmer: this.body('farmer') };
    this.towel = buildTowel();
    this.lid = buildLid(cast.get('cook')!);
    this.bossShade = new THREE.Mesh(this.shadeShape, this.shadePaint);
    this.bossShade.visible = false;
    this.lidShade = new THREE.Mesh(this.shadeShape, this.shadePaint);
    this.soup = new SoupPicture(place.ground);
    this.peas = new PeaPicture(place.ground, this.shadePaint);
    this.marks = new LandingMarks(place.ground, 6, this.surface);
    this.ripple = new RipplePicture(place.ground);
    this.twister = new WhirlPicture(place.ground, place.phone, this.random);
    this.kitchen = new KitchenPicture(this.surface, place.phone, this.random);
    this.wheat = new WheatPicture(place.ground, place.phone, this.random);
    this.boss = new BossPicture(place.ground, place.phone, seededRandom(12));
    this.dusk = new Dusk(place.scene, this.backdrop.paints);
    this.neighbours = new Neighbours(place.ground, this.effects);
    this.daze = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: '#ffd34d' }), 48);
    this.daze.frustumCulled = false;
    this.group.add(this.backdrop.group, this.towel, this.lid, this.lidShade, this.bossShade, this.soup.group, this.peas.group, this.marks.group, this.ripple.mesh, this.twister.group, this.kitchen.group, this.wheat.group, this.boss.group, this.neighbours.group, this.daze, this.effects.group);
    this.stage = this.build(this.picker.place);
    this.controls = new FightControls(place.canvas, () => this.active && !this.choosing);
    this.picker.onPick = (kind) => { this.sound.wake(); this.kind = kind; this.choosing = false; this.startView(); this.again(); };
    this.picker.onPlace = (kind) => this.goTo(kind);
    this.picker.onLeave = () => this.stop();
    this.controls.onTurn = (round, down) => this.view.turn(round, down);
    this.controls.onZoom = (times) => this.view.zoom(times);
    this.controls.onStep = () => this.view.step();
    this.controls.onBehind = () => this.view.behind(this.fight.hero.heading);
    this.controls.onLeave = () => this.stop();
    this.controls.onPress = () => this.sound.wake();
    this.controls.onMute = () => { this.sound.toggle(); this.showBoard(); };

    this.board = document.createElement('div');
    this.board.className = 'fight-board';
    this.board.hidden = true;
    this.board.innerHTML = '<div class="fight-hearts" role="img"></div><div class="fight-wave"></div><button type="button" class="drive-mute fight-mute"></button><button type="button" class="drive-stop fight-leave">Leave</button>';
    this.board.querySelector('.fight-leave')!.addEventListener('click', () => this.stop());
    this.board.querySelector('.fight-mute')!.addEventListener('click', (e) => { this.sound.wake(); this.sound.toggle(); this.showBoard(); if ((e as MouseEvent).detail) (e.currentTarget as HTMLElement).blur(); });
    this.words = document.createElement('div');
    this.words.className = 'fight-words';
    this.words.setAttribute('aria-hidden', 'true');
    this.banner = document.createElement('div');
    this.banner.className = 'fight-banner';
    this.banner.setAttribute('role', 'status');
    this.banner.hidden = true;
    this.warnings = document.createElement('div');
    this.warnings.className = 'fight-warnings';
    this.warnings.setAttribute('aria-hidden', 'true');
    this.warnings.innerHTML = '<i></i>'.repeat(Math.max(...Object.values(PLACES).flatMap((p) => p.waves.map((w) => w.attackers))));
    this.moves = document.createElement('div');
    this.moves.className = 'fight-moves';
    this.moves.setAttribute('aria-hidden', 'true');
    this.moves.hidden = true;
    this.bossBar = document.createElement('div');
    this.bossBar.className = 'fight-boss';
    this.bossBar.hidden = true;
    this.bossBar.setAttribute('role', 'meter');
    this.bossBar.setAttribute('aria-label', 'Old Palouse');
    this.bossBar.setAttribute('aria-valuemin', '0');
    this.bossBar.setAttribute('aria-valuemax', '100');
    this.bossBar.innerHTML = '<strong>Old Palouse</strong><div><i></i></div>';
    document.body.append(this.bossBar, this.board, this.moves, this.neighbours.had, this.neighbours.cards, this.words, this.warnings, this.banner, this.picker.element);
  }

  private get arena(): Place['arena'] { return this.stage.place.arena; }

  /** The top of whatever's there: the street, or something stood on it. */
  private readonly surface: Ground = (x, z) => this.place.ground(x, z) + (this.fight ? topUnder(this.fight.blocks, x, z) : 0);

  /** Puts up the bales, the trimmings and everything that stands about. */
  private build(kind: PlaceKind): Stage {
    const place = PLACES[kind], { ground, phone } = this.place, group = new THREE.Group(), { blocks, wheels, vat: vatAt } = furnish(place);
    const festival = kind === 'field' ? null : buildFestival(place.arena, ground, phone, kind === 'hill' ? 'derby' : kind === 'campus' ? 'fair' : kind === 'park' ? 'park' : 'lentils'), bales = buildBales(place.arena, ground, seededRandom(5)), props = new Props(blocks, wheels, ground, this.shadePaint, seededRandom(9));
    const runaway = place.runaway ? new RunawayPicture(place.runaway, ground, seededRandom(17)) : null;
    group.add(bales.mesh, props.group);
    const clock = place.tower === undefined ? null : new ClockPicture(place.arena, ground), vat = vatAt ? new VatPicture(vatAt, ground) : null;
    if (runaway) group.add(runaway.group);
    if (clock) group.add(clock.group);
    if (vat) group.add(vat.group);
    if (festival) group.add(festival.group);
    if (place.arena.open) group.add(buildStandingWheat(place.arena, ground, phone, seededRandom(31)));
    this.group.add(group);
    return { place, group, festival, bales, props, runaway, clock, vat };
  }

  /** Off to fight somewhere else in town, while you're still choosing. */
  private goTo(kind: PlaceKind): void {
    if (kind === this.stage.place.kind) return;
    const old = this.stage;
    this.group.remove(old.group);
    old.props.dispose();
    old.runaway?.dispose();
    old.clock?.dispose();
    old.vat?.dispose();
    old.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) if (m !== (this.shadePaint as THREE.Material)) { m.map?.dispose(); m.dispose(); } } });
    this.stage = this.build(kind);
    const { x, z } = this.arena;
    this.nearby.restore();
    this.nearby = new NearbyOnly(this.place.scene, x, z, NEARBY);
    this.backdrop.moveTo(x, this.place.ground(x, z) + EYE, z);
    this.frames = 0;
    this.painted = false;
    this.lineUp();
  }

  /** Who's fighting. */
  private get me(): Body { return this.heroes[this.kind]; }

  /** Downloads the characters and gets a fight ready. */
  static async load(place: FightPlace): Promise<FightMode> {
    // (Without the townspeople, plain stand-ins hand out the treats.)
    const [cast] = await Promise.all([loadCast(), loadPeople().catch(() => {})]);
    return new FightMode(place, cast);
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    const { camera, controls, scene } = this.place;
    this.usual = { fov: camera.fov, near: camera.near, far: camera.far };
    camera.near = 0.5;
    camera.far = NEARBY * 2.2;
    this.frames = this.waited = 0;
    this.painted = false;
    this.nearby.thin();
    // Trees and trimmings are still arriving for a while after the first view.
    this.thinTimer = window.setInterval(() => this.nearby.thin(), 4000);
    controls.enabled = controls.autoRotate = false;
    scene.add(this.group);
    // The spells are got ready now, so the first of each doesn't hold a frame up.
    this.place.renderer.compile(this.kitchen.group, camera, scene);
    this.place.renderer.compile(this.wheat.group, camera, scene);
    this.place.renderer.compile(this.boss.group, camera, scene);
    document.body.classList.add('fighting');
    this.choose();
  }

  /** Gets the backdrop ready to be painted, which it is a couple of frames after the start. */
  getReady(): Promise<void> { return this.backdrop.getReady(this.place.renderer, this.place.scene); }

  /** The loading screen has lifted: the keys can choose a hero now. */
  uncovered(): void { if (this.choosing) this.picker.focus(); }

  private startView(): void { this.view.reset(this.along, ...(this.place.phone ? [VIEW.downOnPhones, VIEW.offOnPhones] as const : [VIEW.down, VIEW.off] as const)); }
  /** The way along the street. */
  private get along(): number { return Math.atan2(this.arena.alongX, this.arena.alongZ); }

  /** Everyone you could be, side by side in front of you. */
  private choose(): void {
    this.lineUp();
    this.picker.open();
  }

  /** Which way they face while you choose: down the street, or with their backs to a clock tower or the bandstand so you can see it. */
  private get lineUpFaces(): number { return this.stage.place.tower === undefined && !this.stage.vat ? this.along : this.along + Math.PI; }

  private lineUp(): void {
    this.fresh();
    this.choosing = true;
    this.board.hidden = this.controls.pad.hidden = this.moves.hidden = this.banner.hidden = true;
    for (const body of Object.values(this.heroes)) { body.pose = {}; body.rig.group.visible = body.shade.visible = true; body.rig.flash.value = 0; }
    const tall = this.place.camera.aspect < 1;
    // (Looking up a little at a clock tower.)
    this.view.reset(this.lineUpFaces + Math.PI, this.stage.place.tower === undefined ? 0.1 : -0.13, tall ? 6.4 : 4.6);
    this.showLineUp(0);
    this.aimCamera(Infinity);
  }

  /** The heroes breathing, and whoever's being looked at doing a little dance. */
  private showLineUp(dt: number): void {
    const h = this.fight.hero, facing = this.lineUpFaces, ways = { cook: -1, farmer: 1 }, apart = this.place.camera.aspect < 1 ? 0.68 : 0.85;
    for (const kind of Object.keys(this.heroes) as HeroKind[]) {
      const body = this.heroes[kind], over = this.picker.over === kind, as: Hero = { ...h, kind, act: over ? 'cheer' : 'free', vx: 0, vz: 0, y: 0, vy: 0, landed: 9 }, x = h.x + Math.cos(facing) * apart * ways[kind], z = h.z - Math.sin(facing) * apart * ways[kind];
      const { pose, quick } = this.poseOf(as, 0);
      body.pose = dt ? blend(body.pose, pose, 1 - Math.exp(-dt * quick)) : pose;
      body.rig.pose(body.pose);
      this.stand(body, x, z, facing, over ? 0.14 * Math.abs(Math.sin(this.time * 6)) : 0);
      this.shadow(body.shade, x, z, 0.95, 0);
    }
  }

  private poseOf(h: Hero, speed: number): { pose: Pose; quick: number; spin: number; hop?: number } { return (h.kind === 'cook' ? cookPose : farmerPose)(h, this.time, this.strides, speed); }

  private stand({ rig }: Body, x: number, z: number, heading: number, up: number, seated = false): void { rig.stand(x, this.place.ground(x, z), z, heading, up, seated); }

  /** A fresh fight from the first wave. */
  again(): void {
    this.fresh();
    this.picker.close();
    this.waited = 0;
    this.board.hidden = this.controls.pad.hidden = this.moves.hidden = false;
    for (const [kind, body] of Object.entries(this.heroes)) body.rig.group.visible = body.shade.visible = kind === this.kind;
    const { names, keys, pictures } = MOVES[this.kind];
    this.moves.innerHTML = (['special', 'area', 'magic'] as const).map((move, i) => `<div data-move="${move}">${pictures[move]}<kbd>${'RFT'[i]}</kbd></div>`).join('');
    this.controls.nameMoves(names);
    this.view.behind(this.fight.hero.heading);
    this.say(this.stage.place.name, this.place.phone ? `Left thumb to run, right thumb to look round\nBonk (hold for a big one)\nJump · Dash · ${Object.values(names).join(' · ')}` : `W A S D to run · click to bonk, hold for a big one · Space to jump · Shift to dash\n${keys}\n${HINTS[this.stage.place.kind]} · jump off anything high on to a crowd · bonk a cheese wheel to send it rolling\nHold the right mouse button to look round · scroll to zoom`, Infinity);
    this.showBoard();
    this.draw(0);
    this.aimCamera(Infinity);
  }

  /** Everything put back as it was before anyone came over the bales. */
  private fresh(): void {
    this.fight = new Fight(this.arena, (x, z, r) => this.place.walls(x, z, r) ?? this.poles(x, z, r), this.random, this.place.phone ? MOST_ON_PHONES : Infinity, this.kind, { ground: this.place.ground, waves: this.stage.place.waves, runaway: this.stage.place.runaway, tower: this.stage.place.tower, boss: true, ...furnish(this.stage.place) });
    for (const id of [...this.bodies.keys()]) this.putAway(id);
    this.effects.clear();
    this.marks.clear();
    this.soup.clear();
    this.neighbours.clear(true);
    this.controls.release();
    this.still = this.slow = this.shake = this.bow = 0;
    this.zoom = 1;
    this.lead.set(0, 0, 0);
    this.sway.at.set(0, 0, 0);
    this.lid.visible = this.lidShade.visible = this.towel.visible = false;
    this.ripple.update(null);
    this.twister.update(null);
    this.kitchen.clear();
    this.wheat.clear();
    this.boss.update(null, 0, 0);
    this.bossBar.hidden = true;
    this.dusk.lift();
    this.hadMagic = true;
    this.peas.update([]);
    this.stage.bales.update([]);
    this.stage.props.update(this.fight.blocks, this.fight.wheels);
    this.stage.runaway?.update(null, 0);
    this.stage.clock?.update(null);
    this.stage.vat?.update(null, 0, 0);
    this.daze.visible = false;
  }

  /** Out of the bunting's poles, and any trees. */
  private poles(x: number, z: number, r: number): ReturnType<Walls> {
    const { festival, place } = this.stage;
    const trees = (place.trees ?? []).map(([l, w]) => ({ ...spotIn(place.arena, l, w), r: TRUNK, on: 'tree' as const }));
    for (const p of [...trees, ...(festival?.poles ?? []).map((pole) => ({ ...pole, on: 'post' as const }))]) {
      const dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz), deep = r + p.r - far;
      if (deep > 0) {
        const nx = far > 1e-6 ? dx / far : 1, nz = far > 1e-6 ? dz / far : 0;
        return { dx: nx * deep, dz: nz * deep, nx, nz, on: p.on };
      }
    }
    return null;
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    const { camera, controls, scene } = this.place;
    scene.remove(this.group);
    document.body.classList.remove('fighting');
    this.board.hidden = this.controls.pad.hidden = this.moves.hidden = this.banner.hidden = this.bossBar.hidden = true;
    this.words.replaceChildren();
    this.picker.close();
    this.choosing = false;
    this.neighbours.clear(true);
    for (const mark of this.warnings.children) mark.className = '';
    this.controls.release();
    this.dusk.lift();
    this.sound.rest();
    camera.fov = this.usual.fov;
    camera.near = this.usual.near;
    camera.far = this.usual.far;
    clearInterval(this.thinTimer);
    this.nearby.restore();
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.update();
    this.onStop?.();
  }

  /** Called every frame while fighting, in place of the map's controls. */
  update(real: number): void {
    if (!this.active) return;
    // Painted straight away, and again once the last of the town has arrived.
    if (++this.frames === 2 || (this.frames > 2 && !this.painted && this.place.settled())) this.paintBackdrop();
    if (this.choosing) { this.time += real; this.showLineUp(real); this.picker.poll(); if (this.active) this.aimCamera(real); return; }
    // The first wave waits for that, but not for ever on a poor connection.
    this.fight.waiting = (this.waited += real) < (this.painted ? READING : LONGEST_WAIT);
    // A blow holds everything still for a moment; the last one of a wave plays out slowly.
    let dt = real;
    if (this.still > 0) { this.still -= real; dt = real * 0.04; } else if (this.slow > 0) { this.slow -= real; dt = real * mix(1, 0.28, smooth(0, 0.2, this.slow)); }
    const wish = this.wish(real);
    for (let left = dt; left > 1e-6 && this.active; left -= STEP) {
      const step = Math.min(left, STEP);
      this.time += step;
      this.fight.step(step, wish);
      for (const event of this.fight.events) this.happen(event);
      this.moveHero(step);
      this.flyLid(step);
    }
    if (!this.active) return;
    this.draw(dt);
    this.effects.update(dt, this.time);
    this.dusk.update(real, this.darkness);
    this.shake *= Math.exp(-real * 9);
    this.aimCamera(real);
    this.warn();
  }

  /** How dark a spell wants it now. */
  private get darkness(): number {
    const { hero, kitchen, wheat } = this.fight;
    if (kitchen) return kitchen.t < DARK.cookFor ? DARK.cook : 0;
    if (wheat) return wheat.t < DARK.farmerFor ? DARK.farmer : 0;
    return hero.act === 'magic' && hero.kind === 'farmer' && hero.t < WHEAT.lands ? DARK.farmer : 0;
  }

  /** Paints the town beyond this street, with everything there for a moment. */
  private paintBackdrop(): void {
    const { renderer, scene, readyFor, settled } = this.place;
    this.painted = settled();
    this.dusk.lift();
    this.nearby.restore();
    this.group.visible = false;
    this.backdrop.paint(renderer, scene, this.usual.far, readyFor);
    this.group.visible = true;
    this.nearby.thin();
  }

  /** An arrow at the edge of the screen for each one about to come at you from out of view. */
  private warn(): void {
    const marks = [...this.warnings.children] as HTMLElement[];
    let used = 0;
    for (const f of this.fight.foes) {
      const off = f.act === 'roll' || f.act === 'spit' || f.act === 'dive';
      if ((f.act !== 'windup' && !off) || used >= marks.length) continue;
      if (this.pointAt(marks, used, f.x, 0.7 + f.y, f.z, off)) used++;
    }
    const r = this.fight.runaway;
    if (r && r.state !== 'waiting' && r.gone < r.length / 2 && used < marks.length) used += this.pointAt(marks, used, r.x, 1, r.z, r.state === 'crossing') ? 1 : 0;
    const c = this.fight.clock;
    if (c && c.state !== 'waiting' && c.rings.every((ring) => ring.r < c.near + 8) && used < marks.length) used += this.pointAt(marks, used, c.tower.x, 1, c.tower.z, c.state === 'striking') ? 1 : 0;
    for (const mark of marks.slice(used)) if (mark.className) mark.className = '';
  }

  /** Points an arrow at a spot, unless it's in view. */
  private pointAt(marks: readonly HTMLElement[], which: number, x: number, up: number, z: number, now: boolean): boolean {
    const { camera } = this.place, p = this.a.set(x, this.place.ground(x, z) + up, z).applyMatrix4(camera.matrixWorldInverse), tall = Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.01, -p.z);
    if (p.z < 0 && Math.abs(p.y) < tall && Math.abs(p.x) < tall * camera.aspect) return false;
    // (Someone right behind you is below, not above.)
    const way = Math.atan2(p.z < 0 ? -p.y : Math.abs(p.z) * 0.6 + Math.abs(p.y), p.x), mark = marks[which];
    mark.className = now ? 'is-on is-rolling' : 'is-on';
    mark.style.left = `${50 + 43 * Math.cos(way)}%`;
    mark.style.top = `${50 + 38 * Math.sin(way)}%`;
    mark.style.rotate = `${way}rad`;
    return true;
  }

  /** What's being asked for, turned from the screen to the street. */
  private wish(real: number): Wish {
    const held = this.controls.read(real), yaw = this.view.facing, mouse = this.controls.mouse;
    // Up the screen is the way the camera looks.
    const moveX = -Math.sin(yaw) * held.y - Math.cos(yaw) * held.x, moveZ = -Math.cos(yaw) * held.y + Math.sin(yaw) * held.x;
    return { moveX, moveZ, aim: mouse && !this.place.phone ? this.pointedAt(mouse.x, mouse.y) : null, attack: held.attack, dash: held.dash, jump: held.jump, special: held.special, area: held.area, magic: held.magic };
  }

  private pointedAt(x: number, y: number): { x: number; z: number } | null {
    const { camera } = this.place, h = this.fight.hero, level = this.place.ground(h.x, h.z) + 0.6;
    this.a.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position);
    if (this.a.y > -1e-3) return null;
    const far = (level - camera.position.y) / this.a.y;
    return { x: camera.position.x + this.a.x * far, z: camera.position.z + this.a.z * far };
  }

  /* what happens */

  /** A powered swing let go. */
  private powered(): void {
    const { effects, sound } = this, h = this.fight.hero, spins = h.kind === 'cook', y = this.place.ground(h.x, h.z) + 0.8;
    sound.power(spins);
    // (The Farmer's only sweeps in front, so his straw goes that way and there's no ring.)
    if (spins) effects.ring(h.x, h.z, HEROES.cook.swings[POWER].reach + 0.3);
    effects.dust(h.x, h.z, 1.4, 14);
    const ahead = spins ? 0 : 8;
    effects.spray(spins ? 'petal' : 'straw', h.x + Math.sin(h.heading), y, h.z + Math.cos(h.heading), this.place.phone ? 16 : 34, 5.5, Math.sin(h.heading) * ahead, Math.cos(h.heading) * ahead);
    this.shake = Math.max(this.shake, 0.6);
    this.word(spins ? 'Dinner’s served!' : 'Batter up!', h.x, 2.7, h.z, 'big');
  }

  private happen(e: FightEvent): void {
    const { effects, sound, fight } = this, h = fight.hero, ground = this.place.ground;
    switch (e.kind) {
      // (The Farmer's third comes down later: see moveHero.)
      case 'swing':
        if (e.swing === POWER) { this.powered(); break; }
        sound.swish(e.swing === 2); if (e.swing === 2 && h.kind === 'cook') { effects.ring(h.x, h.z, HEROES[h.kind].swings[2].reach + 0.4); effects.dust(h.x, h.z, 1, 8); } break;
      case 'charge': sound.charge(); break;
      case 'charged': sound.charged(); this.me.rig.flash.value = 0.55; effects.ring(h.x, h.z, 1.7); effects.star(h.x, ground(h.x, h.z) + 2.5, h.z, 0.9); break;
      case 'dash': sound.dash(); if (h.y === h.floor) { effects.dust(e.x, e.z, h.kind === 'farmer' ? 1.1 : 0.7, 7); if (h.kind === 'farmer') effects.spray('straw', e.x, ground(e.x, e.z) + 0.7, e.z, 8, 2.5); } break;
      case 'jump': sound.jump(); effects.dust(e.x, e.z, 0.55, 5); break;
      case 'touchdown':
        if (e.hard) { sound.slam(); effects.dust(e.x, e.z, 1.5, 16, '#e9d3ab'); effects.ring(e.x, e.z, CANNONBALL.r); effects.spray('straw', e.x, this.surface(e.x, e.z) + 0.2, e.z, 16, 5.5); this.shake = Math.max(this.shake, 0.8); this.word('Cannonball!', e.x, 2.6, e.z, 'big'); break; }
        if (h.kind === 'farmer') { sound.thud(); effects.dust(e.x, e.z, 1, 10); effects.ring(e.x, e.z, THUMP.r); this.shake = Math.max(this.shake, 0.3); } else { sound.touchdown(); effects.dust(e.x, e.z, 0.6, 7); } break;
      case 'slam': sound.slam(); this.shake = 1; this.still = Math.max(this.still, STILL.heavy); effects.dust(e.x, e.z, 1.5, 16, '#e9d3ab'); effects.spray('stone', e.x, ground(e.x, e.z) + 0.1, e.z, this.place.phone ? 14 : 26, 6.5); effects.spray('straw', e.x, ground(e.x, e.z) + 0.3, e.z, 22, 6); this.word('Whomp!', e.x, 2, e.z, 'big'); break;
      case 'whirl': sound.whirl(); effects.dust(e.x, e.z, 1.2, 12, '#ead2a0'); this.word('Yeehaw!', h.x, 2.5, h.z); break;
      case 'whirl-burst': { const y = ground(e.x, e.z) + 1.6; sound.whirlBurst(); effects.ring(e.x, e.z, 4); effects.spray('straw', e.x, y, e.z, this.place.phone ? 50 : 90, 9); effects.dust(e.x, e.z, 2, 16, '#ead2a0'); this.shake = Math.max(this.shake, 0.7); if (e.caught > 2) this.word(`${e.caught} up in the air!`, e.x, 3, e.z, 'big'); break; }
      case 'kitchen': sound.kitchen(); effects.dust(h.x, h.z, 0.9, 8, '#cfd6ff'); break;
      case 'serve': sound.serve(e.which); if (e.which === 0) this.word('Order up!', h.x, 3.1, h.z, 'big'); break;
      case 'wheat': sound.wheat(); this.shake = 1; this.still = Math.max(this.still, STILL.light); effects.dust(e.x, e.z, 1.5, 14, '#f0d79a'); effects.ring(e.x, e.z, 3); effects.spray('straw', e.x, ground(e.x, e.z) + 0.4, e.z, this.place.phone ? 22 : 40, 7); this.word('Amber waves!', h.x, 2.9, h.z, 'big'); break;
      case 'barge': sound.barge(); this.shake = Math.max(this.shake, 0.35); break;
      case 'dodged': if (e.over) { this.word('Hup!', h.x, 2.4 + h.y, h.z, 'small'); break; } this.word('Whoosh!', h.x, 2.2 + h.y, h.z, 'small'); h.safe = Math.max(h.safe, 0.12); break;
      case 'hit': {
        // (A spell hits many, one after another, so it only stops for each a moment and does without the words.)
        const spell = !!fight.wheat || h.act === 'magic';
        const f = e.foe, y = ground(f.x, f.z) + f.y + 0.75, x = mix(h.x, f.x, 0.95), z = mix(h.z, f.z, 0.95);
        effects.star(x, y + 0.35, z, e.returned ? 1.9 : e.heavy ? 1.3 : 0.85);
        effects.spray(CHAFF[f.kind], f.x, y, f.z, e.heavy ? 14 : 7, e.heavy ? 5 : 3.6);
        if (f.kind === 'palouse') { this.bossHit(f, e.heavy); break; }
        this.bodyOf(f).rig.flash.value = 0.9;
        if (f.tangled && f.act === 'stagger') { sound.tangle(); effects.spray('petal', f.x, y, f.z, 7, 3); }
        sound.bonk(e.heavy);
        this.still = Math.max(this.still, e.heavy && !spell ? STILL.heavy : STILL.light);
        this.shake = Math.max(this.shake, e.returned ? 1 : e.heavy ? 0.6 : 0.16);
        if (e.returned) this.word('Home run!', f.x, 2.4, f.z, 'big');
        // (A powered swing has a word of its own.)
        else if (e.heavy && !spell && !(h.act === 'swing' && h.swing === POWER)) this.word(['Bonk!', 'Clonk!', 'Bop!'][f.id % 3], f.x, 2, f.z);
        break;
      }
      case 'crash': {
        const f = e.foe, y = ground(f.x, f.z) + f.y + 0.7;
        effects.star(f.x, y, f.z, 1.5);
        effects.spray(CHAFF[f.kind], f.x, y, f.z, 8, 4);
        sound.bonk(false);
        this.shake = Math.max(this.shake, 0.35);
        break;
      }
      case 'wheel': sound.wheel(); effects.dust(e.x, e.z, 1.1, 10); effects.star(e.x, ground(e.x, e.z) + 1, e.z, 1.3); this.shake = Math.max(this.shake, 0.4); this.word('Cheese!', e.x, 2.3, e.z, 'big'); break;
      case 'wheel-broke': sound.hay(); effects.spray('crumb', e.x, ground(e.x, e.z) + 0.7, e.z, this.place.phone ? 22 : 40, 6.5); effects.dust(e.x, e.z, 1.3, 12, '#ffe39a'); this.word('Splat!', e.x, 1.9, e.z); break;
      case 'shaken': sound.barge(); effects.dust(h.x, h.z, 1, 10); this.shake = Math.max(this.shake, 0.5); this.word('Whoa!', h.x, 2.6, h.z); break;
      case 'bounced': sound.bounce(); this.stage.props.boing(e.x, e.z); effects.dust(e.x, e.z, 0.7, 6); if (e.hero) this.word('Boi-oi-oing!', e.x, 1.6, e.z, 'big'); break;
      case 'runaway-coming': sound.comingThrough(e.what === 'combine'); this.word(e.what === 'combine' ? 'Harvest coming through!' : 'Runaway wagon!', h.x, 3, h.z, 'big'); break;
      case 'runaway': sound.rumble(fight.runaway!.length / RUNAWAYS[e.what].speed); this.shake = Math.max(this.shake, 0.5); break;
      case 'ticking': sound.ticking(CLOCK.warns); this.word('The clock’s about to strike!', h.x, 3, h.z, 'big'); break;
      case 'rumbling': sound.rumble(VAT.warns); this.word('It’s going to boil over!', h.x, 3, h.z, 'big'); break;
      case 'boils': {
        const v = this.fight.vat!, y = ground(v.x, v.z) + VAT.high;
        sound.slosh(); effects.spray('soup', v.x, y, v.z, this.place.phone ? 24 : 44, 7); effects.spray('veg', v.x, y, v.z, 16, 6); effects.dust(v.x, v.z, 2, 14, '#fff4e2');
        this.shake = Math.max(this.shake, 0.5);
        break;
      }
      case 'dollop': sound.splat(); this.stage.vat?.splat(this.fight.vat!, e.x, e.z); effects.spray('soup', e.x, ground(e.x, e.z) + 0.15, e.z, this.place.phone ? 12 : 24, 5); effects.spray('veg', e.x, ground(e.x, e.z) + 0.15, e.z, 6, 4); effects.ring(e.x, e.z, VAT.wide); this.shake = Math.max(this.shake, 0.25); break;
      case 'in-the-vat': {
        const v = this.fight.vat!, y = ground(v.x, v.z) + VAT.high;
        this.stage.vat?.plop();
        sound.splat(); sound.slosh();
        effects.spray('soup', v.x, y, v.z, this.place.phone ? 34 : 70, 8); effects.spray('veg', v.x, y, v.z, 20, 7); effects.ring(v.x, v.z, VAT.slop);
        this.shake = Math.max(this.shake, 0.7);
        this.word('In the soup!', v.x, 3.2, v.z, 'big');
        break;
      }
      case 'strikes': sound.bong(); this.shake = Math.max(this.shake, 0.45); this.word('Bong!', h.x, 3, h.z, 'big'); break;
      case 'street': this.streetJoinsIn(e.on, e.x, e.z, e.caught); break;
      case 'boss-lands': case 'boss-stomps': case 'boss-flops': case 'boss-sneezes': case 'boss-winds': case 'boss-riled': case 'boss-beaten': this.bossDoes(e); break;
      // (Round to face him: he's not to be missed.)
      case 'boss': { const { to } = fight.boss!.foe!; this.view.behind(Math.atan2(to.x - h.x, to.z - h.z)); } sound.grumble(); this.say('Old Palouse!', this.place.phone ? 'Jump his rings and step out from under him.\nWhen he’s flat on his front, bonk him!' : 'That hill’s got up! Jump his rings, step out from under him,\nand when he’s flat on his front, bonk him!', 4.5); break;
      case 'burst': {
        if (e.of === 'palouse') { this.bossBursts(e.x, e.z); break; }
        const y = ground(e.x, e.z) + e.y;
        effects.spray(e.of === 'roly' ? 'lentil' : CHAFF[e.of], e.x, y, e.z, this.place.phone ? 22 : 40, 6, e.vx * 0.5, e.vz * 0.5);
        if (e.of === 'roly') effects.spray('straw', e.x, y, e.z, 14, 5.5);
        effects.spray('leaf', e.x, y + 0.4, e.z, e.of === 'snap' ? 14 : 4, 4.5);
        effects.dust(e.x, e.z, 1.15, 10, '#ead2a0');
        effects.ring(e.x, e.z, 2.1);
        effects.star(e.x, y, e.z, 1.6);
        sound.burst(e.chain);
        this.shake = Math.max(this.shake, Math.min(0.9, 0.3 + e.chain * 0.12));
        if (e.chain > 1) this.word(`${e.chain} in a row!`, e.x, 2.3 + Math.min(1, e.chain * 0.12), e.z, e.chain > 3 ? 'big' : '');
        else this.word('Pop!', e.x, 1.8, e.z, 'small');
        break;
      }
      case 'land': effects.dust(e.x, e.z, 0.7, 6); sound.thud(); break;
      case 'throw': sound.throwLid(); break;
      case 'ricochet':
        sound.ding(e.count);
        effects.star(e.x, ground(e.x, e.z) + 0.95, e.z, 0.9);
        if (e.count > 2) this.word(`${e.count} dings!`, e.x, 2.5, e.z, e.count > 4 ? 'big' : '');
        break;
      case 'caught': sound.caught(); this.me.rig.flash.value = 0.25; break;
      case 'pour': sound.slosh(); this.soup.throw(this.a.set(0, 0.16, 0.9).applyMatrix4(this.me.rig.bone.tool.matrixWorld), e.x, e.z); break;
      case 'splat': {
        const y = ground(e.x, e.z) + 0.15;
        sound.splat();
        this.soup.splat(e.x, e.z);
        effects.spray('soup', e.x, y, e.z, this.place.phone ? 26 : 46, 6.5);
        effects.spray('veg', e.x, y, e.z, 14, 5.5);
        effects.dust(e.x, e.z, 1.2, 9, '#fff4e2');
        this.shake = Math.max(this.shake, 0.4);
        this.word('Splosh!', e.x, 1.7, e.z, 'big');
        break;
      }
      case 'skid': sound.skid(); effects.spray('soup', e.foe.x, ground(e.foe.x, e.foe.z) + 0.15, e.foe.z, 6, 3); if (e.foe.id % 2) this.word('Wheee!', e.foe.x, 2, e.foe.z, 'small'); break;
      case 'windup': sound.windup(); break;
      case 'climb': sound.jump(); effects.dust(e.foe.x, e.foe.z, 0.6, 6); this.word('Hup!', e.foe.x, 2.2, e.foe.z, 'small'); break;
      case 'toppled': sound.barge(); effects.spray('leaf', e.foe.x, ground(e.foe.x, e.foe.z) + e.foe.y + 0.6, e.foe.z, 8, 3.5); this.word('Timber!', e.foe.x, 2.6, e.foe.z); break;
      case 'roll': sound.roll(); effects.dust(e.foe.x, e.foe.z, 0.9, 9); break;
      case 'spit': sound.spit(); effects.spray('leaf', e.foe.x + Math.sin(e.foe.heading) * 0.6, ground(e.foe.x, e.foe.z) + 0.85, e.foe.z + Math.cos(e.foe.heading) * 0.6, 2, 2); break;
      case 'batted': sound.batted(); effects.star(e.x, ground(e.x, e.z) + 0.9, e.z, 0.9); this.still = Math.max(this.still, STILL.light); this.word('Thwack!', e.x, 1.9, e.z); break;
      case 'splat-pea': sound.peaSplat(); effects.spray('pea', e.x, ground(e.x, e.z) + 0.8, e.z, 7, 3); break;
      case 'dive': sound.dive(); break;
      case 'bump': sound.bump(); effects.dust(e.foe.x, e.foe.z, 0.9, 9); effects.ring(e.foe.x, e.foe.z, DRIFT.bump); effects.spray('thistle', e.foe.x, ground(e.foe.x, e.foe.z) + 0.5, e.foe.z, 9, 3.5); this.shake = Math.max(this.shake, 0.3); if (e.foe.id % 2) this.word('Stuck!', e.foe.x, 1.9, e.foe.z, 'small'); break;
      case 'hurt':
        this.me.rig.flash.value = 0.8;
        this.still = STILL.hurt;
        this.shake = 0.9;
        effects.star(h.x, ground(h.x, h.z) + 1.7 + h.y, h.z, 1.1);
        sound.hurt();
        this.word(e.steady ? 'Hmph!' : 'Oof!', h.x, 2.3, h.z);
        this.board.classList.remove('is-hurt');
        void this.board.offsetWidth;
        this.board.classList.add('is-hurt');
        break;
      case 'down': sound.down(); this.say('Sat down!', 'A neighbour’s on the way to help you up', 2.6); break;
      case 'up': if (fight.boss?.beaten) break; for (const id of [...this.bodies.keys()]) this.putAway(id); this.effects.clear(); this.soup.clear(); this.say('Up you get!', 'Same again, and this time bonk them first', 2); break;
      case 'wave': sound.wave(); this.say(`Wave ${e.number} of ${fight.waves.length}`, this.warning(e.number - 1), 2); break;
      case 'cleared': this.slow = SLOW_FOR; this.still = STILL.last; if (e.number < fight.waves.length || fight.bossTime) sound.cleared(); if (fight.bossTime) this.say('What’s that rumbling?', 'All your hearts are back. You’ll need them!', 2.4); break;
      case 'offer':
        sound.offer();
        this.neighbours.offer(e.gifts);
        // Round to face them, so nobody's holding a treat out behind your back.
        this.view.behind(Math.atan2(e.gifts[0].nx, e.gifts[0].nz));
        this.say('Pick a treat!', 'Walk up to a neighbour to take it', Infinity);
        this.banner.classList.add('is-offer');
        break;
      case 'gift':
        sound.gift();
        this.neighbours.take(e.gift);
        this.me.rig.flash.value = 0.4;
        this.say(`${TREATS[e.gift.kind].name}!`, TREATS[e.gift.kind].does, 2.2);
        break;
      case 'won': sound.won(); this.sayWon(); break;
    }
    this.showBoard();
  }

  /** A bonk on Old Palouse, on whichever side of him you are. */
  private bossHit(f: Foe, heavy: boolean): void {
    const { effects } = this, h = this.fight.hero, a = Math.atan2(h.x - f.x, h.z - f.z), out = FOES.palouse.r * 0.95, x = f.x + Math.sin(a) * out, z = f.z + Math.cos(a) * out, y = this.place.ground(x, z) + Math.max(1.1, h.y + 1.1), down = f.act === 'stuck';
    this.boss.flash = heavy || down ? 1 : 0.6;
    effects.star(x, y, z, heavy || down ? 1.7 : 1);
    effects.spray('straw', x, y, z, heavy ? 18 : 9, heavy ? 6 : 4);
    if (heavy) effects.spray('husk', x, y, z, 8, 5);
    this.sound.bonk(heavy);
    this.still = Math.max(this.still, heavy ? STILL.heavy * 0.7 : STILL.light);
    this.shake = Math.max(this.shake, heavy ? 0.6 : 0.2);
    if (down && heavy) this.word('Wallop!', x, 2.6, z, 'big'); else if (heavy) this.word(['Bonk!', 'Clonk!', 'Bop!'][Math.floor(this.random() * 3)], x, 2.8, z);
  }

  private bossDoes(e: BossEvent): void {
    const { effects, sound } = this, { x, z, heading } = e.foe, y = this.place.ground(x, z), phone = this.place.phone;
    switch (e.kind) {
      case 'boss-lands': sound.slam(); this.shake = 1.4; effects.ring(x, z, 6); effects.dust(x, z, 2.6, 16, '#ead2a0'); effects.spray('straw', x, y + 0.4, z, phone ? 40 : 80, 8); this.word('BOOM!', x, 4, z, 'big'); break;
      case 'boss-winds':
        if (e.move === 'stomp') { sound.windup(); this.word('Jump!', x, 4, z); } else if (e.move === 'flop') { sound.heave(); this.word('Hup…', x, 4, z); } else { sound.gasp(); this.word('Ah… ah…', x, 4, z); }
        break;
      case 'boss-stomps': sound.slam(); this.shake = 1; effects.dust(x, z, 2, 14, '#ead2a0'); effects.spray('stone', x, y + 0.2, z, phone ? 12 : 24, 6); this.word('Stomp!', x, 3.9, z, 'big'); break;
      case 'boss-flops': sound.slam(); sound.boing(); this.shake = 1.4; this.still = Math.max(this.still, STILL.heavy); effects.ring(x, z, FLOP.r + 0.6); effects.dust(x, z, 2.6, 16, '#ead2a0'); effects.spray('straw', x, y + 0.4, z, phone ? 40 : 80, 8); this.word('Now! Bonk him!', x, 3, z, 'big'); break;
      case 'boss-sneezes': { const nx = Math.sin(heading), nz = Math.cos(heading); sound.sneeze(); this.shake = 0.7; effects.spray('husk', x + nx * 1.8, y + this.boss.up, z + nz * 1.8, phone ? 20 : 40, 6, nx * 8, nz * 8); effects.dust(x + nx * 2.4, z + nz * 2.4, 1.6, 12, '#f0d79a'); this.word('CHOO!', x, 4, z, 'big'); break; }
      case 'boss-riled': sound.grumble(); this.still = Math.max(this.still, STILL.last); this.shake = 1; effects.spray('straw', x, y + 2.4, z, phone ? 30 : 60, 7); this.say(this.fight.boss!.temper > 1 ? 'He’s furious!' : 'He’s cross now!', this.fight.boss!.temper > 1 ? 'Three stomps in a row' : 'Two stomps in a row', 1.9); break;
      case 'boss-beaten': sound.whirlBurst(); this.slow = SLOW_FOR * 1.6; this.still = STILL.last * 1.5; this.shake = 1; effects.star(x, y + 2, z, 3); this.word('Oh… bother.', x, 4, z, 'big'); break;
    }
  }

  /** The end of him: a great golden heap of harvest. */
  private bossBursts(x: number, z: number): void {
    const { effects, sound, place: { phone } } = this, y = this.place.ground(x, z) + 1;
    for (const [bit, many] of [['straw', 110], ['husk', 50], ['lentil', 50], ['petal', 30]] as const) effects.spray(bit, x, y, z, phone ? many / 2 : many, 9.5);
    effects.dust(x, z, 3, 16, '#f0d79a'); effects.ring(x, z, 7); effects.ring(x, z, 4); effects.star(x, y + 0.6, z, 3.4);
    sound.hay(); sound.burst(6);
    this.shake = 1.4;
    this.word('FWOOMP!', x, 3, z, 'big');
  }

  /** Old Palouse himself, where he's about to land, his footsteps, and how much of him's left. */
  private drawBoss(dt: number): void {
    const { boss } = this.fight, f = boss?.foe, bar = this.bossBar;
    this.boss.update(boss, this.time, dt);
    const landing = !!f && ((f.act === 'windup' && boss!.move === 'flop') || f.act === 'flop');
    this.marks.set(BOSS_MARK, landing ? { ...f.to, r: FLOP.r, fill: (f.act === 'flop' ? boss!.winds + f.t : f.t) / (boss!.winds + FLOP.air) } : null);
    bar.hidden = !f || f.act === 'arrive' || this.fight.won;
    if (!f || !boss) return;
    const left = Math.round(boss.left * 100);
    if (bar.getAttribute('aria-valuenow') !== String(left)) { bar.setAttribute('aria-valuenow', String(left)); bar.style.setProperty('--left', `${left}%`); }
    const steps = Math.floor((f.rolled * 2.6) / Math.PI);
    if (f.act === 'walk' && steps !== this.bossSteps && dt > 0) { this.sound.footfall(); { const side = steps % 2 ? 0.7 : -0.7; this.effects.dust(f.x + Math.cos(f.heading) * side, f.z - Math.sin(f.heading) * side, 0.9, 6, '#ead2a0'); } this.shake = Math.max(this.shake, 0.22); }
    this.bossSteps = steps;
  }

  /** What to watch for in a wave: whoever's new. */
  private warning(wave: number): string {
    const { waves } = this.fight, now = waves[wave], before = waves.slice(0, wave), fresh = (kind: CrowdKind) => now[kind] > 0 && !before.some((w) => w[kind] > 0);
    if (fresh('drift')) return 'Drifts dive at you. Step aside, then bonk!';
    if (fresh('snap')) return 'Snaps spit peas. Bat them back!';
    return wave === 0 ? 'Here they come, over the bales!' : wave === waves.length - 1 ? 'Everyone at once!' : this.stage.place.kind === 'hill' ? 'Watch uphill: that’s where they charge from!' : 'Snaps climb. Knock what they’re stood on!';
  }

  /** A shop front, a post or a bale that someone's been sent into. */
  private streetJoinsIn(on: Thing, x: number, z: number, caught: number): void {
    const { effects, sound } = this, y = this.place.ground(x, z), phone = this.place.phone;
    if (on === 'shop') { sound.boing(); effects.dust(x, z, 0.8, 7); this.word('Boing!', x, 2.3, z); return; }
    if (on === 'crate') { sound.thud(); effects.dust(x, z, 0.8, 7); effects.star(x, y + 0.9, z, 0.9); this.word('Clonk!', x, 2.2, z); return; }
    if (on === 'tree') { sound.thud(); effects.dust(x, z, 0.8, 7); effects.spray('husk', x, y + 2.4, z, phone ? 14 : 28, 3); effects.star(x, y + 1.2, z, 0.9); this.word('Thunk!', x, 2.4, z); return; }
    if (on === 'post') {
      sound.ring();
      this.stage.festival?.strike(x, z);
      effects.ring(x, z, RINGS.r); effects.ring(x, z, RINGS.r * 0.6);
      effects.star(x, y + 1.6, z, 1.2);
      this.word(caught ? 'Ding-dong!' : 'Ding!', x, 2.6, z, caught > 1 ? 'big' : '');
      return;
    }
    sound.hay();
    effects.spray('straw', x, y + 0.7, z, phone ? 55 : 110, 8.5); effects.spray('husk', x, y + 0.7, z, 20, 6);
    effects.dust(x, z, 1.8, 16, '#f0d79a'); effects.ring(x, z, HAY.r);
    this.shake = Math.max(this.shake, 0.8);
    this.word('Fwoomp!', x, 2.2, z, 'big');
  }

  private sayWon(): void {
    const { time, burst, bestChain, falls } = this.fight, { kind, safe } = this.stage.place;
    this.say(safe, `${burst} bonked in ${clockTime(time)} · longest chain ${bestChain}`, Infinity);
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'drive-again';
    again.textContent = 'Fight again';
    again.addEventListener('click', () => this.again());
    const other = document.createElement('button');
    other.type = 'button';
    other.className = 'drive-again';
    other.textContent = 'Change hero or place';
    other.addEventListener('click', () => this.choose());
    const row = document.createElement('div');
    row.append(again, other);
    const earned = recordWin(kind, { falls, time });
    if (earned) this.banner.append(this.earnedSticker(kind, earned));
    this.banner.append(row);
    this.picker.showStickers();
  }

  /** The sticker you've just won, and what would turn it gold. */
  private earnedSticker(kind: PlaceKind, earned: 'new' | 'gold'): HTMLElement {
    const card = document.createElement('p'), words = document.createElement('span'), name = document.createElement('b'), sticker = STICKERS.find(({ id }) => id === fightSticker(kind))!;
    card.className = 'fight-sticker';
    name.textContent = `${earned === 'gold' ? 'A gold sticker' : 'A new sticker'}: ${sticker.name}`;
    words.append(name, earned === 'gold' ? 'Never knocked down! It’s in your scrapbook.' : 'For gold, win without being knocked down.');
    card.append(stickerPicture(sticker, earned === 'gold' ? 2 : 1), words);
    return card;
  }

  /* the figures */

  private body(name: string): Body {
    const rig = new Rig(this.cast.get(name)!), shade = new THREE.Mesh(this.shadeShape, this.shadePaint);
    this.group.add(rig.group, shade);
    return { name, rig, pose: {}, shade, act: '' };
  }

  private bodyOf(f: Foe): Body {
    let body = this.bodies.get(f.id);
    if (!body) {
      body = this.spare[f.kind as CrowdKind].pop() ?? this.body(f.kind);
      body.pose = {};
      body.rig.flash.value = 0;
      body.rig.group.visible = body.shade.visible = true;
      this.bodies.set(f.id, body);
    }
    return body;
  }

  private putAway(id: number): void {
    const body = this.bodies.get(id);
    if (!body) return;
    body.rig.group.visible = body.shade.visible = false;
    this.effects.lane(id, null);
    this.marks.set(id, null);
    this.bodies.delete(id);
    this.spare[body.name as CrowdKind].push(body);
  }

  private moveHero(dt: number): void {
    const { rig } = this.me, { effects } = this, farmer = this.kind === 'farmer', h = this.fight.hero, speed = Math.hypot(h.vx, h.vz) / HEROES[h.kind].run;
    this.strides += dt * Math.min(1.2, speed) * 13;
    const { pose, quick, spin, hop: leap = 0 } = this.poseOf(h, speed);
    this.me.pose = blend(this.me.pose, pose, 1 - Math.exp(-dt * quick));
    this.bow = this.fight.won ? Math.min(1, this.bow + dt * 2.2) : 0;
    const round = Math.atan2(Math.sin(this.view.facing + Math.PI - h.heading), Math.cos(this.view.facing + Math.PI - h.heading));
    rig.pose({ ...this.me.pose, ...this.swaying(dt), ...(farmer || this.fight.lid.state === 'held' ? {} : { 'shield.size': [0.01, 0.01, 0.01] }) });
    const hop = h.y > h.floor ? h.y : h.floor + (h.act === 'cheer' ? 0.14 * Math.abs(Math.sin(this.time * 6)) : h.act === 'dash' && !farmer ? 0.03 : leap);
    this.stand(this.me, h.x, h.z, h.heading + spin + round * smooth(0, 1, this.bow), hop, h.act === 'down' && h.t > 0.2);
    if (h.act === 'charge' && dt > 0) {
      // Dust drawn up round the feet as it fills, then what's swung twinkles until it's let go.
      if (this.random() < dt * 22) { const a = this.random() * Math.PI * 2; effects.dust(h.x + Math.cos(a) * 0.9, h.z + Math.sin(a) * 0.9, 0.35, 2); }
      const beat = 0.28, since = h.t - CHARGE.full;
      if (since > beat && since % beat < dt) { this.a.set(farmer ? 0 : 0.1, farmer ? 0.3 : 0.2, farmer ? 0 : 0.8).applyMatrix4((farmer ? rig.bone.bale : rig.bone.tool).matrixWorld); effects.star(this.a.x, this.a.y, this.a.z, 0.5); }
    }
    const third = HEROES.farmer.swings[2].lands;
    if (farmer && h.act === 'swing' && h.swing === 2 && h.t >= third && h.t - dt < third) {
      const x = h.x + Math.sin(h.heading) * 1.2, z = h.z + Math.cos(h.heading) * 1.2;
      this.sound.thud(); this.effects.ring(x, z, 2.4); this.effects.dust(x, z, 1.1, 10); this.effects.spray('straw', x, this.place.ground(x, z) + 0.3, z, 12, 4.5); this.shake = Math.max(this.shake, 0.55);
    }
    // (The bale leaves a trail while it's whirled round or brought down, too.)
    if (farmer && ((h.act === 'swing' && h.t > HEROES.farmer.swings[h.swing].lands * 0.5 && h.t < HEROES.farmer.swings[h.swing].until + 0.05) || ((h.act === 'special' || h.act === 'magic') && h.t > 0.3 && h.t < RIPPLE.lands + 0.03) || (h.act === 'area' && h.t < WHIRL.releases + 0.05))) {
      // (As wide as the bale: along the pole in a sweep, across it coming down.)
      const bale = rig.bone.bale.matrixWorld, down = h.act === 'special' || h.act === 'magic' || h.swing === 2 && h.act === 'swing';
      this.effects.swoosh.add(this.a.set(down ? 0.17 : 0, 0.09, down ? 0.1 : 0.3).applyMatrix4(bale), this.b.set(down ? -0.17 : 0, -0.08, down ? 0.1 : -0.26).applyMatrix4(bale), this.time);
    } else if (!farmer && h.act === 'swing' && h.t > HEROES[h.kind].swings[h.swing].lands * 0.6 && h.t < HEROES[h.kind].swings[h.swing].until + 0.05) {
      const tool = rig.bone.tool.matrixWorld;
      this.effects.swoosh.add(this.a.set(0, 0.27, 0.95).applyMatrix4(tool), this.b.set(0, 0.16, 0.45).applyMatrix4(tool), this.time);
    }
  }

  /** The lid on its way there and back, spinning flat and a little wobbly. */
  private flyLid(dt: number): void {
    const { lid } = this.fight, out = lid.state !== 'held';
    this.lid.visible = this.lidShade.visible = out;
    if (!out) return;
    const y = this.place.ground(lid.x, lid.z) + 0.95, speed = Math.hypot(lid.vx, lid.vz) || 1, nx = lid.vz / speed, nz = -lid.vx / speed;
    this.lid.position.set(lid.x, y, lid.z);
    this.lid.rotation.set(0.16 * Math.sin(this.time * 17), this.time * 32, 0.16 * Math.cos(this.time * 17), 'XZY');
    this.shadow(this.lidShade, lid.x, lid.z, 0.7, 0.9);
    if (dt > 0) this.effects.whirl.add(this.a.set(lid.x + nx * 0.2, y, lid.z + nz * 0.2), this.b.set(lid.x - nx * 0.2, y, lid.z - nz * 0.2), this.time);
  }

  /** Hair, apron and backpack trail behind the body on little springs. */
  private swaying(dt: number): Pose {
    const s = this.sway, h = this.fight.hero, yaw = h.heading, chest = this.a.set(h.x, 0, h.z);
    if (dt > 0) {
      const dx = (chest.x - s.at.x) / dt, dz = (chest.z - s.at.z) / dt, slow = Math.min(dt, 0.03);
      if (Math.hypot(dx, dz) < 60) {
        const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw), aside = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        s.vx += ((clamp(-ahead * 0.06, -0.55, 0.55) - s.x) * 190 - s.vx * 13) * slow;
        s.vz += ((clamp(aside * 0.06, -0.45, 0.45) - s.z) * 190 - s.vz * 13) * slow;
        s.x += s.vx * slow; s.z += s.vz * slow;
      }
    }
    s.at.copy(chest);
    // Falling lifts them, too.
    const lift = clamp(-h.vy * 0.05, -0.15, 0.5);
    const { hat = [0, 0, 0], beard = [0, 0, 0] } = this.me.pose;
    return { ...(this.kind === 'farmer' && { hat: [hat[0] + s.x * 0.15, hat[1], hat[2] + s.z * 0.15], beard: [beard[0] + s.x * 0.5 + lift * 0.5, beard[1], beard[2] + s.z * 0.5] }), hair: [s.x + lift * 0.6, 0, s.z], skirt: [-s.x * 0.9 - lift, 0, s.z * 0.5], pack: [s.x * 0.25, 0, s.z * 0.25] };
  }

  private draw(dt: number): void {
    const { fight, effects, time } = this, h = fight.hero, ground = this.place.ground;
    if (dt === 0) { this.moveHero(0); this.flyLid(0); }
    this.soup.update(dt, fight.puddle?.t ?? null);
    this.stage.bales.update(fight.burstHay);
    this.stage.props.update(fight.blocks, fight.wheels);
    this.stage.festival?.update(dt);
    this.stage.props.quiver(dt);
    this.drawRunaway(dt);
    this.drawBoss(dt);
    if (dt > 0) for (const w of fight.wheels) if (w.state === 'rolling') effects.dust(w.x - Math.sin(w.heading) * 0.5, w.z - Math.cos(w.heading) * 0.5, 0.55, 2);
    this.peas.update(fight.peas);
    this.ripple.update(fight.ripple);
    this.twister.update(fight.whirl);
    if (fight.ripple && dt > 0) { const a = this.random() * Math.PI * 2, r = fight.ripple.r, x = fight.ripple.x + Math.cos(a) * r, z = fight.ripple.z + Math.sin(a) * r; effects.dust(x, z, 0.6, 3, '#e9d3ab'); effects.spray('stone', x, ground(x, z) + 0.3, z, 1, 3); }
    this.kitchen.update(dt, fight.kitchen, h);
    this.wheat.update(dt, fight.wheat);
    if (fight.wheat && fight.wheat.front < WHEAT.reach && dt > 0) { const w = fight.wheat, aside = (this.random() * 2 - 1) * wheatHalf(w.front), x = w.x + Math.sin(w.heading) * w.front + Math.cos(w.heading) * aside, z = w.z + Math.cos(w.heading) * w.front - Math.sin(w.heading) * aside; effects.dust(x, z, 0.9, 4, '#f0d79a'); effects.spray('straw', x, ground(x, z) + 0.4, z, 2, 4); }
    this.neighbours.update(dt, time, this.place.camera, fight.foes);
    this.showReady();
    const flash = this.me.rig.flash;
    flash.value = Math.max(0, flash.value - dt * 9);
    // Blinking while nothing can touch you after a knock.
    this.me.rig.group.visible = !(h.safe > 0.15 && h.act !== 'dash' && h.act !== 'down' && h.act !== 'hurt' && Math.sin(time * 34) > 0.35);
    this.shadow(this.me.shade, h.x, h.z, 0.95, h.y - h.floor, h.floor);
    const towel = this.kind === 'cook' ? towelShown(h) : 0;
    this.towel.visible = towel > 0.01;
    this.towel.position.set(h.x, ground(h.x, h.z) + 0.06 + h.y, h.z);
    this.towel.rotation.y = h.heading;
    this.towel.scale.set(towel, 1, towel);
    if (h.act === 'dash' && h.y === h.floor && dt > 0) effects.dust(h.x - Math.sin(h.heading) * 0.4, h.z - Math.cos(h.heading) * 0.4, 0.4, 2);

    const here = new Set<number>();
    let stars = 0;
    const circle = (x: number, y: number, z: number, r: number) => {
      for (let i = 0; i < 3 && stars < this.daze.instanceMatrix.count; i++) { const a = time * 5 + i * 2.09; this.daze.setMatrixAt(stars++, this.matrix.makeRotationY(time * 7).setPosition(x + Math.cos(a) * r, y + 0.05 * Math.sin(a * 2), z + Math.sin(a) * r)); }
    };
    if (h.act === 'down' && h.t > 0.3) circle(h.x, ground(h.x, h.z) + h.floor + 1.35, h.z, 0.36);
    const big = fight.boss?.foe;
    this.bossShade.visible = !!big && big.hearts > -100;
    if (big) { this.shadow(this.bossShade, big.x, big.z, 4.4, big.y, 0.09); if (big.act === 'stuck' && big.t > 0.15) circle(big.x + Math.sin(big.heading) * 1.4, ground(big.x, big.z) + 2.3, big.z + Math.cos(big.heading) * 1.4, 0.7); }
    for (const f of fight.foes) {
      if (f.kind === 'palouse') continue;
      here.add(f.id);
      const body = this.bodyOf(f), { pose: now, quick, turn } = foeLook(f, time, h.act === 'down'), y = ground(f.x, f.z), is = FOES[f.kind];
      body.pose = quick >= 200 || body.act === '' ? now : blend(body.pose, now, 1 - Math.exp(-dt * quick));
      body.act = f.act;
      body.rig.pose(body.pose);
      body.rig.group.position.set(f.x, y + f.y, f.z);
      body.rig.group.rotation.y = f.heading + turn;
      body.rig.flash.value = f.act === 'windup' ? Math.max(0, 0.3 * Math.sin(f.t * 30) * smooth(is.locks, is.windup, f.t)) : Math.max(0, body.rig.flash.value - dt * 9);
      this.shadow(body.shade, f.x, f.z, f.kind === 'roly' ? 1.15 : 0.95, f.perch === undefined || f.act === 'climb' ? f.y : 0, f.perch === undefined || f.act === 'climb' ? 0 : f.y);
      if ((f.act === 'dizzy' || f.act === 'stuck') && f.t > 0.1) circle(f.x, y + f.y + 1.35, f.z, 0.4);
      if (f.kind === 'drift') this.marks.set(f.id, f.act === 'windup' || f.act === 'dive' ? { ...f.to, r: DRIFT.bump, fill: ((f.act === 'dive' ? DRIFT.windup : 0) + f.t) / (DRIFT.windup + DRIFT.dive) } : null);
      else if (f.kind === 'snap') effects.lane(f.id, f.act === 'windup' || (f.act === 'spit' && f.rolled < SNAP.peas) ? { x: f.x, z: f.z, heading: f.heading, length: PEA.reach * 0.8, spread: SNAP.fan * 1.1, fill: f.act === 'spit' ? 1.1 : f.t / SNAP.windup } : null);
      else if (f.act === 'windup' || f.act === 'roll') effects.lane(f.id, { x: f.x, z: f.z, heading: f.heading, length: f.act === 'roll' ? Math.max(0.1, ROLL_LENGTH - f.t * ROLY.roll) * (f.pace ?? 1) : ROLL_LENGTH * (f.pace ?? 1), fill: f.act === 'roll' ? 1.1 : f.t / ROLY.windup });
      else effects.lane(f.id, null);
      if (f.act === 'roll' && dt > 0) effects.dust(f.x - Math.sin(f.heading) * 0.5, f.z - Math.cos(f.heading) * 0.5, 0.45, 2);
    }
    this.daze.count = stars;
    this.daze.visible = stars > 0;
    this.daze.instanceMatrix.needsUpdate = true;
    for (const id of [...this.bodies.keys()]) if (!here.has(id)) this.putAway(id);
  }

  /** The rings from the clock tower, and what's coming through, its mark along the ground, and the straw it throws up. */
  private drawRunaway(dt: number): void {
    const { fight: { runaway: r }, effects } = this;
    this.stage.runaway?.update(r, this.time);
    this.stage.clock?.update(this.fight.clock);
    this.stage.vat?.update(this.fight.vat, dt, this.time);
    if (!r) return;
    const s = Math.sin(r.heading), c = Math.cos(r.heading);
    effects.lane(RUNAWAY_MARK, r.state === 'waiting' ? null : { ...r.from, heading: r.heading, length: r.length, half: r.is.wide, fill: r.state === 'warning' ? r.t / r.is.warns : 1.1 });
    if (r.state !== 'crossing' || dt <= 0) return;
    const aside = (this.random() * 2 - 1) * r.is.wide, x = r.x - s * r.is.long + c * aside, z = r.z - c * r.is.long - s * aside;
    effects.dust(x, z, 0.8, 3, '#ead2a0');
    if (this.random() < 0.7) effects.spray('straw', x, this.place.ground(x, z) + (r.kind === 'combine' ? 1.6 : 1.2), z, 3, 3.5);
    if (r.kind === 'combine') this.shake = Math.max(this.shake, 0.2);
  }

  /** A soft patch of shade under someone, smaller the higher they are, lying with the slope. */
  private shadow(shade: THREE.Mesh, x: number, z: number, size: number, up: number, floor = 0): void {
    const ground = this.place.ground, y = ground(x, z), k = size / (1 + up * 0.5), d = 0.4;
    shade.position.set(x, y + floor + 0.045, z);
    shade.scale.set(k, 1, k);
    this.a.set(ground(x - d, z) - ground(x + d, z), 2 * d, ground(x, z - d) - ground(x, z + d)).normalize();
    shade.quaternion.setFromUnitVectors(this.b.set(0, 1, 0), this.a);
  }

  /** Keeps the camera on the hero, leaning a little towards the trouble. `dt` of Infinity goes straight there. */
  private aimCamera(dt: number): void {
    const { camera, controls, ground, sight } = this.place, h = this.fight.hero;
    let x = 0, z = 0, n = 0;
    for (const f of this.fight.foes) { const far = Math.hypot(f.x - h.x, f.z - h.z); if (far < 14) { x += f.x - h.x; z += f.z - h.z; n++; } }
    const lean = n ? 0.15 / n : 0, ease = 1 - Math.exp(-dt * 9);
    this.lead.lerp(this.a.set(clamp(x * lean, -1.2, 1.2), 0, clamp(z * lean, -1.2, 1.2)), 1 - Math.exp(-dt * 2.2));
    // (It rises only a little with a jump, so you see how high you are.)
    this.look.lerp(this.a.set(h.x + this.lead.x, ground(h.x, h.z) + 1.25 + h.floor + (h.y - h.floor) * 0.25, h.z + this.lead.z), ease);
    const tall = camera.aspect < 1, crowd = this.fight.won ? 0.6 : (1 + 0.15 * smooth(4, 11, n)) * (this.fight.boss?.foe ? 1.22 : 1);
    this.zoom = mix(this.zoom, crowd, 1 - Math.exp(-dt * 2));
    camera.fov = tall ? VIEW.angleOnPhones : VIEW.angle;
    camera.updateProjectionMatrix();
    const at = this.view.place(this.look, this.zoom, sight, dt);
    camera.position.set(at.x, Math.max(at.y, ground(at.x, at.z) + 0.35), at.z);
    camera.lookAt(this.look);
    if (this.stage.festival) this.stage.festival.heroAway.value = camera.position.distanceTo(this.look);
    if (this.shake > 0.01) { const k = this.shake * 0.11 * clamp(this.view.off / 14, 0.4), t = performance.now() * 0.05; camera.position.x += Math.sin(t * 1.3) * k; camera.position.y += Math.cos(t * 1.7) * k; camera.position.z += Math.sin(t * 1.1 + 2) * k; }
    camera.updateMatrixWorld();
    // The sun's shadows and everything drawn near the view go by this.
    controls.target.copy(this.look);
  }

  /* what's written on the screen */

  private showBoard(): void {
    const { hero, wave, left, won, mostHearts } = this.fight, hearts = this.board.querySelector<HTMLElement>('.fight-hearts')!, count = this.board.querySelector<HTMLElement>('.fight-wave')!;
    const picture = `${hero.hearts}/${mostHearts}`;
    if (hearts.dataset.shown !== picture) {
      hearts.dataset.shown = picture;
      hearts.setAttribute('aria-label', `${hero.hearts} of ${mostHearts} hearts`);
      hearts.innerHTML = Array.from({ length: mostHearts }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < hero.hearts ? '' : 'is-gone'}"><path d="M12 20.500C5 15.500 1.800 11.800 1.900 7.300 2 3.600 4.600 1.500 7.300 1.600c2.100.1 3.800 1.300 4.700 3.200 1-1.900 2.700-3.200 4.800-3.200 2.800 0 5.300 2.200 5.300 5.800 0 4.500-3.300 8.200-10.100 13.100z"/><path class="shine" d="M5.200 7.500c0-1.700.9-2.900 2.200-3.100"/></svg>`).join('');
    }
    const line = won ? 'All clear!' : this.fight.bossTime ? 'The last one!' : `Wave ${wave + 1} of ${this.fight.waves.length}${this.fight.fighting && left ? ` · ${left} to go` : ''}`;
    if (count.textContent !== line) count.textContent = line;
    const mute = this.board.querySelector<HTMLButtonElement>('.fight-mute')!, says = this.sound.muted ? 'Turn sound on' : 'Turn sound off';
    if (mute.title !== says) { mute.title = says; mute.setAttribute('aria-label', says); mute.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.500h3l4-3.500v12l-4-3.500H3z" fill="currentColor"/>${this.sound.muted ? '<path d="m13 7.500 4.500 5m0-5-4.500 5"/>' : '<path d="M13 7.200q2 2.800 0 5.600M15.500 5q3.600 5 0 10"/>'}</svg>`; }
  }

  /** How ready the big moves and the spell are, on their badges and on a phone's buttons. */
  private showReady(): void {
    const { ready } = this.fight, seconds = (1 - ready.magic) * (this.kind === 'cook' ? KITCHEN : WHEAT).recharge;
    this.controls.showReady(ready, seconds);
    if (ready.magic >= 1 && !this.hadMagic) this.sound.magicReady();
    this.hadMagic = ready.magic >= 1;
    for (const badge of this.moves.children as HTMLCollectionOf<HTMLElement>) {
      const move = badge.dataset.move as Toss, share = ready[move];
      if (move === 'magic') countDown(badge, seconds);
      badge.style.setProperty('--ready', share.toFixed(2));
      badge.classList.toggle('is-ready', share >= 1);
    }
  }

  private bannerTimer = 0;
  private say(title: string, line: string, seconds: number): void {
    clearTimeout(this.bannerTimer);
    const big = document.createElement('strong'), small = document.createElement('span');
    big.textContent = title;
    small.textContent = line;
    this.banner.replaceChildren(big, small);
    this.banner.hidden = false;
    this.banner.classList.remove('is-new', 'is-offer');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-new');
    if (Number.isFinite(seconds)) this.bannerTimer = window.setTimeout(() => { this.banner.hidden = true; }, seconds * 1000);
  }

  /** A comic-strip word over the street, gone in a moment. */
  private word(text: string, x: number, up: number, z: number, size = ''): void {
    this.a.set(x, this.surface(x, z) + up, z).project(this.place.camera);
    if (this.a.z > 1) return;
    const tall = this.place.camera.aspect < 1, edge = tall ? 24 : 8;
    // Inside the screen, and on a phone clear of the buttons.
    const left = clamp((this.a.x * 0.5 + 0.5) * 100, edge, 100 - edge), top = clamp((0.5 - this.a.y * 0.5) * 100, 12, tall ? 66 : 88);
    // Never a pile of words: any this one would land on make way, and the oldest too.
    for (const old of [...this.words.children] as HTMLElement[]) if (Math.abs(parseFloat(old.style.left) - left) < (tall ? 40 : 16) && Math.abs(parseFloat(old.style.top) - top) < 8) old.remove();
    if (this.words.childElementCount >= 6) this.words.firstElementChild!.remove();
    const word = document.createElement('b');
    word.className = size;
    word.textContent = text;
    word.style.left = `${left}%`;
    word.style.top = `${top}%`;
    word.style.setProperty('--tilt', `${(this.random() * 16 - 8).toFixed(1)}deg`);
    word.addEventListener('animationend', () => word.remove());
    this.words.append(word);
  }
}

/** What's special about each place, for the first hint. */
/** How thick a big tree is at the foot (metres from the middle). */
const TRUNK = 0.7;
const HINTS: Record<PlaceKind, string> = { main: 'Bounce off the striped stalls', hill: 'Watch for the runaway wagon', field: 'Keep clear of the combine', campus: 'Jump over the rings when the clock strikes', park: 'Knock them into the vat, and watch for it boiling over' };
/** Whose mark on the ground is the runaway's (enemies count up from 1). */
const RUNAWAY_MARK = -1, BOSS_MARK = -2;

/** What comes off each when it's hit. */
const CHAFF: Record<FoeKind, BitKind> = { palouse: 'straw', roly: 'husk', snap: 'pea', drift: 'thistle' };

const SLAM_PICTURE = '<svg viewBox="0 0 48 48"><path d="M6 35c5-9 9 3 14-3s7 5 12-1 7 3 10 4" fill="none" stroke="#ffe0a0" stroke-width="3.500" stroke-linecap="round"/><path d="M11 42c4-5 8 2 13-1s8 2 13 0" fill="none" stroke="#c98a3e" stroke-width="3" stroke-linecap="round"/><g transform="rotate(-32 24 18)"><rect x="22" y="14" width="4.500" height="24" rx="2" fill="#8a5a2c"/><rect x="11" y="5" width="26" height="14" rx="3" fill="#f2c14a"/><path d="M13 9.500h22M13 14h22" stroke="#d99a2b" stroke-width="1.800"/><path d="M18.500 5v14M29.500 5v14" stroke="#b3202f" stroke-width="2.400"/></g></svg>';
const WHIRL_PICTURE = '<svg viewBox="0 0 48 48"><g fill="none" stroke-linecap="round"><path d="M8 11c8 5 24 5 32 0" stroke="#ffe08a" stroke-width="5.500"/><path d="M12 20c7 4 18 4 25-1" stroke="#f2c14a" stroke-width="5"/><path d="M17 28.500c5 3 12 3 17-.500" stroke="#e0a236" stroke-width="4.600"/><path d="M21 36c3 2 7 2 9 0" stroke="#c98a22" stroke-width="4.200"/><path d="M24 42.500h3" stroke="#a86c18" stroke-width="3.800"/><path d="m5 21 5 3m31 6-5 3M8 35l5-1" stroke="#fff0b8" stroke-width="2"/></g></svg>';
const LID_PICTURE = '<svg viewBox="0 0 48 48"><ellipse cx="24" cy="30" rx="19" ry="6.500" fill="#8593a3"/><path d="M5 29c0-9 8.500-15 19-15s19 6 19 15c-6 4-32 4-38 0z" fill="#d3dbe2"/><path d="M9.500 25.500c3-6 8.500-9 14.500-9s11.500 3 14.500 9" fill="none" stroke="#c5202f" stroke-width="3.500"/><circle cx="24" cy="11.500" r="4" fill="#33211c"/></svg>';
const SOUP_PICTURE = '<svg viewBox="0 0 48 48"><path d="M4 31c0-5 6-4 8-8s6-3 10-5 8 2 12 2 4 5 7 6 4 6 0 8-6 5-12 4-9 3-14 1-11-3-11-8z" fill="#c94a12"/><path d="M8 30c1-4 6-3 8-6s8-4 11-2 6 1 8 4 5 3 3 6-8 4-13 3-8 2-11 0-7-2-6-5z" fill="#f28a2e"/><circle cx="20" cy="28" r="2.600" fill="#ffd35e"/><circle cx="30" cy="30" r="2.200" fill="#6fae3a"/><path d="M19 13c-3-3 2-4 0-8m9 8c-3-3 2-4 0-8" fill="none" stroke="#fff3d6" stroke-width="2.600" stroke-linecap="round"/></svg>';

const KITCHEN_PICTURE = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#4b3fa8" stroke="#a9b8ff" stroke-width="2.500"/><g transform="rotate(38 24 24)"><path d="M24 22v19" stroke="#e8eefa" stroke-width="3.600" stroke-linecap="round"/><ellipse cx="24" cy="14" rx="5.400" ry="8" fill="#e8eefa"/><path d="M21.500 11c.5-2 1.500-3 2.800-3.400" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></g><g transform="rotate(-38 24 24)" stroke="#ffd35e" stroke-linecap="round" fill="none"><path d="M24 20v21" stroke-width="3.600"/><path d="M18.500 6.500v8c0 4 2.500 5.500 5.500 5.500s5.500-1.500 5.500-5.500v-8M24 6.500V19" stroke-width="2.700"/></g><path d="m39 6 1.400 3.600L44 11l-3.600 1.400L39 16l-1.400-3.600L34 11l3.600-1.400z" fill="#fff6d0"/></svg>';
const WHEAT_PICTURE = '<svg viewBox="0 0 48 48"><path d="M5 41c8-7 13 2 20-2s11-2 18 1" fill="none" stroke="#c98a22" stroke-width="4" stroke-linecap="round"/>' + [[-24, 15, 0.82], [24, 33, 0.82], [0, 24, 1]].map(([turn, x, size]) => `<g transform="translate(${x} 38) rotate(${turn}) scale(${size})"><path d="M0 2v-16" stroke="#e0a236" stroke-width="2.600" stroke-linecap="round"/><g fill="#ffd35e" stroke="#a8660f" stroke-width="1"><ellipse cx="-4" cy="-13" rx="3" ry="4.800" transform="rotate(-24 -4 -13)"/><ellipse cx="4" cy="-13" rx="3" ry="4.800" transform="rotate(24 4 -13)"/><ellipse cx="-4" cy="-20" rx="3" ry="4.800" transform="rotate(-24 -4 -20)"/><ellipse cx="4" cy="-20" rx="3" ry="4.800" transform="rotate(24 4 -20)"/><ellipse cx="0" cy="-27.500" rx="3" ry="5.200"/></g></g>`).join('') + '</svg>';

/** What each hero's two big moves and spell are called, on a phone's buttons and in the first hint, and their pictures. */
const MOVES: Record<HeroKind, { names: Record<Toss, string>; keys: string; pictures: Record<Toss, string> }> = {
  cook: { names: { special: 'Lid', area: 'Soup', magic: 'Kitchen' }, keys: 'R to throw your lid · F to spill the soup · T for the flying kitchen', pictures: { special: LID_PICTURE, area: SOUP_PICTURE, magic: KITCHEN_PICTURE } },
  farmer: { names: { special: 'Slam', area: 'Whirl', magic: 'Wheat' }, keys: 'R to slam the street · F to whip up a whirlwind · T for amber waves', pictures: { special: SLAM_PICTURE, area: WHIRL_PICTURE, magic: WHEAT_PICTURE } },
};

/** A round, soft-edged dot. */
function softDot(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!, fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.5, 'rgba(255,255,255,.6)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** The red-checked tea towel the Cook dashes about on, rippling at the edges. */
function buildTowel(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(0.75, 1.15, 12, 18).rotateX(-Math.PI / 2), p = shape.getAttribute('position'), colour = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, 0.03 * Math.sin(z * 14) * (0.4 + Math.abs(x)) + 0.05 * smooth(0.4, 0.6, Math.abs(z)));
    const across = Math.floor((x + 0.375) / 0.125) % 2, along = Math.floor((z + 0.575) / 0.128) % 2;
    c.set(across && along ? '#b3202f' : across || along ? '#e58c86' : '#fff3dc').toArray(colour, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  shape.computeVertexNormals();
  const towel = new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  towel.raycast = () => {};
  return towel;
}
