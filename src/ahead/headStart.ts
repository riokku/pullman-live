import { nextFrame, patience } from '../comeIn';
import type { Facts, JobName, Passed, Results } from './jobs';
import { Waiting } from './waiting';
import type { Answer, Order } from './worker';

/** The longest the page waits for the helpers before getting on with its own work (milliseconds). */
const LONGEST_START = 1500;

/**
 * Gives the browser a head start on the town (decision 0271): helpers work out the biggest shapes
 * beside the page, which gets on with the rest. Make it early, as the helpers have code of their own
 * to read. In a browser without helpers, or if one fails, the page does the work itself.
 */
export class HeadStart {
  private helpers: Partial<Record<JobName, Worker>> | null = null;
  private readonly results = new Waiting<Results>();
  /** What the page has passed the jobs, kept in case it has to do them itself. */
  private readonly passed = new Waiting<Passed>();
  private facts: Facts | null = null;
  private failed = false;
  private ready: Promise<void> = Promise.resolve();

  constructor() {
    try {
      const start = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.helpers = { buildings: start(), approaches: start(), ground: start() };
    } catch (err) { this.giveUp(err); return; }
    this.ready = Promise.all(Object.values(this.helpers).map((helper) => new Promise<void>((ready) => {
      helper.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
        if ('ready' in data) ready();
        // (Its memory's needed for the rest.)
        else if ('finished' in data) this.letGo(data.finished);
        else if ('failed' in data) this.giveUp(data.failed);
        else this.results.put(data.name as keyof Results, data.result as Results[keyof Results]);
      });
      helper.addEventListener('error', (event) => { this.giveUp(event.message); });
      helper.addEventListener('messageerror', () => { this.giveUp('its answer could not be read'); });
    }))).then(nextFrame);
  }

  /**
   * Waits for the helpers to have read their code, if they're nearly there. A browser hands a helper
   * nothing until the page has a quiet moment after that, and once the building starts there isn't
   * one for seconds.
   */
  async start(): Promise<void> { await patience(this.ready, LONGEST_START); }

  /** Starts the jobs. */
  begin(facts: Facts): void {
    this.facts = facts;
    if (!this.helpers) { void this.doItHere(facts); return; }
    const { port1, port2 } = new MessageChannel();
    const order = (job: JobName, line?: MessagePort): void => this.helpers?.[job]?.postMessage({ job, facts, line } satisfies Order, line ? [line] : []);
    order('ground');
    order('buildings', port1);
    order('approaches', port2);
  }

  /** Gives the `jobs` something they're waiting for. */
  pass<K extends keyof Passed>(passed: K, value: Passed[K], jobs: readonly JobName[]): void {
    this.passed.put(passed, value);
    // (A copy each, so it's still here if a helper fails.)
    for (const job of jobs) this.helpers?.[job]?.postMessage({ passed, value } satisfies Order);
  }

  /** Waits for a result: see `jobs.ts`. */
  get<K extends keyof Results>(name: K): Promise<Results[K]> { return this.results.get(name); }

  /** Lets a helper go, and the memory it was using, once its own job is done (the others may have more to hand over). */
  private letGo(job: JobName): void {
    this.helpers?.[job]?.terminate();
    delete this.helpers?.[job];
    if (this.helpers && Object.keys(this.helpers).length === 0) this.helpers = this.facts = null;
  }

  private giveUp(why: unknown): void {
    if (this.failed) return;
    this.failed = true;
    console.warn('The helpers could not do their jobs, so the page is doing them:', why);
    const { facts } = this;
    for (const helper of Object.values(this.helpers ?? {})) helper.terminate();
    this.helpers = this.facts = null;
    if (facts) void this.doItHere(facts);
  }

  private async doItHere(facts: Facts): Promise<void> {
    const { passed, results } = this;
    try {
      const { JOBS } = await import('./jobs');
      await Promise.all(Object.values(JOBS).map((job) => job(facts, {
        // (A result the helpers got as far as handing over isn't replaced.)
        tell: (name, result) => results.put(name, result),
        pass: (name, value) => passed.put(name, value),
        passed: (name) => passed.get(name),
      })));
    } catch (err) { results.giveUp(err); }
  }
}
