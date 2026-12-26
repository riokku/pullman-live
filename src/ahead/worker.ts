import { type Facts, type JobName, JOBS, type Passed } from './jobs';
import { handedOver } from './packing';
import { Waiting } from './waiting';

/** Something passed to a job that's waiting for it, from the page or another helper. */
export interface Pass { passed: keyof Passed; value: unknown }
/** What the page sends a helper: a job to do, and its line to the helper it shares work with. */
export type Order = { job: JobName; facts: Facts; line?: MessagePort } | Pass;
/** What a helper sends back. */
export type Answer = { ready: true } | { finished: JobName } | { name: string; result: unknown } | { failed: string };

const answer = (it: Answer) => postMessage(it, { transfer: handedOver(it) });
const waiting = new Waiting<Passed>();
// (Typed by whoever passed it: see `Desk`.)
const take = ({ passed, value }: Pass) => waiting.put(passed, value as Passed[keyof Passed]);

answer({ ready: true });

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('passed' in data) { take(data); return; }
  const { job, facts, line } = data;
  line?.addEventListener('message', (event: MessageEvent<Pass>) => take(event.data));
  line?.start();
  JOBS[job](facts, {
    tell: (name, result) => answer({ name, result }),
    pass: (passed, value) => { const it: Pass = { passed, value }; line?.postMessage(it, handedOver(it)); },
    passed: (name) => waiting.get(name),
  }).then(() => answer({ finished: job })).catch((err: unknown) => answer({ failed: String(err) }));
});
