import type { Gear } from './sound';

/** The dial sweeps this far round (degrees), from bottom left, over the top, to bottom right. */
const SWEEP = 270;
/** Where 0 mph sits (degrees anticlockwise from pointing right). */
const START = 225;
const CX = 60, CY = 60;
/** The scale's radius, and the rev counter's just outside it, round the rim. */
const SCALE_R = 45, REVS_R = 49;

/**
 * The highest number on a car's dial (mph): the next ten above its top speed, with a little
 * room, so the needle never quite reaches the end. The tractor's reads to 30, the taxi's to 60.
 */
export function dialTop(topSpeedMph: number): number {
  return Math.ceil((topSpeedMph + 2) / 10) * 10;
}

/** Where on the dial (degrees, the way the needle turns from 0 mph) a speed sits, pinned at the end. */
export function needleAngle(mph: number, top: number): number {
  return (Math.min(1, Math.max(0, mph / top))) * SWEEP;
}

/** What the gear window shows: R reversing, otherwise the gear number. */
export function gearLabel(speed: number, gear: Gear): string {
  return speed < -0.3 ? 'R' : String(gear.gear);
}

/** A point on a circle of radius `r` round the dial's middle, `share` of the way round the scale. */
function at(share: number, r: number): [number, number] {
  const a = ((START - share * SWEEP) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}

/** An arc round the scale at radius `r`, from `from` to `to` (shares of the way round). */
function arc(r: number, from: number, to: number): string {
  const [x0, y0] = at(from, r), [x1, y1] = at(to, r);
  const large = (to - from) * SWEEP > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/**
 * A round speed dial, a lamplit instrument in brass and timber, in the corner while you drive: a needle up to the car's own top speed, a
 * rev counter that climbs through each gear and drops back at each change (as the engine's note
 * does), and the gear you're in. The speed in numbers stays in the panel at the top.
 */
export class SpeedDial {
  readonly el: HTMLElement;
  private readonly scale: SVGGElement;
  private readonly needle: SVGPathElement;
  private readonly revs: SVGPathElement;
  private readonly gear: SVGTextElement;
  private top = 60;
  private shown = { angle: -1, revs: -1, gear: '' };

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'drive-dial';
    this.el.hidden = true;
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = `
      <svg viewBox="0 0 120 120">
        <defs>
          <linearGradient id="dial-wood" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a9683a"/><stop offset=".5" stop-color="#6c3a1c"/><stop offset="1" stop-color="#3c1c0b"/></linearGradient>
          <linearGradient id="dial-brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0b8"/><stop offset=".35" stop-color="#d79b45"/><stop offset=".7" stop-color="#8a5320"/><stop offset="1" stop-color="#e2ac59"/></linearGradient>
          <radialGradient id="dial-face" cy=".68" r=".75"><stop stop-color="#6a4a2c"/><stop offset=".38" stop-color="#1c3547"/><stop offset="1" stop-color="#0a1c2b"/></radialGradient>
          <linearGradient id="dial-glass" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        </defs>
        <circle cx="${CX}" cy="${CY}" r="56" class="drive-dial-wood"/>
        <circle cx="${CX}" cy="${CY}" r="57.4" class="drive-dial-grain"/>
        <circle cx="${CX}" cy="${CY}" r="55.3" class="drive-dial-grain" transform="rotate(130 ${CX} ${CY})"/>
        <circle cx="${CX}" cy="${CY}" r="52" class="drive-dial-face"/>
        <circle cx="${CX}" cy="${CY}" r="52.5" class="drive-dial-brass"/>
        <path d="${arc(REVS_R, 0, 1)}" class="drive-dial-revs-track" pathLength="1"/>
        <path d="${arc(REVS_R, 0, 1)}" class="drive-dial-revs" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
        <g class="drive-dial-scale"></g>
        <text x="${CX}" y="${CY + 30}" class="drive-dial-gear">1</text>
        <text x="${CX}" y="${CY + 41}" class="drive-dial-unit">gear</text>
        <path d="M ${CX - 3.3} ${CY + 9} L ${CX} ${CY - SCALE_R + 5} L ${CX + 3.3} ${CY + 9} Z" class="drive-dial-needle"/>
        <circle cx="${CX}" cy="${CY}" r="5" class="drive-dial-hub"/>
        <path d="M ${CX - 44} ${CY - 12} A 46 46 0 0 1 ${CX + 44} ${CY - 12} Q ${CX} ${CY - 34} ${CX - 44} ${CY - 12} Z" class="drive-dial-glass"/>
      </svg>`;
    this.scale = this.el.querySelector('.drive-dial-scale')!;
    this.needle = this.el.querySelector('.drive-dial-needle')!;
    this.revs = this.el.querySelector('.drive-dial-revs')!;
    this.gear = this.el.querySelector('.drive-dial-gear')!;
    this.useCar(55);
  }

  /** Marks the scale for a car that tops out at this speed (mph). */
  useCar(topSpeedMph: number): void {
    this.top = dialTop(topSpeedMph);
    const marks: string[] = [];
    for (let m = 0; m <= this.top; m += 5) {
      const major = m % 10 === 0;
      const share = m / this.top;
      const [x0, y0] = at(share, SCALE_R), [x1, y1] = at(share, SCALE_R - (major ? 7 : 4));
      marks.push(`<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" class="${major ? 'major' : 'minor'}"/>`);
      if (major) {
        const [tx, ty] = at(share, SCALE_R - 15);
        marks.push(`<text x="${tx.toFixed(2)}" y="${(ty + 3.5).toFixed(2)}">${m}</text>`);
      }
    }
    this.scale.innerHTML = marks.join('');
    this.shown.angle = -1;
  }

  /** Moves the needle to `speed` (m/s), and shows the gear and how far it's revved. */
  update(speed: number, gear: Gear): void {
    const angle = Math.round(needleAngle(Math.abs(speed) * 2.237, this.top) * 2) / 2;
    if (angle !== this.shown.angle) {
      this.needle.setAttribute('transform', `rotate(${angle - SWEEP / 2} ${CX} ${CY})`);
      this.shown.angle = angle;
    }
    const revs = Math.round(gear.revs * 50) / 50;
    if (revs !== this.shown.revs) {
      this.revs.setAttribute('stroke-dashoffset', String(1 - revs));
      this.shown.revs = revs;
    }
    const label = gearLabel(speed, gear);
    if (label !== this.shown.gear) {
      this.gear.textContent = label;
      this.shown.gear = label;
    }
  }
}
