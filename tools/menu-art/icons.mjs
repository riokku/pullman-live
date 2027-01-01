// The interface's small icons, painted side by side on one sheet: src/ui/icons.webp.
// Which symbol each one stands in for, and their order, is in src/icons.ts.
import { ICONS, ICON_COLUMNS } from '../../src/icons.ts';

/** Each icon's size on the sheet: enough for the largest on the page (22 px) on a sharp phone screen. */
const CELL = 64;

const CREAM = '#fff4d6', GOLD = '#ffc145', AMBER = '#f08c2c', BRICK = '#e2573a', TEAL = '#54b8b4', LEAF = '#8cc152', BROWN = '#c98249',
  TAN = '#e8b87c', SKIN = '#f8c795', STONE = '#d3cdbb', BLUE = '#8fc0e2', DARK = '#3a1a0c', TYRE = '#5b4a44';

let g;
/** Fills shapes, given as paths on a 100 by 100 square. */
const fill = (colour, ...paths) => { g.fillStyle = colour; for (const path of paths) g.fill(new Path2D(path)); };
const line = (colour, width, path) => { g.strokeStyle = colour; g.lineWidth = width; g.stroke(new Path2D(path)); };
const dot = (colour, x, y, r, tall = r) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, r, tall, 0, 0, 7); g.fill(); };
const turned = (degrees, x, y, paint) => { g.save(); g.translate(x, y); g.rotate((degrees * Math.PI) / 180); g.translate(-x, -y); paint(); g.restore(); };

const wheel = (x, y, r) => { dot(TYRE, x, y, r); dot(CREAM, x, y, r * 0.45); };
const face = (colour = GOLD) => dot(colour, 50, 50, 42);
const STAR = 'M50 6l13.5 28 31 4.2-22.7 21.5 5.7 30.8L50 75.5 22.5 90.5l5.7-30.8L5.5 38.2l31-4.2z';
const SPEAKER = 'M8 36h18L50 14v72L26 64H8z';
/** Someone's head and shoulders. */
const person = (clothes, skin = SKIN) => { fill(clothes, 'M12 95q0-31 38-31t38 31z'); dot(skin, 50, 45, 21, 23); };
const eyes = (y = 46) => { dot(DARK, 42, y, 3.6); dot(DARK, 58, y, 3.6); };

const PAINT = {
  // The cars match the ones you drive.
  taxi() { fill(GOLD, 'M5 72V54q0-8 9-9l9-2 9-17q2-4 7-4h23q5 0 8 4l11 17 9 3q6 2 6 9v17z'); fill(BRICK, 'M39 9h22v13H39z'); fill(CREAM, 'M33 43l7-13h8v13zM54 43V30h8l9 13z'); fill(DARK, 'M10 53h12v8H10zM34 53h12v8H34zM58 53h12v8H58zM22 61h12v7H22zM46 61h12v7H46zM70 61h12v7H70z'); wheel(26, 75, 13); wheel(74, 75, 13); },
  hatchback() { fill(TEAL, 'M6 74V44q1-19 17-21h32q7 0 11 6l12 17 11 3q7 2 7 10v15z'); fill(CREAM, 'M16 45q0-13 9-13h12v13zM45 45V32h10q3 0 5 3l7 10z'); fill(GOLD, 'M85 53h10v9H85z'); wheel(27, 75, 14); wheel(74, 75, 14); },
  pickup() { fill(BRICK, 'M3 45h43V25q0-5 5-5h16q5 0 8 5l10 19 7 3q5 2 5 8v18H3z'); fill(CREAM, 'M54 44V29h11l9 15z'); fill('#b23d28', 'M3 45h43v7H3z'); fill(GOLD, 'M88 52h9v9h-9z'); wheel(24, 75, 14); wheel(75, 75, 14); },
  tractor() { fill(BRICK, 'M20 58V12h38v28h32q5 0 5 6v24H20z'); fill(CREAM, 'M29 21h21v23H29zM15 7h48v9H15z'); fill(STONE, 'M73 18h8v24h-8z'); fill(GOLD, 'M62 50h26v7H62z'); wheel(31, 67, 25); wheel(80, 77, 14); },
  bus() { fill(BRICK, 'M13 20q0-12 12-12h50q12 0 12 12v62H13z'); fill(CREAM, 'M21 27h58v28H21zM32 13h36v8H32z'); fill('#7a5b48', 'M47 27h6v28h-6z'); dot(GOLD, 27, 69, 6.5); dot(GOLD, 73, 69, 6.5); fill(TYRE, 'M19 82h17v12H19zM64 82h17v12H64z'); fill(STONE, 'M3 32h8v18H3zM89 32h8v18h-8z'); },
  stop() { fill(TAN, 'M45 56h10v40H45z'); dot(BRICK, 50, 35, 32); fill(CREAM, 'M32 21q0-5 5-5h26q5 0 5 5v28H32zM36 49h8v6h-8zM56 49h8v6h-8z'); fill(BRICK, 'M37 23h26v11H37z'); dot(BRICK, 39, 42, 3); dot(BRICK, 61, 42, 3); },
  building() { fill(BRICK, 'M50 6l45 26v9H5v-9z'); fill(CREAM, 'M13 45h14v34H13zM43 45h14v34H43zM73 45h14v34H73z'); fill(TAN, 'M27 45h16v34H27zM57 45h16v34H57z'); fill(STONE, 'M4 80h92v14H4z'); dot(CREAM, 50, 26, 6.5); },
  shop() { fill(TAN, 'M44 60h12v36H44z'); fill(TEAL, 'M12 32h76v40H12z'); fill(BRICK, 'M50 4l46 25-6 11-40-21-40 21-6-11z'); fill(CREAM, 'M35 40h25v12a12 12 0 0 1-25 0z'); line(CREAM, 5, 'M60 44h4a5 5 0 0 1 0 10h-4'); },

  student() { line(TAN, 8, 'M36 20v-3a14 11 0 0 1 28 0v3'); fill(BRICK, 'M17 90V44q0-27 33-27t33 27v46q0 5-5 5H22q-5 0-5-5z'); fill(GOLD, 'M29 58h42v25H29z'); fill(DARK, 'M29 66h42v4H29zM35 34h30v6H35z'); fill('#b23d28', 'M8 58h9v29H8zM83 58h9v29h-9z'); },
  farmer() { person(BLUE); fill(BRICK, 'M20 80h9v15h-9zM71 80h9v15h-9z'); eyes(49); line(DARK, 4, 'M42 58q8 6 16 0'); fill(GOLD, 'M4 34q46-15 92 0-4 9-20 6-26-5-52 0Q8 43 4 34zM28 30q2-24 22-24t22 24q-22-6-44 0z'); fill(BRICK, 'M29 24q21-6 42 0l1 7q-22-6-44 0z'); },
  professor() { person(TEAL); fill('#a5562e', 'M28 46q-4-31 22-31t22 31l-6 1q0-14-10-16-12 4-22 0-1 8-1 15z'); dot('#a5562e', 50, 12, 10); dot(CREAM, 40, 47, 9); dot(CREAM, 60, 47, 9); eyes(47); line(DARK, 3.5, 'M31 47a9 9 0 1 0 18 0a9 9 0 1 0-18 0M51 47a9 9 0 1 0 18 0a9 9 0 1 0-18 0'); line(BRICK, 4, 'M43 61q7 4 14 0'); },
  grandma() { dot('#f4f0ea', 50, 14, 13); dot('#f4f0ea', 50, 41, 29, 27); person('#b78ad0'); fill('#f4f0ea', 'M27 42q1-24 23-24t23 24q-12-2-20-12-9 10-26 12z'); eyes(48); line(DARK, 4, 'M41 58q9 7 18 0'); dot(CREAM, 50, 73, 5); dot(CREAM, 38, 71, 5); dot(CREAM, 62, 71, 5); },
  football() { turned(-38, 50, 50, () => { fill('#c0693a', 'M2 50q22-31 48-31t48 31q-22 31-48 31T2 50z'); fill(CREAM, 'M17 33q8 17 0 34l-6-6q5-11 0-22zM83 33q-8 17 0 34l6-6q-5-11 0-22z'); line(CREAM, 6, 'M32 50h36M40 42v16M50 41v18M60 42v16'); }); },
  cyclist() { line(STONE, 7, 'M7 74a16 16 0 1 0 32 0a16 16 0 1 0-32 0M61 74a16 16 0 1 0 32 0a16 16 0 1 0-32 0'); line(GOLD, 7, 'M23 74l14-20 14 20h26L67 46'); line(TEAL, 13, 'M36 48l20-18'); line(SKIN, 8, 'M56 32l10 13h9M38 50l15 8-4 16'); dot(SKIN, 64, 18, 10); fill(BRICK, 'M51 17q1-13 14-13t13 13z'); },
  puppy() { dot(TAN, 50, 49, 34, 35); fill('#9c5b30', 'M26 17Q6 14 5 40q0 23 11 23 10-1 13-24zM74 17q20-3 21 23 0 23-11 23-10-1-13-24z'); dot(CREAM, 50, 64, 21, 18); dot(DARK, 37, 42, 5); dot(DARK, 63, 42, 5); fill(DARK, 'M40 54q10-5 20 0-2 10-10 11-8-1-10-11z'); fill(BRICK, 'M43 73h14v9a7 7 0 0 1-14 0z'); line(DARK, 4, 'M50 64v7M38 71q8 5 12 0 4 5 12 0'); },
  walking() { dot(SKIN, 54, 14, 12); line(TEAL, 19, 'M52 36l-4 22'); line(CREAM, 11, 'M48 62l14 13 3 19M46 62l-7 17-14 13'); line(TEAL, 9, 'M52 35l14 13 14 3M46 36L31 45l-4 14'); },

  dizzy() { face(); line(DARK, 7, 'M25 34l16 14M41 34L25 48M59 34l16 14M75 34L59 48'); dot(DARK, 50, 71, 9, 10); },
  cross() { face(AMBER); line(DARK, 7, 'M24 33l17 10M76 33L59 43'); dot(DARK, 35, 50, 5.5); dot(DARK, 65, 50, 5.5); line(DARK, 7, 'M34 74q16-14 32 0'); },
  laughing() { face(); line(DARK, 6, 'M23 43q9-13 18 0M59 43q9-13 18 0'); fill(DARK, 'M24 54h52q-3 28-26 28T24 54z'); fill(CREAM, 'M30 54h40l-2 8H32z'); fill(BLUE, 'M17 46q12 14 3 21-9 4-13-4 0-8 10-17zM83 46q-12 14-3 21 9 4 13-4 0-8-10-17z'); },
  covering() { face(); dot(DARK, 39, 44, 5); dot(DARK, 61, 44, 5); line(DARK, 6, 'M38 67q12-8 24 0'); fill(SKIN, 'M3 40q0-13 11-13 13 0 13 14v22q0 13-11 13Q5 76 3 62zM97 40q0-13-11-13-13 0-13 14v22q0 13 11 13 11 0 13-14z'); line(DARK, 3, 'M27 42v18M73 42v18M18 28v14M82 28v14'); },
  wave() { turned(-14, 50, 50, () => { line(SKIN, 13, 'M31 26l8 32M47 14l3 40M64 18l-3 38M79 34L70 62M20 58l18 15'); fill(SKIN, 'M31 50h43q5 45-22 45-14 0-22-18z'); }); line(GOLD, 6, 'M86 72q-3 12-13 18M7 37q0-12 9-20'); },
  hail() { line(BRICK, 17, 'M69 71L78 40'); line(SKIN, 13, 'M79 34l2-20'); fill(BRICK, 'M8 95q0-31 36-31t36 31z'); dot(SKIN, 43, 41, 21, 23); fill('#8a4a28', 'M21 41q-2-27 22-27t22 27q-10-1-16-11-9 10-28 11z'); dot(DARK, 36, 46, 3.6); dot(DARK, 51, 46, 3.6); line(DARK, 4, 'M35 55q8 6 16 0'); },
  talking() { fill(CREAM, 'M20 12h60q15 0 15 15v28q0 15-15 15H49L27 91l1-21h-8Q5 70 5 55V27q0-15 15-15z'); dot(BRICK, 29, 41, 7); dot(BRICK, 50, 41, 7); dot(BRICK, 71, 41, 7); },
  frisbee() { turned(-18, 50, 50, () => { dot('#b23d28', 50, 53, 45, 25); dot(BRICK, 50, 46, 45, 25); dot(GOLD, 50, 43, 29, 14); dot(BRICK, 50, 42, 19, 8); }); line(CREAM, 6, 'M10 88q15 6 28-1'); },

  tree() { fill(BROWN, 'M42 62h16l4 34H38z'); dot(LEAF, 29, 47, 24); dot(LEAF, 71, 47, 24); dot(LEAF, 50, 28, 26); dot(LEAF, 50, 55, 22); dot('#b5da74', 42, 24, 11); dot('#b5da74', 25, 42, 8); },
  flag() { fill(TAN, 'M10 6h11v90H10z'); fill(CREAM, 'M21 10h73v52H21z'); fill(DARK, 'M21 10h18v17H21zM57 10h18v17H57zM39 27h18v18H39zM75 27h19v18H75zM21 45h18v17H21zM57 45h18v17H57z'); },
  controller() { fill(CREAM, 'M29 24h42q16 0 21 22l5 27q1 13-10 13-8 0-19-18H32Q21 86 13 86 2 86 3 73l5-27q5-22 21-22z'); fill(DARK, 'M27 34h9v8h8v9h-8v8h-9v-8h-8v-9h8z'); dot(BRICK, 65, 52, 6); dot(TEAL, 76, 40, 6); },
  dust() { dot(STONE, 68, 39, 25); dot(STONE, 38, 56, 25); dot(STONE, 70, 64, 22); dot(CREAM, 65, 32, 13); dot(CREAM, 35, 50, 13); dot(STONE, 14, 74, 11); line(CREAM, 6, 'M6 34h22M14 20h22'); },
  trophy() { line(GOLD, 8, 'M27 20H9q0 27 22 29M73 20h18q0 27-22 29'); fill(GOLD, 'M24 7h52v24q0 31-26 31T24 31z'); fill(AMBER, 'M43 60h14v16H43z'); fill(BROWN, 'M27 76h46v18H27z'); fill(CREAM, 'M33 14h9v18q0 10 4 15-13-3-13-18z'); },
  party() { fill(GOLD, 'M6 95l25-59 34 34z'); line(BRICK, 8, 'M22 58l21 21M14 76l11 11'); line(TEAL, 7, 'M48 38q-3-14 7-22M64 55q14-8 26 2'); dot(BRICK, 74, 25, 8); dot(CREAM, 34, 15, 7); dot(LEAF, 89, 37, 7); dot(CREAM, 86, 78, 7); dot(GOLD, 91, 10, 6); },
  bolt() { fill(GOLD, 'M61 3L16 56h27l-9 41 49-57H55z'); fill(CREAM, 'M55 15L29 48h13z'); },
  suitcase() { line(TAN, 9, 'M34 28V12h32v16'); fill('#c56d3a', 'M7 35q0-9 9-9h68q9 0 9 9v48q0 9-9 9H16q-9 0-9-9z'); fill(GOLD, 'M22 26h12v66H22zM66 26h12v66H66z'); dot(CREAM, 50, 56, 8); },

  jump() { line(TAN, 10, 'M4 91h36L84 73'); turned(-24, 50, 50, () => { fill(BRICK, 'M10 56V40q1-4 7-5l8-15q2-4 7-4h22q5 0 8 4l11 15 10 3q6 2 6 8v10z'); fill(CREAM, 'M32 35l5-11h8v11zM51 35V24h5l8 11z'); wheel(28, 57, 11); wheel(72, 57, 11); }); },
  smash() { fill(AMBER, 'M50 2l11 22 23-13-6 25 20 8-19 14 13 23-25-3-7 21-15-17-20 14 1-25L3 65l17-17L6 27l26 1z'); fill(CREAM, 'M50 29l6 12 13-4-4 13 12 7-14 4 1 13-13-7-11 9-1-14-14-4 11-9-4-12 13 3z'); },
  alarm() { fill(BRICK, 'M4 31Q6 11 26 8l8 9L12 39zM96 31Q94 11 74 8l-8 9 22 22z'); line(TAN, 10, 'M27 82l-9 12M73 82l9 12'); dot(BRICK, 50, 55, 37); dot(CREAM, 50, 55, 27); line(DARK, 7, 'M50 38v18l12 8'); },
  hourglass() { fill(CREAM, 'M24 14h52q0 24-18 36 18 12 18 36H24q0-24 18-36-18-12-18-36z'); fill(AMBER, 'M33 29h34q-5 11-17 19-12-8-17-19zM30 86q2-16 20-21 18 5 20 21z'); fill(BROWN, 'M16 5h68v13H16zM16 82h68v13H16z'); },
  stopwatch() { fill(GOLD, 'M40 3h20v16H40z'); line(GOLD, 9, 'M79 24l6 6'); dot(GOLD, 50, 57, 39); dot(CREAM, 50, 57, 29); fill(BRICK, 'M50 57V28a29 29 0 0 1 25 14z'); line(DARK, 7, 'M50 57l17-10'); dot(DARK, 50, 57, 5); },
  sound() { fill(CREAM, SPEAKER); line(GOLD, 9, 'M63 36q11 14 0 28M76 22q24 28 0 56'); },
  muted() { fill(STONE, SPEAKER); line(BRICK, 11, 'M64 37l27 27M91 37L64 64'); },
  bell() { fill(GOLD, 'M50 5q7 0 7 8 23 5 23 32 0 22 13 31v6H7v-6q13-9 13-31 0-27 23-32 0-8 7-8z'); fill(AMBER, 'M37 86h26a13 11 0 0 1-26 0z'); fill(CREAM, 'M39 24q-11 7-10 27h8q0-18 8-25z'); },

  snow() { line('#e4f4ff', 10, 'M50 7v86M13 28.5l74 43M87 28.5l-74 43'); line('#e4f4ff', 7, 'M37 11l13 12 13-12M37 89l13-12 13 12M12 44l17-6-4-18M88 56l-17 6 4 18M88 44l-17-6 4-18M12 56l17 6-4 18'); },
  rain() { fill(TEAL, 'M4 52Q7 10 50 10t46 42q-11-9-23 0-11-9-23 0-12-9-23 0-12-9-23 0z'); fill(CREAM, 'M50 10q-15 14-23 42 12-9 23 0 11-9 23 0-8-28-23-42z'); line(TAN, 8, 'M50 52v30q0 11 11 11 9 0 9-9'); fill(BLUE, 'M20 64q10 13 4 20-6 4-10-2-1-7 6-18zM85 64q10 13 4 20-6 4-10-2-1-7 6-18z'); },
  cloud() { fill(STONE, 'M26 81a21 21 0 0 1-3-42 27 27 0 0 1 51-6 24 24 0 0 1 1 48z'); fill('#fffaf0', 'M27 71a15 15 0 0 1 2-26 24 24 0 0 1 42-7 18 18 0 0 1 7 33z'); },
  fog() { line(STONE, 12, 'M9 28q14-12 28 0t28 0 26 0M9 74q14-12 28 0t28 0 26 0'); line(CREAM, 12, 'M9 51q14-12 28 0t28 0 26 0'); },
  moon() { fill('#ffe28a', 'M62 6a45 45 0 1 0 32 60A38 38 0 0 1 62 6z'); dot('#eeb950', 33, 46, 6); dot('#eeb950', 47, 71, 5); },
  sun() { line(AMBER, 10, 'M50 5v12M50 83v12M5 50h12M83 50h12M18 18l9 9M73 73l9 9M82 18l-9 9M27 73l-9 9'); dot(GOLD, 50, 50, 25); dot('#ffe08a', 44, 44, 11); },
  star() { fill(GOLD, STAR); fill('#ffe08a', 'M50 6v41L22.5 90.5l5.7-30.8L5.5 38.2l31-4.2z'); },
  emptyStar() { fill(BROWN, STAR); g.save(); g.translate(50, 53); g.scale(0.66, 0.66); g.translate(-50, -52); fill(CREAM, STAR); g.restore(); },
  cheese() { fill(GOLD, 'M4 60L62 18q30 4 34 32v34H4z'); fill('#ffe08a', 'M4 60L62 18q30 4 34 32z'); fill(AMBER, 'M4 60h92v5H4z'); dot(AMBER, 27, 75, 7, 6); dot(AMBER, 56, 78, 5); dot(AMBER, 78, 73, 7, 6); dot(AMBER, 62, 40, 9, 5); },
  smile() { face(); dot(DARK, 35, 43, 5.5); dot(DARK, 65, 43, 5.5); line(DARK, 7, 'M29 59q21 24 42 0'); },
  wheat() { line(LEAF, 7, 'M50 96V40'); fill(GOLD, 'M50 4q11 12 0 26q-11-14 0-26z'); for (const y of [30, 46, 62]) fill(GOLD, `M49 ${y + 14}q-22 0-25-20 22-1 25 20zM51 ${y + 14}q22 0 25-20-22-1-25 20z`); },
  books() { fill(BRICK, 'M12 68h72v20H12z'); fill(CREAM, 'M78 73h8v10h-8z'); fill(TEAL, 'M20 47h70v21H20z'); fill(CREAM, 'M16 52h8v11h-8z'); fill(GOLD, 'M14 27h66v20H14z'); fill(CREAM, 'M74 32h8v10h-8z'); line(DARK, 4, 'M28 27V47M34 27V47M74 47V68M26 68V88'); },
  cook() { person(CREAM); fill(BRICK, 'M30 72h40v23H30z'); eyes(50); line(DARK, 4, 'M42 59q8 6 16 0'); fill(CREAM, 'M27 38q-17-3-13-17Q19 8 33 12q17-15 34 0 14-4 19 9 4 14-13 17z'); fill(STONE, 'M27 32h46v9H27z'); },
  lentil() { dot(AMBER, 50, 50, 43, 36); dot(GOLD, 48, 46, 37, 29); g.globalAlpha = 0.85; line(CREAM, 7, 'M24 42q8-15 25-17'); g.globalAlpha = 1; },
  sofa() { fill(TEAL, 'M14 28q0-8 8-8h56q8 0 8 8v24H14z'); line(DARK, 4, 'M50 22V50'); fill('#7cc4bd', 'M18 48h64v18H18z'); line(DARK, 4, 'M50 48V66'); fill(TEAL, 'M4 46q0-9 9-9t9 9v18h56V46q0-9 9-9t9 9v34H4z'); fill(BROWN, 'M14 80h9v9h-9zM77 80h9v9h-9z'); },
  parcel() { fill('#d2a15f', 'M10 30h80v56H10z'); fill('#e8c288', 'M10 30L22 14h56l12 16z'); fill(CREAM, 'M42 30L44 14h12l2 16v22l-5-4-3 4-3-4-5 4z'); },
};

const blank = (width, height = width) => {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  pen.lineCap = pen.lineJoin = 'round';
  return [canvas, pen];
};

/** One icon, painted large: brushed colour, lit from the top left, with a dark edge that keeps it clear when it's tiny. */
function paintIcon(name) {
  const size = CELL * 4, [art, pen] = blank(size);
  g = pen;
  // The square sits in from the sides, leaving room for the edge.
  g.setTransform(size / 116, 0, 0, size / 116, (size * 8) / 116, (size * 7) / 116);
  PAINT[name]();
  g.globalCompositeOperation = 'source-atop';
  const light = g.createLinearGradient(15, 0, 70, 100);
  light.addColorStop(0, 'rgba(255, 246, 214, .3)'); light.addColorStop(0.45, 'rgba(255, 246, 214, 0)'); light.addColorStop(1, 'rgba(94, 30, 8, .3)');
  g.fillStyle = light; g.fillRect(-10, -10, 120, 120);
  for (let i = 0; i < 26; i++) {
    const x = (i * 37) % 100, y = (i * 61) % 100;
    g.globalAlpha = 0.1;
    line(i % 2 ? '#fff6dc' : '#6b2c10', 2 + (i % 4), `M${x - 14} ${y}q14 ${(i % 5) - 2} 28 ${(i % 3) - 1}`);
  }

  const [shape, tint] = blank(size);
  tint.drawImage(art, 0, 0);
  tint.globalCompositeOperation = 'source-in'; tint.fillStyle = '#2d1206'; tint.fillRect(0, 0, size, size);
  const [icon, out] = blank(size), edge = (size * 5.5) / 116;
  for (let a = 0; a < 32; a++) out.drawImage(shape, Math.cos((a * Math.PI) / 16) * edge, Math.sin((a * Math.PI) / 16) * edge + edge * 0.25);
  out.drawImage(art, 0, 0);
  return icon;
}

export function iconSheet() {
  const names = Object.keys(ICONS), [sheet, pen] = blank(ICON_COLUMNS * CELL, Math.ceil(names.length / ICON_COLUMNS) * CELL);
  pen.imageSmoothingQuality = 'high';
  names.forEach((name, i) => pen.drawImage(paintIcon(name), (i % ICON_COLUMNS) * CELL, Math.floor(i / ICON_COLUMNS) * CELL, CELL, CELL));
  return sheet.toDataURL('image/webp', 0.78);
}
