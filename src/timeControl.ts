import type { DayNight } from './dayNight';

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

  constructor(private readonly dayNight: DayNight) {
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
    this.panel.append(label, this.slider, note, this.nowButton);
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
    setInterval(() => this.refresh(), 30_000);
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
