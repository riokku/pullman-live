import type { DayNight } from './dayNight';
import { setIconText } from './icons';
import { SEASONS, type Season, seasonFor, type Seasons } from './seasons';
import { fahrenheit, weatherLine, weatherSymbol } from './weather';
import { WEATHER_CHOICES, type WeatherChoice, type WeatherEffects } from './weatherEffects';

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
  private readonly weatherButtons = new Map<WeatherChoice, HTMLButtonElement>();
  private readonly weatherNote = document.createElement('small');
  /** Whether snow was falling last time the weather changed, to notice when it starts or stops. */
  private wasSnowing = false;
  /** What was showing before a scene of its own (see `stage`). */
  private before: { override: Date | null; season: Season | 'auto'; weather: WeatherChoice; snow: boolean } | null = null;

  constructor(private readonly dayNight: DayNight, private readonly seasons: Seasons, private readonly weather: WeatherEffects) {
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
    setIconText(this.snowButton, '❄ Snow');
    this.snowButton.addEventListener('click', () => { this.seasons.snow = !this.seasons.snow; this.applySeason(); });
    seasonRow.append(this.snowButton);
    const weatherLabel = document.createElement('p');
    weatherLabel.className = 'season-label';
    weatherLabel.textContent = 'Weather';
    const weatherRow = document.createElement('div');
    weatherRow.className = 'season-row';
    weatherRow.setAttribute('role', 'group');
    weatherRow.setAttribute('aria-label', 'Weather');
    for (const { choice, label: text } of WEATHER_CHOICES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', () => { this.weather.choice = choice; this.weatherChanged(); });
      this.weatherButtons.set(choice, b);
      weatherRow.append(b);
    }
    this.weatherNote.className = 'weather-note';
    this.panel.append(label, this.slider, note, seasonLabel, seasonRow, weatherLabel, weatherRow, this.weatherNote, this.nowButton);
    weather.onChange = () => this.weatherChanged();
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
      this.weather.choice = 'live';
      this.weatherChanged();
      this.slider.value = String(minutesOf(new Date()));
      this.refresh();
    });
    this.refresh();
    this.applySeason();
    this.weatherChanged();
    setInterval(() => this.refresh(), 30_000);
  }

  /**
   * Sets the light, season and weather for a scene of its own, whatever they really are; `null` puts back
   * what they were.
   */
  stage(set: { time: Date; season: Season; weather: WeatherChoice; snow?: boolean } | null): void {
    if (set) {
      this.before ??= { override: this.dayNight.override, season: this.seasonChoice, weather: this.weather.choice, snow: this.seasons.snow };
      this.dayNight.override = set.time;
      this.seasonChoice = set.season;
      this.weather.choice = set.weather;
    } else if (this.before) {
      this.dayNight.override = this.before.override;
      this.seasonChoice = this.before.season;
      this.weather.choice = this.before.weather;
    }
    this.weatherChanged();
    this.seasons.snow = set ? !!set.snow : this.before?.snow ?? this.seasons.snow;
    if (!set) this.before = null;
    this.applySeason();
  }

  private applySeason(): void {
    const season = this.seasonChoice === 'auto' ? seasonFor(new Date()) : this.seasonChoice;
    this.seasons.apply(season, this.seasons.snow);
    for (const [choice, b] of this.seasonButtons) b.setAttribute('aria-pressed', String(choice === this.seasonChoice));
    this.snowButton.setAttribute('aria-pressed', String(this.seasons.snow));
    this.seasonButtons.get('auto')!.title = `The real season: ${seasonFor(new Date())}`;
  }

  /** New real weather arrived, or a weather preview was picked. */
  private weatherChanged(): void {
    const { live, choice } = this.weather;
    for (const [c, b] of this.weatherButtons) b.setAttribute('aria-pressed', String(c === choice));
    if (live) {
      const minutes = Math.max(0, Math.round((Date.now() - live.observed.getTime()) / 60_000));
      this.weatherNote.textContent = `Now at Pullman's airport: ${weatherLine(live)} (${minutes < 2 ? 'just now' : `${minutes} min ago`}).`;
    } else {
      this.weatherNote.textContent = 'Live weather isn’t available right now.';
    }
    // When snow starts falling it settles on the ground, and when it stops the ground clears.
    // In between, the ❄ Snow button still turns it on and off by hand.
    const snowing = this.weather.look.precipitation === 'snow';
    if (snowing !== this.wasSnowing) {
      this.wasSnowing = snowing;
      this.seasons.snow = snowing;
      this.applySeason();
    }
    this.refresh();
  }

  refresh(): void {
    this.dayNight.update();
    const time = this.dayNight.time;
    const night = this.dayNight.night > 0.5;
    const { live, choice } = this.weather;
    const icon = weatherSymbol(this.weather.look, night);
    const temperature = choice === 'live' && live?.temperatureC != null ? `${fahrenheit(live.temperatureC)}° · ` : '';
    const previewing = !!this.dayNight.override || choice !== 'live';
    setIconText(this.pill, `${icon} ${temperature}${TIME_FORMAT.format(time).toLowerCase()}${previewing ? ' (preview)' : ''}`);
    this.pill.classList.toggle('previewing', previewing);
    this.pill.title = live && choice === 'live' ? `Time and weather in Pullman: ${weatherLine(live)}` : 'Time of day in Pullman';
    this.nowButton.hidden = !previewing;
  }
}

/** Minutes after midnight in Pullman. */
function minutesOf(date: Date): number {
  const parts = HOUR_MINUTE.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}
