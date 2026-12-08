import type { DayNight } from './dayNight';
import { SEASONS, type Season, seasonFor, type Seasons } from './seasons';

const TIME_FORMAT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
const HOUR_MINUTE = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });

/**
 * A small clock in the corner showing the time the sky shows. Tap it to slide
 * through the day and see the town at sunset or at night.
 */
export class TimeControl {
  readonly root = document.createElement('div');
  private readonly pill = document.createElement('button');
  private readonly panel = document.createElement('div');
  private readonly slider = document.createElement('input');
  private readonly nowButton = document.createElement('button');
  private readonly seasonButtons = new Map<Season | 'auto', HTMLButtonElement>();
  private readonly snowButton = document.createElement('button');
  private seasonChoice: Season | 'auto' = 'auto';

  constructor(private readonly dayNight: DayNight, private readonly seasons: Seasons) {
    this.root.className = 'time-control';
    this.pill.type = 'button';
    this.pill.className = 'time-pill';
    this.pill.setAttribute('aria-expanded', 'false');
    this.pill.setAttribute('aria-controls', 'time-panel');
    this.panel.id = 'time-panel';
    this.panel.className = 'time-panel';
    this.panel.hidden = true;
    const label = document.createElement('label');
    label.textContent = 'Try another time of day';
    label.htmlFor = 'time-slider';
    this.slider.id = 'time-slider';
    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.max = String(24 * 60 - 5);
    this.slider.step = '5';
    const note = document.createElement('small');
    note.textContent = 'Changes the light only. Buses stay on today’s real times.';
    this.nowButton.type = 'button';
    this.nowButton.className = 'button secondary';
    this.nowButton.textContent = 'Back to now';
    const seasonLabel = document.createElement('p');
    seasonLabel.className = 'season-label';
    seasonLabel.textContent = 'Season';
    const seasonRow = document.createElement('div');
    seasonRow.className = 'season-row';
    seasonRow.setAttribute('role', 'group');
    seasonRow.setAttribute('aria-label', 'Season');
    for (const choice of ['auto', ...SEASONS] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = choice === 'auto' ? 'Today' : choice[0].toUpperCase() + choice.slice(1);
      b.addEventListener('click', () => { this.seasonChoice = choice; this.applySeason(); });
      this.seasonButtons.set(choice, b);
      seasonRow.append(b);
    }
    this.snowButton.type = 'button';
    this.snowButton.textContent = '❄ Snow';
    this.snowButton.addEventListener('click', () => { this.seasons.snow = !this.seasons.snow; this.applySeason(); });
    seasonRow.append(this.snowButton);
    this.panel.append(label, this.slider, note, seasonLabel, seasonRow, this.nowButton);
    this.root.append(this.panel, this.pill);

    this.pill.addEventListener('click', () => {
      this.panel.hidden = !this.panel.hidden;
      this.pill.setAttribute('aria-expanded', String(!this.panel.hidden));
      if (!this.panel.hidden) this.slider.value = String(minutesOf(this.dayNight.time));
    });
    this.slider.addEventListener('input', () => {
      const now = new Date();
      const shift = (Number(this.slider.value) - minutesOf(now)) * 60_000;
      this.dayNight.override = new Date(now.getTime() + shift);
      this.refresh();
    });
    this.nowButton.addEventListener('click', () => {
      this.dayNight.override = null;
      this.slider.value = String(minutesOf(new Date()));
      this.refresh();
    });
    this.refresh();
    this.applySeason();
    setInterval(() => this.refresh(), 30_000);
  }

  private applySeason(): void {
    const season = this.seasonChoice === 'auto' ? seasonFor(new Date()) : this.seasonChoice;
    this.seasons.apply(season, this.seasons.snow);
    for (const [choice, b] of this.seasonButtons) b.setAttribute('aria-pressed', String(choice === this.seasonChoice));
    this.snowButton.setAttribute('aria-pressed', String(this.seasons.snow));
    this.seasonButtons.get('auto')!.title = `The real season: ${seasonFor(new Date())}`;
  }

  refresh(): void {
    this.dayNight.update();
    const time = this.dayNight.time;
    const icon = this.dayNight.night > 0.5 ? '☾' : '☀';
    this.pill.textContent = `${icon} ${TIME_FORMAT.format(time).toLowerCase()}${this.dayNight.override ? ' (preview)' : ''}`;
    this.pill.classList.toggle('previewing', !!this.dayNight.override);
    this.pill.title = 'Time of day in Pullman';
    this.nowButton.hidden = !this.dayNight.override;
  }
}

/** Minutes after midnight in Pullman. */
function minutesOf(date: Date): number {
  const parts = HOUR_MINUTE.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}
