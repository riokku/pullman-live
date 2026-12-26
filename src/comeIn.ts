import type { StartScreen } from './startScreen';

/** How long one thing that's downloading may hold the loading screen up (milliseconds): past this, on a very poor connection, it turns up later instead. */
const LONGEST_WAIT = 30_000;

/** Waits for something, but not for ever. */
export async function patience(coming: void | Promise<unknown>, longest = LONGEST_WAIT): Promise<void> {
  if (!coming) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([coming, new Promise((resolve) => { timer = setTimeout(resolve, longest); })]);
  clearTimeout(timer);
}

/** The next time the screen is drawn; or, in a tab that's out of sight (where that never comes), shortly. */
export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, 100);
    // (And then its turn in the queue, so what's come in from the network and the helpers is dealt with first.)
    function done(): void { clearTimeout(timer); const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); resolve(); }; port2.postMessage(null); }
    requestAnimationFrame(done);
  });
}

/**
 * Goes into one of the games: the loading screen covers the town, saying `words`, until `prepare` has
 * everything there, and only then lifts (decision 0270). If `prepare` gives false, whatever's
 * showing by then stays. Asked for something else meanwhile, the last one asked for is the one shown.
 */
export async function comeIn(screen: Pick<StartScreen, 'wait' | 'hide'>, words: string, prepare: () => Promise<boolean>, uncovered?: () => void): Promise<void> {
  const mine = ++asked;
  screen.wait(words);
  // Drawn before the work starts, which can hold the screen up.
  await nextFrame();
  await nextFrame();
  if (!(await prepare()) || mine !== asked) return;
  screen.hide();
  uncovered?.();
}
let asked = 0;
